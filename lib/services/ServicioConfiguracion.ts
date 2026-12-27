import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { configuracionSaas, planes } from "@/db/schema";
import {
  ZodConfigGlobalParcialSchema,
  formatearErroresZod,
  type ConfigGlobalParcialInput,
} from "@/lib/validations";
import type { RolUsuario } from "@/types/next-auth";
import { ServicioAuditoria } from "./ServicioAuditoria";
import { ServicioBase } from "./ServicioBase";

/** Registro completo de configuración global SaaS. */
export type ConfiguracionGlobal = typeof configuracionSaas.$inferSelect;

/**
 * Datos mínimos del usuario requeridos para autorizar y auditar cambios de configuración.
 */
export interface ActorConfiguracion {
  id: string;
  nombre?: string | null;
  name?: string | null;
  email?: string | null;
  rol: RolUsuario;
}

/**
 * Resumen dinámico de precios por temporada y porcentaje de ahorro calculado.
 */
export interface ResumenPreciosSuscripcion {
  precioAnualUsd: number;
  mesesAnual: number;
  precio3AnosUsd: number;
  meses3Anos: number;
  mensualAnual: number;
  mensual3Anos: number;
  costoSinDescuento3Anos: number;
  ahorroUsd: number;
  porcentajeAhorro: number;
}

/** Valores iniciales garantizados para la fila única `global` de `configuracion_saas`. */
const CONFIGURACION_POR_DEFECTO = {
  id: "global",
  nombrePlataforma: "SISTEMAS JH",
  subtituloMarca: "Puerto Surf · Emprendimiento José Herrera",
  precioAnualUsd: 350,
  mesesAnual: 12,
  precio3AnosUsd: 750,
  meses3Anos: 36,
  pagoMovilBanco: "0102",
  pagoMovilCedulaRif: "15949430",
  pagoMovilTelefono: "04141448515",
  pagoMovilTitular: "SISTEMAS JH · José Herrera",
  usdtRed: "Ethereum (ERC-20)",
  usdtDireccion: "0x3556f3157068ea5287244a1c13276873c29af0d3",
  bcvModo: "AUTO" as const,
  bcvTasaManual: null,
  bcvUltimaTasa: null,
  bcvUltimaActualizacion: null,
  consultaGratuitaActiva: true,
};

/**
 * Servicio POO encargado de leer, inicializar, calcular precios y actualizar
 * de forma auditable la configuración global SaaS administrada por SUPER_ADMIN.
 */
export class ServicioConfiguracion extends ServicioBase {
  /**
   * Obtiene la configuración global (`id = "global"`), creándola automáticamente
   * con los valores por defecto oficiales si todavía no existe en base de datos.
   * @returns Registro vigente de `configuracion_saas`.
   */
  public static async obtenerConfiguracion(): Promise<ConfiguracionGlobal> {
    const existente = await db.query.configuracionSaas.findFirst({
      where: eq(configuracionSaas.id, "global"),
    });
    if (existente) {
      return existente;
    }

    await db
      .insert(configuracionSaas)
      .values(CONFIGURACION_POR_DEFECTO)
      .onConflictDoNothing({ target: configuracionSaas.id });

    const creada = await db.query.configuracionSaas.findFirst({
      where: eq(configuracionSaas.id, "global"),
    });

    if (!creada) {
      throw new Error(
        "No fue posible inicializar la configuración global de la plataforma."
      );
    }
    return creada;
  }

  /**
   * Calcula dinámicamente los costos mensuales equivalentes, el costo sin descuento
   * y el ahorro porcentual del plan de 3 años respecto al plan anual.
   * @param config - Configuración global vigente o parámetros numéricos de precios.
   * @returns Resumen financiero redondeado para visualización y facturación.
   */
  public static calcularResumenPrecios(
    config: Pick<
      ConfiguracionGlobal,
      "precioAnualUsd" | "mesesAnual" | "precio3AnosUsd" | "meses3Anos"
    >
  ): ResumenPreciosSuscripcion {
    const precioAnualUsd = Number(config.precioAnualUsd);
    const mesesAnual = Number(config.mesesAnual);
    const precio3AnosUsd = Number(config.precio3AnosUsd);
    const meses3Anos = Number(config.meses3Anos);

    if (mesesAnual <= 0 || meses3Anos <= 0 || precioAnualUsd <= 0) {
      throw new Error(
        "Los parámetros de precios y duración en meses deben ser mayores a cero."
      );
    }

    const mensualAnual = Math.round((precioAnualUsd / mesesAnual) * 100) / 100;
    const mensual3Anos = Math.round((precio3AnosUsd / meses3Anos) * 100) / 100;
    const costoSinDescuento3Anos =
      Math.round(precioAnualUsd * (meses3Anos / mesesAnual) * 100) / 100;
    const ahorroUsd = Math.max(
      0,
      Math.round((costoSinDescuento3Anos - precio3AnosUsd) * 100) / 100
    );
    const porcentajeAhorro =
      costoSinDescuento3Anos > 0
        ? Math.max(0, Math.round((ahorroUsd / costoSinDescuento3Anos) * 1000) / 10)
        : 0;

    return {
      precioAnualUsd,
      mesesAnual,
      precio3AnosUsd,
      meses3Anos,
      mensualAnual,
      mensual3Anos,
      costoSinDescuento3Anos,
      ahorroUsd,
      porcentajeAhorro,
    };
  }

