import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/permissions";
import { obtenerContextoJuradoEvento } from "@/lib/queries/jurados";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * API automática del evento para jurados: valida inclusión del juez en tiempo real
 * y expone los heats y surfistas listos para puntuar.
 */
export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const user = await getCurrentUser();

  const contexto = await obtenerContextoJuradoEvento(
    id,
    user ? { id: user.id, rol: user.rol, clienteId: user.clienteId } : null
  );

  if (!contexto) {
    return NextResponse.json(
      { ok: false, error: "Campeonato no encontrado." },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      autenticado: Boolean(user),
      timestamp: new Date().toISOString(),
      ...contexto,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
