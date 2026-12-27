import { and, eq, isNull } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { perfilesJurado, usuarios } from "@/db/schema";
import { getCurrentUser, requireNotDemo } from "@/lib/permissions";
import { notificarCambioJurados } from "@/lib/realtime/bus";
import { ServicioAuditoria } from "@/lib/services/ServicioAuditoria";
import { ServicioR2 } from "@/lib/services/ServicioR2";
import { normalizarDocumentoLibre } from "@/lib/surf/documentos";
import { ZodPerfilJuradoSchema, formatearErroresZod } from "@/lib/validations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Obtiene la ficha de jurado del usuario autenticado.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Debes iniciar sesión." },
      { status: 401 }
    );
  }

  const ficha = await db.query.perfilesJurado.findFirst({
    where: and(
      eq(perfilesJurado.usuarioId, user.id),
      isNull(perfilesJurado.deletedAt)
    ),
  });

  return NextResponse.json(
    { ok: true, ficha: ficha ?? null },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

async function guardarFichaPropia(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Debes iniciar sesión para editar tu ficha." },
        { status: 401 }
      );
    }
    await requireNotDemo(user);

    const contentType = req.headers.get("content-type") ?? "";
    let payloadCrudo: Record<string, unknown> = {};
    let archivoFoto: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const fd = await req.formData();
      const foto = fd.get("foto");
      if (foto instanceof File && foto.size > 0) {
        archivoFoto = foto;
      }
      payloadCrudo = {
        nombreCompleto: String(fd.get("nombreCompleto") ?? ""),
        tipoDocumento: String(fd.get("tipoDocumento") ?? "V") || "V",
        documento: String(fd.get("documento") ?? "") || null,
        cargo: String(fd.get("cargo") ?? ""),
        especialidad: String(fd.get("especialidad") ?? "") || null,
        certificacion: String(fd.get("certificacion") ?? "") || null,
        experienciaAnos: String(fd.get("experienciaAnos") ?? "") || null,
        pais: String(fd.get("pais") ?? "VE") || "VE",
        ciudad: String(fd.get("ciudad") ?? "") || null,
        biografia: String(fd.get("biografia") ?? "") || null,
        telefono: String(fd.get("telefono") ?? "") || null,
        fotoUrl: String(fd.get("fotoUrl") ?? "") || null,
        fotoKey: String(fd.get("fotoKey") ?? "") || null,
        publico: fd.get("publico") !== "false",
        disponible: fd.get("disponible") !== "false",
      };
    } else {
      payloadCrudo = (await req.json()) as Record<string, unknown>;
    }

    const val = ZodPerfilJuradoSchema.safeParse(payloadCrudo);
    if (!val.success) {
      return NextResponse.json(
        { ok: false, error: formatearErroresZod(val.error).mensaje },
        { status: 400 }
      );
    }

    const d = val.data;
    const antes = await db.query.perfilesJurado.findFirst({
      where: and(
        eq(perfilesJurado.usuarioId, user.id),
        isNull(perfilesJurado.deletedAt)
      ),
    });

    let fotoUrl = d.fotoUrl?.trim() || antes?.fotoUrl || null;
    let fotoKey = d.fotoKey?.trim() || antes?.fotoKey || null;

    if (archivoFoto) {
      const buffer = Buffer.from(await archivoFoto.arrayBuffer());
      const subido = await ServicioR2.subirImagen({
        buffer,
        categoria: "jurados",
        carpetaId: user.id,
        prefijoArchivo: "foto-juez",
      });
      if (antes?.fotoKey && antes.fotoKey !== subido.key) {
        await ServicioR2.eliminarObjetoSeguro(antes.fotoKey);
      }
      fotoUrl = subido.url;
      fotoKey = subido.key;
    }

    const ahora = new Date().toISOString();
    const docNorm = normalizarDocumentoLibre(d.documento, d.tipoDocumento);
    let fichaResultado;

    if (antes) {
      const [actualizada] = await db
        .update(perfilesJurado)
        .set({
          nombreCompleto: d.nombreCompleto,
          tipoDocumento: docNorm.tipoDocumento,
          documento: docNorm.documento,
          cargo: d.cargo,
          especialidad: d.especialidad ?? null,
          certificacion: d.certificacion ?? null,
          experienciaAnos: d.experienciaAnos ?? null,
          pais: d.pais || "VE",
          ciudad: d.ciudad ?? null,
          biografia: d.biografia ?? null,
          telefono: d.telefono ?? null,
          fotoUrl,
          fotoKey,
          publico: d.publico,
          disponible: d.disponible,
          updatedAt: ahora,
        })
        .where(eq(perfilesJurado.id, antes.id))
        .returning();
      fichaResultado = actualizada;
    } else {
      const [creada] = await db
        .insert(perfilesJurado)
        .values({
          usuarioId: user.id,
          nombreCompleto: d.nombreCompleto,
          tipoDocumento: docNorm.tipoDocumento,
          documento: docNorm.documento,
          cargo: d.cargo,
          especialidad: d.especialidad ?? null,
          certificacion: d.certificacion ?? null,
          experienciaAnos: d.experienciaAnos ?? null,
          pais: d.pais || "VE",
          ciudad: d.ciudad ?? null,
          biografia: d.biografia ?? null,
          telefono: d.telefono ?? null,
          fotoUrl,
          fotoKey,
          publico: d.publico,
          disponible: d.disponible,
          createdAt: ahora,
          updatedAt: ahora,
        })
        .returning();
      fichaResultado = creada;
    }

    await db
      .update(usuarios)
      .set({
        nombre: d.nombreCompleto,
        telefono: d.telefono ?? null,
        avatarUrl: fotoUrl ?? undefined,
        updatedAt: ahora,
      })
      .where(eq(usuarios.id, user.id));

    await ServicioAuditoria.registrar({
      usuarioId: user.id,
      usuarioNombre: d.nombreCompleto,
      usuarioEmail: user.email ?? null,
      usuarioRol: user.rol,
      clienteId: user.clienteId,
      accion: antes ? "ACTUALIZAR_FICHA_JURADO" : "CREAR_FICHA_JURADO",
      entidad: "perfiles_jurado",
      entidadId: fichaResultado.id,
      datosAntes: antes ?? null,
      datosDespues: fichaResultado,
      motivo: "Personalización de ficha profesional por el propio jurado",
    });

    notificarCambioJurados("JURADO_ACTUALIZADO", { usuarioId: user.id });
    revalidatePath("/jurado");
    revalidatePath("/panel/perfil");
    revalidatePath("/panel/super-admin/jurados");

    return NextResponse.json({
      ok: true,
      mensaje: "Tu ficha profesional de jurado fue guardada correctamente.",
      ficha: fichaResultado,
    });
  } catch (error) {
    const mensaje =
      error instanceof Error
        ? error.message
        : "No se pudo actualizar tu ficha de jurado.";
    return NextResponse.json({ ok: false, error: mensaje }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  return guardarFichaPropia(req);
}

export async function PUT(req: NextRequest) {
  return guardarFichaPropia(req);
}
