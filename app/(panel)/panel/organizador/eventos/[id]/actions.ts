"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import {
  eventos,
  eventosCategorias,
  heats,
} from "@/db/schema";
import {
  requireNotDemo,
  requirePuedeGestionarEventos,
} from "@/lib/permissions";
import { invalidarPdfs } from "@/lib/pdf/render";
import { notificarCambioEventoVivo } from "@/lib/realtime/bus";
import {
  sincronizarJuradosEvento,
  type JuradoAsignacionInput,
} from "@/lib/services/ServicioEventosCompletos";
import { usuarioParticipaEnHeat } from "@/lib/services/ServicioPuntuacionVivo";
import { asignarCronogramaFecha } from "@/lib/surf/cronograma";
import { consolidarPodioCategoria } from "@/lib/surf/podio";
import {
  avanzarClasificadosHeat,
  generarNodosRondaSiguiente,
} from "@/lib/surf/progresion";
import {
  generarYGuardarSeries,
  type CriterioSorteo,
} from "@/lib/surf/sorteo-series";
import {
  auditarAccionPanel,
  manejarErrorAccion,
  type ResultadoAccion,
} from "../../../_lib/accion-helpers";

function revalidarOperacionEvento(eventoId: string) {
  revalidatePath("/eventos");
  revalidatePath(`/panel/organizador`);
  revalidatePath(`/panel/organizador/eventos/${eventoId}`);
  revalidatePath(`/panel/cliente/eventos/${eventoId}`);
  revalidatePath("/panel/juez");
}

/**
 * Sortea las series de primera ronda y crea los heats iniciales de una categoría.
 */
