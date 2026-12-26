import { requireRol } from "@/lib/permissions";
import { ServicioConfiguracion } from "@/lib/services/ServicioConfiguracion";
import { ServicioTasaBcv } from "@/lib/services/ServicioTasaBcv";
import { SuperAdminConfiguracionClient } from "@/components/panel/SuperAdminConfiguracionClient";

export const dynamic = "force-dynamic";

/**
 * Página de configuración global SaaS administrada por SUPER_ADMIN.
 */
export default async function SuperAdminConfiguracionPage() {
  await requireRol("SUPER_ADMIN");

  const [config, tasaInicial] = await Promise.all([
    ServicioConfiguracion.obtenerConfiguracion(),
    ServicioTasaBcv.obtenerTasaActual().catch(() => null),
  ]);

  return (
    <SuperAdminConfiguracionClient
      configInicial={{
        ...config,
        precioAnualUsd: Number(config.precioAnualUsd),
        mesesAnual: Number(config.mesesAnual),
        precio3AnosUsd: Number(config.precio3AnosUsd),
        meses3Anos: Number(config.meses3Anos),
      }}
      tasaInicial={tasaInicial}
    />
  );
}
