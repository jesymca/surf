import { requireRol } from "@/lib/permissions";
import { ServicioConfiguracion } from "@/lib/services/ServicioConfiguracion";
import { ServicioSuscripciones } from "@/lib/services/ServicioSuscripciones";
import { ServicioTasaBcv } from "@/lib/services/ServicioTasaBcv";
import { resolverClienteParaPanel } from "@/app/(panel)/panel/_lib/tenant-server";
import { ClienteFacturacionClient } from "@/components/panel/ClienteFacturacionClient";

export const dynamic = "force-dynamic";

/**
 * Página de facturación, tarifas y declaraciones de pago de la organización cliente.
 */
export default async function ClienteFacturacionPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
  const sp = await searchParams;
  const clienteIdParam =
    typeof sp.clienteId === "string" ? sp.clienteId : undefined;

  const cliente = await resolverClienteParaPanel(user, clienteIdParam);

  const [config, tasaBcv, declaraciones] = await Promise.all([
    ServicioConfiguracion.obtenerConfiguracion(),
    ServicioTasaBcv.obtenerTasaActual().catch(() => null),
    ServicioSuscripciones.listarDeclaraciones({ clienteId: cliente.id }),
  ]);

  return (
    <ClienteFacturacionClient
      cliente={{
        id: cliente.id,
        nombre: cliente.nombre,
        temporadaPlan: cliente.temporadaPlan,
        estadoSuscripcion: cliente.estadoSuscripcion,
        suscripcionInicioAt: cliente.suscripcionInicioAt,
        suscripcionFinAt: cliente.suscripcionFinAt,
        esDemo: cliente.esDemo,
      }}
      configuracion={{
        ...config,
        precioAnualUsd: Number(config.precioAnualUsd),
        mesesAnual: Number(config.mesesAnual),
        precio3AnosUsd: Number(config.precio3AnosUsd),
        meses3Anos: Number(config.meses3Anos),
      }}
      tasaBcv={tasaBcv}
      declaraciones={declaraciones}
    />
  );
}
