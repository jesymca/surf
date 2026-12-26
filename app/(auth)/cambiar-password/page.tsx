import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obtenerUsuarioSesionSeguro } from "@/lib/queries/eventos";
import { CambiarPasswordForm } from "./CambiarPasswordForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cambiar contraseña",
  description:
    "Actualiza tu contraseña de acceso a SISTEMAS JH — Puerto Surf.",
  robots: { index: false, follow: false },
};

/**
 * Página de cambio obligatorio u ordinario de contraseña.
 */
export default async function CambiarPasswordPage() {
  const user = await obtenerUsuarioSesionSeguro();
  if (!user) {
    redirect("/login");
  }

  return (
    <CambiarPasswordForm
      forzado={user.passwordDebeCambiar}
      esDemo={user.rol === "DEMO" || user.esDemo}
      email={user.email ?? ""}
    />
  );
}
