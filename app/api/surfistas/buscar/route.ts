import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/permissions";
import { buscarSurfistasGlobalesParaSeleccion } from "@/lib/queries/surfistas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Búsqueda global en tiempo real de todos los surfistas registrados en el sistema
 * (nombre, apellido, cédula V-/E-, pasaporte o procedencia) para selección por
 * cualquier federación, organizador o administrador.
 */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (
    !user ||
    !["ADMIN_CLIENTE", "ORGANIZADOR", "SUPER_ADMIN"].includes(user.rol)
  ) {
    return NextResponse.json(
      { ok: false, error: "Acceso autorizado solo para federaciones u organizadores." },
      { status: user ? 403 : 401 }
    );
  }

  const q = req.nextUrl.searchParams.get("q") ?? "";
  const limite = Number(req.nextUrl.searchParams.get("limite") ?? "40");
  const surfistas = await buscarSurfistasGlobalesParaSeleccion(
    q,
    Number.isFinite(limite) ? limite : 40
  );

  return NextResponse.json(
    { ok: true, surfistas },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
