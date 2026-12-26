import { NextRequest, NextResponse } from "next/server";
import { verificarAccesoEvento } from "@/lib/queries/eventos";
import { getHeatEnVivo, getPodioActual } from "@/lib/queries/podio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INTERVALO_ACTUALIZACION_MS = 3000;
const INTERVALO_HEARTBEAT_MS = 15000;

/**
 * Transmisión SSE en tiempo real del podio por categoría y el heat en vivo (`EN_CURSO`).
 * Emite estado inicial, actualizaciones cada 3 segundos y heartbeat periódico.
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
      let timerActualizacion: ReturnType<typeof setInterval> | null = null;
      let timerHeartbeat: ReturnType<typeof setInterval> | null = null;

      const limpiar = () => {
        if (cerrado) return;
        cerrado = true;
        if (timerActualizacion) {
          clearInterval(timerActualizacion);
          timerActualizacion = null;
        }
        if (timerHeartbeat) {
          clearInterval(timerHeartbeat);
          timerHeartbeat = null;
        }
        try {
          controller.close();
        } catch {
          // El flujo ya fue cerrado por el cliente
        }
      };

      cerrarStream = limpiar;
      req.signal.addEventListener("abort", limpiar, { once: true });

      const enviarEvento = (datos: unknown) => {
        if (cerrado) return;
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(datos)}\n\n`)
          );
        } catch {
          limpiar();
        }
      };

      const enviarHeartbeat = () => {
        if (cerrado) return;
        try {
          controller.enqueue(encoder.encode(": ping\n\n"));
        } catch {
          limpiar();
        }
      };

      const consultarYEnviar = async (tipo: "init" | "update") => {
        if (cerrado || consultando) return;
        consultando = true;
        try {
          const [podio, heatEnVivo] = await Promise.all([
            getPodioActual(eventoId),
            getHeatEnVivo(eventoId),
          ]);
          enviarEvento({
            type: tipo,
            eventoId,
            timestamp: new Date().toISOString(),
            podio,
            heatEnVivo,
          });
        } catch {
          // Evita interrumpir el stream ante un fallo transitorio de consulta
        } finally {
          consultando = false;
        }
      };

      void consultarYEnviar("init");

      timerActualizacion = setInterval(() => {
        void consultarYEnviar("update");
      }, INTERVALO_ACTUALIZACION_MS);

      timerHeartbeat = setInterval(() => {
        enviarHeartbeat();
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
