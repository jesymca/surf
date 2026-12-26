"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import {
  eventosCategorias,
  heatSurfistas,
  heats,
  olas,
  progresionNodos,
} from "@/db/schema";
import {
  assertTenantMatch,
  requireNotDemo,
  requireRol,
} from "@/lib/permissions";
import { invalidarPdfs } from "@/lib/pdf/render";
import { consolidarPodioCategoria } from "@/lib/surf/podio";
import { avanzarClasificadosHeat } from "@/lib/surf/progresion";
import { recalcularPuntajesHeat } from "@/lib/surf/puntajes";
import { ZodOlaSchema, formatearErroresZod } from "@/lib/validations";
import {
  auditarAccionPanel,
  manejarErrorAccion,
  type ResultadoAccion,
} from "../../../_lib/accion-helpers";

async function validarAccesoJuezHeat(heatId: string) {
  const user = await requireRol(
    "JUEZ",
    "ORGANIZADOR",
    "ADMIN_CLIENTE",
    "SUPER_ADMIN"
  );
  await requireNotDemo(user);

  const heat = await db.query.heats.findFirst({
    where: eq(heats.id, heatId),
    with: {
      eventoCategoria: {
        with: {
          evento: {
            with: { cliente: true },
          },
        },
      },
    },
  });

  if (!heat) {
    throw new Error("Heat no encontrado.");
  }

  const evento = heat.eventoCategoria.evento;
  if (evento.deletedAt || evento.soloDemo || evento.cliente.esDemo) {
    throw new Error("Este heat no admite modificaciones.");
  }

  assertTenantMatch(
    user.rol === "SUPER_ADMIN" ? null : user.clienteId,
    evento.clienteId
  );

  if (
    user.rol !== "SUPER_ADMIN" &&
    evento.cliente.estadoSuscripcion !== "ACTIVO"
  ) {
    throw new Error(
      "La licencia de la organización debe estar ACTIVA para puntuar heats."
    );
  }

  if (user.rol === "JUEZ" && heat.juezId && heat.juezId !== user.id) {
    throw new Error("Este heat está asignado a otro juez.");
  }

  return { user, heat, evento };
}

function revalidarRutasJuez(heatId: string, eventoId: string) {
  revalidatePath("/panel/juez");
  revalidatePath(`/panel/juez/heats/${heatId}`);
  revalidatePath(`/panel/organizador/eventos/${eventoId}`);
  revalidatePath("/eventos");
}

/**
 * Registra o actualiza el puntaje de una ola y recalcula automáticamente
 * las mejores N olas (`contabiliza`), lugares y podio en vivo si aplica.
 */
