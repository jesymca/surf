import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { clientes } from "@/db/schema";
import { ServicioAuditoria } from "@/lib/services/ServicioAuditoria";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function tokenBearerValido(authHeader: string | null, secreto: string): boolean {
  if (!authHeader) return false;
  const esperado = `Bearer ${secreto}`;
  const a = Buffer.from(authHeader, "utf8");
  const b = Buffer.from(esperado, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Tarea programada diaria protegida por `CRON_SECRET`.
 * Marca como `VENCIDO` todas las suscripciones `ACTIVO` cuya fecha `suscripcionFinAt` ya expiró.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return NextResponse.json(
      { ok: false, error: "CRON_SECRET no está configurado en el servidor." },
      { status: 500 }
    );
  }

  const authHeader = req.headers.get("authorization");
  if (!tokenBearerValido(authHeader, cronSecret)) {
    return NextResponse.json(
      { ok: false, error: "No autorizado." },
      { status: 401 }
    );
  }

  const ahora = new Date();
  const ahoraMs = ahora.getTime();
  const ahoraIso = ahora.toISOString();

  const clientesActivos = await db.query.clientes.findMany({
    where: and(
      eq(clientes.estadoSuscripcion, "ACTIVO"),
      eq(clientes.esDemo, false),
      isNotNull(clientes.suscripcionFinAt),
      isNull(clientes.deletedAt)
    ),
  });

  const expirados = clientesActivos.filter((c) => {
    if (!c.suscripcionFinAt) return false;
    const finMs = new Date(c.suscripcionFinAt).getTime();
    return Number.isFinite(finMs) && finMs <= ahoraMs;
  });

  if (expirados.length > 0) {
    const ids = expirados.map((c) => c.id);

    await db
      .update(clientes)
      .set({
        estadoSuscripcion: "VENCIDO",
        updatedAt: ahoraIso,
      })
      .where(inArray(clientes.id, ids));

    await Promise.all(
      expirados.map((clienteAntes) =>
        ServicioAuditoria.registrar({
          usuarioId: "sistema-cron",
          usuarioNombre: "Cron Diario",
          usuarioRol: "SISTEMA",
          clienteId: clienteAntes.id,
          accion: "VENCER_SUSCRIPCION_AUTOMATICA",
          entidad: "clientes",
          entidadId: clienteAntes.id,
          datosAntes: {
            estadoSuscripcion: clienteAntes.estadoSuscripcion,
            suscripcionFinAt: clienteAntes.suscripcionFinAt,
          },
          datosDespues: {
            estadoSuscripcion: "VENCIDO",
            suscripcionFinAt: clienteAntes.suscripcionFinAt,
          },
          motivo: "Vencimiento automático diario por fin de vigencia de temporada",
        })
      )
    );
  }

  return NextResponse.json(
    {
      ok: true,
      revisados: clientesActivos.length,
      vencidos: expirados.length,
      clientesActualizados: expirados.map((c) => c.id),
      timestamp: ahoraIso,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    }
  );
}
