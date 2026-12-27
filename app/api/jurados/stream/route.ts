import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/permissions";
import {
  listarJuradosParaSelector,
  obtenerHuellaCambioJurados,
} from "@/lib/queries/jurados";
import { suscribirJuradosGlobal } from "@/lib/realtime/bus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INTERVALO_HUELLA_MS = 600;
const INTERVALO_HEARTBEAT_MS = 15000;

/**
 * Stream SSE en tiempo real para que los creadores de campeonatos vean al instante
 * cuando un nuevo jurado se registra o actualiza su ficha.
 */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (
    !user ||
    !["ADMIN_CLIENTE", "ORGANIZADOR", "SUPER_ADMIN"].includes(user.rol)
  ) {
    return NextResponse.json(
      { ok: false, error: "No autorizado." },
      { status: 403 }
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
      let desuscribirBus: (() => void) | null = null;

      const limpiar = () => {
        if (cerrado) return;
        cerrado = true;
        if (timerFallback) clearInterval(timerFallback);
        if (timerHeartbeat) clearInterval(timerHeartbeat);
        if (desuscribirBus) desuscribirBus();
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

      const enviarEstado = async (
        tipo: "init" | "update",
        forzar = false
      ) => {
        if (cerrado || consultando) return;
        consultando = true;
        try {
          const huella = await obtenerHuellaCambioJurados();
          if (!forzar && huella === ultimaHuella) {
            return;
          }
          ultimaHuella = huella;
          const jurados = await listarJuradosParaSelector();
          enviarRaw(
            `data: ${JSON.stringify({
              type: tipo,
              timestamp: new Date().toISOString(),
              jurados,
            })}\n\n`
          );
        } catch {
          // Resiliencia ante errores transitorios
        } finally {
          consultando = false;
        }
      };

      enviarRaw("retry: 300\n\n");
      void enviarEstado("init", true);

      desuscribirBus = suscribirJuradosGlobal(() => {
        void enviarEstado("update", true);
      });

      timerFallback = setInterval(() => {
        void enviarEstado("update", false);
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
