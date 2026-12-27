"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Save, ShieldAlert, ShieldCheck, User } from "lucide-react";
import {
  actualizarPerfilPropioAction,
  cambiarContrasenaPropiaAction,
} from "@/app/(panel)/panel/perfil/actions";
import {
  FormularioFichaJurado,
  type FichaJuradoEditableDTO,
} from "@/components/shared/FormularioFichaJurado";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { CampoContrasena } from "@/components/ui/CampoContrasena";
import { useToast } from "@/components/ui/ToastProvider";
import { ETIQUETAS_ROL, formatearFechaHora } from "./tipos";
import type { RolUsuario } from "@/types/next-auth";

export interface PerfilUsuarioDTO {
  id: string;
  nombre: string;
  email: string;
  username: string | null;
  rol: RolUsuario;
  telefono: string | null;
  authProvider: "credentials" | "google";
  esDemo: boolean;
  ultimoLoginAt: string | null;
  clienteNombre: string | null;
  fichaJurado: FichaJuradoEditableDTO | null;
}

/**
 * Vista interactiva del perfil propio con actualización de datos
 * y formulario seguro de cambio de contraseña con `<CampoContrasena />`.
 */
export function PerfilClient({ perfil }: { perfil: PerfilUsuarioDTO }) {
  const router = useRouter();
  const toast = useToast();

  const [nombre, setNombre] = React.useState(perfil.nombre);
  const [telefono, setTelefono] = React.useState(perfil.telefono ?? "");
  const [guardandoPerfil, setGuardandoPerfil] = React.useState(false);

  const [actual, setActual] = React.useState("");
  const [nueva, setNueva] = React.useState("");
  const [confirmar, setConfirmar] = React.useState("");
  const [cambiandoClave, setCambiandoClave] = React.useState(false);

  const soloLectura = perfil.esDemo || perfil.rol === "DEMO";
  const esGoogleSinClave = perfil.authProvider === "google";

  const manejarGuardarPerfil = async (e: React.FormEvent) => {
    e.preventDefault();
    if (soloLectura) {
      toast.aviso("El perfil DEMO es de solo lectura.");
      return;
    }
    setGuardandoPerfil(true);
    try {
      const res = await actualizarPerfilPropioAction({
        nombre,
        telefono: telefono.trim() || null,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Perfil actualizado.");
      router.refresh();
    } finally {
      setGuardandoPerfil(false);
    }
  };

  const manejarCambiarClave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (soloLectura) {
      toast.aviso("El perfil DEMO es de solo lectura.");
      return;
    }
    setCambiandoClave(true);
    try {
      const res = await cambiarContrasenaPropiaAction({
        actual,
        nueva,
        confirmar,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Contraseña cambiada.");
      setActual("");
      setNueva("");
      setConfirmar("");
      router.refresh();
    } finally {
      setCambiandoClave(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-foam-dark bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-ocean">
            Mi perfil y seguridad
          </h1>
          <p className="text-sm text-slate-600">
            Administra tus datos personales, organización vinculada y
            credenciales de acceso.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <BadgeEstado
            estado={soloLectura ? "DEMO" : "ACTIVO"}
            etiqueta={ETIQUETAS_ROL[perfil.rol]}
          />
        </div>
      </div>

      {soloLectura ? (
        <div className="flex items-start gap-3 rounded-2xl border border-sun-dark/40 bg-sand-light p-4 text-sm text-ocean">
          <ShieldAlert
            className="mt-0.5 size-5 shrink-0 text-sun-dark"
            aria-hidden="true"
          />
          <p>
            La cuenta <strong>demo / demo</strong> es de solo lectura. No es
            posible editar el nombre ni cambiar la contraseña compartida.
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Datos básicos */}
        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-ocean text-sun">
              <User className="size-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-ocean">
                Información de cuenta
              </h2>
              <p className="text-xs text-slate-600">
                Último acceso: {formatearFechaHora(perfil.ultimoLoginAt)}
              </p>
            </div>
          </div>

          <form onSubmit={manejarGuardarPerfil} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="perfil-email"
                className="block text-sm font-semibold text-ocean"
              >
                Correo electrónico
              </label>
              <input
                id="perfil-email"
                type="email"
                readOnly
                disabled
                value={perfil.email}
                className="w-full rounded-lg border border-foam-dark bg-foam/70 px-3.5 py-2.5 text-sm text-slate-600"
              />
            </div>

            {perfil.username ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="perfil-username"
                  className="block text-sm font-semibold text-ocean"
                >
                  Nombre de usuario
                </label>
                <input
                  id="perfil-username"
                  type="text"
                  readOnly
                  disabled
                  value={perfil.username}
                  className="w-full rounded-lg border border-foam-dark bg-foam/70 px-3.5 py-2.5 font-mono text-sm text-slate-600"
                />
              </div>
            ) : null}

            {perfil.clienteNombre ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="perfil-cliente"
                  className="block text-sm font-semibold text-ocean"
                >
                  Organización
                </label>
                <input
                  id="perfil-cliente"
                  type="text"
                  readOnly
                  disabled
                  value={perfil.clienteNombre}
                  className="w-full rounded-lg border border-foam-dark bg-foam/70 px-3.5 py-2.5 text-sm text-slate-600"
                />
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label
                htmlFor="perfil-nombre"
                className="block text-sm font-semibold text-ocean"
              >
                Nombre completo <span className="text-coral">*</span>
              </label>
              <input
                id="perfil-nombre"
                type="text"
                required
                minLength={2}
                maxLength={100}
                disabled={soloLectura || guardandoPerfil}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun disabled:bg-foam/60"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="perfil-telefono"
                className="block text-sm font-semibold text-ocean"
              >
                Teléfono de contacto
              </label>
              <input
                id="perfil-telefono"
                type="text"
                maxLength={30}
                disabled={soloLectura || guardandoPerfil}
                placeholder="Ej. +58 414 1448515"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun disabled:bg-foam/60"
              />
            </div>

            <button
              type="submit"
              disabled={soloLectura || guardandoPerfil}
              className="boton-tactil inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-ocean px-5 py-2.5 text-sm font-bold text-white hover:bg-ocean-deep disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto"
            >
              <Save className="size-4" aria-hidden="true" />
              <span>
                {guardandoPerfil ? "Guardando..." : "Guardar cambios"}
              </span>
            </button>
          </form>
        </section>

        {/* Cambio de contraseña */}
        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-ocean-light text-sun">
              <KeyRound className="size-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-ocean">
                Cambiar contraseña
              </h2>
              <p className="text-xs text-slate-600">
                Mínimo 10 caracteres, una letra mayúscula y un número.
              </p>
            </div>
          </div>

          {esGoogleSinClave ? (
            <div className="rounded-xl border border-foam-dark bg-foam/50 p-4 text-sm text-slate-700">
              Iniciaste sesión mediante <strong>Google OAuth</strong>. Tu
              autenticación está protegida y gestionada directamente por tu
              cuenta de Google.
            </div>
          ) : (
            <form onSubmit={manejarCambiarClave} className="space-y-4">
              <CampoContrasena
                id="clave-actual"
                label="Contraseña actual"
                required
                disabled={soloLectura || cambiandoClave}
                value={actual}
                onChange={(e) => setActual(e.target.value)}
                autoComplete="current-password"
                placeholder="Ingresa tu contraseña actual"
              />

              <CampoContrasena
                id="clave-nueva"
                label="Nueva contraseña"
                required
                disabled={soloLectura || cambiandoClave}
                value={nueva}
                onChange={(e) => setNueva(e.target.value)}
                autoComplete="new-password"
                placeholder="Mínimo 10 caracteres, 1 mayúscula y 1 número"
                hint="No puede coincidir con tu clave anterior ni con la clave semilla."
              />

              <CampoContrasena
                id="clave-confirmar"
                label="Confirmar nueva contraseña"
                required
                disabled={soloLectura || cambiandoClave}
                value={confirmar}
                onChange={(e) => setConfirmar(e.target.value)}
                autoComplete="new-password"
                placeholder="Repite la nueva contraseña"
              />

              <button
                type="submit"
                disabled={soloLectura || cambiandoClave}
                className="boton-tactil inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sun px-5 py-2.5 text-sm font-bold text-ocean-deep hover:bg-sun-dark disabled:cursor-not-allowed disabled:opacity-55 sm:w-auto"
              >
                <KeyRound className="size-4" aria-hidden="true" />
                <span>
                  {cambiandoClave
                    ? "Actualizando..."
                    : "Actualizar contraseña"}
                </span>
              </button>
            </form>
          )}
        </section>
      </div>

      {!soloLectura && (perfil.rol === "JUEZ" || perfil.fichaJurado !== null) ? (
        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-xl bg-ocean text-sun">
              <ShieldCheck className="size-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-ocean">
                Ficha Profesional de Jurado
              </h2>
              <p className="text-xs text-slate-600">
                Personaliza tu cargo, certificación, biografía y fotografía oficial
                visible en el directorio público.
              </p>
            </div>
          </div>

          <FormularioFichaJurado
            fichaInicial={perfil.fichaJurado}
            nombreUsuarioFallback={perfil.nombre}
            alGuardarExito={() => router.refresh()}
          />
        </section>
      ) : null}
    </div>
  );
}
