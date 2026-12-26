import { NextResponse } from "next/server";
import { db } from "@/db/client";
import { disciplinas } from "@/db/schema";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Verificación básica de salud del servicio y conectividad de base de datos.
 */
export async function GET() {
  try {
    await db
      .select({ id: disciplinas.id })
      .from(disciplinas)
      .limit(1)
      .all();

    return NextResponse.json(
      {
        ok: true,
        servicio: "SISTEMAS JH — Puerto Surf",
        baseDatos: "conectada",
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        servicio: "SISTEMAS JH — Puerto Surf",
        baseDatos: "error",
        error: "No fue posible verificar la conectividad con la base de datos.",
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
