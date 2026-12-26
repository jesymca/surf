"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, KeyRound } from "lucide-react";
import { CampoContrasena } from "@/components/ui/CampoContrasena";
import { useToast } from "@/components/ui/ToastProvider";
import { restablecerPasswordAction } from "./actions";

/**
 * Formulario cliente para definir una nueva contraseña usando token temporal.
 */
export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const toast = useToast();

  const [nueva, setNueva] = React.useState("");
  const [confirmar, setConfirmar] = React.useState("");
  const [erroresCampo, setErroresCampo] = React.useState<Record<string, string>>(
    {}
  );
  const [errorGeneral, setErrorGeneral] = React.useState<string | null>(null);
  const [enviando, setEnviando] = React.useState(false);

  const manejarSubmit = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    setErroresCampo({});
    setErrorGeneral(null);

    if (nueva !== confirmar) {
      setErroresCampo({ confirmar: "Las contraseñas no coinciden." });
      return;
    }

    setEnviando(true);
    try {
      const formData = new FormData();
      formData.set("token", token);
      formData.set("nueva", nueva);
      formData.set("confirmar", confirmar);

      const res = await restablecerPasswordAction(formData);
      if (!res.ok) {
        if (res.campos) setErroresCampo(res.campos);
        const msg =
          res.error ?? "No fue posible restablecer tu contraseña.";
        setErrorGeneral(msg);
        toast.error(msg);
        return;
      }

      toast.exito(
        "Contraseña restablecida correctamente. Ya puedes iniciar sesión."
      );
      router.push("/login");
    } catch {
      const msg = "Ocurrió un error al restablecer la contraseña.";
      setErrorGeneral(msg);
      toast.error(msg);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xl">
      <div className="bg-ocean px-6 py-7 text-white sm:px-8">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-sun uppercase">
          <KeyRound className="size-4" aria-hidden="true" />
          <span>Restablecimiento seguro</span>
        </div>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white">
          Nueva contraseña
        </h1>
        <p className="mt-1.5 text-sm text-foam-dark">
          Define una nueva clave segura para recuperar el acceso a tu cuenta.
        </p>
      </div>

      <div className="space-y-5 px-6 py-7 sm:px-8">
        {!token ? (
          <div className="space-y-4">
            <div className="flex items-start gap-2.5 rounded-xl border border-coral/35 bg-coral/10 p-4 text-sm text-coral">
              <AlertTriangle
                className="mt-0.5 size-5 shrink-0"
                aria-hidden="true"
              />
              <p>
                Falta el token de recuperación en la dirección URL o el enlace
                es inválido.
              </p>
            </div>
            <Link
              href="/recuperar-password"
              className="boton-tactil inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-ocean px-4 py-2.5 text-sm font-bold text-white hover:bg-ocean-deep"
            >
              Solicitar nuevo enlace
            </Link>
          </div>
        ) : (
          <>
            {errorGeneral ? (
              <div
                role="alert"
                className="rounded-xl border border-coral/35 bg-coral/10 px-4 py-3 text-sm font-medium text-coral"
              >
                {errorGeneral}
              </div>
            ) : null}

            <form onSubmit={manejarSubmit} className="space-y-4" noValidate>
              <CampoContrasena
                label="Nueva contraseña"
                name="nueva"
                autoComplete="new-password"
                required
                value={nueva}
                onChange={(e) => setNueva(e.target.value)}
                disabled={enviando}
                error={erroresCampo.nueva}
                hint="Mínimo 10 caracteres, 1 mayúscula y 1 número."
                placeholder="Define tu nueva contraseña"
              />

              <CampoContrasena
                label="Confirmar contraseña"
                name="confirmar"
                autoComplete="new-password"
                required
                value={confirmar}
                onChange={(e) => setConfirmar(e.target.value)}
                disabled={enviando}
                error={erroresCampo.confirmar}
                placeholder="Repite la nueva contraseña"
              />

              <button
                type="submit"
                disabled={enviando}
                className="boton-tactil inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-sun px-4 py-2.5 font-display text-sm font-bold text-ocean-deep shadow-sm hover:bg-sun-dark disabled:cursor-not-allowed disabled:opacity-60"
              >
                <KeyRound className="size-4" aria-hidden="true" />
                <span>
                  {enviando
                    ? "Guardando contraseña..."
                    : "Restablecer contraseña"}
                </span>
              </button>
            </form>
          </>
        )}

        <div className="border-t border-foam-dark pt-4 text-center">
          <Link
            href="/login"
            className="text-xs font-semibold text-ocean-light hover:text-ocean hover:underline"
          >
            Volver a iniciar sesión
          </Link>
        </div>
      </div>
    </div>
  );
}
