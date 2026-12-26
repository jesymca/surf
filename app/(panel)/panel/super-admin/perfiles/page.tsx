import { desc, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { clientes, usuarios } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { SuperAdminPerfilesClient } from "@/components/panel/SuperAdminPerfilesClient";

export const dynamic = "force-dynamic";

/**
 * Página CRUD global de usuarios y roles para SUPER_ADMIN.
 */
export default async function SuperAdminPerfilesPage() {
  await requireRol("SUPER_ADMIN");

  const [listaUsuarios, listaClientes] = await Promise.all([
    db.select().from(usuarios).orderBy(desc(usuarios.createdAt)),
    db
      .select({ id: clientes.id, nombre: clientes.nombre })
      .from(clientes)
      .where(isNull(clientes.deletedAt))
      .orderBy(desc(clientes.createdAt)),
  ]);

  const mapaClientes = new Map(listaClientes.map((c) => [c.id, c.nombre]));

  return (
    <SuperAdminPerfilesClient
      usuarios={listaUsuarios.map((u) => ({
        id: u.id,
        nombre: u.nombre,
        email: u.email,
        username: u.username,
        rol: u.rol,
        clienteId: u.clienteId,
        clienteNombre: u.clienteId ? mapaClientes.get(u.clienteId) ?? null : null,
        telefono: u.telefono,
        authProvider: u.authProvider,
        activo: u.activo,
        passwordDebeCambiar: u.passwordDebeCambiar,
        intentosFallidos: u.intentosFallidos,
        bloqueadoHasta: u.bloqueadoHasta,
        ultimoLoginAt: u.ultimoLoginAt,
        deletedAt: u.deletedAt,
      }))}
      clientes={listaClientes}
    />
  );
}
