import { asc, eq, isNull, and } from "drizzle-orm";
import { db } from "@/db/client";
import { playas } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { esSuscripcionVigente } from "@/lib/utils";
import { resolverClienteParaPanel } from "@/app/(panel)/panel/_lib/tenant-server";
import { ClienteEventoNuevoClient } from "@/components/panel/ClienteEventoNuevoClient";

export const dynamic = "force-dynamic";

/**
 * Página de creación de campeonato para ADMIN_CLIENTE.
 */
export default async function ClienteEventoNuevoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
  const sp = await searchParams;
  const clienteIdParam =
    typeof sp.clienteId === "string" ? sp.clienteId : undefined;

  const cliente = await resolverClienteParaPanel(user, clienteIdParam);
  const playasCliente = await db
    .select({ id: playas.id, nombre: playas.nombre })
    .from(playas)
    .where(and(eq(playas.clienteId, cliente.id), isNull(playas.deletedAt)))
    .orderBy(asc(playas.nombre));

  const suscripcionVigente = esSuscripcionVigente(
    cliente.estadoSuscripcion,
    cliente.suscripcionFinAt
  );
  const puedeGestionarEventos =
    user.rol === "SUPER_ADMIN" || (!cliente.esDemo && suscripcionVigente);

  return (
    <ClienteEventoNuevoClient
      clienteId={cliente.id}
      puedeGestionarEventos={puedeGestionarEventos}
      playasIniciales={playasCliente}
    />
  );
}
