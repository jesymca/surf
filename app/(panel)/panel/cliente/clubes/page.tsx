import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db/client";
import { clubes, surfistas } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { resolverClienteParaPanel } from "@/app/(panel)/panel/_lib/tenant-server";
import { ClienteClubesClient } from "@/components/panel/ClienteClubesClient";

export const dynamic = "force-dynamic";

/**
 * Página CRUD de clubes afiliados de la organización cliente.
 */
export default async function ClienteClubesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
  const sp = await searchParams;
  const clienteIdParam =
    typeof sp.clienteId === "string" ? sp.clienteId : undefined;

  const cliente = await resolverClienteParaPanel(user, clienteIdParam);

  const [listaClubes, conteos] = await Promise.all([
    db
      .select()
      .from(clubes)
      .where(and(eq(clubes.clienteId, cliente.id), isNull(clubes.deletedAt)))
      .orderBy(asc(clubes.nombre)),
    db
      .select({
        clubId: surfistas.clubId,
        total: sql<number>`count(*)`,
      })
      .from(surfistas)
      .where(
        and(eq(surfistas.clienteId, cliente.id), isNull(surfistas.deletedAt))
      )
      .groupBy(surfistas.clubId),
  ]);

  const mapaSurf = new Map(
    conteos
      .filter((c) => Boolean(c.clubId))
      .map((c) => [c.clubId!, Number(c.total)])
  );

  return (
    <ClienteClubesClient
      clienteId={cliente.id}
      clubes={listaClubes.map((c) => ({
        id: c.id,
        nombre: c.nombre,
        abreviatura: c.abreviatura,
        pais: c.pais,
        logoUrl: c.logoUrl,
        activo: c.activo,
        totalSurfistas: mapaSurf.get(c.id) ?? 0,
      }))}
    />
  );
}
