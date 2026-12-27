import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import {
  eventoJurados,
  eventosCategorias,
  heatSurfistas,
  heats,
  inscripciones,
  olas,
  progresionNodos,
  surfistas,
} from "@/db/schema";
import {
  ErrorPermisos,
  requireNotDemo,
  requireRol,
  type UsuarioSesion,
} from "@/lib/permissions";
import { invalidarPdfs } from "@/lib/pdf/render";
import { notificarCambioEventoVivo } from "@/lib/realtime/bus";
import { ServicioAuditoria } from "@/lib/services/ServicioAuditoria";
import { consolidarPodioCategoria } from "@/lib/surf/podio";
import { avanzarClasificadosHeat } from "@/lib/surf/progresion";
import { recalcularPuntajesHeat } from "@/lib/surf/puntajes";
import { ZodOlaSchema, formatearErroresZod } from "@/lib/validations";

function revalidarRutasEnVivo(heatId: string, eventoId: string, slug: string) {
  revalidatePath("/panel/juez");
  revalidatePath(`/panel/juez/heats/${heatId}`);
  revalidatePath(`/panel/organizador/eventos/${eventoId}`);
  revalidatePath("/eventos");
  revalidatePath(`/eventos/${eventoId}`);
  if (slug) {
    revalidatePath(`/eventos/${slug}`);
    revalidatePath(`/${slug}`);
    revalidatePath(`/jurado/${slug}`);
  }
}

/**
 * Indica si un usuario participa como atleta (`surfistas.usuarioId`) dentro de un heat específico.
 */
export async function usuarioParticipaEnHeat(
  usuarioId: string,
  heatId: string
): Promise<boolean> {
  const filas = await db
    .select({ id: heatSurfistas.id })
    .from(heatSurfistas)
    .innerJoin(inscripciones, eq(heatSurfistas.inscripcionId, inscripciones.id))
    .innerJoin(surfistas, eq(inscripciones.surfistaId, surfistas.id))
    .where(and(eq(heatSurfistas.heatId, heatId), eq(surfistas.usuarioId, usuarioId)))
    .limit(1);
  return filas.length > 0;
}

/**
 * Devuelve el conjunto de IDs de heats donde el usuario está inscrito como surfista.
 */
export async function obtenerHeatsEnConflictoUsuario(
  usuarioId: string
): Promise<Set<string>> {
  const filas = await db
    .select({ heatId: heatSurfistas.heatId })
    .from(heatSurfistas)
    .innerJoin(inscripciones, eq(heatSurfistas.inscripcionId, inscripciones.id))
    .innerJoin(surfistas, eq(inscripciones.surfistaId, surfistas.id))
    .where(eq(surfistas.usuarioId, usuarioId));
  return new Set(filas.map((f) => f.heatId));
}

/**
 * Valida que el usuario autenticado tenga permiso operativo para puntuar o gestionar un heat:
 * - Impide estrictamente que un usuario puntúe u opere un heat en el que compite como surfista
 * - `SUPER_ADMIN`
 * - `ORGANIZADOR` / `ADMIN_CLIENTE` / `JUEZ` del mismo tenant propietario
 * - Cualquier `JUEZ` incluido activamente en `evento_jurados` para ese campeonato
 */
export async function validarAccesoOperativoHeat(
  heatId: string,
  usuarioOpcional?: UsuarioSesion
) {
  const user =
    usuarioOpcional ??
    (await requireRol("JUEZ", "ORGANIZADOR", "ADMIN_CLIENTE", "SUPER_ADMIN"));
  await requireNotDemo(user);

  const compiteEnHeat = await usuarioParticipaEnHeat(user.id, heatId);
  if (compiteEnHeat) {
    throw new ErrorPermisos(
      "Conflicto deportivo: participas como surfista en este heat y no puedes ser tu propio juez.",
      403,
      "CONFLICTO_JUEZ_SURFISTA"
    );
  }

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

  if (user.rol === "SUPER_ADMIN") {
    return { user, heat, evento, rolEnEvento: "HEAD_JUDGE" as const };
  }

  const esMismoTenant = Boolean(user.clienteId && user.clienteId === evento.clienteId);
  const asignacionJurado =
    user.rol === "JUEZ" || !esMismoTenant
      ? await db.query.eventoJurados.findFirst({
          where: and(
            eq(eventoJurados.eventoId, evento.id),
            eq(eventoJurados.usuarioId, user.id),
            eq(eventoJurados.activo, true)
          ),
        })
      : null;

  if (!esMismoTenant && !asignacionJurado) {
    throw new ErrorPermisos(
      "No estás asignado como jurado habilitado para este campeonato.",
      403,
      "JURADO_NO_ASIGNADO"
    );
  }

  if (
    evento.cliente.estadoSuscripcion !== "ACTIVO" &&
    !asignacionJurado
  ) {
    throw new Error(
      "La licencia de la organización debe estar ACTIVA para operar heats."
    );
  }

  // Si es juez interno de tenant sin asignación explícita y el heat ya tiene otro juez asignado:
  if (
    user.rol === "JUEZ" &&
    !asignacionJurado &&
    heat.juezId &&
    heat.juezId !== user.id
  ) {
    throw new Error("Este heat está asignado a otro juez.");
  }

  return {
    user,
    heat,
    evento,
    rolEnEvento: asignacionJurado?.rolEnEvento ?? user.rol,
  };
}

