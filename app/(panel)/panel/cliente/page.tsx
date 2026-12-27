import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { clubes, surfistas, usuarios } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { esSuscripcionVigente } from "@/lib/utils";
import {
  listarEventosCliente,
  listarEventosPublicos,
} from "@/lib/queries/eventos";
import { resolverClienteParaPanel } from "@/app/(panel)/panel/_lib/tenant-server";
import { ClienteDashboardClient } from "@/components/panel/ClienteDashboardClient";

export const dynamic = "force-dynamic";

/**
 * Dashboard principal de la federación o cliente (`/panel/cliente`).
 */
export default async function ClienteDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
  const sp = await searchParams;
  const clienteIdParam =
    typeof sp.clienteId === "string" ? sp.clienteId : undefined;

  const cliente = await resolverClienteParaPanel(user, clienteIdParam);

  const [eventosPropios, eventosPublicos, cntSurf, cntClubes, cntEquipo] =
    await Promise.all([
      listarEventosCliente(cliente.id),
      listarEventosPublicos(),
      db
        .select({ total: sql<number>`count(*)` })
        .from(surfistas)
        .where(and(eq(surfistas.clienteId, cliente.id), isNull(surfistas.deletedAt))),
      db
        .select({ total: sql<number>`count(*)` })
        .from(clubes)
        .where(and(eq(clubes.clienteId, cliente.id), isNull(clubes.deletedAt))),
      db
        .select({ total: sql<number>`count(*)` })
        .from(usuarios)
        .where(and(eq(usuarios.clienteId, cliente.id), isNull(usuarios.deletedAt))),
    ]);

  const suscripcionVigente = esSuscripcionVigente(
    cliente.estadoSuscripcion,
    cliente.suscripcionFinAt
  );
  const puedeGestionarEventos =
    user.rol === "SUPER_ADMIN" || (!cliente.esDemo && suscripcionVigente);

  return (
    <ClienteDashboardClient
      cliente={{
        id: cliente.id,
        nombre: cliente.nombre,
        tipo: cliente.tipo,
        rif: cliente.rif,
        temporadaPlan: cliente.temporadaPlan,
        estadoSuscripcion: cliente.estadoSuscripcion,
        suscripcionInicioAt: cliente.suscripcionInicioAt,
        suscripcionFinAt: cliente.suscripcionFinAt,
      }}
      puedeGestionarEventos={puedeGestionarEventos}
      kpis={{
        eventosPropios: eventosPropios.length,
        surfistas: Number(cntSurf[0]?.total ?? 0),
        clubes: Number(cntClubes[0]?.total ?? 0),
        equipo: Number(cntEquipo[0]?.total ?? 0),
      }}
      eventosPropios={eventosPropios.map((e) => ({
        id: e.id,
        nombre: e.nombre,
        slug: e.slug,
        estado: e.estado,
        fechaInicio: e.fechaInicio,
        fechaFin: e.fechaFin,
        publico: e.publico,
        playaNombre: e.playa?.nombre ?? null,
      }))}
      eventosPublicos={eventosPublicos.map((e) => ({
        id: e.id,
        nombre: e.nombre,
        slug: e.slug,
        estado: e.estado,
        fechaInicio: e.fechaInicio,
        fechaFin: e.fechaFin,
        organizacion: e.cliente?.nombre ?? null,
      }))}
    />
  );
}
