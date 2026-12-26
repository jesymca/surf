"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { usuarios } from "@/db/schema";
import { requireAuth, requireNotDemo } from "@/lib/permissions";
import {
  ZodCambiarPasswordSchema,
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
