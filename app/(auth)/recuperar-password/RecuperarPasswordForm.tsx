"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, Mail } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { solicitarRecuperacionAction } from "./actions";

/**
 * Formulario cliente para solicitar enlace temporal de restablecimiento de clave.
 */
export function RecuperarPasswordForm() {
  const toast = useToast();
  const [email, setEmail] = React.useState("");
  const [enviando, setEnviando] = React.useState(false);
  const [mensajeConfirmacion, setMensajeConfirmacion] = React.useState<
    string | null
  >(null);
  const [error, setError] = React.useState<string | null>(null);
  const emailId = React.useId();

  const manejarSubmit = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    setError(null);
    setMensajeConfirmacion(null);
    setEnviando(true);

    try {
      const formData = new FormData();
      formData.set("email", email);

      const res = await solicitarRecuperacionAction(formData);
      if (!res.ok) {
        const msg = res.error ?? "Verifica el correo ingresado.";
        setError(msg);
        toast.error(msg);
        return;
      }

      const msg =
        res.mensaje ??
        "Solicitud procesada. Revisa tu correo para continuar.";
      setMensajeConfirmacion(msg);
      toast.exito("Solicitud de recuperación registrada.");
    } catch {
      const msg = "No fue posible procesar tu solicitud en este momento.";
      setError(msg);
      toast.error(msg);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="w-full max-w-md overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xl">
      <div className="bg-ocean px-6 py-7 text-white sm:px-8">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-sun uppercase">
          <Mail className="size-4" aria-hidden="true" />
          <span>Recuperación de acceso</span>
        </div>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white">
          Recuperar contraseña
        </h1>
        <p className="mt-1.5 text-sm text-foam-dark">
          Ingresa tu correo electrónico registrado para generar un enlace de
          restablecimiento.
        </p>
      </div>

      <div className="space-y-5 px-6 py-7 sm:px-8">
        {mensajeConfirmacion ? (
          <div
            role="status"
            className="rounded-xl border border-[#86efac] bg-[#dcfce7] px-4 py-3 text-sm text-[#166534]"
          >
            {mensajeConfirmacion}
          </div>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-coral/35 bg-coral/10 px-4 py-3 text-sm font-medium text-coral"
          >
            {error}
          </div>
        ) : null}

        <form onSubmit={manejarSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor={emailId}
              className="block text-sm font-semibold text-ocean"
            >
              Correo electrónico{" "}
              <span className="text-coral" aria-hidden="true">
                *
              </span>
            </label>
            <input
              id={emailId}
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={enviando}
              placeholder="correo@federacion.org"
              className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean placeholder:text-slate-400 focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun/80"
            />
          </div>

          <button
            type="submit"
            disabled={enviando}
            className="boton-tactil inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-ocean px-4 py-2.5 font-display text-sm font-bold text-white shadow-sm hover:bg-ocean-deep disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Mail className="size-4" aria-hidden="true" />
            <span>
              {enviando ? "Procesando..." : "Solicitar restablecimiento"}
            </span>
          </button>
        </form>

        <div className="border-t border-foam-dark pt-4 text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ocean-light hover:text-ocean hover:underline"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Volver a iniciar sesión</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
