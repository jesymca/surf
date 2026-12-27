import { NextRequest, NextResponse } from "next/server";
import { buscarCatalogoCampeonatos } from "@/lib/queries/surfistas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Autocompletado en tiempo real de campeonatos compartidos en MAYÚSCULAS
 * (nutrido automáticamente por los surfistas y eventos oficiales).
 */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q") ?? "";
  const limite = Number(req.nextUrl.searchParams.get("limite") ?? "30");
  const campeonatos = await buscarCatalogoCampeonatos(
    q,
    Number.isFinite(limite) ? limite : 30
  );

  return NextResponse.json(
    { ok: true, campeonatos },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