/**
 * Registra o actualiza el puntaje de una ola, recalcula top-N y emite actualización instantánea SSE.
 */
export async function guardarOlaEnVivo(params: {
  usuario: UsuarioSesion;
  heatId: string;
  olaId?: string;
  heatSurfistaId: string;
  numero: number;
  puntaje: number;
  prioridad?: boolean;
  interferencia?: boolean;
  comentario?: string | null;
  ip?: string | null;
}) {
  const { user, heat, evento } = await validarAccesoOperativoHeat(
    params.heatId,
    params.usuario
  );

  if (heat.estado === "FINALIZADO" && user.rol === "JUEZ") {
    throw new Error(
      "El heat ya fue cerrado. Solicita reapertura al organizador o administrador para corregir puntajes."
    );
  }

  const val = ZodOlaSchema.safeParse({
    heatSurfistaId: params.heatSurfistaId,
    numero: params.numero,
    puntaje: params.puntaje,
    prioridad: Boolean(params.prioridad),
    interferencia: Boolean(params.interferencia),
    comentario: params.comentario ?? null,
  });
  if (!val.success) {
    throw new Error(formatearErroresZod(val.error).mensaje);
  }
  const d = val.data;

  if (d.puntaje > evento.escalaMaxima) {
    throw new Error(
      `El puntaje no puede superar la escala máxima del campeonato (${evento.escalaMaxima.toFixed(
        2
      )}).`
    );
  }

  const participante = await db.query.heatSurfistas.findFirst({
    where: and(
      eq(heatSurfistas.id, d.heatSurfistaId),
      eq(heatSurfistas.heatId, heat.id)
    ),
  });
  if (!participante) {
    throw new Error("El surfista seleccionado no pertenece a este heat.");
  }

  const olaExistente = params.olaId
    ? await db.query.olas.findFirst({ where: eq(olas.id, params.olaId) })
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
  await ServicioAuditoria.registrar({
    usuarioId: user.id,
    usuarioNombre: user.name ?? null,
    usuarioEmail: user.email ?? null,
    usuarioRol: user.rol,
    clienteId: evento.clienteId,
    accion: olaExistente ? "ACTUALIZAR_OLA_JUEZ" : "CARGAR_OLA_JUEZ",
    entidad: "olas",
    entidadId: guardada.id,
    datosAntes: olaExistente ?? null,
    datosDespues: guardada,
    motivo: `Captura de ola #${d.numero} (${d.puntaje.toFixed(2)}) en ${heat.nombre}`,
    ip: params.ip ?? null,
  });

  await notificarCambioEventoVivo(evento.id, "PUNTAJE_ACTUALIZADO", {
    heatId: heat.id,
    heatSurfistaId: d.heatSurfistaId,
    olaId: guardada.id,
  });

  revalidarRutasEnVivo(heat.id, evento.id, evento.slug);

  return {
    ola: guardada,
    eventoId: evento.id,
    heatId: heat.id,
    mensaje: `Ola #${d.numero} (${d.puntaje.toFixed(2)}) guardada en vivo.`,
  };
}

/**
 * Elimina una ola puntuada, recalcula top-N y emite actualización instantánea SSE.
 */
