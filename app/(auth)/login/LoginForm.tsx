"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, Sparkles, Waves } from "lucide-react";
import { CampoContrasena } from "@/components/ui/CampoContrasena";
import { useToast } from "@/components/ui/ToastProvider";
import { BotonGoogleOAuth } from "../_components/BotonGoogleOAuth";
import { continuarConGoogleAction, iniciarSesionAction } from "./actions";

/** Propiedades del formulario cliente de inicio de sesión. */
export interface LoginFormProps {
  callbackUrl?: string;
  errorInicial?: string | null;
  modoDemoSugerido?: boolean;
}

/**
 * Formulario de ingreso con identificador (`Correo o usuario`), `<CampoContrasena />`,
 * Google OAuth y tarjeta de acceso rápido Demo (`demo` / `demo`).
 */
export function LoginForm({
  callbackUrl = "/panel",
  errorInicial = null,
  modoDemoSugerido = false,
}: LoginFormProps) {
  const router = useRouter();
  const toast = useToast();

  const [identificador, setIdentificador] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [erroresCampo, setErroresCampo] = React.useState<Record<string, string>>(
    {}
  );
  const [errorGeneral, setErrorGeneral] = React.useState<string | null>(
    errorInicial
  );
  const [enviando, setEnviando] = React.useState(false);

  const identificadorId = React.useId();

  const rellenarDemo = () => {
    setIdentificador("demo");
    setPassword("demo");
    setErroresCampo({});
    setErrorGeneral(null);
    toast.info(
      "Credenciales demo cargadas (demo / demo). Pulsa Iniciar sesión para entrar.",
      "Modo Demo listo"
    );
  };

  const manejarSubmit = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    setErroresCampo({});
    setErrorGeneral(null);

    if (identificador.trim().length < 2) {
      setErroresCampo({
        identificador: "Ingresa tu correo electrónico o nombre de usuario.",
      });
      return;
    }

    if (!password) {
      setErroresCampo({ password: "Ingresa tu contraseña." });
      return;
    }

    setEnviando(true);
    try {
      const formData = new FormData();
      formData.set("identificador", identificador.trim());
      formData.set("password", password);
      formData.set("callbackUrl", callbackUrl);

      const resultado = await iniciarSesionAction(formData);
      if (!resultado.ok) {
        if (resultado.campos) setErroresCampo(resultado.campos);
        const msg =
          resultado.error ?? "No se pudo validar tus credenciales.";
        setErrorGeneral(msg);
        toast.error(msg, "Error al iniciar sesión");
        return;
      }

      toast.exito("Bienvenido a SISTEMAS JH — Puerto Surf.");
      router.push(resultado.redirectTo || "/panel");
      router.refresh();
    } catch {
      const msg = "Ocurrió un error inesperado al iniciar sesión.";
      setErrorGeneral(msg);
      toast.error(msg);
    } finally {
      setEnviando(false);
    }
  };

  const googleConCallback = async () => {
    const fd = new FormData();
    fd.set("callbackUrl", callbackUrl);
    await continuarConGoogleAction(fd);
  };

  return (
    <div className="w-full max-w-md space-y-6">
      <div className="overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xl">
        <div className="bg-ocean px-6 py-7 text-white sm:px-8">
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-sun uppercase">
            <Waves className="size-4" aria-hidden="true" />
            <span>SISTEMAS JH · Puerto Surf</span>
          </div>
          <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Iniciar sesión
          </h1>
          <p className="mt-1.5 text-sm text-foam-dark">
            Accede al panel de federación, juez, organizador o modo Demo.
          </p>
        </div>

        <div className="space-y-6 px-6 py-7 sm:px-8">
          {errorGeneral ? (
            <div
              role="alert"
              className="rounded-xl border border-coral/35 bg-coral/10 px-4 py-3 text-sm font-medium text-coral"
            >
              {errorGeneral}
            </div>
          ) : null}

          <form onSubmit={manejarSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <label
                htmlFor={identificadorId}
                className="block text-sm font-semibold text-ocean"
              >
                Correo o usuario
                <span className="ml-1 text-coral" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id={identificadorId}
                name="identificador"
                type="text"
                autoComplete="username"
                required
                value={identificador}
                onChange={(e) => setIdentificador(e.target.value)}
                disabled={enviando}
                placeholder="correo@federacion.org o usuario"
                aria-invalid={erroresCampo.identificador ? "true" : undefined}
                className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean placeholder:text-slate-400 focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun/80 disabled:opacity-65"
              />
              {erroresCampo.identificador ? (
                <p role="alert" className="text-xs font-medium text-coral">
                  {erroresCampo.identificador}
                </p>
              ) : null}
            </div>

            <CampoContrasena
              label="Contraseña"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={enviando}
              error={erroresCampo.password}
              placeholder="Ingresa tu contraseña"
            />

            <div className="flex items-center justify-end">
              <Link
                href="/recuperar-password"
                className="text-xs font-semibold text-ocean-light hover:text-ocean hover:underline"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </div>

            <button
              type="submit"
              disabled={enviando}
              className="boton-tactil inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-ocean px-4 py-2.5 font-display text-sm font-bold text-white shadow-sm hover:bg-ocean-deep disabled:cursor-not-allowed disabled:opacity-60"
            >
              <LogIn className="size-4" aria-hidden="true" />
              <span>{enviando ? "Verificando..." : "Iniciar sesión"}</span>
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-foam-dark" />
            <span className="mx-3 shrink text-xs font-semibold tracking-wider text-slate-500 uppercase">
              o continúa con
            </span>
            <div className="flex-grow border-t border-foam-dark" />
          </div>

          <BotonGoogleOAuth
            etiqueta="Continuar con Google"
            action={googleConCallback}
          />

          <p className="text-center text-xs text-slate-600">
            ¿Tu federación o club aún no tiene cuenta?{" "}
            <Link
              href="/registro"
              className="font-bold text-ocean underline-offset-2 hover:underline"
            >
              Regístrate gratis
            </Link>
          </p>
        </div>
      </div>

      {/* Tarjeta de acceso Demo */}
      <section
        aria-label="Acceso rápido de demostración"
        className={`rounded-2xl border p-5 shadow-sm ${
          modoDemoSugerido
            ? "border-sun-dark bg-sand ring-2 ring-sun/60"
            : "border-sun-dark/45 bg-sand-light"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-ocean">
              <Sparkles className="size-4 text-sun-dark" aria-hidden="true" />
              <span>Probar Modo Demo (Solo Lectura)</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-700">
              Explora el campeonato de ejemplo exclusivo del entorno Demo con
              todas las pestañas y PDFs habilitados.
            </p>
            <div className="mt-2 flex flex-wrap gap-2 pt-1 font-mono text-xs text-ocean">
              <span className="rounded-md border border-sun-dark/35 bg-white px-2.5 py-1">
                Usuario: <strong>demo</strong>
              </span>
              <span className="rounded-md border border-sun-dark/35 bg-white px-2.5 py-1">
                Clave: <strong>demo</strong>
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={rellenarDemo}
          className="boton-tactil mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-sun px-4 py-2 font-display text-xs font-bold text-ocean-deep shadow-xs hover:bg-sun-dark"
        >
          <Sparkles className="size-4" aria-hidden="true" />
          <span>Rellenar credenciales demo</span>
        </button>
      </section>
    </div>
  );
}
