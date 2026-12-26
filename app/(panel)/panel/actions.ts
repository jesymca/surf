"use server";

import { signOut } from "@/lib/auth";
import { getCurrentUser } from "@/lib/permissions";
import { auditarAccionPanel } from "./_lib/accion-helpers";

/**
 * Cierra la sesión activa del usuario y redirige al formulario de acceso.
 */
export async function cerrarSesionPanelAction(): Promise<void> {
  const user = await getCurrentUser();
  if (user) {
    try {
      await auditarAccionPanel({
        usuario: user,
        accion: "LOGOUT",
        entidad: "auth",
        entidadId: user.id,
        motivo: "Cierre de sesión voluntario desde el panel privado",
      });
    } catch {
      // No bloquear cierre de sesión si falla la escritura aislada en bitácora
    }
  }
  await signOut({ redirectTo: "/login" });
}
