"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Compass,
  Info,
  LogIn,
  ShieldCheck,
  Sparkles,
  Waves,
} from "lucide-react";
import { CampoContrasena } from "@/components/ui/CampoContrasena";
import { useToast } from "@/components/ui/ToastProvider";
import type { PerfilGoogleOnboarding } from "@/lib/auth/google-pendiente";
import { BotonGoogleOAuth } from "../_components/BotonGoogleOAuth";
import { continuarConGoogleAction, iniciarSesionAction } from "./actions";

/** Propiedades del formulario cliente de inicio de sesión. */
export interface LoginFormProps {
  callbackUrl?: string;
  errorInicial?: string | null;
  modoDemoSugerido?: boolean;
}

const SELECTOR_PERFILES: Array<{
  id: PerfilGoogleOnboarding;
  titulo: string;
  subtitulo: string;
  icono: React.ReactNode;
}> = [
  {
    id: "FEDERACION",
    titulo: "Federación / Club",
    subtitulo: "Organizaciones afiliadas",
    icono: <Building2 className="size-4" aria-hidden="true" />,
  },
  {
    id: "INDEPENDIENTE",
    titulo: "Independiente",
    subtitulo: "Organizador autónomo",
    icono: <Compass className="size-4" aria-hidden="true" />,
  },
  {
    id: "JUEZ",
    titulo: "Juez Oficial",
    subtitulo: "Mesa de juzgamiento",
    icono: <ShieldCheck className="size-4" aria-hidden="true" />,
  },
  {
    id: "SURFISTA",
    titulo: "Surfista",
    subtitulo: "Atleta y trayectoria",
    icono: <Waves className="size-4" aria-hidden="true" />,
  },
];

const CUENTAS_PRUEBA = [
  {
    perfilId: "FEDERACION" as const,
    usuario: "federacion",
    clave: "federacion",
    titulo: "Federación / Club",
    descripcion:
      "Crea campeonatos, administra categorías, selecciona surfistas/jurados y transmite heats en vivo.",
    icono: <Building2 className="size-4 text-ocean" aria-hidden="true" />,
  },
  {
    perfilId: "JUEZ" as const,
    usuario: "juez",
    clave: "juez",
    titulo: "Juez Oficial",
    descripcion:
      "Gestiona tu ficha de jurado y puntúa olas en tiempo real únicamente en tus campeonatos asignados.",
    icono: <ShieldCheck className="size-4 text-ocean" aria-hidden="true" />,
  },
  {
    perfilId: "SURFISTA" as const,
    usuario: "surfista",
    clave: "surfista",
    titulo: "Surfista",
    descripcion:
      "Configura tu perfil deportivo en mayúsculas, documento, procedencia e historial de campeonatos.",
    icono: <Waves className="size-4 text-ocean" aria-hidden="true" />,
  },
] as const;

/**
 * Formulario de ingreso con identificador (`Correo o usuario`), `<CampoContrasena />`,
 * Google OAuth y tarjetas explicativas de perfiles de prueba (`federacion`, `juez`, `surfista`).
 */