export async function guardarOlaJuezAction(entrada: {
  heatId: string;
  olaId?: string;
  heatSurfistaId: string;
  numero: number;
  puntaje: number;
  prioridad: boolean;
  interferencia: boolean;
  comentario?: string | null;
}): Promise<ResultadoAccion> {
  try {
    const { user, heat, evento } = await validarAccesoJuezHeat(entrada.heatId);

    if (heat.estado === "FINALIZADO" && user.rol === "JUEZ") {
      return {
        ok: false,
        error:
          "El heat ya fue cerrado. Solicita reapertura al organizador o administrador para corregir puntajes.",
      };
    }

    const val = ZodOlaSchema.safeParse(entrada);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }
    const d = val.data;

    if (d.puntaje > evento.escalaMaxima) {
      return {
        ok: false,
        error: `El puntaje no puede superar la escala máxima del campeonato (${evento.escalaMaxima.toFixed(
          2
        )}).`,
      };
    }

    const participante = await db.query.heatSurfistas.findFirst({
      where: and(
        eq(heatSurfistas.id, d.heatSurfistaId),
        eq(heatSurfistas.heatId, heat.id)
      ),
    });
    if (!participante) {
      return {
        ok: false,
        error: "El surfista seleccionado no pertenece a este heat.",
      };
    }

    const olaExistente = entrada.olaId
      ? await db.query.olas.findFirst({ where: eq(olas.id, entrada.olaId) })
      : await db.query.olas.findFirst({
          where: and(
            eq(olas.heatSurfistaId, d.heatSurfistaId),
            eq(olas.numero, d.numero)
          ),
        });

    let guardada;
    if (olaExistente) {
      const [actualizada] = await db
        .update(olas)
        .set({
          numero: d.numero,
          puntaje: d.puntaje,
          juezId: user.id,
          prioridad: d.prioridad,
          interferencia: d.interferencia,
          comentario: d.comentario ?? null,
        })
        .where(eq(olas.id, olaExistente.id))
        .returning();
      guardada = actualizada;
    } else {
      const [creada] = await db
        .insert(olas)
        .values({
          heatSurfistaId: d.heatSurfistaId,
          numero: d.numero,
          puntaje: d.puntaje,
          juezId: user.id,
          prioridad: d.prioridad,
          interferencia: d.interferencia,
          comentario: d.comentario ?? null,
        })
        .returning();
      guardada = creada;
    }

    // Si el heat aún estaba PROGRAMADO, pasarlo a EN_CURSO al registrar la primera ola
    if (heat.estado === "PROGRAMADO") {
      const ahora = new Date().toISOString();
      await db
        .update(heats)
        .set({
          estado: "EN_CURSO",
          inicioRealAt: heat.inicioRealAt ?? ahora,
          updatedAt: ahora,
        })
        .where(eq(heats.id, heat.id));
      await db
        .update(eventosCategorias)
        .set({ estado: "EN_CURSO" })
        .where(eq(eventosCategorias.id, heat.eventoCategoriaId));
    }

    await recalcularPuntajesHeat(heat.id);

    const nodoFinal = await db.query.progresionNodos.findFirst({
      where: and(
        eq(progresionNodos.eventoCategoriaId, heat.eventoCategoriaId),
        eq(progresionNodos.heatId, heat.id),
        eq(progresionNodos.esFinal, true)
      ),
    });
    if (nodoFinal) {
      await consolidarPodioCategoria(heat.eventoCategoriaId, heat.id);
    }

    await invalidarPdfs(evento.id);
    await auditarAccionPanel({
      usuario: user,
      clienteId: evento.clienteId,
      accion: olaExistente ? "ACTUALIZAR_OLA_JUEZ" : "CARGAR_OLA_JUEZ",
      entidad: "olas",
      entidadId: guardada.id,
      datosAntes: olaExistente ?? null,
      datosDespues: guardada,
      motivo: `Captura de ola #${d.numero} (${d.puntaje.toFixed(2)}) en ${heat.nombre}`,
    });

    revalidarRutasJuez(heat.id, evento.id);
    return {
      ok: true,
      mensaje: `Ola #${d.numero} (${d.puntaje.toFixed(2)}) guardada.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo guardar la ola.");
  }
}

/**
 * Elimina una ola registrada y recalcula el top-N del heat.
 */
export async function eliminarOlaJuezAction(
  heatId: string,
  olaId: string
): Promise<ResultadoAccion> {
  try {
    const { user, heat, evento } = await validarAccesoJuezHeat(heatId);

    if (heat.estado === "FINALIZADO" && user.rol === "JUEZ") {
      return {
        ok: false,
        error: "No puedes eliminar olas de un heat ya cerrado.",
      };
    }

    const antes = await db.query.olas.findFirst({ where: eq(olas.id, olaId) });
    if (!antes) return { ok: false, error: "Ola no encontrada." };

    await db.delete(olas).where(eq(olas.id, olaId));
    await recalcularPuntajesHeat(heatId);

    const nodoFinal = await db.query.progresionNodos.findFirst({
      where: and(
        eq(progresionNodos.eventoCategoriaId, heat.eventoCategoriaId),
        eq(progresionNodos.heatId, heat.id),
        eq(progresionNodos.esFinal, true)
      ),
    });
    if (nodoFinal) {
      await consolidarPodioCategoria(heat.eventoCategoriaId, heat.id);
    }

    await invalidarPdfs(evento.id);
    await auditarAccionPanel({
      usuario: user,
      clienteId: evento.clienteId,
      accion: "ELIMINAR_OLA_JUEZ",
      entidad: "olas",
      entidadId: olaId,
      datosAntes: antes,
      datosDespues: null,
      motivo: `Eliminación de ola #${antes.numero} desde mesa de juez`,
    });

    revalidarRutasJuez(heatId, evento.id);
    return { ok: true, mensaje: "Ola eliminada y puntajes recalculados." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo eliminar la ola.");
  }
}

