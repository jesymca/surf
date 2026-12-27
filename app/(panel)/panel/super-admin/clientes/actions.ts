"use server";

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { clientes, planes, usuarios } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { ServicioEliminacionAdmin } from "@/lib/services/ServicioEliminacionAdmin";
import { ServicioSuscripciones } from "@/lib/services/ServicioSuscripciones";
import { generarSlug } from "@/lib/utils";
import {
  ZodClienteAdminSchema,
  formatearErroresZod,
  type ClienteAdminInput,
} from "@/lib/validations";
import {
  aActorServicio,
  auditarAccionPanel,
  manejarErrorAccion,
  obtenerIpSolicitud,
  type ResultadoAccion,
} from "../../_lib/accion-helpers";

/**
 * Crea una nueva organización cliente (federación, club u organizador)
 * y opcionalmente su usuario administrador inicial.
 */
export async function crearClienteAdminAction(entrada: {
  cliente: ClienteAdminInput;
  adminInicial?: {
    nombre: string;
    email: string;
    password: string;
    passwordDebeCambiar?: boolean;
  };
}): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const validacion = ZodClienteAdminSchema.safeParse(entrada.cliente);
    if (!validacion.success) {
      return {
        ok: false,
        error: formatearErroresZod(validacion.error).mensaje,
      };
    }

    const datos = validacion.data;
    const baseSlug = generarSlug(datos.slug || datos.nombre) || "organizacion";
    const existenteSlug = await db.query.clientes.findFirst({
      where: eq(clientes.slug, baseSlug),
    });
    const slugFinal = existenteSlug
      ? `${baseSlug}-${crypto.randomUUID().slice(0, 5)}`
      : baseSlug;

    let planIdFinal = datos.planId || null;
    if (!planIdFinal) {
      const temporadaPlanMap =
        datos.temporadaPlan === "ANUAL"
          ? "ANUAL"
          : datos.temporadaPlan === "TRIANUAL"
            ? "TRIANUAL"
            : "CONSULTA";
      const plan = await db.query.planes.findFirst({
        where: eq(planes.temporada, temporadaPlanMap),
      });
      planIdFinal = plan?.id ?? null;
    }

    if (entrada.adminInicial?.email) {
      const emailNorm = entrada.adminInicial.email.trim().toLowerCase();
      const yaExisteUsuario = await db.query.usuarios.findFirst({
        where: eq(usuarios.email, emailNorm),
      });
      if (yaExisteUsuario) {
        return {
          ok: false,
          error: `Ya existe un usuario registrado con el correo ${emailNorm}.`,
        };
      }
      if (
        !entrada.adminInicial.password ||
        entrada.adminInicial.password.length < 8
      ) {
        return {
          ok: false,
          error:
            "La contraseña del administrador inicial debe tener al menos 8 caracteres.",
        };
      }
    }

    const ahora = new Date().toISOString();
    const [clienteCreado] = await db
      .insert(clientes)
      .values({
        nombre: datos.nombre,
        slug: slugFinal,
        tipo: datos.tipo,
        rif: datos.rif || null,
        pais: datos.pais || "VE",
        emailContacto: datos.emailContacto,
        telefonoContacto: datos.telefonoContacto || null,
        planId: planIdFinal,
        temporadaPlan: datos.temporadaPlan,
        estadoSuscripcion: datos.estadoSuscripcion,
        esDemo: false,
        suscripcionInicioAt: datos.suscripcionInicioAt || null,
        suscripcionFinAt: datos.suscripcionFinAt || null,
        activo: datos.activo,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    let usuarioCreado = null;
    if (entrada.adminInicial?.email && entrada.adminInicial.nombre) {
      const hash = await bcrypt.hash(entrada.adminInicial.password, 10);
      const [u] = await db
        .insert(usuarios)
        .values({
          email: entrada.adminInicial.email.trim().toLowerCase(),
          nombre: entrada.adminInicial.nombre.trim(),
          passwordHash: hash,
          rol: "ADMIN_CLIENTE",
          clienteId: clienteCreado.id,
          authProvider: "credentials",
          activo: true,
          passwordDebeCambiar: Boolean(
            entrada.adminInicial.passwordDebeCambiar
          ),
          createdAt: ahora,
          updatedAt: ahora,
        })
        .returning();
      usuarioCreado = u;
    }

    await auditarAccionPanel({
      usuario: admin,
      clienteId: clienteCreado.id,
      accion: "CREAR_CLIENTE",
      entidad: "clientes",
      entidadId: clienteCreado.id,
      datosAntes: null,
      datosDespues: { cliente: clienteCreado, adminInicial: usuarioCreado },
      motivo: datos.motivo || "Alta de organización cliente desde Super Admin",
    });

    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/clientes");
    revalidatePath("/panel/super-admin/perfiles");
    revalidatePath("/panel/super-admin/auditoria");

    return {
      ok: true,
      mensaje: `Organización "${clienteCreado.nombre}" creada correctamente.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo crear el cliente.");
  }
}

/**
 * Edita los datos generales de una organización cliente desde SUPER_ADMIN.
 */
export async function editarClienteAdminAction(
  clienteId: string,
  entrada: ClienteAdminInput
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const validacion = ZodClienteAdminSchema.safeParse(entrada);
    if (!validacion.success) {
      return {
        ok: false,
        error: formatearErroresZod(validacion.error).mensaje,
      };
    }

    const antes = await db.query.clientes.findFirst({
      where: eq(clientes.id, clienteId),
    });
    if (!antes) {
      return { ok: false, error: "Organización no encontrada." };
    }

    const datos = validacion.data;
    const ahora = new Date().toISOString();

    const [despues] = await db
      .update(clientes)
      .set({
        nombre: datos.nombre,
        tipo: datos.tipo,
        rif: datos.rif !== undefined ? datos.rif || null : antes.rif,
        pais: datos.pais || "VE",
        emailContacto: datos.emailContacto,
        telefonoContacto: datos.telefonoContacto || null,
        temporadaPlan: antes.esDemo ? antes.temporadaPlan : datos.temporadaPlan,
        estadoSuscripcion: antes.esDemo
          ? antes.estadoSuscripcion
          : datos.estadoSuscripcion,
        suscripcionInicioAt: antes.esDemo
          ? antes.suscripcionInicioAt
          : datos.suscripcionInicioAt !== undefined
            ? datos.suscripcionInicioAt || null
            : antes.suscripcionInicioAt,
        suscripcionFinAt: antes.esDemo
          ? antes.suscripcionFinAt
          : datos.suscripcionFinAt !== undefined
            ? datos.suscripcionFinAt || null
            : antes.suscripcionFinAt,
        activo: antes.esDemo ? true : datos.activo,
        updatedAt: ahora,
      })
      .where(eq(clientes.id, clienteId))
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId,
      accion: "EDITAR_CLIENTE",
      entidad: "clientes",
      entidadId: clienteId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: datos.motivo || "Edición administrativa de organización",
    });

    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/clientes");
    revalidatePath("/panel/super-admin/auditoria");
    revalidatePath("/panel/cliente");

    return {
      ok: true,
      mensaje: `Datos de "${despues.nombre}" actualizados.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo editar el cliente.");
  }
}

/**
 * Edita la vigencia y estado comercial de un cliente invocando `ServicioSuscripciones`.
 */
export async function editarVigenciaClienteAdminAction(
  clienteId: string,
  datos: {
    estadoSuscripcion:
      | "CONSULTA_GRATUITA"
      | "PENDIENTE_PAGO"
      | "ACTIVO"
      | "VENCIDO"
      | "SUSPENDIDO";
    temporadaPlan: "GRATUITO" | "ANUAL" | "TRIANUAL";
    suscripcionInicioAt: string | null;
    suscripcionFinAt: string | null;
    activo: boolean;
    motivo?: string;
  }
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const ip = await obtenerIpSolicitud();

    const actualizado = await ServicioSuscripciones.editarVigenciaCliente(
      clienteId,
      datos,
      aActorServicio(admin),
      ip
    );

    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/clientes");
    revalidatePath("/panel/super-admin/auditoria");
    revalidatePath("/panel/cliente");

    return {
      ok: true,
      mensaje: `Vigencia actualizada para "${actualizado.nombre}".`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo actualizar la vigencia.");
  }
}

/**
 * Archiva (soft delete) o restaura una organización cliente desde SUPER_ADMIN.
 */
export async function eliminarORestaurarClienteAdminAction(
  clienteId: string,
  operacion: "ELIMINAR" | "RESTAURAR",
  motivo?: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.clientes.findFirst({
      where: eq(clientes.id, clienteId),
    });
    if (!antes) {
      return { ok: false, error: "Organización no encontrada." };
    }
    if (antes.esDemo) {
      return {
        ok: false,
        error: "La organización demo del sistema no puede eliminarse.",
      };
    }

    const ahora = new Date().toISOString();
    const [despues] = await db
      .update(clientes)
      .set({
        deletedAt: operacion === "ELIMINAR" ? ahora : null,
        activo: operacion === "ELIMINAR" ? false : true,
        updatedAt: ahora,
      })
      .where(eq(clientes.id, clienteId))
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId,
      accion: operacion === "ELIMINAR" ? "ELIMINAR_CLIENTE" : "RESTAURAR_CLIENTE",
      entidad: "clientes",
      entidadId: clienteId,
      datosAntes: antes,
      datosDespues: despues,
      motivo:
        motivo ||
        (operacion === "ELIMINAR"
          ? "Baja lógica de organización"
          : "Restauración de organización"),
    });

    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/clientes");
    revalidatePath("/panel/super-admin/auditoria");

    return {
      ok: true,
      mensaje:
        operacion === "ELIMINAR"
          ? "Organización archivada correctamente."
          : "Organización restaurada y reactivada.",
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo completar la acción sobre el cliente."
    );
  }
}

