"use server";

import bcrypt from "bcryptjs";
import { and, eq, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { usuarios } from "@/db/schema";
import {
  assertTenantMatch,
  requireNotDemo,
  requireRol,
} from "@/lib/permissions";
import {
  ZodUsuarioAdminSchema,
  formatearErroresZod,
} from "@/lib/validations";
import {
  auditarAccionPanel,
  manejarErrorAccion,
  type ResultadoAccion,
} from "../../_lib/accion-helpers";

/**
 * Crea o edita un perfil de equipo (ORGANIZADOR, JUEZ, LECTOR o ADMIN_CLIENTE)
 * dentro del tenant de la organización cliente.
 */
export async function guardarPerfilClienteAction(entrada: {
  usuarioId?: string;
  clienteId: string;
  datos: {
    nombre: string;
    email: string;
    username?: string | null;
    rol: "ADMIN_CLIENTE" | "ORGANIZADOR" | "JUEZ" | "LECTOR";
    telefono?: string | null;
    password?: string;
    activo: boolean;
    passwordDebeCambiar: boolean;
  };
}): Promise<ResultadoAccion> {
  try {
    const actor = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
    await requireNotDemo(actor);
    assertTenantMatch(
      actor.rol === "SUPER_ADMIN" ? null : actor.clienteId,
      entrada.clienteId
    );

    const validacion = ZodUsuarioAdminSchema.safeParse({
      ...entrada.datos,
      clienteId: entrada.clienteId,
    });
    if (!validacion.success) {
      return {
        ok: false,
        error: formatearErroresZod(validacion.error).mensaje,
      };
    }
    const d = validacion.data;
    if (d.rol === "SUPER_ADMIN") {
      return {
        ok: false,
        error: "No tienes permisos para asignar rol SUPER_ADMIN.",
      };
    }

    const ahora = new Date().toISOString();
    const usernameLimpio = d.username?.trim() || null;

    if (entrada.usuarioId) {
      const antes = await db.query.usuarios.findFirst({
        where: eq(usuarios.id, entrada.usuarioId),
      });
      if (!antes || antes.deletedAt) {
        return { ok: false, error: "Usuario no encontrado." };
      }
      assertTenantMatch(
        actor.rol === "SUPER_ADMIN" ? null : actor.clienteId,
        antes.clienteId ?? ""
      );

      const emailDuplicado = await db.query.usuarios.findFirst({
        where: and(eq(usuarios.email, d.email), ne(usuarios.id, entrada.usuarioId)),
      });
      if (emailDuplicado) {
        return { ok: false, error: "El correo ya pertenece a otro usuario." };
      }

      let nuevoHash = antes.passwordHash;
      let incToken = 0;
      if (d.password && d.password.trim().length > 0) {
        nuevoHash = await bcrypt.hash(d.password.trim(), 10);
        if (entrada.usuarioId !== actor.id) incToken = 1;
      }
      if (
        entrada.usuarioId !== actor.id &&
        (antes.rol !== d.rol || antes.activo !== d.activo)
      ) {
        incToken = 1;
      }

      const [despues] = await db
        .update(usuarios)
        .set({
          nombre: d.nombre,
          email: d.email,
          username: usernameLimpio,
          rol: d.rol,
          telefono: d.telefono?.trim() || null,
          passwordHash: nuevoHash,
          activo: entrada.usuarioId === actor.id ? true : d.activo,
          passwordDebeCambiar: d.passwordDebeCambiar,
          tokenVersion: antes.tokenVersion + incToken,
          updatedAt: ahora,
        })
        .where(eq(usuarios.id, entrada.usuarioId))
        .returning();

      await auditarAccionPanel({
        usuario: actor,
        clienteId: entrada.clienteId,
        accion: "EDITAR_PERFIL_EQUIPO",
        entidad: "usuarios",
        entidadId: despues.id,
        datosAntes: antes,
        datosDespues: despues,
        motivo: "Actualización de miembro del equipo de organización",
      });

      revalidatePath("/panel/cliente");
      revalidatePath("/panel/cliente/perfiles");
      return { ok: true, mensaje: `Perfil "${despues.nombre}" actualizado.` };
    }

    if (!d.password || d.password.length < 8) {
      return {
        ok: false,
        error: "Debes ingresar una contraseña inicial de al menos 8 caracteres.",
      };
    }

    const emailExiste = await db.query.usuarios.findFirst({
      where: eq(usuarios.email, d.email),
    });
    if (emailExiste) {
      return { ok: false, error: "Este correo ya está registrado." };
    }

    const hash = await bcrypt.hash(d.password, 10);
    const [creado] = await db
      .insert(usuarios)
      .values({
        nombre: d.nombre,
        email: d.email,
        username: usernameLimpio,
        passwordHash: hash,
        rol: d.rol,
        clienteId: entrada.clienteId,
        telefono: d.telefono?.trim() || null,
        authProvider: "credentials",
        activo: d.activo,
        passwordDebeCambiar: d.passwordDebeCambiar,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    await auditarAccionPanel({
      usuario: actor,
      clienteId: entrada.clienteId,
      accion: "CREAR_PERFIL_EQUIPO",
      entidad: "usuarios",
      entidadId: creado.id,
      datosAntes: null,
      datosDespues: creado,
      motivo: `Alta de ${d.rol} en equipo de organización`,
    });

    revalidatePath("/panel/cliente");
    revalidatePath("/panel/cliente/perfiles");
    return { ok: true, mensaje: `Usuario "${creado.nombre}" creado.` };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo guardar el perfil.");
  }
}

export async function eliminarPerfilClienteAction(
  usuarioId: string
): Promise<ResultadoAccion> {
  try {
    const actor = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
    await requireNotDemo(actor);
    if (usuarioId === actor.id) {
      return { ok: false, error: "No puedes archivar tu propia cuenta activa." };
    }

    const antes = await db.query.usuarios.findFirst({
      where: eq(usuarios.id, usuarioId),
    });
    if (!antes || antes.deletedAt) {
      return { ok: false, error: "Usuario no encontrado." };
    }
    assertTenantMatch(
      actor.rol === "SUPER_ADMIN" ? null : actor.clienteId,
      antes.clienteId ?? ""
    );

    const ahora = new Date().toISOString();
    const [despues] = await db
      .update(usuarios)
      .set({
        deletedAt: ahora,
        activo: false,
        tokenVersion: antes.tokenVersion + 1,
        updatedAt: ahora,
      })
      .where(eq(usuarios.id, usuarioId))
      .returning();

    await auditarAccionPanel({
      usuario: actor,
      clienteId: antes.clienteId,
      accion: "ELIMINAR_PERFIL_EQUIPO",
      entidad: "usuarios",
      entidadId: usuarioId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: "Baja lógica de perfil de equipo",
    });

    revalidatePath("/panel/cliente");
    revalidatePath("/panel/cliente/perfiles");
    return { ok: true, mensaje: "Miembro archivado correctamente." };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo archivar el perfil.");
  }
}
