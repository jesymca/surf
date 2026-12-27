import { and, eq, isNull } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { surfistaParticipaciones, surfistas, usuarios } from "@/db/schema";
import { getCurrentUser, requireNotDemo } from "@/lib/permissions";
import {
  obtenerPerfilSurfistaPorUsuario,
  upsertParticipacionSurfista,
} from "@/lib/queries/surfistas";
import { ServicioAuditoria } from "@/lib/services/ServicioAuditoria";
import { ServicioR2 } from "@/lib/services/ServicioR2";
import {
  ZodParticipacionCampeonatoSchema,
  ZodPerfilSurfistaSchema,
  formatearErroresZod,
} from "@/lib/validations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Devuelve la ficha e historial de campeonatos del surfista autenticado.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Debes iniciar sesión." },
      { status: 401 }
    );
  }

  const perfil = await obtenerPerfilSurfistaPorUsuario(user.id);
  return NextResponse.json(
    { ok: true, perfil: perfil ?? null },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

/**
 * Crea o actualiza el perfil deportivo propio del usuario Surfista (normalizado en MAYÚSCULAS).
 */
export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Debes iniciar sesión." },
        { status: 401 }
      );
    }
    if (!["SURFISTA", "JUEZ", "SUPER_ADMIN"].includes(user.rol)) {
      return NextResponse.json(
        { ok: false, error: "Solo una cuenta de surfista o juez habilitado puede editar esta ficha." },
        { status: 403 }
      );
    }
    await requireNotDemo(user);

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
        fotoUrl: String(fd.get("fotoUrl") ?? "") || null,
        fotoKey: String(fd.get("fotoKey") ?? "") || null,
        publico: fd.get("publico") !== "false",
      };
    } else {
      payload = (await req.json()) as Record<string, unknown>;
    }

    const val = ZodPerfilSurfistaSchema.safeParse(payload);
    if (!val.success) {
      return NextResponse.json(
        {
          ok: false,
          error: formatearErroresZod(val.error).mensaje,
          campos: formatearErroresZod(val.error).campos,
        },
        { status: 400 }
      );
    }

    const d = val.data;
    const antes = await db.query.surfistas.findFirst({
      where: and(eq(surfistas.usuarioId, user.id), isNull(surfistas.deletedAt)),
    });

    let fotoUrl = d.fotoUrl?.trim() || antes?.fotoUrl || null;
    let fotoKey = d.fotoKey?.trim() || antes?.fotoKey || null;

    if (archivoFoto) {
      const buffer = Buffer.from(await archivoFoto.arrayBuffer());
      const subido = await ServicioR2.subirImagen({
        buffer,
        categoria: "surfistas",
        carpetaId: user.id,
        prefijoArchivo: "foto-surfista",
      });
      if (antes?.fotoKey && antes.fotoKey !== subido.key) {
        await ServicioR2.eliminarObjetoSeguro(antes.fotoKey);
      }
      fotoUrl = subido.url;
      fotoKey = subido.key;
    }

    const ahora = new Date().toISOString();
    let guardado;

    if (antes) {
      const [actualizado] = await db
        .update(surfistas)
        .set({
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
          publico: d.publico,
          email: user.email ?? antes.email,
          updatedAt: ahora,
        })
        .where(eq(surfistas.id, antes.id))
        .returning();
      guardado = actualizado;
    } else {
      const [creado] = await db
        .insert(surfistas)
        .values({
          usuarioId: user.id,
          clienteId: user.clienteId ?? null,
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
          publico: d.publico,
          activo: true,
          email: user.email ?? null,
          createdAt: ahora,
          updatedAt: ahora,
        })
        .returning();
      guardado = creado;
    }

    await db
      .update(usuarios)
      .set({
        nombre: `${d.nombre} ${d.apellido}`,
        telefono: d.telefono ?? null,
        avatarUrl: fotoUrl ?? undefined,
        updatedAt: ahora,
      })
      .where(eq(usuarios.id, user.id));

    await ServicioAuditoria.registrar({
      usuarioId: user.id,
      usuarioNombre: `${d.nombre} ${d.apellido}`,
      usuarioEmail: user.email ?? null,
      usuarioRol: user.rol,
      clienteId: guardado.clienteId,
      accion: antes ? "ACTUALIZAR_PERFIL_SURFISTA" : "CREAR_PERFIL_SURFISTA",
      entidad: "surfistas",
      entidadId: guardado.id,
      datosAntes: antes ?? null,
      datosDespues: guardado,
      motivo: "Actualización de ficha personal de surfista",
    });

    revalidatePath("/surfistas");
    revalidatePath(`/surfistas/${guardado.id}`);
    revalidatePath("/panel/surfista");
    revalidatePath("/panel/super-admin/surfistas");

    return NextResponse.json({
      ok: true,
      mensaje: "Perfil deportivo actualizado correctamente.",
      perfil: guardado,
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo guardar el perfil de surfista.",
      },
      { status: 400 }
    );
  }
}