/**
 * Elimina definitivamente una organización cliente, sus campeonatos, flyers en R2 y usuarios asociados.
 */
export async function eliminarDefinitivamenteClienteAdminAction(
  clienteId: string,
  motivo = "Eliminación definitiva de organización cliente desde Super Admin"
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.clientes.findFirst({
      where: eq(clientes.id, clienteId),
    });
    if (!antes) {
      return { ok: false, error: "Organización no encontrada." };
    }

    await ServicioEliminacionAdmin.eliminarClienteDefinitivamente(
      clienteId,
      admin.id
    );

    await auditarAccionPanel({
      usuario: admin,
      clienteId: null,
      accion: "ELIMINAR_CLIENTE_DEFINITIVO",
      entidad: "clientes",
      entidadId: clienteId,
      datosAntes: antes,
      datosDespues: null,
      motivo,
    });

    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/clientes");
    revalidatePath("/panel/super-admin/perfiles");
    revalidatePath("/panel/super-admin/eventos");
    revalidatePath("/panel/super-admin/surfistas");
    revalidatePath("/panel/super-admin/pagos");
    revalidatePath("/panel/super-admin/auditoria");
    revalidatePath("/eventos");
    revalidatePath("/surfistas");

    return {
      ok: true,
      mensaje: `Organización "${antes.nombre}" eliminada definitivamente.`,
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo eliminar definitivamente el cliente."
    );
  }
}
