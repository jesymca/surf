import { desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { clientes } from "@/db/schema";
import { ErrorPermisos, type UsuarioSesion } from "@/lib/permissions";

/**
 * Resuelve el registro de organización cliente objetivo para rutas `/panel/cliente/*`.
 * Para `ADMIN_CLIENTE` exige coincidencia exacta con `user.clienteId`.
 * Para `SUPER_ADMIN` permite inspeccionar un `clienteId` opcional o el primer cliente real.
 */
export async function resolverClienteParaPanel(
  user: UsuarioSesion,
  clienteIdParam?: string
) {
  if (user.rol === "SUPER_ADMIN") {
    if (clienteIdParam) {
      const buscado = await db.query.clientes.findFirst({
        where: eq(clientes.id, clienteIdParam),
      });
      if (buscado && !buscado.deletedAt) return buscado;
    }
    const primeroReal = await db.query.clientes.findFirst({
      where: isNull(clientes.deletedAt),
      orderBy: [desc(clientes.esDemo), desc(clientes.createdAt)],
    });
    if (primeroReal) return primeroReal;
  }

  if (!user.clienteId) {
    throw new ErrorPermisos(
      "Tu usuario no está asociado a ninguna organización.",
      403,
      "SIN_TENANT"
    );
  }

  const cliente = await db.query.clientes.findFirst({
    where: eq(clientes.id, user.clienteId),
  });

  if (!cliente || cliente.deletedAt) {
    throw new ErrorPermisos(
      "La organización asociada no existe o fue archivada.",
      403,
      "CLIENTE_INACTIVO"
    );
  }

  return cliente;
}