/**
 * Registra un campeonato participado por el surfista (alimentando el catálogo compartido en MAYÚSCULAS).
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Debes iniciar sesión." },
        { status: 401 }
      );
    }
    if (!["SURFISTA", "JUEZ", "SUPER_ADMIN"].includes(user.rol)) {
      return NextResponse.json(
        { ok: false, error: "No autorizado para agregar participaciones." },
        { status: 403 }
      );
    }
    await requireNotDemo(user);

    const perfil = await db.query.surfistas.findFirst({
      where: and(eq(surfistas.usuarioId, user.id), isNull(surfistas.deletedAt)),
    });
    if (!perfil) {
      return NextResponse.json(
        {
          ok: false,
          error: "Primero guarda tu perfil deportivo básico antes de añadir campeonatos.",
        },
        { status: 400 }
      );
    }

    const body = (await req.json()) as Record<string, unknown>;
    const val = ZodParticipacionCampeonatoSchema.safeParse(body);
    if (!val.success) {
      return NextResponse.json(
        { ok: false, error: formatearErroresZod(val.error).mensaje },
        { status: 400 }
      );
    }

    const res = await upsertParticipacionSurfista({
      surfistaId: perfil.id,
      creadoPorUsuarioId: user.id,
      ...val.data,
    });

    await ServicioAuditoria.registrar({
      usuarioId: user.id,
      usuarioNombre: `${perfil.nombre} ${perfil.apellido}`,
      usuarioEmail: user.email ?? null,
      usuarioRol: user.rol,
      clienteId: perfil.clienteId,
      accion: "AGREGAR_CAMPEONATO_SURFISTA",
      entidad: "surfista_participaciones",
      entidadId: res.participacion.id,
      datosDespues: res,
      motivo: `Registro de campeonato participado: ${res.catalogo.nombre}`,
    });

    revalidatePath("/surfistas");
    revalidatePath(`/surfistas/${perfil.id}`);
    revalidatePath("/panel/surfista");
    revalidatePath("/panel/super-admin/surfistas");

    return NextResponse.json(
      {
        ok: true,
        mensaje: `Campeonato "${res.catalogo.nombre}" guardado y disponible en la lista compartida.`,
        participacion: res.participacion,
        catalogo: res.catalogo,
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
            : "No se pudo añadir la participación en el campeonato.",
      },
      { status: 400 }
    );
  }
}

/**
 * Elimina una participación propia de campeonato del perfil del surfista.
 */
export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { ok: false, error: "Debes iniciar sesión." },
        { status: 401 }
      );
    }
    await requireNotDemo(user);

    const participacionId = req.nextUrl.searchParams.get("participacionId") ?? "";
    if (!participacionId) {
      return NextResponse.json(
        { ok: false, error: "Falta el identificador de la participación." },
        { status: 400 }
      );
    }

    const perfil = await db.query.surfistas.findFirst({
      where: and(eq(surfistas.usuarioId, user.id), isNull(surfistas.deletedAt)),
    });
    if (!perfil) {
      return NextResponse.json(
        { ok: false, error: "Perfil de surfista no encontrado." },
        { status: 404 }
      );
    }

    const antes = await db.query.surfistaParticipaciones.findFirst({
      where: and(
        eq(surfistaParticipaciones.id, participacionId),
        eq(surfistaParticipaciones.surfistaId, perfil.id)
      ),
    });
    if (!antes) {
      return NextResponse.json(
        { ok: false, error: "Participación no encontrada." },
        { status: 404 }
      );
    }

    await db
      .delete(surfistaParticipaciones)
      .where(eq(surfistaParticipaciones.id, participacionId));

    await ServicioAuditoria.registrar({
      usuarioId: user.id,
      usuarioNombre: `${perfil.nombre} ${perfil.apellido}`,
      usuarioEmail: user.email ?? null,
      usuarioRol: user.rol,
      clienteId: perfil.clienteId,
      accion: "ELIMINAR_CAMPEONATO_SURFISTA",
      entidad: "surfista_participaciones",
      entidadId: participacionId,
      datosAntes: antes,
      motivo: "Eliminación de participación en perfil de surfista",
    });

    revalidatePath("/surfistas");
    revalidatePath(`/surfistas/${perfil.id}`);
    revalidatePath("/panel/surfista");

    return NextResponse.json({
      ok: true,
      mensaje: "Participación eliminada.",
    });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error:
          error instanceof Error
            ? error.message
            : "No se pudo eliminar la participación.",
      },
      { status: 400 }
    );
  }
}
