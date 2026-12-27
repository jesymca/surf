import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { perfilesJurado, usuarios } from "@/db/schema";
import { requireAuth } from "@/lib/permissions";
import { obtenerPerfilSurfistaPorUsuario } from "@/lib/queries/surfistas";
import { PerfilClient } from "@/components/panel/PerfilClient";

export const dynamic = "force-dynamic";

/**
 * Página privada de perfil y cambio de contraseña para cualquier usuario autenticado.
 */
export default async function PerfilPage() {
  const user = await requireAuth();
  const [usuarioDb, fichaJurado, perfilSurfista] = await Promise.all([
    db.query.usuarios.findFirst({
      where: eq(usuarios.id, user.id),
      with: {
        cliente: {
          columns: { nombre: true },
        },
      },
    }),
    db.query.perfilesJurado.findFirst({
      where: and(
        eq(perfilesJurado.usuarioId, user.id),
        isNull(perfilesJurado.deletedAt)
      ),
    }),
    obtenerPerfilSurfistaPorUsuario(user.id),
  ]);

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
        fichaJurado: fichaJurado
          ? {
              nombreCompleto: fichaJurado.nombreCompleto,
              tipoDocumento: fichaJurado.tipoDocumento,
              documento: fichaJurado.documento,
              cargo: fichaJurado.cargo,
              especialidad: fichaJurado.especialidad,
              certificacion: fichaJurado.certificacion,
              experienciaAnos: fichaJurado.experienciaAnos,
              pais: fichaJurado.pais,
              ciudad: fichaJurado.ciudad,
              biografia: fichaJurado.biografia,
              telefono: fichaJurado.telefono,
              fotoUrl: fichaJurado.fotoUrl ?? usuarioDb.avatarUrl ?? null,
              publico: fichaJurado.publico,
              disponible: fichaJurado.disponible,
            }
          : null,
        perfilSurfista: perfilSurfista
          ? {
              id: perfilSurfista.id,
              nombre: perfilSurfista.nombre,
              apellido: perfilSurfista.apellido,
              documento: perfilSurfista.documento,
              disciplinaPrincipal: perfilSurfista.disciplinaPrincipal,
            }
          : null,
      }}
    />
  );
}
