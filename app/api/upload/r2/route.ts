import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, requireNotDemo } from "@/lib/permissions";
import { ServicioR2 } from "@/lib/services/ServicioR2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Endpoint autenticado para subir flyers de campeonatos o fotos de jurados a Cloudflare R2.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Debes iniciar sesión para subir imágenes." },
        { status: 401 }
      );
    }

    await requireNotDemo(user);

    const formData = await req.formData();
    const archivo = formData.get("archivo");
    const tipoRaw = String(formData.get("tipo") ?? "flyer").trim().toLowerCase();
    const scopeIdRaw = String(formData.get("scopeId") ?? "").trim();

    if (!(archivo instanceof File)) {
      return NextResponse.json(
        { ok: false, error: "Adjunta un archivo de imagen válido." },
        { status: 400 }
      );
    }

    if (tipoRaw !== "flyer" && tipoRaw !== "jurado" && tipoRaw !== "surfista") {
      return NextResponse.json(
        {
          ok: false,
          error: "Tipo de destino R2 inválido (usa flyer, jurado o surfista).",
        },
        { status: 400 }
      );
    }

    if (tipoRaw === "flyer") {
      if (!["ADMIN_CLIENTE", "ORGANIZADOR", "SUPER_ADMIN"].includes(user.rol)) {
        return NextResponse.json(
          {
            ok: false,
            error: "No tienes permisos para subir flyers de campeonatos.",
          },
          { status: 403 }
        );
      }
    }

    const buffer = Buffer.from(await archivo.arrayBuffer());
    const categoria =
      tipoRaw === "flyer"
        ? "flyers"
        : tipoRaw === "surfista"
          ? "surfistas"
          : "jurados";
    const carpetaId =
      tipoRaw === "flyer"
        ? scopeIdRaw || user.clienteId || "global"
        : user.rol === "SUPER_ADMIN" && scopeIdRaw
          ? scopeIdRaw
          : user.clienteId && tipoRaw === "surfista" && scopeIdRaw
            ? scopeIdRaw
            : user.id;

    const resultado = await ServicioR2.subirImagen({
      buffer,
      categoria,
      carpetaId,
      prefijoArchivo:
        tipoRaw === "flyer"
          ? "flyer"
          : tipoRaw === "surfista"
            ? "foto-surfista"
            : "foto-juez",
    });

    return NextResponse.json(
      {
        ok: true,
        url: resultado.url,
        key: resultado.key,
        mimeType: resultado.mimeType,
        bytes: resultado.bytes,
      },
      { status: 200 }
    );
  } catch (error) {
    const mensaje =
      error instanceof Error
        ? error.message
        : "No se pudo subir la imagen al almacenamiento en la nube.";
    return NextResponse.json({ ok: false, error: mensaje }, { status: 400 });
  }
}
