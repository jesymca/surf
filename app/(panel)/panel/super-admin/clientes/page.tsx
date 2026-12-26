import { desc, isNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { clientes, eventos, usuarios } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { SuperAdminClientesClient } from "@/components/panel/SuperAdminClientesClient";

export const dynamic = "force-dynamic";

/**
 * Página CRUD global de clientes y vigencias comerciales para SUPER_ADMIN.
 */
export default async function SuperAdminClientesPage() {
  await requireRol("SUPER_ADMIN");

  const [listaClientes, conteoUsuarios, conteoEventos] = await Promise.all([
    db.select().from(clientes).orderBy(desc(clientes.createdAt)),
    db
      .select({
        clienteId: usuarios.clienteId,
        total: sql<number>`count(*)`,
      })
      .from(usuarios)
      .where(isNull(usuarios.deletedAt))
      .groupBy(usuarios.clienteId),
    db
      .select({
        clienteId: eventos.clienteId,
        total: sql<number>`count(*)`,
      })
      .from(eventos)
      .where(isNull(eventos.deletedAt))
      .groupBy(eventos.clienteId),
  ]);

  const mapaUsuarios = new Map(
    conteoUsuarios
      .filter((r) => Boolean(r.clienteId))
      .map((r) => [r.clienteId!, Number(r.total)])
  );
  const mapaEventos = new Map(
    conteoEventos.map((r) => [r.clienteId, Number(r.total)])
  );

  return (
    <SuperAdminClientesClient
      clientes={listaClientes.map((c) => ({
        ...c,
        totalUsuarios: mapaUsuarios.get(c.id) ?? 0,
        totalEventos: mapaEventos.get(c.id) ?? 0,
      }))}
    />
  );
}
