import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { surfistas, usuarios } from "@/db/schema";
import { ServicioAuditoria } from "@/lib/services/ServicioAuditoria";
import { ServicioR2 } from "@/lib/services/ServicioR2";
import {
  ZodRegistroSurfistaSchema,
  formatearErroresZod,
} from "@/lib/validations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Da de alta una cuenta pública de Surfista con ficha deportiva completa en MAYÚSCULAS,
 * documento (`V-`, `E-` o `PASAPORTE`), fecha de nacimiento, procedencia y foto en R2.
 */
export async function POST(req: NextRequest) {
  try {
    const ct = req.headers.get("content-type") ?? "";
    let payload: Record<string, unknown> = {};
    let archivoFoto: File | null = null;

    if (ct.includes("multipart/form-data")) {
      const fd = await req.formData();
      const foto = fd.get("foto");
      if (foto instanceof File && foto.size > 0) {
        archivoFoto = foto;
      }
      payload = {
        nombre: String(fd.get("nombre") ?? ""),
        apellido: String(fd.get("apellido") ?? ""),
        fechaNacimiento: String(fd.get("fechaNacimiento") ?? ""),
        genero: String(fd.get("genero") ?? "VARONES"),
        tipoDocumento: String(fd.get("tipoDocumento") ?? "V"),
        documento: String(fd.get("documento") ?? ""),
        nacionalidad: String(fd.get("nacionalidad") ?? "VE") || "VE",
        procedenciaPais: String(fd.get("procedenciaPais") ?? "VENEZUELA"),
        procedenciaEstado: String(fd.get("procedenciaEstado") ?? ""),
        procedenciaCiudad: String(fd.get("procedenciaCiudad") ?? "") || null,
        postura: String(fd.get("postura") ?? "REGULAR"),
        disciplinaPrincipal:
          String(fd.get("disciplinaPrincipal") ?? "TABLA CORTA") || "TABLA CORTA",
        categoriaHabitual: String(fd.get("categoriaHabitual") ?? "") || null,
        telefono: String(fd.get("telefono") ?? "") || null,
        biografia: String(fd.get("biografia") ?? "") || null,
        email: String(fd.get("email") ?? ""),
        password: String(fd.get("password") ?? ""),
        publico: fd.get("publico") !== "false",
      };
    } else {
      payload = (await req.json()) as Record<string, unknown>;
    }

    const val = ZodRegistroSurfistaSchema.safeParse(payload);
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
        categoria: "surfistas",
        carpetaId: usuarioId,
        prefijoArchivo: "foto-surfista",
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
        nombre: `${d.nombre} ${d.apellido}`,
        rol: "SURFISTA",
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

    const [fichaSurfista] = await db
      .insert(surfistas)
      .values({
        usuarioId: nuevoUsuario.id,
        clienteId: null,
        nombre: d.nombre,
        apellido: d.apellido,
        fechaNacimiento: d.fechaNacimiento,
        genero: d.genero,
        tipoDocumento: d.tipoDocumento,
        documento: d.documento,
        nacionalidad: d.nacionalidad,
        procedenciaPais: d.procedenciaPais,
        procedenciaEstado: d.procedenciaEstado,
        procedenciaCiudad: d.procedenciaCiudad ?? null,
        postura: d.postura,
        disciplinaPrincipal: d.disciplinaPrincipal,
        categoriaHabitual: d.categoriaHabitual ?? null,
        telefono: d.telefono ?? null,
        biografia: d.biografia ?? null,
        fotoUrl,
        fotoKey,
        email: d.email,
        publico: d.publico,
        activo: true,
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
      usuarioRol: "SURFISTA",
      clienteId: null,
      accion: "REGISTRO_SURFISTA_CREDENCIALES",
      entidad: "surfistas",
      entidadId: fichaSurfista.id,
      datosAntes: null,
      datosDespues: { usuarioId: nuevoUsuario.id, surfista: fichaSurfista },
      motivo: "Auto-registro de atleta surfista desde portal público",
      ip,
    });

    revalidatePath("/surfistas");
    revalidatePath("/panel/super-admin/surfistas");

    return NextResponse.json(
      {
        ok: true,
        mensaje:
          "Perfil de surfista registrado correctamente. Ya puedes añadir tus campeonatos.",
        surfista: {
          id: fichaSurfista.id,
          nombreCompleto: `${fichaSurfista.nombre} ${fichaSurfista.apellido}`,
          fotoUrl: fichaSurfista.fotoUrl,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo completar el registro de surfista.",
      },
      { status: 400 }
    );
  }
}
