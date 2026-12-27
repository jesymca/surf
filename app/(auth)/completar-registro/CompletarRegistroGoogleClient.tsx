"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  Compass,
  Loader2,
  ShieldCheck,
  UserPlus,
  Waves,
} from "lucide-react";
import { CampoDocumentoIdentidad } from "@/components/shared/CampoDocumentoIdentidad";
import { useToast } from "@/components/ui/ToastProvider";
import type { PerfilGoogleOnboarding } from "@/lib/auth/google-pendiente";
import {
  formatearDocumentoIdentidad,
  type TipoDocumentoIdentidad,
} from "@/lib/surf/documentos";
import {
  cancelarRegistroGoogleAction,
  completarRegistroGoogleAction,
} from "./actions";

const PERFILES_ONBOARDING: Array<{
  id: PerfilGoogleOnboarding;
  titulo: string;
  descripcion: string;
  icono: React.ReactNode;
}> = [
  {
    id: "FEDERACION",
    titulo: "Federación / Club",
    descripcion: "Administra campeonatos, sorteos, series y facturación.",
    icono: <Building2 className="size-4" aria-hidden="true" />,
  },
  {
    id: "INDEPENDIENTE",
    titulo: "Organizador Independiente",
    descripcion: "Crea eventos propios, transmisiones en vivo y paneles de jueces.",
    icono: <Compass className="size-4" aria-hidden="true" />,
  },
  {
    id: "JUEZ",
    titulo: "Juez Oficial",
    descripcion: "Registra tu cédula/pasaporte y ficha profesional para juzgar heats.",
    icono: <ShieldCheck className="size-4" aria-hidden="true" />,
  },
  {
    id: "SURFISTA",
    titulo: "Surfista",
    descripcion: "Registra tu perfil deportivo, procedencia y lista de campeonatos.",
    icono: <Waves className="size-4" aria-hidden="true" />,
  },
];

/**
 * Diálogo de primer ingreso con Google OAuth: pregunta explícitamente cómo desea
 * registrarse en la plataforma antes de crear la cuenta en base de datos.
 */
