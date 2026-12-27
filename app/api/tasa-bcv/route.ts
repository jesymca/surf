import { type NextRequest, NextResponse } from "next/server";
import { ServicioConfiguracion } from "@/lib/services/ServicioConfiguracion";
import { ServicioTasaBcv } from "@/lib/services/ServicioTasaBcv";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Expone la tasa oficial BCV vigente, los parámetros públicos comerciales
 * (sin datos internos administrativos) y el resumen dinámico de precios.
 */
export async function GET(req: NextRequest) {
  try {
    const forzar = req.nextUrl.searchParams.get("forzar") === "1";
    if (forzar) {
      ServicioTasaBcv.limpiarCache();
    }

    const [config, bcv] = await Promise.all([
      ServicioConfiguracion.obtenerConfiguracion(),
      ServicioTasaBcv.obtenerTasaActual({ forzarActualizacion: forzar }),
    ]);

    const configuracionPublica = {
      precioAnualUsd: config.precioAnualUsd,
      mesesAnual: config.mesesAnual,
      precio3AnosUsd: config.precio3AnosUsd,
      meses3Anos: config.meses3Anos,
      pagoMovilBanco: config.pagoMovilBanco,
      pagoMovilCedulaRif: config.pagoMovilCedulaRif,
      pagoMovilTelefono: config.pagoMovilTelefono,
      pagoMovilTitular: config.pagoMovilTitular,
      usdtRed: config.usdtRed,
      usdtDireccion: config.usdtDireccion,
      consultaGratuitaActiva: config.consultaGratuitaActiva,
    };

    const resumenPrecios = ServicioConfiguracion.calcularResumenPrecios(config);

    return NextResponse.json(
      {
        ok: true,
        bcv,
        configuracionPublica,
        resumenPrecios,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error:
          "No fue posible consultar la tasa oficial BCV en este momento.",
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  }
}
