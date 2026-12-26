"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, requireNotDemo } from "@/lib/permissions";
import {
  ServicioSuscripciones,
  type DeclaracionPago,
} from "@/lib/services/ServicioSuscripciones";
import { ZodDeclaracionPagoSchema, formatearErroresZod } from "@/lib/validations";
import {
  aActorServicio,
  manejarErrorAccion,
  obtenerIpSolicitud,
  type ResultadoAccion,
} from "../_lib/accion-helpers";

/**
 * Registra una declaración de pago (Pago Móvil VE o USDT ERC-20) desde el Modal de Pagos.
 * Invoca `ServicioSuscripciones.crearDeclaracionPago` y audita la operación.
 */
export async function declararPagoTemporadaAction(entrada: {
  planTemporada: "ANUAL" | "TRIANUAL";
  metodoPago: "PAGO_MOVIL" | "USDT_ERC20";
  referencia: string;
  bancoORedOrigen?: string | null;
  fechaPagoReportada: string;
  notasUsuario?: string | null;
  clienteId?: string;
}): Promise<ResultadoAccion<DeclaracionPago>> {
  try {
    const user = await requireAuth();
    await requireNotDemo(user);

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
      aActorServicio(user),
      ip
    );

    revalidatePath("/panel");
    revalidatePath("/panel/cliente");
    revalidatePath("/panel/cliente/facturacion");
    revalidatePath("/panel/super-admin");
    revalidatePath("/panel/super-admin/pagos");

    return {
      ok: true,
      mensaje:
        "Declaración de pago registrada correctamente. Queda pendiente de verificación administrativa.",
      datos: declaracion,
    };
  } catch (error) {
    return manejarErrorAccion(
      error,
      "No fue posible registrar tu declaración de pago."
    );
  }
}
