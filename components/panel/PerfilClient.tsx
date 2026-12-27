"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  KeyRound,
  Save,
  ShieldAlert,
  ShieldCheck,
  User,
  Waves,
} from "lucide-react";
import {
  actualizarPerfilPropioAction,
  cambiarContrasenaPropiaAction,
  habilitarPerfilSurfistaDesdeJuezAction,
} from "@/app/(panel)/panel/perfil/actions";
import { CampoDocumentoIdentidad } from "@/components/shared/CampoDocumentoIdentidad";
import {
  FormularioFichaJurado,
  type FichaJuradoEditableDTO,
} from "@/components/shared/FormularioFichaJurado";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { CampoContrasena } from "@/components/ui/CampoContrasena";
import { useToast } from "@/components/ui/ToastProvider";
import {
  descomponerDocumento,
  formatearDocumentoIdentidad,
  type TipoDocumentoIdentidad,
} from "@/lib/surf/documentos";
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
  perfilSurfista?: {
    id: string;
    nombre: string;
    apellido: string;
    documento: string | null;
    disciplinaPrincipal: string | null;
  } | null;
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

  const partesNombre = perfil.nombre.trim().toUpperCase().split(/\s+/);
  const docJurado = descomponerDocumento(perfil.fichaJurado?.documento);
  const [surfNombre, setSurfNombre] = React.useState(partesNombre[0] ?? "");
  const [surfApellido, setSurfApellido] = React.useState(
    partesNombre.slice(1).join(" ") || "SURFISTA"
  );
  const [surfTipoDoc, setSurfTipoDoc] = React.useState<TipoDocumentoIdentidad>(
    perfil.fichaJurado?.tipoDocumento ?? docJurado.tipo
  );
  const [surfNumDoc, setSurfNumDoc] = React.useState(docJurado.numero);
  const [surfNacimiento, setSurfNacimiento] = React.useState("");
  const [surfGenero, setSurfGenero] = React.useState<"VARONES" | "DAMAS" | "MIXTO">(
    "VARONES"
  );
  const [surfPais, setSurfPais] = React.useState(
    perfil.fichaJurado?.pais ?? "VENEZUELA"
  );
  const [surfEstado, setSurfEstado] = React.useState(
    perfil.fichaJurado?.ciudad ?? "LA GUAIRA"
  );
  const [surfCiudad, setSurfCiudad] = React.useState(
    perfil.fichaJurado?.ciudad ?? ""
  );
  const [surfDisciplina, setSurfDisciplina] = React.useState("TABLA CORTA");
  const [activandoSurfista, setActivandoSurfista] = React.useState(false);

  const manejarHabilitarSurfista = async (e: React.FormEvent) => {
    e.preventDefault();
    const docFmt = formatearDocumentoIdentidad(surfTipoDoc, surfNumDoc);
    if (!docFmt) {
      toast.error("Ingresa tu cédula (V-/E-) o pasaporte para activar tu perfil deportivo.");
      return;
    }
    setActivandoSurfista(true);
    try {
      const res = await habilitarPerfilSurfistaDesdeJuezAction({
        nombre: surfNombre,
        apellido: surfApellido,
        fechaNacimiento: surfNacimiento,
        genero: surfGenero,
        tipoDocumento: surfTipoDoc,
        documento: docFmt,
        procedenciaPais: surfPais,
        procedenciaEstado: surfEstado,
        procedenciaCiudad: surfCiudad || null,
        disciplinaPrincipal: surfDisciplina,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Perfil de Surfista habilitado.");
      router.refresh();
    } finally {
      setActivandoSurfista(false);
    }
  };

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

      {!soloLectura && perfil.rol === "JUEZ" ? (
        <section className="rounded-2xl border border-ocean-light/30 bg-white p-5 shadow-xs space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-ocean text-sun">
                <Waves className="size-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-ocean">
                  Participar como Surfista (Perfil Dual)
                </h2>
                <p className="text-xs text-slate-600">
                  Como Juez Oficial puedes habilitar tu ficha deportiva para competir en eventos.
                  Por reglamento, nunca podrás puntuar un heat donde participes.
                </p>
              </div>
            </div>
            {perfil.perfilSurfista ? (
              <BadgeEstado estado="ACTIVO" etiqueta="Perfil de Surfista Activo" />
            ) : null}
          </div>

          {perfil.perfilSurfista ? (
            <div className="flex flex-col gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-xs text-emerald-950 space-y-1">
                <p className="font-bold uppercase">
                  {perfil.perfilSurfista.nombre} {perfil.perfilSurfista.apellido}{" "}
                  {perfil.perfilSurfista.documento
                    ? `· ${perfil.perfilSurfista.documento}`
                    : ""}
                </p>
                <p>
                  Tu perfil deportivo ya está habilitado. El sistema bloqueará automáticamente cualquier heat donde compitas dentro de tu mesa de juez.
                </p>
              </div>
              <Link
                href="/panel/surfista"
                className="boton-tactil inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-xl bg-ocean px-4 py-2 text-xs font-bold text-white hover:bg-ocean-deep"
              >
                <span>Ir a Mi Perfil de Surfista</span>
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <form onSubmit={manejarHabilitarSurfista} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ocean">
                    Nombre *
                  </label>
                  <input
                    type="text"
                    required
                    value={surfNombre}
                    onChange={(e) => setSurfNombre(e.target.value.toUpperCase())}
                    className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ocean">
                    Apellido *
                  </label>
                  <input
                    type="text"
                    required
                    value={surfApellido}
                    onChange={(e) => setSurfApellido(e.target.value.toUpperCase())}
                    className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
                  />
                </div>
                <CampoDocumentoIdentidad
                  idPrefijo="juez-surf-doc"
                  label="Cédula (V-/E-) o Pasaporte *"
                  tipo={surfTipoDoc}
                  numero={surfNumDoc}
                  alCambiarTipo={setSurfTipoDoc}
                  alCambiarNumero={setSurfNumDoc}
                />
                <div className="space-y-1">
                  <label
                    htmlFor="juez-surf-dob"
                    className="block text-xs font-bold text-ocean"
                  >
                    Fecha de nacimiento *
                  </label>
                  <input
                    id="juez-surf-dob"
                    type="date"
                    required
                    value={surfNacimiento}
                    onChange={(e) => setSurfNacimiento(e.target.value)}
                    className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ocean">
                    Rama
                  </label>
                  <select
                    value={surfGenero}
                    onChange={(e) =>
                      setSurfGenero(e.target.value as "VARONES" | "DAMAS" | "MIXTO")
                    }
                    className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                  >
                    <option value="VARONES">VARONES</option>
                    <option value="DAMAS">DAMAS</option>
                    <option value="MIXTO">MIXTO</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="juez-surf-estado"
                    className="block text-xs font-bold text-ocean"
                  >
                    Procedencia (País / Estado * / Ciudad)
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      value={surfPais}
                      onChange={(e) => setSurfPais(e.target.value.toUpperCase())}
                      placeholder="PAÍS"
                      className="w-full rounded-lg border border-foam-dark px-2 py-2 text-xs uppercase text-ocean"
                    />
                    <input
                      id="juez-surf-estado"
                      type="text"
                      required
                      value={surfEstado}
                      onChange={(e) => setSurfEstado(e.target.value.toUpperCase())}
                      placeholder="ESTADO *"
                      className="w-full rounded-lg border border-foam-dark px-2 py-2 text-xs uppercase text-ocean"
                    />
                    <input
                      type="text"
                      value={surfCiudad}
                      onChange={(e) => setSurfCiudad(e.target.value.toUpperCase())}
                      placeholder="CIUDAD"
                      className="w-full rounded-lg border border-foam-dark px-2 py-2 text-xs uppercase text-ocean"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ocean">
                    Disciplina principal
                  </label>
                  <input
                    type="text"
                    value={surfDisciplina}
                    onChange={(e) => setSurfDisciplina(e.target.value.toUpperCase())}
                    className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-foam/50 p-3">
                <p className="text-xs text-slate-700">
                  Nota: El sistema bloqueará automáticamente que puntúes heats donde participes como surfista.
                </p>
                <button
                  type="submit"
                  disabled={activandoSurfista}
                  className="boton-tactil inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-sun px-5 py-2 text-xs font-bold text-ocean-deep hover:bg-sun-dark disabled:opacity-55"
                >
                  <Waves className="size-4" aria-hidden="true" />
                  <span>
                    {activandoSurfista
                      ? "Habilitando..."
                      : "Habilitar mi perfil de Surfista"}
                  </span>
                </button>
              </div>
            </form>
          )}
        </section>
      ) : null}
    </div>
  );
}
