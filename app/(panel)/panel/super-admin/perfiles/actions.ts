"use server";

import bcrypt from "bcryptjs";
import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { usuarios } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { ServicioEliminacionAdmin } from "@/lib/services/ServicioEliminacionAdmin";
import {
  ZodUsuarioAdminSchema,
  formatearErroresZod,
  type UsuarioAdminInput,
} from "@/lib/validations";
import {
  auditarAccionPanel,
  manejarErrorAccion,
  type ResultadoAccion,
} from "../../_lib/accion-helpers";

/**
 * Crea un usuario en cualquier rol u organización desde SUPER_ADMIN.
 */
export async function crearUsuarioGlobalAction(
  entrada: UsuarioAdminInput
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const validacion = ZodUsuarioAdminSchema.safeParse(entrada);
    if (!validacion.success) {
      return {
        ok: false,
        error: formatearErroresZod(validacion.error).mensaje,
      };
    }
    const datos = validacion.data;

    if (!datos.password || datos.password.length < 8) {
      return {
        ok: false,
        error: "Debes definir una contraseña de al menos 8 caracteres.",
      };
    }

    if (
      datos.rol !== "SUPER_ADMIN" &&
      datos.rol !== "SURFISTA" &&
      datos.rol !== "JUEZ" &&
      !datos.clienteId
    ) {
      return {
        ok: false,
        error:
          "Los roles de federación, organizador o lector deben asociarse a una organización cliente.",
      };
    }

    const emailExiste = await db.query.usuarios.findFirst({
      where: eq(usuarios.email, datos.email),
    });
    if (emailExiste) {
      return {
        ok: false,
        error: `El correo "${datos.email}" ya está registrado.`,
      };
    }

    const usernameLimpio = datos.username?.trim() || null;
    if (usernameLimpio) {
      const userExiste = await db.query.usuarios.findFirst({
        where: eq(usuarios.username, usernameLimpio),
      });
      if (userExiste) {
        return {
          ok: false,
          error: `El nombre de usuario "${usernameLimpio}" ya está en uso.`,
        };
      }
    }

    const hash = await bcrypt.hash(datos.password, 10);
    const ahora = new Date().toISOString();

    const [creado] = await db
      .insert(usuarios)
      .values({
        nombre: datos.nombre,
        email: datos.email,
        username: usernameLimpio,
        passwordHash: hash,
        rol: datos.rol,
        clienteId: datos.rol === "SUPER_ADMIN" ? null : datos.clienteId || null,
        telefono: datos.telefono?.trim() || null,
        authProvider: "credentials",
        activo: datos.activo,
        passwordDebeCambiar: datos.passwordDebeCambiar,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: creado.clienteId,
      accion: "CREAR_USUARIO_GLOBAL",
      entidad: "usuarios",
      entidadId: creado.id,
      datosAntes: null,
      datosDespues: creado,
      motivo: datos.motivo || "Alta de usuario desde Super Admin",
    });

    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/perfiles");
    revalidatePath("/panel/super-admin/auditoria");

    return {
      ok: true,
      mensaje: `Usuario "${creado.nombre}" creado correctamente.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo crear el usuario.");
  }
}

/**
 * Edita cualquier usuario del sistema desde SUPER_ADMIN (rol, cliente, clave, estado).
 */
export async function editarUsuarioGlobalAction(
  usuarioId: string,
  entrada: UsuarioAdminInput
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const validacion = ZodUsuarioAdminSchema.safeParse(entrada);
    if (!validacion.success) {
      return {
        ok: false,
        error: formatearErroresZod(validacion.error).mensaje,
      };
    }
    const datos = validacion.data;

    const antes = await db.query.usuarios.findFirst({
      where: eq(usuarios.id, usuarioId),
    });
    if (!antes) {
      return { ok: false, error: "Usuario no encontrado." };
    }

    const emailDuplicado = await db.query.usuarios.findFirst({
      where: and(
        eq(usuarios.email, datos.email),
        ne(usuarios.id, usuarioId)
      ),
    });
    if (emailDuplicado) {
      return {
        ok: false,
        error: `Otro usuario ya utiliza el correo "${datos.email}".`,
      };
    }

    const usernameLimpio = datos.username?.trim() || null;
    if (usernameLimpio) {
      const userDuplicado = await db.query.usuarios.findFirst({
        where: and(
          eq(usuarios.username, usernameLimpio),
          ne(usuarios.id, usuarioId)
        ),
      });
      if (userDuplicado) {
        return {
          ok: false,
          error: `Otro usuario ya utiliza el username "${usernameLimpio}".`,
        };
      }
    }

    let nuevoHash = antes.passwordHash;
    let incrementoToken = 0;
    if (datos.password && datos.password.trim().length > 0) {
      nuevoHash = await bcrypt.hash(datos.password.trim(), 10);
      if (usuarioId !== admin.id) {
        incrementoToken = 1;
      }
    }
    if (
      usuarioId !== admin.id &&
      (antes.rol !== datos.rol || antes.activo !== datos.activo)
    ) {
      incrementoToken = 1;
    }

    const ahora = new Date().toISOString();
    const rolFinal = antes.rol === "DEMO" ? "DEMO" : datos.rol;

    const [despues] = await db
      .update(usuarios)
      .set({
        nombre: datos.nombre,
        email: datos.email,
        username: usernameLimpio,
        rol: rolFinal,
        clienteId:
          rolFinal === "SUPER_ADMIN"
            ? null
            : datos.clienteId !== undefined
              ? datos.clienteId || null
              : antes.clienteId,
        telefono: datos.telefono?.trim() || null,
        passwordHash: nuevoHash,
        activo: antes.id === admin.id ? true : datos.activo,
        passwordDebeCambiar: datos.passwordDebeCambiar,
        tokenVersion: antes.tokenVersion + incrementoToken,
        updatedAt: ahora,
      })
      .where(eq(usuarios.id, usuarioId))
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: despues.clienteId,
      accion: "EDITAR_USUARIO_GLOBAL",
      entidad: "usuarios",
      entidadId: usuarioId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: datos.motivo || "Edición administrativa de usuario",
    });

    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/perfiles");
    revalidatePath("/panel/super-admin/auditoria");

    return {
      ok: true,
      mensaje: `Usuario "${despues.nombre}" actualizado.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo actualizar el usuario.");
  }
}

