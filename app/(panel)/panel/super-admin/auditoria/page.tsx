import { desc, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { clientes } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { ServicioAuditoria } from "@/lib/services/ServicioAuditoria";
import { SuperAdminAuditoriaClient } from "@/components/panel/SuperAdminAuditoriaClient";

export const dynamic = "force-dynamic";

/**
 * Bitácora global de auditoría con filtros y visor Antes / Después para SUPER_ADMIN.
 */
export default async function SuperAdminAuditoriaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRol("SUPER_ADMIN");
  const sp = await searchParams;

  const rol = typeof sp.rol === "string" ? sp.rol : "";
  const entidad = typeof sp.entidad === "string" ? sp.entidad : "";
  const clienteId = typeof sp.clienteId === "string" ? sp.clienteId : "";
  const texto = typeof sp.texto === "string" ? sp.texto : "";

  const [resultado, listaClientes] = await Promise.all([
    ServicioAuditoria.listarAuditoria({
      rol: rol || undefined,
      entidad: entidad || undefined,
      clienteId: clienteId || undefined,
      texto: texto || undefined,
      limite: 100,
      offset: 0,
    }),
    db
      .select({ id: clientes.id, nombre: clientes.nombre })
      .from(clientes)
      .where(isNull(clientes.deletedAt))
      .orderBy(desc(clientes.createdAt)),
  ]);

  return (
    <SuperAdminAuditoriaClient
      registros={resultado.registros}
      total={resultado.total}
      filtrosIniciales={{ rol, entidad, clienteId, texto }}
      clientes={listaClientes}
    />
  );
}
