import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/permissions";
import { obtenerHuellaCambioJurados } from "@/lib/queries/jurados";
import { suscribirJuradosGlobal } from "@/lib/realtime/bus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INTERVALO_HUELLA_MS = 800;
const INTERVALO_HEARTBEAT_MS = 15000;

/**
 * Stream SSE para notificar en tiempo real al jurado cuando es incluido o removido de un campeonato.
 */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "No autenticado." },
      { status: 401 }
    );
  }

  let limpiarRef: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      let cerrado = false;
      let consultando = false;
      let ultimaHuella = "";
      let timerFallback: ReturnType<typeof setInterval> | null = null;
      let timerHeartbeat: ReturnType<typeof setInterval> | null = null;
      let desuscribir: (() => void) | null = null;

      const limpiar = () => {
        if (cerrado) return;
        cerrado = true;
        if (timerFallback) clearInterval(timerFallback);
        if (timerHeartbeat) clearInterval(timerHeartbeat);
        if (desuscribir) desuscribir();
        try {
          controller.close();
        } catch {
          // Stream ya cerrado
        }
      };

      limpiarRef = limpiar;
      req.signal.addEventListener("abort", limpiar, { once: true });

      const enviarRaw = (texto: string) => {
        if (cerrado) return;
        try {
          controller.enqueue(encoder.encode(texto));
        } catch {
          limpiar();
        }
      };

      const verificar = async (forzar = false) => {
        if (cerrado || consultando) return;
        consultando = true;
        try {
          const huella = await obtenerHuellaCambioJurados();
          if (ultimaHuella === "") {
            ultimaHuella = huella;
            return;
          }
          if (!forzar && huella === ultimaHuella) return;
          ultimaHuella = huella;
          enviarRaw(
            `data: ${JSON.stringify({
              type: "update",
              timestamp: new Date().toISOString(),
            })}\n\n`
          );
        } catch {
          // Ignorar fallo transitorio
        } finally {
          consultando = false;
        }
      };

      enviarRaw("retry: 300\n\n");
      void verificar(false);

      desuscribir = suscribirJuradosGlobal((msg) => {
        if (!msg.usuarioId || msg.usuarioId === user.id) {
          void verificar(true);
        }
      });

      timerFallback = setInterval(() => {
        void verificar(false);
      }, INTERVALO_HUELLA_MS);

      timerHeartbeat = setInterval(() => {
        enviarRaw(": ping\n\n");
      }, INTERVALO_HEARTBEAT_MS);
    },
    cancel() {
      limpiarRef?.();
    },
  });

  return new NextResponse(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
