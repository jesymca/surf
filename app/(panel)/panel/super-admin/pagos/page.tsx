import { desc, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { clientes } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { ServicioSuscripciones } from "@/lib/services/ServicioSuscripciones";
import { SuperAdminPagosClient } from "@/components/panel/SuperAdminPagosClient";

export const dynamic = "force-dynamic";

/**
 * Página de verificación y aprobación de declaraciones de pago para SUPER_ADMIN.
 */
export default async function SuperAdminPagosPage() {
  await requireRol("SUPER_ADMIN");

  const [declaraciones, listaClientes] = await Promise.all([
    ServicioSuscripciones.listarDeclaraciones(),
    db
      .select({
        id: clientes.id,
        nombre: clientes.nombre,
        esDemo: clientes.esDemo,
      })
      .from(clientes)
      .where(isNull(clientes.deletedAt))
      .orderBy(desc(clientes.createdAt)),
  ]);

  const mapaClientes = new Map(listaClientes.map((c) => [c.id, c.nombre]));

  return (
    <SuperAdminPagosClient
      declaraciones={declaraciones.map((d) => ({
        ...d,
        clienteNombre: mapaClientes.get(d.clienteId) ?? d.clienteId,
      }))}
      clientes={listaClientes}
    />
  );
}
