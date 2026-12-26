import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { usuarios } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { resolverClienteParaPanel } from "@/app/(panel)/panel/_lib/tenant-server";
import { ClientePerfilesClient } from "@/components/panel/ClientePerfilesClient";

export const dynamic = "force-dynamic";

/**
 * Página CRUD de equipo técnico (organizadores, jueces, lectores) del cliente.
 */
export default async function ClientePerfilesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
  const sp = await searchParams;
  const clienteIdParam =
    typeof sp.clienteId === "string" ? sp.clienteId : undefined;

  const cliente = await resolverClienteParaPanel(user, clienteIdParam);

  const lista = await db
    .select()
    .from(usuarios)
    .where(and(eq(usuarios.clienteId, cliente.id), isNull(usuarios.deletedAt)))
    .orderBy(asc(usuarios.nombre));

  return (
    <ClientePerfilesClient
      clienteId={cliente.id}
      usuarioActualId={user.id}
      perfiles={lista.map((u) => ({
        id: u.id,
        nombre: u.nombre,
        email: u.email,
        username: u.username,
        rol: u.rol,
        telefono: u.telefono,
        activo: u.activo,
        passwordDebeCambiar: u.passwordDebeCambiar,
        ultimoLoginAt: u.ultimoLoginAt,
      }))}
    />
  );
}
