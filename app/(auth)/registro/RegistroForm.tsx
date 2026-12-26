"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, UserPlus, Waves } from "lucide-react";
import { CampoContrasena } from "@/components/ui/CampoContrasena";
import { useToast } from "@/components/ui/ToastProvider";
import { BotonGoogleOAuth } from "../_components/BotonGoogleOAuth";
import {
  registrarOrganizacionAction,
  registrarseConGoogleAction,
} from "./actions";

/**
 * Formulario público de registro gratuito para federaciones, clubes y organizadores.
 */
export function RegistroForm({
  consultaGratuitaActiva,
}: {
  consultaGratuitaActiva: boolean;
}) {
  const router = useRouter();
  const toast = useToast();

  const [nombre, setNombre] = React.useState("");
  const [nombreOrganizacion, setNombreOrganizacion] = React.useState("");
  const [tipoOrganizacion, setTipoOrganizacion] = React.useState<
    "FEDERACION" | "CLUB" | "ORGANIZADOR_INDEPENDIENTE"
  >("FEDERACION");
  const [pais, setPais] = React.useState("VE");
  const [email, setEmail] = React.useState("");
  const [telefono, setTelefono] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmarPassword, setConfirmarPassword] = React.useState("");
  const [erroresCampo, setErroresCampo] = React.useState<Record<string, string>>(
    {}
  );
  const [errorGeneral, setErrorGeneral] = React.useState<string | null>(null);
  const [enviando, setEnviando] = React.useState(false);

  const manejarSubmit = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    setErroresCampo({});
    setErrorGeneral(null);

    if (password !== confirmarPassword) {
      setErroresCampo({ confirmarPassword: "Las contraseñas no coinciden." });
      return;
    }

    setEnviando(true);
    try {
      const formData = new FormData();
      formData.set("nombre", nombre);
      formData.set("nombreOrganizacion", nombreOrganizacion);
      formData.set("tipoOrganizacion", tipoOrganizacion);
      formData.set("pais", pais);
      formData.set("email", email);
      formData.set("telefono", telefono);
      formData.set("password", password);
      formData.set("confirmarPassword", confirmarPassword);

      const res = await registrarOrganizacionAction(formData);
      if (!res.ok) {
        if (res.campos) setErroresCampo(res.campos);
        const msg =
          res.error ?? "Verifica los campos del formulario de registro.";
        setErrorGeneral(msg);
        toast.error(msg, "No se pudo completar el registro");
        return;
      }

      toast.exito(
        "Cuenta creada en modalidad Consulta Gratuita.",
        "Registro exitoso"
      );
      router.push(res.redirectTo || "/panel");
      router.refresh();
    } catch {
      const msg = "Ocurrió un inconveniente al registrar tu organización.";
      setErrorGeneral(msg);
      toast.error(msg);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xl">
      <div className="bg-ocean px-6 py-7 text-white sm:px-8">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-sun uppercase">
          <Waves className="size-4" aria-hidden="true" />
          <span>Modalidad Consulta Gratuita · SISTEMAS JH</span>
        </div>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Registro gratuito para federaciones y clubes
        </h1>
        <p className="mt-1.5 text-sm text-foam-dark">
          Crea la cuenta administrativa de tu organización para acceder al panel
          de consulta y activar tu temporada Anual o de 3 Años cuando lo
          necesites.
        </p>
      </div>

      <div className="space-y-6 px-6 py-7 sm:px-8">
        <div className="rounded-xl border border-sun-dark/35 bg-sand-light p-4 text-xs text-ocean">
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0 text-[#15803d]"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              Tu cuenta inicia en <strong>Consulta Gratuita</strong> sin
              vencimiento. Podrás explorar el panel y reportar el pago de
              Temporada Anual o de 3 Años vía Pago Móvil o USDT ERC-20 en el
              momento que desees publicar campeonatos.
            </p>
          </div>
        </div>

        {!consultaGratuitaActiva ? (
          <div
            role="alert"
            className="rounded-xl border border-coral/35 bg-coral/10 px-4 py-3 text-sm font-medium text-coral"
          >
            El alta en Consulta Gratuita está temporalmente deshabilitada por
            administración.
          </div>
        ) : null}

        {errorGeneral ? (
          <div
            role="alert"
            className="rounded-xl border border-coral/35 bg-coral/10 px-4 py-3 text-sm font-medium text-coral"
          >
            {errorGeneral}
          </div>
        ) : null}

        <form onSubmit={manejarSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="reg-nombre"
                className="block text-sm font-semibold text-ocean"
              >
                Nombre del responsable{" "}
                <span className="text-coral" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="reg-nombre"
                name="nombre"
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                disabled={enviando || !consultaGratuitaActiva}
                placeholder="Ej. María González"
                className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean placeholder:text-slate-400 focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun/80"
              />
              {erroresCampo.nombre ? (
                <p role="alert" className="text-xs font-medium text-coral">
                  {erroresCampo.nombre}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reg-org"
                className="block text-sm font-semibold text-ocean"
              >
                Nombre de la federación o club{" "}
                <span className="text-coral" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="reg-org"
                name="nombreOrganizacion"
                type="text"
                required
                value={nombreOrganizacion}
                onChange={(e) => setNombreOrganizacion(e.target.value)}
                disabled={enviando || !consultaGratuitaActiva}
                placeholder="Ej. Asociación de Surf La Guaira"
                className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean placeholder:text-slate-400 focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun/80"
              />
              {erroresCampo.nombreOrganizacion ? (
                <p role="alert" className="text-xs font-medium text-coral">
                  {erroresCampo.nombreOrganizacion}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="reg-tipo"
                className="block text-sm font-semibold text-ocean"
              >
                Tipo de organización{" "}
                <span className="text-coral" aria-hidden="true">
                  *
                </span>
              </label>
              <select
                id="reg-tipo"
                name="tipoOrganizacion"
                value={tipoOrganizacion}
                onChange={(e) =>
                  setTipoOrganizacion(
                    e.target.value as
                      | "FEDERACION"
                      | "CLUB"
                      | "ORGANIZADOR_INDEPENDIENTE"
                  )
                }
                disabled={enviando || !consultaGratuitaActiva}
                className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun/80"
              >
                <option value="FEDERACION">Federación o Asociación</option>
                <option value="CLUB">Club o Escuela de Surf</option>
                <option value="ORGANIZADOR_INDEPENDIENTE">
                  Organizador Independiente
                </option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reg-pais"
                className="block text-sm font-semibold text-ocean"
              >
                País{" "}
                <span className="text-coral" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="reg-pais"
                name="pais"
                type="text"
                required
                value={pais}
                onChange={(e) => setPais(e.target.value)}
                disabled={enviando || !consultaGratuitaActiva}
                placeholder="VE"
                className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean placeholder:text-slate-400 focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun/80"
              />
              {erroresCampo.pais ? (
                <p role="alert" className="text-xs font-medium text-coral">
                  {erroresCampo.pais}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="reg-email"
                className="block text-sm font-semibold text-ocean"
              >
                Correo electrónico oficial{" "}
                <span className="text-coral" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="reg-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={enviando || !consultaGratuitaActiva}
                placeholder="contacto@federacion.org"
                className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean placeholder:text-slate-400 focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun/80"
              />
              {erroresCampo.email ? (
                <p role="alert" className="text-xs font-medium text-coral">
                  {erroresCampo.email}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="reg-telefono"
                className="block text-sm font-semibold text-ocean"
              >
                Teléfono de contacto (opcional)
              </label>
              <input
                id="reg-telefono"
                name="telefono"
                type="tel"
                autoComplete="tel"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                disabled={enviando || !consultaGratuitaActiva}
                placeholder="+58 414 0000000"
                className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean placeholder:text-slate-400 focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun/80"
              />
              {erroresCampo.telefono ? (
                <p role="alert" className="text-xs font-medium text-coral">
                  {erroresCampo.telefono}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <CampoContrasena
              label="Contraseña"
              name="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={enviando || !consultaGratuitaActiva}
              error={erroresCampo.password}
              hint="Mínimo 8 caracteres, 1 mayúscula y 1 número."
              placeholder="Define una contraseña segura"
            />

            <CampoContrasena
              label="Confirmar contraseña"
              name="confirmarPassword"
              autoComplete="new-password"
              required
              value={confirmarPassword}
              onChange={(e) => setConfirmarPassword(e.target.value)}
              disabled={enviando || !consultaGratuitaActiva}
              error={erroresCampo.confirmarPassword}
              placeholder="Repite tu contraseña"
            />
          </div>

          <button
            type="submit"
            disabled={enviando || !consultaGratuitaActiva}
            className="boton-tactil inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-sun px-5 py-3 font-display text-sm font-bold text-ocean-deep shadow-sm hover:bg-sun-dark disabled:cursor-not-allowed disabled:opacity-60"
          >
            <UserPlus className="size-4" aria-hidden="true" />
            <span>
              {enviando
                ? "Creando organización..."
                : "Registrar en Consulta Gratuita"}
            </span>
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-foam-dark" />
          <span className="mx-3 shrink text-xs font-semibold tracking-wider text-slate-500 uppercase">
            o regístrate rápido con
          </span>
          <div className="flex-grow border-t border-foam-dark" />
        </div>

        <BotonGoogleOAuth
          etiqueta="Registrarse con Google"
          action={registrarseConGoogleAction}
        />

        <p className="text-center text-xs text-slate-600">
          ¿Ya tienes una cuenta en Puerto Surf?{" "}
          <Link
            href="/login"
            className="font-bold text-ocean underline-offset-2 hover:underline"
          >
            Inicia sesión aquí
          </Link>
        </p>
      </div>
    </div>
  );
}
