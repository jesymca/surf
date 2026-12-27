import { NextRequest, NextResponse } from "next/server";
import { verificarAccesoEvento } from "@/lib/queries/eventos";
import {
  getEstadoEventoVivo,
  obtenerHuellaVivoEvento,
} from "@/lib/queries/podio";
import { suscribirEventoVivo } from "@/lib/realtime/bus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INTERVALO_HUELLA_MS = 500;
const INTERVALO_HEARTBEAT_MS = 15000;

/**
 * Transmisión SSE en tiempo real sin lag perceptible (`/api/eventos/[id]/podio/stream`):
 * escucha eventos instantáneos en memoria (`~0 ms`) y verifica huella de versión cada 500 ms.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const evento = await verificarAccesoEvento(id);

  if (!evento) {
    return NextResponse.json(
      { ok: false, error: "Campeonato no encontrado o acceso no autorizado." },
      { status: 404 }
    );
  }

  const eventoId = evento.id;
  let cerrarStream: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      let cerrado = false;
      let consultando = false;
      let pendienteReenvio = false;
      let ultimaHuella = "";
      let timerActualizacion: ReturnType<typeof setInterval> | null = null;
      let timerHeartbeat: ReturnType<typeof setInterval> | null = null;
      let desuscribirBus: (() => void) | null = null;

      const limpiar = () => {
        if (cerrado) return;
        cerrado = true;
        if (timerActualizacion) clearInterval(timerActualizacion);
        if (timerHeartbeat) clearInterval(timerHeartbeat);
        if (desuscribirBus) desuscribirBus();
        try {
          controller.close();
        } catch {
          // El flujo ya fue cerrado por el cliente
        }
      };

      cerrarStream = limpiar;
      req.signal.addEventListener("abort", limpiar, { once: true });

      const enviarRaw = (texto: string) => {
        if (cerrado) return;
        try {
          controller.enqueue(encoder.encode(texto));
        } catch {
          limpiar();
        }
      };

      const consultarYEnviar = async (
        tipo: "init" | "update",
        forzar = false
      ) => {
        if (cerrado) return;
        if (consultando) {
          if (forzar) pendienteReenvio = true;
          return;
        }
        consultando = true;
        try {
          const huella = await obtenerHuellaVivoEvento(eventoId);
          if (!forzar && huella === ultimaHuella) {
            return;
          }
          ultimaHuella = huella;

          const estadoVivo = await getEstadoEventoVivo(eventoId);
          if (!estadoVivo) return;

          enviarRaw(
            `data: ${JSON.stringify({
              type: tipo,
              eventoId,
              timestamp: new Date().toISOString(),
              evento: estadoVivo.evento,
              transmisiones: estadoVivo.transmisiones,
              jurados: estadoVivo.jurados,
              podio: estadoVivo.podio,
              heatEnVivo: estadoVivo.heatEnVivo,
              heatsTablero: estadoVivo.heatsTablero,
            })}\n\n`
          );
        } catch {
          // Evita interrumpir el stream ante un fallo transitorio de consulta
        } finally {
          consultando = false;
          if (pendienteReenvio && !cerrado) {
            pendienteReenvio = false;
            void consultarYEnviar("update", true);
          }
        }
      };

      enviarRaw("retry: 300\n\n");
      void consultarYEnviar("init", true);

      desuscribirBus = suscribirEventoVivo(eventoId, () => {
        void consultarYEnviar("update", true);
      });

      timerActualizacion = setInterval(() => {
        void consultarYEnviar("update", false);
      }, INTERVALO_HUELLA_MS);

      timerHeartbeat = setInterval(() => {
        enviarRaw(": ping\n\n");
      }, INTERVALO_HEARTBEAT_MS);
    },
    cancel() {
      cerrarStream?.();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
