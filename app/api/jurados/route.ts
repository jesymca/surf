import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/permissions";
import { listarJuradosParaSelector } from "@/lib/queries/jurados";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Devuelve el catálogo actualizado de jurados registrados para el selector de eventos.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (
    !user ||
    !["ADMIN_CLIENTE", "ORGANIZADOR", "SUPER_ADMIN"].includes(user.rol)
  ) {
    return NextResponse.json(
      { ok: false, error: "Acceso autorizado solo para creadores y administradores." },
      { status: 403 }
    );
  }

  const jurados = await listarJuradosParaSelector();
  return NextResponse.json(
    { ok: true, jurados },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