export async function eliminarOlaEnVivo(params: {
  usuario: UsuarioSesion;
  heatId: string;
  olaId: string;
  ip?: string | null;
}) {
  const { user, heat, evento } = await validarAccesoOperativoHeat(
    params.heatId,
    params.usuario
  );

  if (heat.estado === "FINALIZADO" && user.rol === "JUEZ") {
    throw new Error("No puedes eliminar olas de un heat ya cerrado.");
  }

  const antes = await db.query.olas.findFirst({ where: eq(olas.id, params.olaId) });
  if (!antes) {
    throw new Error("Ola no encontrada.");
  }

  await db.delete(olas).where(eq(olas.id, params.olaId));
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
  await ServicioAuditoria.registrar({
    usuarioId: user.id,
    usuarioNombre: user.name ?? null,
    usuarioEmail: user.email ?? null,
    usuarioRol: user.rol,
    clienteId: evento.clienteId,
    accion: "ELIMINAR_OLA_JUEZ",
    entidad: "olas",
    entidadId: params.olaId,
    datosAntes: antes,
    datosDespues: null,
    motivo: `Eliminación de ola #${antes.numero} desde mesa de juez`,
    ip: params.ip ?? null,
  });

  await notificarCambioEventoVivo(evento.id, "PUNTAJE_ACTUALIZADO", {
    heatId: heat.id,
    olaId: params.olaId,
    eliminada: true,
  });

  revalidarRutasEnVivo(heat.id, evento.id, evento.slug);
  return { mensaje: "Ola eliminada y puntajes recalculados." };
}

/**
 * Inicia un heat (`EN_CURSO`) y notifica inmediatamente por SSE.
 */
export async function iniciarHeatEnVivo(params: {
  usuario: UsuarioSesion;
  heatId: string;
  ip?: string | null;
}) {
  const { user, heat, evento } = await validarAccesoOperativoHeat(
    params.heatId,
    params.usuario
  );
  if (heat.estado === "FINALIZADO") {
    throw new Error("Este heat ya fue cerrado.");
  }

  const ahora = new Date().toISOString();
  const [despues] = await db
    .update(heats)
    .set({
      estado: "EN_CURSO",
      inicioRealAt: heat.inicioRealAt ?? ahora,
      updatedAt: ahora,
    })
    .where(eq(heats.id, heat.id))
    .returning();

  await db
    .update(eventosCategorias)
    .set({ estado: "EN_CURSO" })
    .where(eq(eventosCategorias.id, heat.eventoCategoriaId));

  await invalidarPdfs(evento.id);
  await ServicioAuditoria.registrar({
    usuarioId: user.id,
    usuarioNombre: user.name ?? null,
    usuarioEmail: user.email ?? null,
    usuarioRol: user.rol,
    clienteId: evento.clienteId,
    accion: "INICIAR_HEAT_JUEZ",
    entidad: "heats",
    entidadId: heat.id,
    datosAntes: heat,
    datosDespues: despues,
    motivo: "Inicio de heat EN VIVO",
    ip: params.ip ?? null,
  });

  await notificarCambioEventoVivo(evento.id, "HEAT_ESTADO", {
    heatId: heat.id,
    estado: "EN_CURSO",
  });

  revalidarRutasEnVivo(heat.id, evento.id, evento.slug);
  return { mensaje: "Heat iniciado EN VIVO." };
}

/**
 * Cierra un heat (`FINALIZADO`), avanza clasificados y notifica inmediatamente por SSE.
 */
export async function cerrarHeatEnVivo(params: {
  usuario: UsuarioSesion;
  heatId: string;
  ip?: string | null;
}) {
  const { user, heat, evento } = await validarAccesoOperativoHeat(
    params.heatId,
    params.usuario
  );

  const resumen = await avanzarClasificadosHeat(heat.id);
  await invalidarPdfs(evento.id);

  const despues = await db.query.heats.findFirst({
    where: eq(heats.id, heat.id),
  });

  await ServicioAuditoria.registrar({
    usuarioId: user.id,
    usuarioNombre: user.name ?? null,
    usuarioEmail: user.email ?? null,
    usuarioRol: user.rol,
    clienteId: evento.clienteId,
    accion: "CERRAR_HEAT_JUEZ",
    entidad: "heats",
    entidadId: heat.id,
    datosAntes: heat,
    datosDespues: { heat: despues, resumen },
    motivo: resumen.esFinal
      ? "Cierre de Final y consolidación de podio"
      : "Cierre de heat y avance en cuadro",
    ip: params.ip ?? null,
  });

  await notificarCambioEventoVivo(evento.id, "HEAT_ESTADO", {
    heatId: heat.id,
    estado: "FINALIZADO",
  });

  revalidarRutasEnVivo(heat.id, evento.id, evento.slug);
  return {
    mensaje: resumen.esFinal
      ? "Heat Final cerrado y podio consolidado."
      : "Heat cerrado y clasificados avanzados al cuadro de progresión.",
  };
}
