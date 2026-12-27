"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { eventosCategorias, heats, progresionNodos } from "@/db/schema";
import { notificarCambioEventoVivo } from "@/lib/realtime/bus";
import { invalidarPdfs } from "@/lib/pdf/render";
import {
  cerrarHeatEnVivo,
  eliminarOlaEnVivo,
  guardarOlaEnVivo,
  iniciarHeatEnVivo,
  validarAccesoOperativoHeat,
} from "@/lib/services/ServicioPuntuacionVivo";
import { consolidarPodioCategoria } from "@/lib/surf/podio";
import { recalcularPuntajesHeat } from "@/lib/surf/puntajes";
import {
  auditarAccionPanel,
  manejarErrorAccion,
  obtenerIpSolicitud,
  type ResultadoAccion,
} from "../../../_lib/accion-helpers";

/**
 * Registra o actualiza el puntaje de una ola y recalcula automáticamente
 * las mejores N olas (`contabiliza`), lugares, podio y stream SSE en vivo.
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
    const [, ip] = await Promise.all([
      Promise.resolve(),
      obtenerIpSolicitud(),
    ]);
    const { user } = await validarAccesoOperativoHeat(entrada.heatId);
    const res = await guardarOlaEnVivo({
      usuario: user,
      heatId: entrada.heatId,
      olaId: entrada.olaId,
      heatSurfistaId: entrada.heatSurfistaId,
      numero: entrada.numero,
      puntaje: entrada.puntaje,
      prioridad: entrada.prioridad,
      interferencia: entrada.interferencia,
      comentario: entrada.comentario,
      ip,
    });
    return { ok: true, mensaje: res.mensaje };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo guardar la ola.");
  }
}

/**
 * Elimina una ola registrada, recalcula el top-N del heat y emite SSE en vivo.
 */
export async function eliminarOlaJuezAction(
  heatId: string,
  olaId: string
): Promise<ResultadoAccion> {
  try {
    const ip = await obtenerIpSolicitud();
    const { user } = await validarAccesoOperativoHeat(heatId);
    const res = await eliminarOlaEnVivo({
      usuario: user,
      heatId,
      olaId,
      ip,
    });
    return { ok: true, mensaje: res.mensaje };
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
    const { user, heat, evento } = await validarAccesoOperativoHeat(heatId);
    const resultados = await recalcularPuntajesHeat(heatId);

    const nodoFinal = await db.query.progresionNodos.findFirst({
      where: (t, ops) =>
        ops.and(
          ops.eq(t.eventoCategoriaId, heat.eventoCategoriaId),
          ops.eq(t.heatId, heat.id),
          ops.eq(t.esFinal, true)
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

    await notificarCambioEventoVivo(evento.id, "PUNTAJE_ACTUALIZADO", {
      heatId,
    });
    revalidatePath(`/panel/juez/heats/${heatId}`);
    revalidatePath(`/${evento.slug}`);
    void eventosCategorias;
    void heats;
    void progresionNodos;
    void eq;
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
    const ip = await obtenerIpSolicitud();
    const { user } = await validarAccesoOperativoHeat(heatId);
    const res = await iniciarHeatEnVivo({ usuario: user, heatId, ip });
    return { ok: true, mensaje: res.mensaje };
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
    const ip = await obtenerIpSolicitud();
    const { user } = await validarAccesoOperativoHeat(heatId);
    const res = await cerrarHeatEnVivo({ usuario: user, heatId, ip });
    return { ok: true, mensaje: res.mensaje };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo cerrar el heat.");
  }
}
