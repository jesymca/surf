import { NextRequest, NextResponse } from "next/server";
import { getEstadoEventoVivo } from "@/lib/queries/podio";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Instantánea JSON en tiempo real de un campeonato para pantallas públicas y APIs externas.
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const estado = await getEstadoEventoVivo(id);
  if (!estado) {
    return NextResponse.json(
      { ok: false, error: "Campeonato no disponible o acceso restringido." },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      timestamp: new Date().toISOString(),
      ...estado,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