/**
 * Recalcula manualmente el top-N y posiciones del heat.
 */
export async function recalcularTopNJuezAction(
  heatId: string
): Promise<ResultadoAccion> {
  try {
    const { user, heat, evento } = await validarAccesoJuezHeat(heatId);
    const resultados = await recalcularPuntajesHeat(heatId);

    const nodoFinal = await db.query.progresionNodos.findFirst({
      where: and(
        eq(progresionNodos.eventoCategoriaId, heat.eventoCategoriaId),
        eq(progresionNodos.heatId, heat.id),
        eq(progresionNodos.esFinal, true)
      ),
    });
    if (nodoFinal) {
      await consolidarPodioCategoria(heat.eventoCategoriaId, heat.id);
    }

    await invalidarPdfs(evento.id);
    await auditarAccionPanel({
      usuario: user,
      clienteId: evento.clienteId,
      accion: "RECALCULAR_TOP_N_HEAT",
      entidad: "heats",
      entidadId: heatId,
      datosAntes: null,
      datosDespues: resultados,
      motivo: "Recálculo manual de top-N en mesa de juez",
    });

    revalidarRutasJuez(heatId, evento.id);
    return { ok: true, mensaje: "Top-N y posiciones recalculados." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo recalcular el heat.");
  }
}

/**
 * Inicia el heat desde la mesa de juez (`EN_CURSO`).
 */
export async function iniciarHeatJuezAction(
  heatId: string
): Promise<ResultadoAccion> {
  try {
    const { user, heat, evento } = await validarAccesoJuezHeat(heatId);
    if (heat.estado === "FINALIZADO") {
      return { ok: false, error: "Este heat ya fue cerrado." };
    }

    const ahora = new Date().toISOString();
    const [despues] = await db
      .update(heats)
      .set({
        estado: "EN_CURSO",
        inicioRealAt: heat.inicioRealAt ?? ahora,
        updatedAt: ahora,
      })
      .where(eq(heats.id, heatId))
      .returning();

    await db
      .update(eventosCategorias)
      .set({ estado: "EN_CURSO" })
      .where(eq(eventosCategorias.id, heat.eventoCategoriaId));

    await invalidarPdfs(evento.id);
    await auditarAccionPanel({
      usuario: user,
      clienteId: evento.clienteId,
      accion: "INICIAR_HEAT_JUEZ",
      entidad: "heats",
      entidadId: heatId,
      datosAntes: heat,
      datosDespues: despues,
      motivo: "Inicio de heat desde mesa móvil de juez",
    });

    revalidarRutasJuez(heatId, evento.id);
    return { ok: true, mensaje: "Heat iniciado EN VIVO." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo iniciar el heat.");
  }
}

/**
 * Cierra el heat desde la mesa de juez, consolida posiciones y avanza clasificados.
 */
export async function cerrarHeatJuezAction(
  heatId: string
): Promise<ResultadoAccion> {
  try {
    const { user, heat, evento } = await validarAccesoJuezHeat(heatId);

    const resumen = await avanzarClasificadosHeat(heatId);
    await invalidarPdfs(evento.id);

    const despues = await db.query.heats.findFirst({
      where: eq(heats.id, heatId),
    });

    await auditarAccionPanel({
      usuario: user,
      clienteId: evento.clienteId,
      accion: "CERRAR_HEAT_JUEZ",
      entidad: "heats",
      entidadId: heatId,
      datosAntes: heat,
      datosDespues: { heat: despues, resumen },
      motivo: resumen.esFinal
        ? "Cierre de Final desde mesa de juez y consolidación de podio"
        : "Cierre de heat desde mesa de juez y avance en cuadro",
    });

    revalidarRutasJuez(heatId, evento.id);
    return {
      ok: true,
      mensaje: resumen.esFinal
        ? "Heat Final cerrado y podio consolidado."
        : "Heat cerrado y clasificados avanzados al cuadro de progresión.",
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo cerrar el heat.");
  }
}
