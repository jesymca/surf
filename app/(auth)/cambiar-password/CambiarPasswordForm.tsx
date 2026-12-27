"use client";

import * as React from "react";
import Link from "next/link";
import { KeyRound, ShieldAlert } from "lucide-react";
import { CampoContrasena } from "@/components/ui/CampoContrasena";
import { useToast } from "@/components/ui/ToastProvider";
import { cambiarPasswordAction } from "./actions";

/**
 * Formulario de cambio forzado u ordinario de contraseña utilizando `<CampoContrasena />`
 * con botón ojo obligatorio en los 3 campos.
 */
export function CambiarPasswordForm({
  forzado,
  esDemo,
  email,
}: {
  forzado: boolean;
  esDemo: boolean;
  email: string;
}) {
  const toast = useToast();

  const [actual, setActual] = React.useState("");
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
      formData.set("actual", actual);
      formData.set("nueva", nueva);
      formData.set("confirmar", confirmar);

      const res = await cambiarPasswordAction(formData);
      if (res && !res.ok) {
        if (res.campos) setErroresCampo(res.campos);
        const msg = res.error ?? "No fue posible actualizar tu contraseña.";
        setErrorGeneral(msg);
        toast.error(msg, "Error al cambiar contraseña");
        return;
      }

      try {
        const csrfRes = await fetch("/api/auth/csrf", { cache: "no-store" });
        const csrfJson = (await csrfRes.json()) as { csrfToken?: string };
        await fetch("/api/auth/session", {
          method: "POST",
          headers: { "content-type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({
            csrfToken: csrfJson.csrfToken ?? "",
            data: { passwordDebeCambiar: false },
          }),
        });
      } catch {
        // Si fallara el refresco explícito, GET /panel o login renovará la sesión
      }

      toast.exito("Contraseña actualizada correctamente.");
      window.location.assign(res?.redirectTo || "/panel");
    } catch {
      const msg = "Ocurrió un inconveniente al actualizar tu contraseña.";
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
          <span>Seguridad de la cuenta</span>
        </div>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white">
          Cambiar contraseña
        </h1>
        <p className="mt-1.5 text-sm text-foam-dark">
          Cuenta: <strong className="text-white">{email}</strong>
        </p>
      </div>

      <div className="space-y-5 px-6 py-7 sm:px-8">
        {forzado ? (
          <div
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-sun-dark/45 bg-sand-light p-4 text-xs text-ocean"
          >
            <ShieldAlert
              className="mt-0.5 size-4 shrink-0 text-sun-dark"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              Por seguridad, debes definir una nueva contraseña personal antes de
              acceder al panel administrativo. La clave debe tener al menos 10
              caracteres, 1 mayúscula y 1 número.
            </p>
          </div>
        ) : null}

        {esDemo ? (
          <div className="space-y-4 rounded-xl border border-coral/35 bg-coral/10 p-4 text-sm text-coral">
            <p className="font-semibold">
              La cuenta Demo es de solo lectura y no permite cambiar su clave.
            </p>
            <Link
              href="/panel"
              className="inline-flex font-bold text-ocean underline"
            >
              Volver al panel Demo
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
                label="Contraseña actual"
                name="actual"
                autoComplete="current-password"
                required
                value={actual}
                onChange={(e) => setActual(e.target.value)}
                disabled={enviando}
                error={erroresCampo.actual}
                placeholder="Ingresa tu contraseña actual"
              />

              <CampoContrasena
                label="Nueva contraseña"
                name="nueva"
                autoComplete="new-password"
                required
                value={nueva}
                onChange={(e) => setNueva(e.target.value)}
                disabled={enviando}
                error={erroresCampo.nueva}
                hint="Mínimo 10 caracteres, al menos 1 mayúscula y 1 número."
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
                    ? "Actualizando clave..."
                    : "Guardar nueva contraseña"}
                </span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
