"use server";

import bcrypt from "bcryptjs";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { perfilesJurado, surfistas, usuarios } from "@/db/schema";
import { requireAuth, requireNotDemo, requireRol } from "@/lib/permissions";
import {
  aMayusculas,
  aMayusculasNullable,
  normalizarDocumentoLibre,
} from "@/lib/surf/documentos";
import {
  ZodCambiarPasswordSchema,
  ZodPerfilSurfistaSchema,
  formatearErroresZod,
} from "@/lib/validations";
import {
  auditarAccionPanel,
  manejarErrorAccion,
  type ResultadoAccion,
} from "../_lib/accion-helpers";

const ZodPerfilPropioSchema = z.object({
  nombre: z
    .string({ required_error: "El nombre es obligatorio." })
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(100, "El nombre no puede superar los 100 caracteres."),
  telefono: z
    .string()
    .trim()
    .max(30, "El teléfono no puede superar los 30 caracteres.")
    .optional()
    .nullable(),
});

/**
 * Actualiza los datos básicos del perfil propio del usuario autenticado.
 */
export async function actualizarPerfilPropioAction(entrada: {
  nombre: string;
  telefono?: string | null;
}): Promise<ResultadoAccion> {
  try {
    const user = await requireAuth();
    await requireNotDemo(user);

    const validacion = ZodPerfilPropioSchema.safeParse(entrada);
    if (!validacion.success) {
      return {
        ok: false,
        error: formatearErroresZod(validacion.error).mensaje,
      };
    }

    const antes = await db.query.usuarios.findFirst({
      where: eq(usuarios.id, user.id),
    });
    if (!antes) {
      return { ok: false, error: "No se encontró tu cuenta de usuario." };
    }

    const ahora = new Date().toISOString();
    const [despues] = await db
      .update(usuarios)
      .set({
        nombre: validacion.data.nombre,
        telefono: validacion.data.telefono?.trim() || null,
        updatedAt: ahora,
      })
      .where(eq(usuarios.id, user.id))
      .returning();

    await auditarAccionPanel({
      usuario: user,
      accion: "ACTUALIZAR_PERFIL_PROPIO",
      entidad: "usuarios",
      entidadId: user.id,
      datosAntes: antes,
      datosDespues: despues,
      motivo: "Actualización de datos de perfil por el usuario",
    });

    revalidatePath("/panel");
    revalidatePath("/panel/perfil");

    return {
      ok: true,
      mensaje: "Tus datos de perfil se actualizaron correctamente.",
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo actualizar tu información de perfil."
    );
  }
}

/**
 * Cambia la contraseña propia validando la clave actual y la política de seguridad.
 */
export async function cambiarContrasenaPropiaAction(entrada: {
  actual: string;
  nueva: string;
  confirmar: string;
}): Promise<ResultadoAccion> {
  try {
    const user = await requireAuth();
    await requireNotDemo(user);

    const validacion = ZodCambiarPasswordSchema.safeParse(entrada);
    if (!validacion.success) {
      return {
        ok: false,
        error: formatearErroresZod(validacion.error).mensaje,
      };
    }

    const usuarioDb = await db.query.usuarios.findFirst({
      where: eq(usuarios.id, user.id),
    });
    if (!usuarioDb) {
      return { ok: false, error: "Usuario no encontrado." };
    }

    if (
      usuarioDb.authProvider === "google" &&
      usuarioDb.passwordHash === "OAUTH_GOOGLE_SIN_CLAVE"
    ) {
      return {
        ok: false,
        error:
          "Tu cuenta utiliza acceso con Google OAuth. Gestiona tu contraseña directamente desde tu cuenta de Google.",
      };
    }

    const coincide = await bcrypt.compare(
      validacion.data.actual,
      usuarioDb.passwordHash
    );
    if (!coincide) {
      return {
        ok: false,
        error: "La contraseña actual ingresada no es correcta.",
      };
    }

    const nuevoHash = await bcrypt.hash(validacion.data.nueva, 10);
    const ahora = new Date().toISOString();

    await db
      .update(usuarios)
      .set({
        passwordHash: nuevoHash,
        passwordDebeCambiar: false,
        updatedAt: ahora,
      })
      .where(eq(usuarios.id, user.id));

    await auditarAccionPanel({
      usuario: user,
      accion: "CAMBIAR_PASSWORD_PROPIA",
      entidad: "usuarios",
      entidadId: user.id,
      motivo: "Cambio voluntario de contraseña desde perfil",
      detalles: { proveedor: usuarioDb.authProvider },
    });

    revalidatePath("/panel/perfil");
    return {
      ok: true,
      mensaje: "Contraseña actualizada con éxito.",
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo actualizar tu contraseña."
    );
  }
}

