import {
  ServicioConfiguracion,
  type ConfiguracionGlobal,
  type ResumenPreciosSuscripcion,
} from "@/lib/services/ServicioConfiguracion";
import {
  ServicioTasaBcv,
  type ResultadoTasaBcv,
} from "@/lib/services/ServicioTasaBcv";

export interface DatosComercialesPublicos {
  config: Pick<
    ConfiguracionGlobal,
    | "nombrePlataforma"
    | "subtituloMarca"
    | "precioAnualUsd"
    | "mesesAnual"
    | "precio3AnosUsd"
    | "meses3Anos"
    | "pagoMovilBanco"
    | "pagoMovilCedulaRif"
    | "pagoMovilTelefono"
    | "pagoMovilTitular"
    | "usdtRed"
    | "usdtDireccion"
    | "consultaGratuitaActiva"
  >;
  resumenPrecios: ResumenPreciosSuscripcion;
  bcv: ResultadoTasaBcv | null;
}

/**
 * Obtiene la configuración comercial pública, el resumen dinámico de precios
 * y la tasa oficial BCV vigente con tolerancia a fallos de red externa.
 */
export async function obtenerDatosComercialesPublicos(): Promise<DatosComercialesPublicos> {
  const configCompleta = await ServicioConfiguracion.obtenerConfiguracion();
  const resumenPrecios =
    ServicioConfiguracion.calcularResumenPrecios(configCompleta);

  let bcv: ResultadoTasaBcv | null = null;
  try {
    bcv = await ServicioTasaBcv.obtenerTasaActual();
  } catch {
    if (
      typeof configCompleta.bcvUltimaTasa === "number" &&
      Number.isFinite(configCompleta.bcvUltimaTasa) &&
      configCompleta.bcvUltimaTasa > 0
    ) {
      bcv = {
        tasa: configCompleta.bcvUltimaTasa,
        fuente: "Respaldo BD (última tasa registrada)",
        modo: configCompleta.bcvModo,
        fechaActualizacion:
          configCompleta.bcvUltimaActualizacion ?? configCompleta.updatedAt,
      };
    }
  }

  return {
    config: {
      nombrePlataforma: configCompleta.nombrePlataforma,
      subtituloMarca: configCompleta.subtituloMarca,
      precioAnualUsd: configCompleta.precioAnualUsd,
      mesesAnual: configCompleta.mesesAnual,
      precio3AnosUsd: configCompleta.precio3AnosUsd,
      meses3Anos: configCompleta.meses3Anos,
      pagoMovilBanco: configCompleta.pagoMovilBanco,
      pagoMovilCedulaRif: configCompleta.pagoMovilCedulaRif,
      pagoMovilTelefono: configCompleta.pagoMovilTelefono,
      pagoMovilTitular: configCompleta.pagoMovilTitular,
      usdtRed: configCompleta.usdtRed,
      usdtDireccion: configCompleta.usdtDireccion,
      consultaGratuitaActiva: configCompleta.consultaGratuitaActiva,
    },
    resumenPrecios,
    bcv,
  };
}
