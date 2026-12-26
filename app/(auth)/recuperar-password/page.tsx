import type { Metadata } from "next";
import { RecuperarPasswordForm } from "./RecuperarPasswordForm";

export const metadata: Metadata = {
  title: "Recuperar contraseña",
  description:
    "Solicita el restablecimiento seguro de tu contraseña en SISTEMAS JH — Puerto Surf.",
};

/**
 * Página de solicitud de recuperación de contraseña.
 */
export default function RecuperarPasswordPage() {
  return <RecuperarPasswordForm />;
}
