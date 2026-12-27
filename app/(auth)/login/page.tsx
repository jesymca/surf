import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obtenerUsuarioSesionSeguro } from "@/lib/queries/eventos";
import { sanitizarCallbackUrl } from "../_lib/seguridad";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Iniciar sesión",
  description:
    "Inicia sesión en SISTEMAS JH — Puerto Surf con correo, usuario, Google OAuth o cuentas de prueba (federación, juez, surfista).",
};

const MENSAJES_ERROR_AUTH: Record<string, string> = {
  CredentialsSignin:
    "Correo/usuario o contraseña incorrectos, o cuenta temporalmente bloqueada.",
  AccessDenied: "El acceso con este proveedor fue denegado o la cuenta está suspendida.",
  Configuration: "El proveedor de autenticación no está disponible en este momento.",
  OAuthSignin: "No fue posible iniciar la conexión con Google.",
  OAuthCallbackError: "Ocurrió un inconveniente al regresar desde Google.",
};

/**
 * Página de inicio de sesión.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    callbackUrl?: string;
    error?: string;
    demo?: string;
  }>;
}) {
  const user = await obtenerUsuarioSesionSeguro();
  if (user) {
    redirect(user.passwordDebeCambiar ? "/cambiar-password" : "/panel");
  }

  const params = await searchParams;
  const callbackSeguro = sanitizarCallbackUrl(params.callbackUrl, "/panel");
  const errorInicial = params.error
    ? (MENSAJES_ERROR_AUTH[params.error] ??
      "No fue posible completar el inicio de sesión.")
    : null;

  return (
    <LoginForm
      callbackUrl={callbackSeguro}
      errorInicial={errorInicial}
      modoDemoSugerido={params.demo === "1"}
    />
  );
}
