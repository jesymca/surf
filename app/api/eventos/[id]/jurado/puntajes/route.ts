import { and, eq, isNull, sql } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db/client";
import { eventos, heats } from "@/db/schema";
import {
  ErrorPermisos,
  getCurrentUser,
  requireNotDemo,
} from "@/lib/permissions";
import { obtenerContextoJuradoEvento } from "@/lib/queries/jurados";
import {
  cerrarHeatEnVivo,
  eliminarOlaEnVivo,
  guardarOlaEnVivo,
  iniciarHeatEnVivo,
} from "@/lib/services/ServicioPuntuacionVivo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Endpoint REST automático de captura en vivo para jueces asignados a un evento.
 * Cada operación actualiza puntajes, recalcula top-N y emite al instante por SSE a `/[evento]`.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Debes iniciar sesión con tu cuenta de juez." },
        { status: 401 }
      );
    }

    await requireNotDemo(user);

    const { id } = await context.params;
    const eventoRow = await db.query.eventos.findFirst({
      where: and(
        isNull(eventos.deletedAt),
        sql`(${eventos.id} = ${id} OR ${eventos.slug} = ${id})`
      ),
      columns: { id: true, slug: true },
    });
    if (!eventoRow) {
      return NextResponse.json(
        { ok: false, error: "Campeonato no encontrado." },
        { status: 404 }
      );
    }

    const body = (await req.json()) as Record<string, unknown>;
    const accion = String(body.accion ?? "GUARDAR_OLA").toUpperCase();
    const heatId = String(body.heatId ?? "").trim();

    if (!heatId) {
      return NextResponse.json(
        { ok: false, error: "Debes indicar el identificador del heat." },
        { status: 400 }
      );
    }

    const heatCheck = await db.query.heats.findFirst({
      where: eq(heats.id, heatId),
      with: { eventoCategoria: { columns: { eventoId: true } } },
    });
    if (!heatCheck || heatCheck.eventoCategoria.eventoId !== eventoRow.id) {
      return NextResponse.json(
        { ok: false, error: "El heat no pertenece a este campeonato." },
        { status: 404 }
      );
    }

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      null;

    let mensaje = "Operación ejecutada.";

    if (accion === "GUARDAR_OLA") {
      const res = await guardarOlaEnVivo({
        usuario: user,
        heatId,
        olaId: typeof body.olaId === "string" ? body.olaId : undefined,
        heatSurfistaId: String(body.heatSurfistaId ?? ""),
        numero: Number(body.numero),
        puntaje: Number(body.puntaje),
        prioridad: Boolean(body.prioridad),
        interferencia: Boolean(body.interferencia),
        comentario:
          typeof body.comentario === "string" ? body.comentario : null,
        ip,
      });
      mensaje = res.mensaje;
    } else if (accion === "ELIMINAR_OLA") {
      const res = await eliminarOlaEnVivo({
        usuario: user,
        heatId,
        olaId: String(body.olaId ?? ""),
        ip,
      });
      mensaje = res.mensaje;
    } else if (accion === "INICIAR_HEAT") {
      const res = await iniciarHeatEnVivo({ usuario: user, heatId, ip });
      mensaje = res.mensaje;
    } else if (accion === "CERRAR_HEAT") {
      const res = await cerrarHeatEnVivo({ usuario: user, heatId, ip });
      mensaje = res.mensaje;
    } else {
      return NextResponse.json(
        { ok: false, error: "Acción de puntuación no soportada." },
        { status: 400 }
      );
    }

    const contexto = await obtenerContextoJuradoEvento(eventoRow.id, {
      id: user.id,
      rol: user.rol,
      clienteId: user.clienteId,
    });

    return NextResponse.json(
      {
        ok: true,
        mensaje,
        contexto,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error instanceof ErrorPermisos) {
      return NextResponse.json(
        { ok: false, error: error.message, codigo: error.codigo },
        { status: error.status }
      );
    }
    const mensaje =
      error instanceof Error
        ? error.message
        : "No se pudo procesar la puntuación en vivo.";
    const status = mensaje.includes("asignado") ? 403 : 400;
    return NextResponse.json({ ok: false, error: mensaje }, { status });
  }
}
