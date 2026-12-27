import { EventEmitter } from "node:events";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { eventos } from "@/db/schema";

export type TipoCambioEventoVivo =
  | "PUNTAJE_ACTUALIZADO"
  | "HEAT_ESTADO"
  | "TRANSMISION_ACTUALIZADA"
  | "JURADO_EVENTO_ACTUALIZADO"
  | "EVENTO_ACTUALIZADO";

export type TipoCambioJurados =
  | "NUEVO_JUEZ_REGISTRADO"
  | "JURADO_ACTUALIZADO"
  | "JURADO_ELIMINADO"
  | "ASIGNACION_EVENTO";

export interface MensajeEventoVivo {
  eventoId: string;
  tipo: TipoCambioEventoVivo;
  timestamp: string;
  detalle?: Record<string, unknown>;
}

export interface MensajeJuradosGlobal {
  tipo: TipoCambioJurados;
  timestamp: string;
  usuarioId?: string;
  eventoId?: string;
}

const BUS_GLOBAL_KEY = "__puertosurfRealtimeBus";

function obtenerBus(): EventEmitter {
  const g = globalThis as Record<string, unknown>;
  if (!(g[BUS_GLOBAL_KEY] instanceof EventEmitter)) {
    const emisor = new EventEmitter();
    emisor.setMaxListeners(200);
    g[BUS_GLOBAL_KEY] = emisor;
  }
  return g[BUS_GLOBAL_KEY] as EventEmitter;
}

/**
 * Incrementa la versión en tiempo real del evento en BD y notifica en <5 ms
 * a todos los clientes SSE conectados en la instancia actual.
 */
export async function notificarCambioEventoVivo(
  eventoId: string,
  tipo: TipoCambioEventoVivo,
  detalle?: Record<string, unknown>
): Promise<void> {
  const ahora = new Date().toISOString();
  try {
    await db
      .update(eventos)
      .set({
        liveVersion: sql`${eventos.liveVersion} + 1`,
        updatedAt: ahora,
      })
      .where(eq(eventos.id, eventoId));
  } catch {
    // Mantiene la emisión en memoria incluso si el bump auxiliar falla
  }

  const mensaje: MensajeEventoVivo = {
    eventoId,
    tipo,
    timestamp: ahora,
    detalle,
  };
  obtenerBus().emit(`evento:${eventoId}`, mensaje);
}

/**
 * Emite una notificación instantánea para creadores de eventos y directorio de jurados
 * cuando se registra un nuevo juez, edita su ficha o cambia una asignación.
 */
export function notificarCambioJurados(
  tipo: TipoCambioJurados,
  datos?: { usuarioId?: string; eventoId?: string }
): void {
  const mensaje: MensajeJuradosGlobal = {
    tipo,
    timestamp: new Date().toISOString(),
    usuarioId: datos?.usuarioId,
    eventoId: datos?.eventoId,
  };
  obtenerBus().emit("jurados:global", mensaje);
  if (datos?.eventoId) {
    obtenerBus().emit(`evento:${datos.eventoId}`, {
      eventoId: datos.eventoId,
      tipo: "JURADO_EVENTO_ACTUALIZADO",
      timestamp: mensaje.timestamp,
      detalle: datos,
    } satisfies MensajeEventoVivo);
  }
}

/**
 * Suscribe un callback a las actualizaciones instantáneas de un campeonato.
 */
export function suscribirEventoVivo(
  eventoId: string,
  listener: (msg: MensajeEventoVivo) => void
): () => void {
  const bus = obtenerBus();
  const canal = `evento:${eventoId}`;
  bus.on(canal, listener);
  return () => {
    bus.off(canal, listener);
  };
}

/**
 * Suscribe un callback al flujo global de altas y actualizaciones de jurados.
 */
export function suscribirJuradosGlobal(
  listener: (msg: MensajeJuradosGlobal) => void
): () => void {
  const bus = obtenerBus();
  bus.on("jurados:global", listener);
  return () => {
    bus.off("jurados:global", listener);
  };
}
