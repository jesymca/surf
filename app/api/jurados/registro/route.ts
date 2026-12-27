import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { perfilesJurado, usuarios } from "@/db/schema";
import { notificarCambioJurados } from "@/lib/realtime/bus";
import { ServicioAuditoria } from "@/lib/services/ServicioAuditoria";
import { ServicioR2 } from "@/lib/services/ServicioR2";
import { normalizarDocumentoLibre } from "@/lib/surf/documentos";
import { ZodRegistroJuradoSchema, formatearErroresZod } from "@/lib/validations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Registra un nuevo jurado con credenciales y foto opcional almacenada en R2,
 * notificando en tiempo real a los creadores de campeonatos conectados por SSE.
 */
export async function POST(req: NextRequest) {
  try {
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
        email: String(fd.get("email") ?? ""),
        password: String(fd.get("password") ?? ""),
        publico: fd.get("publico") !== "false",
        disponible: fd.get("disponible") !== "false",
        eventoId: String(fd.get("eventoId") ?? "") || null,
      };
    } else {
      payloadCrudo = (await req.json()) as Record<string, unknown>;
    }

    const val = ZodRegistroJuradoSchema.safeParse(payloadCrudo);
    if (!val.success) {
      const err = formatearErroresZod(val.error);
      return NextResponse.json(
        { ok: false, error: err.mensaje, campos: err.campos },
        { status: 400 }
      );
    }

    const d = val.data;
    const existente = await db.query.usuarios.findFirst({
      where: eq(usuarios.email, d.email),
      columns: { id: true },
    });
    if (existente) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Ya existe una cuenta registrada con ese correo electrónico. Inicia sesión con tus credenciales o con Google.",
        },
        { status: 409 }
      );
    }

    const usuarioId = crypto.randomUUID();
    let fotoUrl = d.fotoUrl?.trim() || null;
    let fotoKey = d.fotoKey?.trim() || null;

    if (archivoFoto) {
      const buffer = Buffer.from(await archivoFoto.arrayBuffer());
      const subido = await ServicioR2.subirImagen({
        buffer,
        categoria: "jurados",
        carpetaId: usuarioId,
        prefijoArchivo: "foto-juez",
      });
      fotoUrl = subido.url;
      fotoKey = subido.key;
    }

    const passwordHash = await bcrypt.hash(d.password, 12);
    const ahora = new Date().toISOString();

    const [nuevoUsuario] = await db
      .insert(usuarios)
      .values({
        id: usuarioId,
        email: d.email,
        passwordHash,
        nombre: d.nombreCompleto,
        rol: "JUEZ",
        clienteId: null,
        telefono: d.telefono ?? null,
        avatarUrl: fotoUrl,
        authProvider: "credentials",
        activo: true,
        passwordDebeCambiar: false,
        tokenVersion: 1,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    const docNorm = normalizarDocumentoLibre(d.documento, d.tipoDocumento);

    const [ficha] = await db
      .insert(perfilesJurado)
      .values({
        usuarioId: nuevoUsuario.id,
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

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      null;

    await ServicioAuditoria.registrar({
      usuarioId: nuevoUsuario.id,
      usuarioNombre: nuevoUsuario.nombre,
      usuarioEmail: nuevoUsuario.email,
      usuarioRol: "JUEZ",
      clienteId: null,
      accion: "REGISTRO_JUEZ_CREDENCIALES",
      entidad: "perfiles_jurado",
      entidadId: ficha.id,
      datosAntes: null,
      datosDespues: {
        usuarioId: nuevoUsuario.id,
        email: nuevoUsuario.email,
        perfilJurado: ficha,
      },
      motivo: d.eventoId
        ? `Auto-registro de jurado desde evento ${d.eventoId}`
        : "Auto-registro de jurado en plataforma",
      ip,
    });

    notificarCambioJurados("NUEVO_JUEZ_REGISTRADO", {
      usuarioId: nuevoUsuario.id,
    });

    revalidatePath("/jurado");
    revalidatePath("/panel/super-admin/jurados");

    return NextResponse.json(
      {
        ok: true,
        mensaje:
          "Ficha de jurado registrada correctamente. Ahora puedes iniciar sesión con tus credenciales.",
        jurado: {
          id: ficha.id,
          usuarioId: nuevoUsuario.id,
          nombreCompleto: ficha.nombreCompleto,
          cargo: ficha.cargo,
          fotoUrl: ficha.fotoUrl,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    const mensaje =
      error instanceof Error
        ? error.message
        : "No se pudo completar el registro de jurado.";
    return NextResponse.json({ ok: false, error: mensaje }, { status: 400 });
  }
}