export function CompletarRegistroGoogleClient({
  email,
  nombreSugerido,
  avatarUrl,
  perfilSugerido = "FEDERACION",
}: {
  email: string;
  nombreSugerido: string;
  avatarUrl: string | null;
  perfilSugerido?: PerfilGoogleOnboarding;
}) {
  const router = useRouter();
  const toast = useToast();

  const [perfil, setPerfil] =
    React.useState<PerfilGoogleOnboarding>(perfilSugerido);

  const partesNombre = nombreSugerido.trim().toUpperCase().split(/\s+/);

  // Federación / Club / Independiente
  const [nombreResp, setNombreResp] = React.useState(nombreSugerido);
  const [nombreOrg, setNombreOrg] = React.useState("");
  const [subtipoOrg, setSubtipoOrg] = React.useState<"FEDERACION" | "CLUB">(
    "FEDERACION"
  );
  const [rif, setRif] = React.useState("");
  const [paisOrg, setPaisOrg] = React.useState("VE");
  const [telefono, setTelefono] = React.useState("");

  // Documento compartido Juez / Surfista
  const [tipoDoc, setTipoDoc] = React.useState<TipoDocumentoIdentidad>("V");
  const [numDoc, setNumDoc] = React.useState("");

  // Juez
  const [juezNombre, setJuezNombre] = React.useState(
    nombreSugerido.toUpperCase()
  );
  const [juezCargo, setJuezCargo] = React.useState("JUEZ DE PANEL");
  const [juezEspecialidad, setJuezEspecialidad] = React.useState("");
  const [juezCertificacion, setJuezCertificacion] = React.useState("");
  const [juezExperiencia, setJuezExperiencia] = React.useState("");
  const [juezPais, setJuezPais] = React.useState("VENEZUELA");
  const [juezCiudad, setJuezCiudad] = React.useState("");

  // Surfista
  const [surfNombre, setSurfNombre] = React.useState(partesNombre[0] ?? "");
  const [surfApellido, setSurfApellido] = React.useState(
    partesNombre.slice(1).join(" ") || ""
  );
  const [surfNacimiento, setSurfNacimiento] = React.useState("");
  const [surfGenero, setSurfGenero] = React.useState<"VARONES" | "DAMAS" | "MIXTO">(
    "VARONES"
  );
  const [surfPais, setSurfPais] = React.useState("VENEZUELA");
  const [surfEstado, setSurfEstado] = React.useState("");
  const [surfCiudad, setSurfCiudad] = React.useState("");
  const [surfPostura, setSurfPostura] = React.useState<"REGULAR" | "GOOFY">(
    "REGULAR"
  );
  const [surfDisciplina, setSurfDisciplina] = React.useState("TABLA CORTA");

  const [enviando, setEnviando] = React.useState(false);
  const [errorGeneral, setErrorGeneral] = React.useState<string | null>(null);

  const manejarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorGeneral(null);
    setEnviando(true);
    try {
      let res;
      if (perfil === "FEDERACION" || perfil === "INDEPENDIENTE") {
        res = await completarRegistroGoogleAction({
          perfilSeleccionado: perfil,
          nombreResponsable: nombreResp,
          nombreOrganizacion: nombreOrg,
          tipoOrganizacion:
            perfil === "INDEPENDIENTE"
              ? "ORGANIZADOR_INDEPENDIENTE"
              : subtipoOrg,
          rif,
          pais: paisOrg,
          telefono: telefono || null,
        });
      } else if (perfil === "JUEZ") {
        const docFmt = formatearDocumentoIdentidad(tipoDoc, numDoc);
        res = await completarRegistroGoogleAction({
          perfilSeleccionado: "JUEZ",
          nombreCompleto: juezNombre,
          tipoDocumento: tipoDoc,
          documento: docFmt ?? "",
          cargo: juezCargo,
          especialidad: juezEspecialidad || null,
          certificacion: juezCertificacion || null,
          experienciaAnos: juezExperiencia ? Number(juezExperiencia) : null,
          pais: juezPais,
          ciudad: juezCiudad || null,
          telefono: telefono || null,
        });
      } else {
        const docFmt = formatearDocumentoIdentidad(tipoDoc, numDoc);
        res = await completarRegistroGoogleAction({
          perfilSeleccionado: "SURFISTA",
          nombre: surfNombre,
          apellido: surfApellido,
          fechaNacimiento: surfNacimiento || null,
          genero: surfGenero,
          tipoDocumento: tipoDoc,
          documento: docFmt ?? "",
          procedenciaPais: surfPais,
          procedenciaEstado: surfEstado || null,
          procedenciaCiudad: surfCiudad || null,
          postura: surfPostura,
          disciplinaPrincipal: surfDisciplina,
          telefono: telefono || null,
        });
      }

      if (!res.ok) {
        const msg = res.error ?? "Verifica los campos ingresados.";
        setErrorGeneral(msg);
        toast.error(msg);
        return;
      }

      toast.exito("Cuenta creada e iniciada correctamente con Google.");
      router.push(res.redirectTo || "/panel");
      router.refresh();
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xl">
      <div className="bg-ocean px-6 py-6 text-white sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wider text-sun uppercase">
              <CheckCircle2 className="size-4" aria-hidden="true" />
              <span>Cuenta Google verificada · Primer ingreso</span>
            </span>
            <h1 className="font-display text-2xl font-extrabold text-white">
              ¿Cómo deseas registrarte en Puerto Surf?
            </h1>
          </div>
          <div className="flex items-center gap-2.5 rounded-xl bg-white/10 px-3 py-2 text-xs">
            {avatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={avatarUrl}
                alt={nombreSugerido}
                className="size-8 rounded-full object-cover"
              />
            ) : null}
            <div className="min-w-0">
              <p className="truncate font-bold text-white">{nombreSugerido}</p>
              <p className="truncate font-mono text-[11px] text-foam-dark">
                {email}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-6 p-6 sm:p-8">
        <div
          role="radiogroup"
          aria-label="Tipo de cuenta a crear"
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
        >
          {PERFILES_ONBOARDING.map((op) => {
            const activo = perfil === op.id;
            return (
              <button
                key={op.id}
                type="button"
                role="radio"
                aria-checked={activo}
                onClick={() => {
                  setPerfil(op.id);
                  setErrorGeneral(null);
                }}
                className={`boton-tactil flex items-start gap-2.5 rounded-xl border p-3.5 text-left transition-all ${
                  activo
                    ? "border-ocean bg-ocean text-white shadow-xs"
                    : "border-foam-dark bg-foam/35 text-ocean hover:bg-foam"
                }`}
              >
                <span
                  className={`mt-0.5 shrink-0 ${activo ? "text-sun" : "text-ocean-light"}`}
                >
                  {op.icono}
                </span>
                <div>
                  <p className="text-sm font-bold">{op.titulo}</p>
                  <p
                    className={`mt-0.5 text-xs ${
                      activo ? "text-foam-dark" : "text-slate-600"
                    }`}
                  >
                    {op.descripcion}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {errorGeneral ? (
          <div
            role="alert"
            className="rounded-xl border border-coral/35 bg-coral/10 px-4 py-3 text-sm font-medium text-coral-dark"
          >
            {errorGeneral}
          </div>
        ) : null}

        <form onSubmit={manejarSubmit} className="space-y-4">
          {perfil === "FEDERACION" || perfil === "INDEPENDIENTE" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="cg-resp"
                  className="block text-xs font-bold text-ocean"
                >
                  Nombre del responsable *
                </label>
                <input
                  id="cg-resp"
                  type="text"
                  required
                  value={nombreResp}
                  onChange={(e) => setNombreResp(e.target.value)}
                  className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm text-ocean"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="cg-org"
                  className="block text-xs font-bold text-ocean"
                >
                  {perfil === "INDEPENDIENTE"
                    ? "Nombre comercial o marca organizadora *"
                    : "Nombre de la federación o club *"}
                </label>
                <input
                  id="cg-org"
                  type="text"
                  required
                  value={nombreOrg}
                  onChange={(e) => setNombreOrg(e.target.value)}
                  placeholder="Ej. Circuito Surf Venezuela"
                  className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm text-ocean"
                />
              </div>

              {perfil === "FEDERACION" ? (
                <div className="space-y-1">
                  <label
                    htmlFor="cg-subtipo"
                    className="block text-xs font-bold text-ocean"
                  >
                    Tipo de organización
                  </label>
                  <select
                    id="cg-subtipo"
                    value={subtipoOrg}
                    onChange={(e) =>
                      setSubtipoOrg(e.target.value as "FEDERACION" | "CLUB")
                    }
                    className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean"
                  >
                    <option value="FEDERACION">Federación</option>
                    <option value="CLUB">Club de surf</option>
                  </select>
                </div>
              ) : null}

              <div className="space-y-1">
                <label
                  htmlFor="cg-rif"
                  className="block text-xs font-bold text-ocean"
                >
                  RIF de la organización *
                </label>
                <input
                  id="cg-rif"
                  type="text"
                  required
                  value={rif}
                  onChange={(e) => setRif(e.target.value.toUpperCase())}
                  placeholder="Ej. J-12345678-9"
                  className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 font-mono text-sm uppercase text-ocean"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="cg-pais"
                  className="block text-xs font-bold text-ocean"
                >
                  País
                </label>
                <input
                  id="cg-pais"
                  type="text"
                  value={paisOrg}
                  onChange={(e) => setPaisOrg(e.target.value.toUpperCase())}
                  className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="cg-tel-org"
                  className="block text-xs font-bold text-ocean"
                >
                  Teléfono (opcional)
                </label>
                <input
                  id="cg-tel-org"
                  type="text"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm text-ocean"
                />
              </div>
            </div>
          ) : perfil === "JUEZ" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1 sm:col-span-2">
                <label
                  htmlFor="cg-juez-nombre"
                  className="block text-xs font-bold text-ocean"
                >
                  Nombre completo del Juez *
                </label>
                <input
                  id="cg-juez-nombre"
                  type="text"
                  required
                  value={juezNombre}
                  onChange={(e) => setJuezNombre(e.target.value.toUpperCase())}
                  className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                />
              </div>

              <CampoDocumentoIdentidad
                idPrefijo="cg-juez-doc"
                label="Cédula (V-/E-) o Pasaporte *"
                tipo={tipoDoc}
                numero={numDoc}
                alCambiarTipo={setTipoDoc}
                alCambiarNumero={setNumDoc}
              />

              <div className="space-y-1">
                <label
                  htmlFor="cg-juez-cargo"
                  className="block text-xs font-bold text-ocean"
                >
                  Cargo *
                </label>
                <input
                  id="cg-juez-cargo"
                  type="text"
                  required
                  value={juezCargo}
                  onChange={(e) => setJuezCargo(e.target.value.toUpperCase())}
                  className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="cg-juez-esp"
                  className="block text-xs font-bold text-ocean"
                >
                  Especialidad
                </label>
                <input
                  id="cg-juez-esp"
                  type="text"
                  value={juezEspecialidad}
                  onChange={(e) =>
                    setJuezEspecialidad(e.target.value.toUpperCase())
                  }
                  placeholder="TABLA CORTA / BODYBOARD"
                  className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="cg-juez-cert"
                  className="block text-xs font-bold text-ocean"
                >
                  Certificación
                </label>
                <input
                  id="cg-juez-cert"
                  type="text"
                  value={juezCertificacion}
                  onChange={(e) =>
                    setJuezCertificacion(e.target.value.toUpperCase())
                  }
                  placeholder="ISA LEVEL 1"
                  className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="cg-juez-exp"
                  className="block text-xs font-bold text-ocean"
                >
                  Años de experiencia
                </label>
                <input
                  id="cg-juez-exp"
                  type="number"
                  min={0}
                  max={60}
                  value={juezExperiencia}
                  onChange={(e) => setJuezExperiencia(e.target.value)}
                  className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm text-ocean"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ocean">
                    País
                  </label>
                  <input
                    type="text"
                    value={juezPais}
                    onChange={(e) => setJuezPais(e.target.value.toUpperCase())}
                    className="w-full rounded-lg border border-foam-dark px-3 py-2.5 text-sm uppercase text-ocean"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ocean">
                    Ciudad
                  </label>
                  <input
                    type="text"
                    value={juezCiudad}
                    onChange={(e) => setJuezCiudad(e.target.value.toUpperCase())}
                    className="w-full rounded-lg border border-foam-dark px-3 py-2.5 text-sm uppercase text-ocean"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="cg-surf-nom"
                  className="block text-xs font-bold text-ocean"
                >
                  Nombre *
                </label>
                <input
                  id="cg-surf-nom"
                  type="text"
                  required
                  value={surfNombre}
                  onChange={(e) => setSurfNombre(e.target.value.toUpperCase())}
                  className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="cg-surf-ape"
                  className="block text-xs font-bold text-ocean"
                >
                  Apellido *
                </label>
                <input
                  id="cg-surf-ape"
                  type="text"
                  required
                  value={surfApellido}
                  onChange={(e) => setSurfApellido(e.target.value.toUpperCase())}
                  className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                />
              </div>

              <CampoDocumentoIdentidad
                idPrefijo="cg-surf-doc"
                label="Cédula (V-/E-) o Pasaporte *"
                tipo={tipoDoc}
                numero={numDoc}
                alCambiarTipo={setTipoDoc}
                alCambiarNumero={setNumDoc}
              />

              <div className="space-y-1">
                <label
                  htmlFor="cg-surf-dob"
                  className="block text-xs font-bold text-ocean"
                >
                  Fecha de nacimiento *
                </label>
                <input
                  id="cg-surf-dob"
                  type="date"
                  required
                  value={surfNacimiento}
                  onChange={(e) => setSurfNacimiento(e.target.value)}
                  className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm text-ocean"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="cg-surf-gen"
                  className="block text-xs font-bold text-ocean"
                >
                  Rama
                </label>
                <select
                  id="cg-surf-gen"
                  value={surfGenero}
                  onChange={(e) =>
                    setSurfGenero(e.target.value as "VARONES" | "DAMAS" | "MIXTO")
                  }
                  className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean"
                >
                  <option value="VARONES">VARONES</option>
                  <option value="DAMAS">DAMAS</option>
                  <option value="MIXTO">MIXTO</option>
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="cg-surf-post"
                  className="block text-xs font-bold text-ocean"
                >
                  Postura
                </label>
                <select
                  id="cg-surf-post"
                  value={surfPostura}
                  onChange={(e) =>
                    setSurfPostura(e.target.value as "REGULAR" | "GOOFY")
                  }
                  className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean"
                >
                  <option value="REGULAR">REGULAR</option>
                  <option value="GOOFY">GOOFY</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-ocean">
                  País de procedencia
                </label>
                <input
                  type="text"
                  value={surfPais}
                  onChange={(e) => setSurfPais(e.target.value.toUpperCase())}
                  className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ocean">
                    Estado *
                  </label>
                  <input
                    type="text"
                    required
                    value={surfEstado}
                    onChange={(e) => setSurfEstado(e.target.value.toUpperCase())}
                    className="w-full rounded-lg border border-foam-dark px-3 py-2.5 text-sm uppercase text-ocean"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ocean">
                    Ciudad
                  </label>
                  <input
                    type="text"
                    value={surfCiudad}
                    onChange={(e) => setSurfCiudad(e.target.value.toUpperCase())}
                    className="w-full rounded-lg border border-foam-dark px-3 py-2.5 text-sm uppercase text-ocean"
                  />
                </div>
              </div>

              <div className="space-y-1 sm:col-span-2">
                <label className="block text-xs font-bold text-ocean">
                  Disciplina principal
                </label>
                <input
                  type="text"
                  value={surfDisciplina}
                  onChange={(e) =>
                    setSurfDisciplina(e.target.value.toUpperCase())
                  }
                  className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                />
              </div>
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 border-t border-foam-dark pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              disabled={enviando}
              onClick={() => void cancelarRegistroGoogleAction()}
              className="boton-tactil min-h-[42px] rounded-xl border border-foam-dark px-4 py-2 text-xs font-semibold text-ocean hover:bg-foam"
            >
              Cancelar y volver a Iniciar sesión
            </button>

            <button
              type="submit"
              disabled={enviando}
              className="boton-tactil inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sun px-5 py-2.5 text-sm font-bold text-ocean-deep hover:bg-sun-dark disabled:opacity-55"
            >
              {enviando ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="size-4" aria-hidden="true" />
              )}
              <span>
                {enviando
                  ? "Creando cuenta..."
                  : "Completar registro e ingresar"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
