import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { configuracionSaas } from "@/db/schema";
import { ServicioBase } from "./ServicioBase";
import { ServicioConfiguracion } from "./ServicioConfiguracion";

/** Estructura esperada de la API pública de dólar oficial en Venezuela. */
interface RespuestaDolarApi {
  fuente?: string;
  nombre?: string;
  compra?: number | null;
  venta?: number | null;
  promedio?: number | null;
  fechaActualizacion?: string | null;
}

/**
 * Resultado normalizado de la consulta de tasa oficial BCV.
 */
export interface ResultadoTasaBcv {
  tasa: number;
  fuente: string;
  modo: "AUTO" | "MANUAL";
  fechaActualizacion: string;
}

interface EntradaCacheBcv {
  data: ResultadoTasaBcv;
  expiraEn: number;
  configUpdatedAt: string;
}

/**
 * Servicio POO encargado de obtener la tasa de cambio oficial BCV (Bs/USD).
 * Respeta el modo AUTO/MANUAL configurado en `configuracion_saas`, mantiene
 * caché en memoria de 15 minutos y ofrece respaldo seguro con la última tasa en BD.
 */
export class ServicioTasaBcv extends ServicioBase {
  private static readonly URL_BCV_OFICIAL =
    "https://ve.dolarapi.com/v1/dolares/oficial";
  private static readonly TTL_CACHE_MS = 15 * 60 * 1000;
  private static cacheMemoria: EntradaCacheBcv | null = null;

  constructor() {
    super(6000, 1);
  }

  /**
   * Invalida manualmente la caché en memoria de la tasa BCV.
   */
  public static limpiarCache(): void {
    ServicioTasaBcv.cacheMemoria = null;
  }

  /**
   * Atajo estático para obtener la tasa BCV vigente.
   * @param opciones - Permite forzar la consulta en vivo ignorando caché.
   * @returns Tasa vigente, fuente, modo y marca de tiempo.
   */
  public static async obtenerTasaActual(opciones?: {
    forzarActualizacion?: boolean;
  }): Promise<ResultadoTasaBcv> {
    const instancia = new ServicioTasaBcv();
    return instancia.obtenerTasaActual(opciones);
  }

  /**
   * Obtiene la tasa BCV vigente aplicando override MANUAL, caché de 15 minutos
   * en modo AUTO, consulta en vivo a `ve.dolarapi.com` y respaldo seguro en BD.
   * @param opciones - Permite forzar consulta en vivo ignorando caché en memoria.
   * @returns Objeto `{ tasa, fuente, modo, fechaActualizacion }`.
   */
  public async obtenerTasaActual(opciones?: {
    forzarActualizacion?: boolean;
  }): Promise<ResultadoTasaBcv> {
    const config = await ServicioConfiguracion.obtenerConfiguracion();

    if (
      config.bcvModo === "MANUAL" &&
      typeof config.bcvTasaManual === "number" &&
      Number.isFinite(config.bcvTasaManual) &&
      config.bcvTasaManual > 0
    ) {
      return {
        tasa: config.bcvTasaManual,
        fuente: "Manual (Configuración Global)",
        modo: "MANUAL",
        fechaActualizacion: config.updatedAt,
      };
    }

    const ahoraMs = Date.now();
    const cache = ServicioTasaBcv.cacheMemoria;
    if (
      !opciones?.forzarActualizacion &&
      cache &&
      cache.expiraEn > ahoraMs &&
      cache.configUpdatedAt === config.updatedAt
    ) {
      return cache.data;
    }

    try {
      const respuesta = await this.fetchJson<RespuestaDolarApi>(
        ServicioTasaBcv.URL_BCV_OFICIAL,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const tasaCruda = this.extraerTasaValida(respuesta);
      if (tasaCruda !== null) {
        const tasa = Math.round(tasaCruda * 10000) / 10000;
        const fechaActualizacion =
          respuesta.fechaActualizacion || new Date().toISOString();
        const nuevoUpdatedAt = new Date().toISOString();

        await db
          .update(configuracionSaas)
          .set({
            bcvUltimaTasa: tasa,
            bcvUltimaActualizacion: fechaActualizacion,
            updatedAt: nuevoUpdatedAt,
          })
          .where(eq(configuracionSaas.id, "global"));

        const resultado: ResultadoTasaBcv = {
          tasa,
          fuente: "BCV Oficial (dolarapi)",
          modo: "AUTO",
          fechaActualizacion,
        };

        ServicioTasaBcv.cacheMemoria = {
          data: resultado,
          expiraEn: Date.now() + ServicioTasaBcv.TTL_CACHE_MS,
          configUpdatedAt: nuevoUpdatedAt,
        };

        return resultado;
      }
    } catch {
      // Se continúa hacia el respaldo persistido en base de datos.
    }

    if (
      typeof config.bcvUltimaTasa === "number" &&
      Number.isFinite(config.bcvUltimaTasa) &&
      config.bcvUltimaTasa > 0
    ) {
      return {
        tasa: config.bcvUltimaTasa,
        fuente: "Respaldo BD (última tasa BCV registrada)",
        modo: "AUTO",
        fechaActualizacion: config.bcvUltimaActualizacion ?? config.updatedAt,
      };
    }

    throw new Error(
      "No fue posible consultar la tasa oficial BCV ni existe una tasa de respaldo almacenada."
    );
  }

  /**
   * Extrae la primera tasa positiva válida priorizando `promedio`, luego `venta` y `compra`.
   * @param respuesta - JSON devuelto por `ve.dolarapi.com`.
   * @returns Número positivo o null si no es válido.
   */
  private extraerTasaValida(respuesta: RespuestaDolarApi): number | null {
    const candidatos = [respuesta.promedio, respuesta.venta, respuesta.compra];
    for (const candidato of candidatos) {
      if (
        typeof candidato === "number" &&
        Number.isFinite(candidato) &&
        candidato > 0
      ) {
        return candidato;
      }
    }
    return null;
  }
}
