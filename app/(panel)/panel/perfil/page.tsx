import { eq } from "drizzle-orm";
import { db } from "@/db/client";
import { usuarios } from "@/db/schema";
import { requireAuth } from "@/lib/permissions";
import { PerfilClient } from "@/components/panel/PerfilClient";

export const dynamic = "force-dynamic";

/**
 * Página privada de perfil y cambio de contraseña para cualquier usuario autenticado.
 */
export default async function PerfilPage() {
  const user = await requireAuth();
  const usuarioDb = await db.query.usuarios.findFirst({
    where: eq(usuarios.id, user.id),
    with: {
      cliente: {
        columns: { nombre: true },
      },
    },
  });

  if (!usuarioDb) {
    return (
      <div className="rounded-2xl border border-coral/40 bg-white p-6 text-sm text-coral">
        No se pudo cargar tu información de perfil.
      </div>
    );
  }

  return (
    <PerfilClient
      perfil={{
        id: usuarioDb.id,
        nombre: usuarioDb.nombre,
        email: usuarioDb.email,
        username: usuarioDb.username,
        rol: usuarioDb.rol,
        telefono: usuarioDb.telefono,
        authProvider: usuarioDb.authProvider,
        esDemo: usuarioDb.rol === "DEMO" || user.esDemo,
        ultimoLoginAt: usuarioDb.ultimoLoginAt,
        clienteNombre: usuarioDb.cliente?.nombre ?? null,
      }}
    />
  );
}