/**
 * Permite a un usuario con rol JUEZ habilitar su propia ficha deportiva de Surfista
 * para participar en eventos, manteniendo estrictamente bloqueado puntuar sus propios heats.
 */
export async function habilitarPerfilSurfistaDesdeJuezAction(entrada: {
  nombre: string;
  apellido: string;
  fechaNacimiento?: string | null;
  genero?: "VARONES" | "DAMAS" | "MIXTO";
  tipoDocumento: "V" | "E" | "PASAPORTE";
  documento: string;
  procedenciaPais?: string | null;
  procedenciaEstado?: string | null;
  procedenciaCiudad?: string | null;
  postura?: "REGULAR" | "GOOFY";
  disciplinaPrincipal?: string | null;
  categoriaHabitual?: string | null;
  telefono?: string | null;
  biografia?: string | null;
  publico?: boolean;
}): Promise<ResultadoAccion<{ surfistaId: string }>> {
  try {
    const user = await requireRol("JUEZ", "SUPER_ADMIN");
    await requireNotDemo(user);

    const existente = await db.query.surfistas.findFirst({
      where: and(eq(surfistas.usuarioId, user.id), isNull(surfistas.deletedAt)),
    });
    if (existente) {
      return {
        ok: true,
        mensaje: "Tu perfil de Surfista ya se encontraba habilitado.",
        datos: { surfistaId: existente.id },
      };
    }

    const [usuarioDb, fichaJurado] = await Promise.all([
      db.query.usuarios.findFirst({ where: eq(usuarios.id, user.id) }),
      db.query.perfilesJurado.findFirst({ where: eq(perfilesJurado.usuarioId, user.id) }),
    ]);

    const val = ZodPerfilSurfistaSchema.safeParse({
      nombre: entrada.nombre,
      apellido: entrada.apellido,
      fechaNacimiento: entrada.fechaNacimiento || null,
      genero: entrada.genero ?? "VARONES",
      tipoDocumento: entrada.tipoDocumento,
      documento: entrada.documento,
      nacionalidad: (entrada.procedenciaPais ?? "VE").slice(0, 2).toUpperCase() || "VE",
      procedenciaPais: entrada.procedenciaPais || fichaJurado?.pais || "VENEZUELA",
      procedenciaEstado: entrada.procedenciaEstado || null,
      procedenciaCiudad: entrada.procedenciaCiudad || fichaJurado?.ciudad || null,
      postura: entrada.postura ?? "REGULAR",
      disciplinaPrincipal: entrada.disciplinaPrincipal || "TABLA CORTA",
      categoriaHabitual: entrada.categoriaHabitual || null,
      telefono: entrada.telefono || fichaJurado?.telefono || usuarioDb?.telefono || null,
      biografia: entrada.biografia || null,
      publico: entrada.publico ?? true,
    });

    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }
    const d = val.data;
    const { documento: docNorm, tipoDocumento: tipoDocNorm } =
      normalizarDocumentoLibre(d.documento, d.tipoDocumento);
    if (!docNorm) {
      return { ok: false, error: "Documento de identidad (V-/E-/PASAPORTE) inválido." };
    }

    const docEnUso = await db.query.surfistas.findFirst({
      where: and(eq(surfistas.documento, docNorm), isNull(surfistas.deletedAt)),
      columns: { id: true, usuarioId: true },
    });
    if (docEnUso && docEnUso.usuarioId && docEnUso.usuarioId !== user.id) {
      return {
        ok: false,
        error: "Ya existe otro perfil de surfista vinculado a ese documento.",
      };
    }

    const ahora = new Date().toISOString();
    let guardadoId = "";

    if (docEnUso && !docEnUso.usuarioId) {
      const [vinculado] = await db
        .update(surfistas)
        .set({
          usuarioId: user.id,
          nombre: aMayusculas(d.nombre),
          apellido: aMayusculas(d.apellido),
          fechaNacimiento: d.fechaNacimiento ?? null,
          genero: d.genero,
          tipoDocumento: tipoDocNorm,
          documento: docNorm,
          nacionalidad: aMayusculasNullable(d.nacionalidad) ?? "VE",
          procedenciaPais: aMayusculasNullable(d.procedenciaPais) ?? "VENEZUELA",
          procedenciaEstado: aMayusculasNullable(d.procedenciaEstado),
          procedenciaCiudad: aMayusculasNullable(d.procedenciaCiudad),
          postura: d.postura,
          disciplinaPrincipal: aMayusculasNullable(d.disciplinaPrincipal),
          categoriaHabitual: aMayusculasNullable(d.categoriaHabitual),
          telefono: d.telefono?.trim() || null,
          biografia: d.biografia?.trim() || null,
          fotoUrl: fichaJurado?.fotoUrl ?? usuarioDb?.avatarUrl ?? null,
          fotoKey: fichaJurado?.fotoKey ?? null,
          publico: d.publico,
          activo: true,
          updatedAt: ahora,
        })
        .where(eq(surfistas.id, docEnUso.id))
        .returning();
      guardadoId = vinculado.id;
    } else {
      const [creado] = await db
        .insert(surfistas)
        .values({
          usuarioId: user.id,
          clienteId: null,
          nombre: aMayusculas(d.nombre),
          apellido: aMayusculas(d.apellido),
          fechaNacimiento: d.fechaNacimiento ?? null,
          genero: d.genero,
          tipoDocumento: tipoDocNorm,
          documento: docNorm,
          nacionalidad: aMayusculasNullable(d.nacionalidad) ?? "VE",
          procedenciaPais: aMayusculasNullable(d.procedenciaPais) ?? "VENEZUELA",
          procedenciaEstado: aMayusculasNullable(d.procedenciaEstado),
          procedenciaCiudad: aMayusculasNullable(d.procedenciaCiudad),
          postura: d.postura,
          disciplinaPrincipal: aMayusculasNullable(d.disciplinaPrincipal),
          categoriaHabitual: aMayusculasNullable(d.categoriaHabitual),
          telefono: d.telefono?.trim() || null,
          biografia: d.biografia?.trim() || null,
          fotoUrl: fichaJurado?.fotoUrl ?? usuarioDb?.avatarUrl ?? null,
          fotoKey: fichaJurado?.fotoKey ?? null,
          publico: d.publico,
          activo: true,
          createdAt: ahora,
          updatedAt: ahora,
        })
        .returning();
      guardadoId = creado.id;
    }

    await auditarAccionPanel({
      usuario: user,
      accion: "HABILITAR_PERFIL_SURFISTA_DESDE_JUEZ",
      entidad: "surfistas",
      entidadId: guardadoId,
      datosDespues: { usuarioId: user.id, documento: docNorm },
      motivo: "Juez habilitó su propio perfil deportivo como Surfista",
    });

    revalidatePath("/panel");
    revalidatePath("/panel/perfil");
    revalidatePath("/panel/surfista");
    revalidatePath("/panel/juez");
    revalidatePath("/surfistas");
    revalidatePath("/panel/super-admin/surfistas");

    return {
      ok: true,
      mensaje:
        "Perfil de Surfista habilitado. Por reglamento oficial, nunca podrás puntuar un heat donde compitas.",
      datos: { surfistaId: guardadoId },
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo habilitar tu perfil de Surfista."
    );
  }
}
