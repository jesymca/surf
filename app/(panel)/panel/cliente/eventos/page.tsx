import { requireRol } from "@/lib/permissions";
import { esSuscripcionVigente } from "@/lib/utils";
import { listarEventosCliente } from "@/lib/queries/eventos";
import { resolverClienteParaPanel } from "@/app/(panel)/panel/_lib/tenant-server";
import { ClienteEventosListClient } from "@/components/panel/ClienteEventosListClient";

export const dynamic = "force-dynamic";

/**
 * Listado de campeonatos propios de la federación o cliente.
 */
export default async function ClienteEventosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
  const sp = await searchParams;
  const clienteIdParam =
    typeof sp.clienteId === "string" ? sp.clienteId : undefined;

  const cliente = await resolverClienteParaPanel(user, clienteIdParam);
  const eventos = await listarEventosCliente(cliente.id);

  const suscripcionVigente = esSuscripcionVigente(
    cliente.estadoSuscripcion,
    cliente.suscripcionFinAt
  );
  const puedeGestionarEventos =
    user.rol === "SUPER_ADMIN" || (!cliente.esDemo && suscripcionVigente);

  return (
    <ClienteEventosListClient
      puedeGestionarEventos={puedeGestionarEventos}
      eventos={eventos.map((e) => ({
        id: e.id,
        nombre: e.nombre,
        slug: e.slug,
        estado: e.estado,
        fechaInicio: e.fechaInicio,
        fechaFin: e.fechaFin,
        publico: e.publico,
        playaNombre: e.playa?.nombre ?? null,
        categoriasCount: e.eventosCategorias.length,
      }))}
    />
  );
}
