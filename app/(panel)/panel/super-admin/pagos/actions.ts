"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { declaracionesPago } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import {
  ServicioSuscripciones,
  type DeclaracionPago,
} from "@/lib/services/ServicioSuscripciones";
import { ZodDeclaracionPagoSchema, formatearErroresZod } from "@/lib/validations";
import {
  aActorServicio,
  auditarAccionPanel,
  manejarErrorAccion,
  obtenerIpSolicitud,
  type ResultadoAccion,
} from "../../_lib/accion-helpers";

/**
 * Aprueba una declaración de pago e inicia la vigencia de 1 año o 3 años desde la fecha exacta de aprobación.
 */
export async function aprobarDeclaracionAdminAction(
  declaracionId: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const ip = await obtenerIpSolicitud();

    const resultado = await ServicioSuscripciones.aprobarDeclaracionPago(
      declaracionId,
      aActorServicio(admin),
      ip
    );

    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/pagos");
    revalidatePath("/panel/super-admin/clientes");
    revalidatePath("/panel/super-admin/auditoria");
    revalidatePath("/panel/cliente");
    revalidatePath("/panel/cliente/facturacion");

    return {
      ok: true,
      mensaje: `Pago aprobado. Suscripción activada para ${resultado.cliente.nombre} (${resultado.declaracion.planTemporada}).`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo aprobar la declaración de pago.");
  }
}

/**
 * Rechaza una declaración de pago con motivo auditable sin quitar acceso de consulta al cliente.
 */
export async function rechazarDeclaracionAdminAction(
  declaracionId: string,
  motivo: string
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const ip = await obtenerIpSolicitud();

    await ServicioSuscripciones.rechazarDeclaracionPago(
      declaracionId,
      motivo,
      aActorServicio(admin),
      ip
    );

    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/pagos");
    revalidatePath("/panel/super-admin/clientes");
    revalidatePath("/panel/super-admin/auditoria");
    revalidatePath("/panel/cliente");
    revalidatePath("/panel/cliente/facturacion");

    return {
      ok: true,
      mensaje: "Declaración de pago rechazada y registrada en auditoría.",
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo rechazar la declaración de pago.");
  }
}

/**
 * Permite a SUPER_ADMIN registrar manualmente una declaración de pago en nombre de un cliente.
 */
export async function crearDeclaracionAdminAction(entrada: {
  clienteId: string;
  planTemporada: "ANUAL" | "TRIANUAL";
  metodoPago: "PAGO_MOVIL" | "USDT_ERC20";
  referencia: string;
  bancoORedOrigen?: string | null;
  fechaPagoReportada: string;
  notasUsuario?: string | null;
}): Promise<ResultadoAccion<DeclaracionPago>> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const validacion = ZodDeclaracionPagoSchema.safeParse(entrada);
    if (!validacion.success) {
      return {
        ok: false,
        error: formatearErroresZod(validacion.error).mensaje,
      };
    }

    const ip = await obtenerIpSolicitud();
    const declaracion = await ServicioSuscripciones.crearDeclaracionPago(
      validacion.data,
      aActorServicio(admin),
      ip
    );

    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/pagos");
    revalidatePath("/panel/super-admin/auditoria");
    revalidatePath("/panel/cliente/facturacion");

    return {
      ok: true,
      mensaje: "Declaración de pago registrada para revisión.",
      datos: declaracion,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo registrar la declaración.");
  }
}

/**
 * Elimina un registro de declaración de pago desde SUPER_ADMIN dejando respaldo completo en auditoría.
 */
export async function eliminarDeclaracionAdminAction(
  declaracionId: string,
  motivo = "Eliminación administrativa de declaración de pago"
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const antes = await db.query.declaracionesPago.findFirst({
      where: eq(declaracionesPago.id, declaracionId),
    });

    if (!antes) {
      return { ok: false, error: "No se encontró la declaración indicada." };
    }

    await db
      .delete(declaracionesPago)
      .where(eq(declaracionesPago.id, declaracionId));

    await auditarAccionPanel({
      usuario: admin,
      clienteId: antes.clienteId,
      accion: "ELIMINAR_DECLARACION_PAGO",
      entidad: "declaraciones_pago",
      entidadId: declaracionId,
      datosAntes: antes,
      datosDespues: null,
      motivo,
    });

    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/pagos");
    revalidatePath("/panel/super-admin/auditoria");
    revalidatePath("/panel/cliente/facturacion");

    return {
      ok: true,
      mensaje: "Declaración eliminada y archivada en la bitácora de auditoría.",
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo eliminar la declaración.");
  }
}

const ZodEditarDeclaracionPagoSchema = z.object({
  planTemporada: z.enum(["ANUAL", "TRIANUAL"]),
  metodoPago: z.enum(["PAGO_MOVIL", "USDT_ERC20"]),
  referencia: z.string().trim().min(3, "La referencia es obligatoria.").max(120),
  bancoORedOrigen: z.string().trim().max(120).optional().nullable(),
  fechaPagoReportada: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}/, "Fecha inválida (YYYY-MM-DD)."),
  montoUsd: z.coerce.number().finite().positive("El monto USD debe ser positivo."),
  tasaBcv: z.coerce.number().finite().positive().optional().nullable(),
  montoBs: z.coerce.number().finite().nonnegative().optional().nullable(),
  notasUsuario: z.string().trim().max(500).optional().nullable(),
});

/**
 * Permite a SUPER_ADMIN editar cualquier campo de una declaración de pago registrada,
 * dejando registro auditable con snapshot antes/después.
 */
export async function editarDeclaracionAdminAction(
  declaracionId: string,
  entrada: z.input<typeof ZodEditarDeclaracionPagoSchema>
): Promise<ResultadoAccion> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const val = ZodEditarDeclaracionPagoSchema.safeParse(entrada);
    if (!val.success) {
      return { ok: false, error: formatearErroresZod(val.error).mensaje };
    }

    const antes = await db.query.declaracionesPago.findFirst({
      where: eq(declaracionesPago.id, declaracionId),
    });
    if (!antes) {
      return { ok: false, error: "Declaración de pago no encontrada." };
    }

    const d = val.data;
    const [despues] = await db
      .update(declaracionesPago)
      .set({
        planTemporada: d.planTemporada,
        metodoPago: d.metodoPago,
        referencia: d.referencia,
        bancoORedOrigen: d.bancoORedOrigen?.trim() || null,
        fechaPagoReportada: d.fechaPagoReportada,
        montoUsd: d.montoUsd,
        tasaBcv: d.tasaBcv ?? null,
        montoBs: d.montoBs ?? null,
        notasUsuario: d.notasUsuario?.trim() || null,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(declaracionesPago.id, declaracionId))
      .returning();

    await auditarAccionPanel({
      usuario: admin,
      clienteId: antes.clienteId,
      accion: "EDITAR_DECLARACION_PAGO",
      entidad: "declaraciones_pago",
      entidadId: declaracionId,
      datosAntes: antes,
      datosDespues: despues,
      motivo: `Edición administrativa de declaración ${d.referencia}`,
    });

    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/pagos");
    revalidatePath("/panel/super-admin/auditoria");
    revalidatePath("/panel/cliente/facturacion");

    return {
      ok: true,
      mensaje: `Declaración ${despues.referencia} actualizada correctamente.`,
    };
  } catch (error) {
    return manejarErrorAccion(error, "No se pudo editar la declaración de pago.");
  }
}