/**
 * Desbloquea intentos fallidos, archiva o restaura un usuario desde SUPER_ADMIN.
 */
export async function gestionarEstadoUsuarioGlobalAction(
  usuarioId: string,
  operacion: "DESBLOQUEAR" | "ELIMINAR" | "RESTAURAR",
  motivo?: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.usuarios.findFirst({
      where: eq(usuarios.id, usuarioId),
    });
    if (!antes) {
      return { ok: false, error: "Usuario no encontrado." };
    }
    if (operacion === "ELIMINAR" && (usuarioId === admin.id || antes.rol === "DEMO")) {
      return {
        ok: false,
        error: "No puedes eliminar tu propia cuenta activa ni el usuario DEMO.",
      };
    }

    const ahora = new Date().toISOString();
    const cambios =
      operacion === "DESBLOQUEAR"
        ? {
            intentosFallidos: 0,
            bloqueadoHasta: null,
            activo: true,
            updatedAt: ahora,
          }
        : operacion === "ELIMINAR"
          ? {
              deletedAt: ahora,
              activo: false,
              tokenVersion: antes.tokenVersion + 1,
              updatedAt: ahora,
            }
          : {
              deletedAt: null,
              activo: true,
              intentosFallidos: 0,
              bloqueadoHasta: null,
              updatedAt: ahora,
            };

    const [despues] = await db
      .update(usuarios)
      .set(cambios)
      .where(eq(usuarios.id, usuarioId))
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: despues.clienteId,
      accion: `${operacion}_USUARIO_GLOBAL`,
      entidad: "usuarios",
      entidadId: usuarioId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: motivo || `Acción administrativa: ${operacion}`,
    });

    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/perfiles");
    revalidatePath("/panel/super-admin/auditoria");

    return {
      ok: true,
      mensaje:
        operacion === "DESBLOQUEAR"
          ? "Usuario desbloqueado."
          : operacion === "ELIMINAR"
            ? "Usuario archivado correctamente."
            : "Usuario restaurado.",
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo completar la operación sobre el usuario."
    );
  }
}

/**
 * Elimina de forma permanente un usuario, su ficha de jurado, fotografías R2 y credenciales,
 * dejando respaldo íntegro en auditoría.
 */
export async function eliminarDefinitivamenteUsuarioAdminAction(
  usuarioId: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.usuarios.findFirst({
      where: eq(usuarios.id, usuarioId),
    });
    if (!antes) {
      return { ok: false, error: "Usuario no encontrado." };
    }
    if (antes.id === admin.id) {
      return {
        ok: false,
        error: "No puedes eliminar tu propia cuenta en sesión.",
      };
    }

    await ServicioEliminacionAdmin.eliminarUsuarioDefinitivamente(
      usuarioId,
      admin.id
    );

    await auditarAccionPanel({
      usuario: admin,
      clienteId: antes.clienteId,
      accion: "ELIMINAR_DEFINITIVO_USUARIO_GLOBAL",
      entidad: "usuarios",
      entidadId: usuarioId,
      datosAntes: {
        id: antes.id,
        nombre: antes.nombre,
        email: antes.email,
        username: antes.username,
        rol: antes.rol,
        clienteId: antes.clienteId,
      },
      datosDespues: null,
      motivo: `Eliminación definitiva de usuario desde Super Admin (${antes.email})`,
    });

    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/perfiles");
    revalidatePath("/panel/super-admin/jurados");
    revalidatePath("/panel/super-admin/surfistas");
    revalidatePath("/panel/super-admin/auditoria");
    revalidatePath("/jurado");
    revalidatePath("/surfistas");

    return {
      ok: true,
      mensaje: `Usuario "${antes.nombre}" eliminado definitivamente del sistema.`,
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo eliminar definitivamente el usuario."
    );
  }
}
