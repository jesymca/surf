import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AlertCircle } from "lucide-react";
import {
  COOKIE_LOGIN_HINT,
  leerCookieGooglePendiente,
  type PerfilGoogleOnboarding,
} from "@/lib/auth/google-pendiente";
import { obtenerUsuarioSesionSeguro } from "@/lib/queries/eventos";
import { CompletarRegistroGoogleClient } from "./CompletarRegistroGoogleClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Completar registro con Google",
  description:
    "Elige cómo deseas registrarte en SISTEMAS JH — Puerto Surf (Federación, Organizador Independiente, Juez o Surfista).",
};

/**
 * Pantalla de bienvenida para cuentas nuevas verificadas con Google OAuth.
 * Muestra la selección explícita de perfil antes de persistir el usuario en la plataforma.
 */
export default async function CompletarRegistroGooglePage() {
  const user = await obtenerUsuarioSesionSeguro();
  if (user) {
    redirect(user.passwordDebeCambiar ? "/cambiar-password" : "/panel");
  }

  const pendiente = await leerCookieGooglePendiente();
  if (!pendiente) {
    return (
      <div className="w-full max-w-md rounded-2xl border border-foam-dark bg-white p-6 text-center shadow-lg space-y-4">
        <AlertCircle className="mx-auto size-10 text-coral" aria-hidden="true" />
        <h1 className="font-display text-xl font-bold text-ocean">
          Sesión temporal de Google expirada
        </h1>
        <p className="text-sm text-slate-600">
          Para elegir cómo registrarte en Puerto Surf, inicia sesión nuevamente con tu cuenta de Google.
        </p>
        <Link
          href="/login"
          className="boton-tactil inline-flex min-h-[42px] items-center justify-center rounded-xl bg-ocean px-5 py-2 text-sm font-bold text-white hover:bg-ocean-deep"
        >
          Volver a Iniciar sesión
        </Link>
      </div>
    );
  }

  const cookieStore = await cookies();
  const hintRaw = cookieStore.get(COOKIE_LOGIN_HINT)?.value?.toUpperCase();
  const perfilSugerido: PerfilGoogleOnboarding =
    hintRaw === "INDEPENDIENTE" ||
    hintRaw === "JUEZ" ||
    hintRaw === "SURFISTA"
      ? hintRaw
      : "FEDERACION";

  return (
    <CompletarRegistroGoogleClient
      email={pendiente.email}
      nombreSugerido={pendiente.nombre}
      avatarUrl={pendiente.avatarUrl}
      perfilSugerido={perfilSugerido}
    />
  );
}