  /**
   * Actualiza la configuración global SaaS (exclusivo de SUPER_ADMIN) y registra
   * snapshots `antes` y `después` en `ServicioAuditoria`.
   * @param datos - Campos de configuración validados con Zod.
   * @param usuario - Usuario autenticado con rol `SUPER_ADMIN`.
   * @param ip - Dirección IP opcional del cliente solicitante.
   * @returns Configuración global actualizada.
   */
  public static async actualizarConfiguracion(
    datos: ConfigGlobalParcialInput,
    usuario: ActorConfiguracion,
    ip?: string | null
  ): Promise<ConfiguracionGlobal> {
    if (usuario.rol !== "SUPER_ADMIN") {
      throw new Error(
        "Acceso denegado: solo SUPER_ADMIN puede modificar la configuración global."
      );
    }

    const validacion = ZodConfigGlobalParcialSchema.safeParse(datos);
    if (!validacion.success) {
      throw new Error(formatearErroresZod(validacion.error).mensaje);
    }

    const { motivo, ...camposActualizables } = validacion.data;
    const datosAntes = await ServicioConfiguracion.obtenerConfiguracion();

    const modoFinal = camposActualizables.bcvModo ?? datosAntes.bcvModo;
    const tasaManualFinal =
      camposActualizables.bcvTasaManual !== undefined
        ? camposActualizables.bcvTasaManual
        : datosAntes.bcvTasaManual;

    if (
      modoFinal === "MANUAL" &&
      (typeof tasaManualFinal !== "number" || tasaManualFinal <= 0)
    ) {
      throw new Error(
        "Debes definir una tasa BCV manual mayor a cero cuando el modo BCV es MANUAL."
      );
    }

    const ahora = new Date().toISOString();
    const [datosDespues] = await db
      .update(configuracionSaas)
      .set({
        ...camposActualizables,
        updatedAt: ahora,
        updatedBy: usuario.id,
      })
      .where(eq(configuracionSaas.id, "global"))
      .returning();

    // Sincronizar precios y duración en el catálogo comercial de planes si existen filas sembradas
    if (
      camposActualizables.precioAnualUsd !== undefined ||
      camposActualizables.mesesAnual !== undefined
    ) {
      await db
        .update(planes)
        .set({
          precioUsdCents: Math.round(datosDespues.precioAnualUsd * 100),
          duracionMeses: datosDespues.mesesAnual,
          updatedAt: ahora,
        })
        .where(eq(planes.temporada, "ANUAL"));
    }

    if (
      camposActualizables.precio3AnosUsd !== undefined ||
      camposActualizables.meses3Anos !== undefined
    ) {
      await db
        .update(planes)
        .set({
          precioUsdCents: Math.round(datosDespues.precio3AnosUsd * 100),
          duracionMeses: datosDespues.meses3Anos,
          updatedAt: ahora,
        })
        .where(eq(planes.temporada, "TRIANUAL"));
    }

    await ServicioAuditoria.registrar({
      usuarioId: usuario.id,
      usuarioNombre: usuario.nombre ?? usuario.name ?? null,
      usuarioEmail: usuario.email ?? null,
      usuarioRol: usuario.rol,
      clienteId: null,
      accion: "ACTUALIZAR_CONFIGURACION_GLOBAL",
      entidad: "configuracion_saas",
      entidadId: "global",
      datosAntes,
      datosDespues,
      motivo: motivo ?? "Actualización de configuración global SaaS",
      ip: ip ?? null,
    });

    return datosDespues;
  }

  /** @see ServicioConfiguracion.obtenerConfiguracion */
  public async obtenerConfiguracion(): Promise<ConfiguracionGlobal> {
    return ServicioConfiguracion.obtenerConfiguracion();
  }

  /** @see ServicioConfiguracion.calcularResumenPrecios */
  public calcularResumenPrecios(
    config: Pick<
      ConfiguracionGlobal,
      "precioAnualUsd" | "mesesAnual" | "precio3AnosUsd" | "meses3Anos"
    >
  ): ResumenPreciosSuscripcion {
    return ServicioConfiguracion.calcularResumenPrecios(config);
  }

  /** @see ServicioConfiguracion.actualizarConfiguracion */
  public async actualizarConfiguracion(
    datos: ConfigGlobalParcialInput,
    usuario: ActorConfiguracion,
    ip?: string | null
  ): Promise<ConfiguracionGlobal> {
    return ServicioConfiguracion.actualizarConfiguracion(datos, usuario, ip);
  }
}