export function LoginForm({
  callbackUrl = "/panel",
  errorInicial = null,
  modoDemoSugerido = false,
}: LoginFormProps) {
  const router = useRouter();
  const toast = useToast();

  const [perfilSeleccionado, setPerfilSeleccionado] =
    React.useState<PerfilGoogleOnboarding>("FEDERACION");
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

  const rellenarPrueba = (
    usuario: string,
    clave: string,
    titulo: string,
    perfilId: PerfilGoogleOnboarding
  ) => {
    setPerfilSeleccionado(perfilId);
    setIdentificador(usuario);
    setPassword(clave);
    setErroresCampo({});
    setErrorGeneral(null);
    toast.info(
      `Credenciales cargadas (${usuario} : ${clave}). Pulsa Iniciar sesión para entrar como ${titulo}.`,
      "Acceso de prueba listo"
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
    fd.set("perfilHint", perfilSeleccionado);
    await continuarConGoogleAction(fd);
  };

  return (
    <div className="w-full max-w-lg space-y-6">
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
            Accede a tu panel según tu rol: Federación, Juez, Surfista o Administrador.
          </p>
        </div>

        <div className="space-y-6 px-6 py-7 sm:px-8">
          <div className="space-y-2.5">
            <p className="text-xs font-bold tracking-wider text-ocean uppercase">
              ¿Con qué perfil deseas ingresar?
            </p>
            <div
              role="radiogroup"
              aria-label="Selector de tipo de cuenta"
              className="grid grid-cols-2 gap-2"
            >
              {SELECTOR_PERFILES.map((op) => {
                const activo = perfilSeleccionado === op.id;
                return (
                  <button
                    key={op.id}
                    type="button"
                    role="radio"
                    aria-checked={activo}
                    onClick={() => setPerfilSeleccionado(op.id)}
                    className={`boton-tactil flex items-start gap-2 rounded-xl border p-2.5 text-left transition-all ${
                      activo
                        ? "border-ocean bg-ocean text-white shadow-xs"
                        : "border-foam-dark bg-foam/40 text-ocean hover:bg-foam"
                    }`}
                  >
                    <span
                      className={`mt-0.5 shrink-0 ${activo ? "text-sun" : "text-ocean-light"}`}
                    >
                      {op.icono}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-bold">
                        {op.titulo}
                      </span>
                      <span
                        className={`block truncate text-[11px] ${
                          activo ? "text-foam-dark" : "text-slate-600"
                        }`}
                      >
                        {op.subtitulo}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-ocean-light/25 bg-foam/60 p-2.5 text-[11px] leading-snug text-slate-700">
              <Info className="mt-0.5 size-3.5 shrink-0 text-ocean-light" aria-hidden="true" />
              <p>
                Las cuentas se mantienen separadas. Si tu usuario o cuenta de Google ya
                está registrada en otra sección, el sistema abrirá automáticamente tu panel
                real correspondiente.
              </p>
            </div>
          </div>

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
                placeholder="federacion, juez, surfista o correo"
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
            ¿Nuevo en Puerto Surf? Elige tu perfil (Federación, Juez o Surfista) en{" "}
            <Link
              href="/registro"
              className="font-bold text-ocean underline-offset-2 hover:underline"
            >
              Crear cuenta aquí
            </Link>
          </p>
        </div>
      </div>

      {/* Tarjetas de acceso rápido a perfiles de prueba */}
      <section
        aria-label="Perfiles de prueba disponibles"
        className={`space-y-3 rounded-2xl border p-5 shadow-sm ${
          modoDemoSugerido
            ? "border-sun-dark bg-sand ring-2 ring-sun/60"
            : "border-sun-dark/45 bg-sand-light"
        }`}
      >
        <div className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-ocean">
          <Sparkles className="size-4 text-sun-dark" aria-hidden="true" />
          <span>Usuarios de prueba (explicación por perfil)</span>
        </div>

        <div className="space-y-2.5">
          {CUENTAS_PRUEBA.map((c) => (
            <div
              key={c.usuario}
              className="flex flex-col gap-2 rounded-xl border border-sun-dark/30 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {c.icono}
                  <span className="font-display text-xs font-bold text-ocean uppercase">
                    {c.titulo}
                  </span>
                  <span className="rounded bg-foam px-2 py-0.5 font-mono text-[11px] font-bold text-ocean">
                    {c.usuario} / {c.clave}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">
                  {c.descripcion}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  rellenarPrueba(c.usuario, c.clave, c.titulo, c.perfilId)
                }
                className="boton-tactil inline-flex min-h-[36px] shrink-0 items-center justify-center rounded-lg bg-sun px-3 py-1.5 text-xs font-bold text-ocean-deep hover:bg-sun-dark"
              >
                Usar {c.usuario}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
