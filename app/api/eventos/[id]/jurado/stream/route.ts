import { and, isNull, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/client";
import { eventos } from "@/db/schema";
import { getCurrentUser } from "@/lib/permissions";
import {
  obtenerContextoJuradoEvento,
  obtenerHuellaCambioJurados,
} from "@/lib/queries/jurados";
import { obtenerHuellaVivoEvento } from "@/lib/queries/podio";
import {
  suscribirEventoVivo,
  suscribirJuradosGlobal,
} from "@/lib/realtime/bus";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const INTERVALO_HUELLA_MS = 500;
const INTERVALO_HEARTBEAT_MS = 15000;

/**
 * Stream SSE en tiempo real para que el jurado conectado en `/jurado/[evento]`
 * detecte al instante cuando es incluido en el evento y vea los puntajes sin lag.
 */
export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getCurrentUser();

  const eventoRow = await db.query.eventos.findFirst({
    where: and(
      isNull(eventos.deletedAt),
      sql`(${eventos.id} = ${id} OR ${eventos.slug} = ${id})`
    ),
    columns: { id: true, soloDemo: true },
  });

  if (!eventoRow || eventoRow.soloDemo) {
    return NextResponse.json(
      { ok: false, error: "Campeonato no encontrado." },
      { status: 404 }
    );
  }

  const eventoId = eventoRow.id;
  let cerrarStream: (() => void) | null = null;

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      let cerrado = false;
      let consultando = false;
      let pendienteReenvio = false;
      let ultimaHuella = "";
      let timerFallback: ReturnType<typeof setInterval> | null = null;
      let timerHeartbeat: ReturnType<typeof setInterval> | null = null;
      let desuscribirEvento: (() => void) | null = null;
      let desuscribirJurados: (() => void) | null = null;

      const limpiar = () => {
        if (cerrado) return;
        cerrado = true;
        if (timerFallback) clearInterval(timerFallback);
        if (timerHeartbeat) clearInterval(timerHeartbeat);
        if (desuscribirEvento) desuscribirEvento();
        if (desuscribirJurados) desuscribirJurados();
        try {
          controller.close();
        } catch {
          // Stream ya cerrado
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

      const enviarEstado = async (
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
          const [hEvento, hJurados] = await Promise.all([
            obtenerHuellaVivoEvento(eventoId),
            obtenerHuellaCambioJurados(),
          ]);
          const huellaActual = `${hEvento}::${hJurados}`;
          if (!forzar && huellaActual === ultimaHuella) {
            return;
          }
          ultimaHuella = huellaActual;

          const contexto = await obtenerContextoJuradoEvento(
            eventoId,
            user
              ? { id: user.id, rol: user.rol, clienteId: user.clienteId }
              : null
          );
          if (!contexto) return;

          enviarRaw(
            `data: ${JSON.stringify({
              type: tipo,
              timestamp: new Date().toISOString(),
              ...contexto,
            })}\n\n`
          );
        } catch {
          // Ignorar error transitorio
        } finally {
          consultando = false;
          if (pendienteReenvio && !cerrado) {
            pendienteReenvio = false;
            void enviarEstado("update", true);
          }
        }
      };

      enviarRaw("retry: 300\n\n");
      void enviarEstado("init", true);

      desuscribirEvento = suscribirEventoVivo(eventoId, () => {
        void enviarEstado("update", true);
      });
      desuscribirJurados = suscribirJuradosGlobal((msg) => {
        if (!msg.eventoId || msg.eventoId === eventoId) {
          void enviarEstado("update", true);
        }
      });

      timerFallback = setInterval(() => {
        void enviarEstado("update", false);
      }, INTERVALO_HUELLA_MS);

      timerHeartbeat = setInterval(() => {
        enviarRaw(": ping\n\n");
      }, INTERVALO_HEARTBEAT_MS);
    },
    cancel() {
      cerrarStream?.();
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