export async function sortearSeriesOrganizadorAction(entrada: {
  eventoCategoriaId: string;
  criterio: CriterioSorteo;
  ordenManualIds?: string[];
  separarClubes: boolean;
}): Promise<ResultadoAccion> {
  try {
    const ec = await db.query.eventosCategorias.findFirst({
      where: eq(eventosCategorias.id, entrada.eventoCategoriaId),
      with: { evento: true, categoria: true },
    });
    if (!ec) return { ok: false, error: "Categoría del evento no encontrada." };

    const user = await requirePuedeGestionarEventos(ec.evento.clienteId);
    await requireNotDemo(user);

    const resultado = await generarYGuardarSeries({
      eventoCategoriaId: entrada.eventoCategoriaId,
      criterio: entrada.criterio,
      ordenManualIds: entrada.ordenManualIds,
      separarClubes: entrada.separarClubes,
    });

    await invalidarPdfs(ec.eventoId);
    await auditarAccionPanel({
      usuario: user,
      clienteId: ec.evento.clienteId,
      accion: "SORTEAR_SERIES",
      entidad: "series",
      entidadId: ec.id,
      datosAntes: null,
      datosDespues: {
        criterio: entrada.criterio,
        cantidadSeries: resultado.seriesGeneradas.length,
        heatsCreadosIds: resultado.heatsCreadosIds,
      },
      motivo: `Sorteo de series (${entrada.criterio}) en ${ec.categoria.nombre}`,
    });

    revalidarOperacionEvento(ec.eventoId);
    return {
      ok: true,
      mensaje: `Se sortearon ${resultado.seriesGeneradas.length} series y se generaron los heats de Ronda 1.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudieron sortear las series.");
  }
}

/**
 * Asigna bloques horarios continuos a los heats seleccionados en una fecha oficial.
 */
export async function generarCronogramaOrganizadorAction(entrada: {
  eventoId: string;
  fechaEventoId: string;
  heatIds: string[];
  horaInicio: string;
  descansoEntreHeatsMin: number;
}): Promise<ResultadoAccion> {
  try {
    const ev = await db.query.eventos.findFirst({
      where: eq(eventos.id, entrada.eventoId),
    });
    if (!ev) return { ok: false, error: "Campeonato no encontrado." };

    const user = await requirePuedeGestionarEventos(ev.clienteId);
    await requireNotDemo(user);

    const res = await asignarCronogramaFecha({
      eventoId: entrada.eventoId,
      fechaEventoId: entrada.fechaEventoId,
      heatIds: entrada.heatIds,
      horaInicio: entrada.horaInicio,
      descansoEntreHeatsMin: entrada.descansoEntreHeatsMin,
    });

    await invalidarPdfs(entrada.eventoId);
    await auditarAccionPanel({
      usuario: user,
      clienteId: ev.clienteId,
      accion: "GENERAR_CRONOGRAMA",
      entidad: "heats",
      entidadId: entrada.fechaEventoId,
      datosAntes: null,
      datosDespues: res.bloques,
      motivo: `Generación de cronograma (${res.bloques.length} heats desde ${entrada.horaInicio})`,
    });

    revalidarOperacionEvento(entrada.eventoId);
    return {
      ok: true,
      mensaje: `Cronograma asignado para ${res.bloques.length} heats.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo generar el cronograma.");
  }
}

/**
 * Asigna un juez de playa a un heat específico.
 */
export async function asignarJuezHeatOrganizadorAction(entrada: {
  heatId: string;
  juezId: string | null;
}): Promise<ResultadoAccion> {
  try {
    const antes = await db.query.heats.findFirst({
      where: eq(heats.id, entrada.heatId),
      with: { eventoCategoria: { with: { evento: true } } },
    });
    if (!antes) return { ok: false, error: "Heat no encontrado." };

    const user = await requirePuedeGestionarEventos(
      antes.eventoCategoria.evento.clienteId
    );
    await requireNotDemo(user);

    if (entrada.juezId && (await usuarioParticipaEnHeat(entrada.juezId, entrada.heatId))) {
      return {
        ok: false,
        error:
          "Conflicto deportivo: no puedes asignar como juez a un usuario que compite como surfista en este heat.",
      };
    }

    const [despues] = await db
      .update(heats)
      .set({
        juezId: entrada.juezId || null,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(heats.id, entrada.heatId))
      .returning();

    await auditarAccionPanel({
      usuario: user,
      clienteId: antes.eventoCategoria.evento.clienteId,
      accion: "ASIGNAR_JUEZ_HEAT",
      entidad: "heats",
      entidadId: entrada.heatId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: "Asignación de juez de playa a heat",
    });

    await notificarCambioEventoVivo(antes.eventoCategoria.eventoId, "HEAT_ESTADO", {
      heatId: entrada.heatId,
    });

    revalidarOperacionEvento(antes.eventoCategoria.eventoId);
    return { ok: true, mensaje: "Juez asignado al heat." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo asignar el juez.");
  }
}

/**
 * Inicia un heat cambiando su estado a `EN_CURSO`.
 */
export async function iniciarHeatOrganizadorAction(
  heatId: string
): Promise<ResultadoAccion> {
  try {
    const antes = await db.query.heats.findFirst({
      where: eq(heats.id, heatId),
      with: { eventoCategoria: { with: { evento: true } } },
    });
    if (!antes) return { ok: false, error: "Heat no encontrado." };

    const user = await requirePuedeGestionarEventos(
      antes.eventoCategoria.evento.clienteId
    );
    await requireNotDemo(user);

    if (antes.estado === "FINALIZADO") {
      return {
        ok: false,
        error: "Este heat ya está finalizado. Utiliza la opción de reapertura con motivo.",
      };
    }

    const ahora = new Date().toISOString();
    const [despues] = await db
      .update(heats)
      .set({
        estado: "EN_CURSO",
        inicioRealAt: antes.inicioRealAt ?? ahora,
        updatedAt: ahora,
      })
      .where(eq(heats.id, heatId))
      .returning();

    await db
      .update(eventosCategorias)
      .set({ estado: "EN_CURSO" })
      .where(eq(eventosCategorias.id, antes.eventoCategoriaId));

    await invalidarPdfs(antes.eventoCategoria.eventoId);
    await auditarAccionPanel({
      usuario: user,
      clienteId: antes.eventoCategoria.evento.clienteId,
      accion: "INICIAR_HEAT",
      entidad: "heats",
      entidadId: heatId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: `Inicio de heat en vivo: ${antes.nombre}`,
    });

    await notificarCambioEventoVivo(antes.eventoCategoria.eventoId, "HEAT_ESTADO", {
      heatId,
      estado: "EN_CURSO",
    });

    revalidarOperacionEvento(antes.eventoCategoria.eventoId);
    return { ok: true, mensaje: `Heat "${antes.nombre}" ahora está EN VIVO.` };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo iniciar el heat.");
  }
}

/**
 * Cierra un heat, recalcula top-N y avanza clasificados hacia la siguiente ronda
 * o consolida el podio oficial si es la Final.
 */
export async function cerrarYAvanzarHeatOrganizadorAction(
  heatId: string
): Promise<ResultadoAccion> {
  try {
    const antes = await db.query.heats.findFirst({
      where: eq(heats.id, heatId),
      with: { eventoCategoria: { with: { evento: true } } },
    });
    if (!antes) return { ok: false, error: "Heat no encontrado." };

    const user = await requirePuedeGestionarEventos(
      antes.eventoCategoria.evento.clienteId
    );
    await requireNotDemo(user);

    const resumen = await avanzarClasificadosHeat(heatId);
    await invalidarPdfs(antes.eventoCategoria.eventoId);

    const despues = await db.query.heats.findFirst({
      where: eq(heats.id, heatId),
    });

    await auditarAccionPanel({
      usuario: user,
      clienteId: antes.eventoCategoria.evento.clienteId,
      accion: "CERRAR_Y_AVANZAR_HEAT",
      entidad: "heats",
      entidadId: heatId,
      datosAntes: antes,
      datosDespues: { heat: despues, resumenProgresion: resumen },
      motivo: resumen.esFinal
        ? "Cierre de Final y consolidación de podio oficial"
        : "Cierre de heat y avance automático al cuadro de progresión",
    });

    await notificarCambioEventoVivo(antes.eventoCategoria.eventoId, "HEAT_ESTADO", {
      heatId,
      estado: "FINALIZADO",
    });

    revalidarOperacionEvento(antes.eventoCategoria.eventoId);
    return {
      ok: true,
      mensaje: resumen.esFinal
        ? "Heat Final cerrado y podio oficial consolidado."
        : `Heat cerrado. Avanzaron ${resumen.clasificadosIds.length} surfistas a la siguiente ronda.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo cerrar el heat.");
  }
}

/**
 * Reabre un heat finalizado dejando registro auditable con motivo obligatorio.
 */
export async function reabrirHeatOrganizadorAction(
  heatId: string,
  motivo: string
): Promise<ResultadoAccion> {
  try {
    const motivoLimpio = motivo.trim();
    if (motivoLimpio.length < 4) {
      return {
        ok: false,
        error: "Debes indicar un motivo (mínimo 4 caracteres) para reabrir el heat.",
      };
    }

    const antes = await db.query.heats.findFirst({
      where: eq(heats.id, heatId),
      with: { eventoCategoria: { with: { evento: true } } },
    });
    if (!antes) return { ok: false, error: "Heat no encontrado." };

    const user = await requirePuedeGestionarEventos(
      antes.eventoCategoria.evento.clienteId
    );
    await requireNotDemo(user);

    const ahora = new Date().toISOString();
    const [despues] = await db
      .update(heats)
      .set({
        estado: "EN_CURSO",
        finRealAt: null,
        updatedAt: ahora,
      })
      .where(eq(heats.id, heatId))
      .returning();

    await invalidarPdfs(antes.eventoCategoria.eventoId);
    await auditarAccionPanel({
      usuario: user,
      clienteId: antes.eventoCategoria.evento.clienteId,
      accion: "REABRIR_HEAT",
      entidad: "heats",
      entidadId: heatId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: motivoLimpio,
    });

    await notificarCambioEventoVivo(antes.eventoCategoria.eventoId, "HEAT_ESTADO", {
      heatId,
      estado: "EN_CURSO",
    });

    revalidarOperacionEvento(antes.eventoCategoria.eventoId);
    return { ok: true, mensaje: `Heat "${antes.nombre}" reabierto en vivo.` };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo reabrir el heat.");
  }
}

/**
 * Genera manualmente los nodos y heats vacíos de la ronda siguiente en el cuadro.
 */
export async function generarSiguienteRondaOrganizadorAction(entrada: {
  eventoCategoriaId: string;
  rondaActual: number;
}): Promise<ResultadoAccion> {
  try {
    const ec = await db.query.eventosCategorias.findFirst({
      where: eq(eventosCategorias.id, entrada.eventoCategoriaId),
      with: { evento: true },
    });
    if (!ec) return { ok: false, error: "Categoría no encontrada." };

    const user = await requirePuedeGestionarEventos(ec.evento.clienteId);
    await requireNotDemo(user);

    const nodos = await generarNodosRondaSiguiente(
      entrada.eventoCategoriaId,
      entrada.rondaActual
    );

    await invalidarPdfs(ec.eventoId);
    await auditarAccionPanel({
      usuario: user,
      clienteId: ec.evento.clienteId,
      accion: "GENERAR_RONDA_SIGUIENTE",
      entidad: "progresion_nodos",
      entidadId: ec.id,
      datosAntes: null,
      datosDespues: nodos,
      motivo: `Proyección de ronda ${entrada.rondaActual + 1}`,
    });

    revalidarOperacionEvento(ec.eventoId);
    return {
      ok: true,
      mensaje: `Cuadro proyectado (${nodos.length} nodos en la ronda siguiente).`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo generar la ronda siguiente.");
  }
}

/**
 * Consolida el podio oficial (1.º, 2.º, 3.º) de una categoría.
 */
export async function consolidarPodioOrganizadorAction(
  eventoCategoriaId: string
): Promise<ResultadoAccion> {
  try {
    const ec = await db.query.eventosCategorias.findFirst({
      where: eq(eventosCategorias.id, eventoCategoriaId),
      with: { evento: true },
    });
    if (!ec) return { ok: false, error: "Categoría no encontrada." };

    const user = await requirePuedeGestionarEventos(ec.evento.clienteId);
    await requireNotDemo(user);

    const podioGenerado = await consolidarPodioCategoria(eventoCategoriaId);
    await invalidarPdfs(ec.eventoId);

    await auditarAccionPanel({
      usuario: user,
      clienteId: ec.evento.clienteId,
      accion: "CONSOLIDAR_PODIO",
      entidad: "podio",
      entidadId: eventoCategoriaId,
      datosAntes: null,
      datosDespues: podioGenerado,
      motivo: "Consolidación manual de podio oficial",
    });

    revalidarOperacionEvento(ec.eventoId);
    return {
      ok: true,
      mensaje: `Podio consolidado (${podioGenerado.length} posiciones registradas).`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo consolidar el podio.");
  }
}

/**
 * Actualiza publicación pública, estado del campeonato y URL en vivo.
 */
export async function publicarYActualizarEstadoEventoAction(entrada: {
  eventoId: string;
  publico: boolean;
  estado: "BORRADOR" | "PROGRAMADO" | "EN_CURSO" | "FINALIZADO" | "CANCELADO";
  iframeLiveUrl?: string | null;
}): Promise<ResultadoAccion> {
  try {
    const antes = await db.query.eventos.findFirst({
      where: eq(eventos.id, entrada.eventoId),
    });
    if (!antes) return { ok: false, error: "Campeonato no encontrado." };

    const user = await requirePuedeGestionarEventos(antes.clienteId);
    await requireNotDemo(user);

    const ahora = new Date().toISOString();
    const [despues] = await db
      .update(eventos)
      .set({
        publico: entrada.publico,
        estado: entrada.estado,
        iframeLiveUrl: entrada.iframeLiveUrl?.trim() || null,
        publicadoAt: entrada.publico ? antes.publicadoAt ?? ahora : null,
        finalizadoAt:
          entrada.estado === "FINALIZADO" ? antes.finalizadoAt ?? ahora : null,
        updatedAt: ahora,
      })
      .where(eq(eventos.id, entrada.eventoId))
      .returning();

    await invalidarPdfs(entrada.eventoId);
    await auditarAccionPanel({
      usuario: user,
      clienteId: antes.clienteId,
      accion: entrada.publico ? "PUBLICAR_EVENTO" : "ACTUALIZAR_PUBLICACION_EVENTO",
      entidad: "eventos",
      entidadId: entrada.eventoId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: `Actualización de publicación (${entrada.estado})`,
    });

    await notificarCambioEventoVivo(entrada.eventoId, "EVENTO_ACTUALIZADO", {
      estado: entrada.estado,
      publico: entrada.publico,
    });

    revalidarOperacionEvento(entrada.eventoId);
    return {
      ok: true,
      mensaje: entrada.publico
        ? "Campeonato publicado y visible en el portal."
        : "Estado de publicación actualizado.",
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo actualizar la publicación.");
  }
}

/**
 * Asigna o actualiza los jurados habilitados para un evento desde la consola del organizador.
 */
export async function asignarJuradosOrganizadorAction(entrada: {
  eventoId: string;
  asignaciones: JuradoAsignacionInput[];
}): Promise<ResultadoAccion> {
  try {
    const ev = await db.query.eventos.findFirst({
      where: eq(eventos.id, entrada.eventoId),
    });
    if (!ev) return { ok: false, error: "Campeonato no encontrado." };

    const user = await requirePuedeGestionarEventos(ev.clienteId);
    await requireNotDemo(user);

    await sincronizarJuradosEvento({
      eventoId: ev.id,
      clienteId: ev.clienteId,
      eventoSlug: ev.slug,
      asignaciones: entrada.asignaciones,
      actor: {
        id: user.id,
        name: user.name ?? null,
        email: user.email ?? null,
        rol: user.rol,
      },
    });

    return {
      ok: true,
      mensaje: `Panel de jurados actualizado (${entrada.asignaciones.length} seleccionados).`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudieron actualizar los jurados.");
  }
}

/**
 * Purga el caché de PDFs generados para regenerarlos con los últimos datos.
 */
export async function invalidarPdfsOrganizadorAction(
  eventoId: string
): Promise<ResultadoAccion> {
  try {
    const ev = await db.query.eventos.findFirst({
      where: eq(eventos.id, eventoId),
    });
    if (!ev) return { ok: false, error: "Campeonato no encontrado." };

    const user = await requirePuedeGestionarEventos(ev.clienteId);
    await requireNotDemo(user);

    await invalidarPdfs(eventoId);
    await auditarAccionPanel({
      usuario: user,
      clienteId: ev.clienteId,
      accion: "INVALIDAR_PDFS",
      entidad: "eventos",
      entidadId: eventoId,
      motivo: "Limpieza manual de caché de PDFs oficiales",
    });

    revalidarOperacionEvento(eventoId);
    return {
      ok: true,
      mensaje: "Caché de PDFs limpiado. Se regenerarán en la próxima descarga.",
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo invalidar el caché de PDFs.");
  }
}
