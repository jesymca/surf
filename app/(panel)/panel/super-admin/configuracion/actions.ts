"use server";

import { revalidatePath } from "next/cache";
import { requireRol } from "@/lib/permissions";
import {
  ServicioConfiguracion,
  type ConfiguracionGlobal,
} from "@/lib/services/ServicioConfiguracion";
import {
  ServicioTasaBcv,
  type ResultadoTasaBcv,
} from "@/lib/services/ServicioTasaBcv";
import {
  ZodConfigGlobalSchema,
  formatearErroresZod,
  type ConfigGlobalInput,
} from "@/lib/validations";
import {
  aActorServicio,
  manejarErrorAccion,
  obtenerIpSolicitud,
  type ResultadoAccion,
} from "../../_lib/accion-helpers";

/**
 * Actualiza toda la configuración global SaaS desde SUPER_ADMIN
 * dejando registro automático antes/después en ServicioAuditoria.
 */
export async function actualizarConfiguracionGlobalAction(
  entrada: ConfigGlobalInput
): Promise<ResultadoAccion<ConfiguracionGlobal>> {
  try {
    const admin = await requireRol("SUPER_ADMIN");
    const validacion = ZodConfigGlobalSchema.safeParse(entrada);
    if (!validacion.success) {
      return {
        ok: false,
        error: formatearErroresZod(validacion.error).mensaje,
      };
    }

    const ip = await obtenerIpSolicitud();
    const actualizada = await ServicioConfiguracion.actualizarConfiguracion(
      validacion.data,
      aActorServicio(admin),
      ip
    );

    ServicioTasaBcv.limpiarCache();

    revalidatePath("/");
    revalidatePath("/planes");
    revalidatePath("/panel", "layout");
    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/configuracion");
    revalidatePath("/panel/super-admin/auditoria");
    revalidatePath("/panel/cliente/facturacion");

    return {
      ok: true,
      mensaje:
        "Configuración global actualizada y registrada en auditoría.",
      datos: actualizada,
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo guardar la configuración global."
    );
  }
}

/**
 * Fuerza la consulta en vivo de la tasa oficial BCV limpiando caché en memoria.
 */
export async function refrescarTasaBcvAdminAction(): Promise<
  ResultadoAccion<ResultadoTasaBcv>
> {
  try {
    await requireRol("SUPER_ADMIN");
    ServicioTasaBcv.limpiarCache();
    const tasa = await ServicioTasaBcv.obtenerTasaActual({
      forzarActualizacion: true,
    });
    revalidatePath("/panel/super-admin/configuracion");
    return {
      ok: true,
      mensaje: `Tasa BCV consultada: 1 USD = Bs. ${tasa.tasa}`,
      datos: tasa,
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No se pudo consultar la tasa oficial BCV."
    );
  }
}
