"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  Clock,
  ExternalLink,
  Loader2,
  Plus,
  Save,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Trophy,
  Waves,
} from "lucide-react";
import { solicitarAscensoAJuezAction } from "@/app/(panel)/panel/surfista/actions";
import { CampoDocumentoIdentidad } from "@/components/shared/CampoDocumentoIdentidad";
import { useConfirmar } from "@/components/ui/ModalConfirmacion";
import { useToast } from "@/components/ui/ToastProvider";
import type {
  CampeonatoCatalogoDTO,
  ParticipacionSurfistaDTO,
} from "@/lib/queries/surfistas";
import {
  descomponerDocumento,
  formatearDocumentoIdentidad,
  type TipoDocumentoIdentidad,
} from "@/lib/surf/documentos";

export interface PerfilSurfistaPanelDTO {
  id: string;
  nombre: string;
  apellido: string;
  fechaNacimiento: string | null;
  genero: "VARONES" | "DAMAS" | "MIXTO";
  tipoDocumento: "V" | "E" | "PASAPORTE";
  documento: string | null;
  nacionalidad: string | null;
  procedenciaPais: string | null;
  procedenciaEstado: string | null;
  procedenciaCiudad: string | null;
  postura: "REGULAR" | "GOOFY";
  disciplinaPrincipal: string | null;
  categoriaHabitual: string | null;
  telefono: string | null;
  biografia: string | null;
  fotoUrl: string | null;
  publico: boolean;
  participaciones: ParticipacionSurfistaDTO[];
}

/**
 * Panel exclusivo para el rol SURFISTA: únicamente permite editar su ficha
 * deportiva (normalizada en MAYÚSCULAS, con cédula V-/E-/Pasaporte y foto R2)
 * y gestionar sus campeonatos participados alimentando el catálogo compartido.
 */
export interface SolicitudRolJuezResumenDTO {
  id: string;
  estado: "PENDIENTE" | "APROBADA" | "RECHAZADA";
  cargoDeseado: string;
  especialidad: string | null;
  certificacion: string | null;
  experienciaAnos: number | null;
  motivacion: string;
  respuestaAdmin: string | null;
  createdAt: string;
  revisadoAt: string | null;
}

export function SurfistaPerfilPanelClient({
  rolUsuario = "SURFISTA",
  solicitudJuezInicial = null,
  perfilInicial,
  usuarioNombreFallback,
  campeonatosIniciales,
}: {
  rolUsuario?: string;
  solicitudJuezInicial?: SolicitudRolJuezResumenDTO | null;
  perfilInicial: PerfilSurfistaPanelDTO | null;
  usuarioNombreFallback: string;
  campeonatosIniciales: CampeonatoCatalogoDTO[];
}) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();

  const partesFallback = usuarioNombreFallback
    .trim()
    .toUpperCase()
    .split(/\s+/);
  const docInit = descomponerDocumento(perfilInicial?.documento);

  const [perfilId, setPerfilId] = React.useState<string | null>(
    perfilInicial?.id ?? null
  );
  const [nombre, setNombre] = React.useState(
    (perfilInicial?.nombre ?? partesFallback[0] ?? "").toUpperCase()
  );
  const [apellido, setApellido] = React.useState(
    (
      perfilInicial?.apellido ??
      partesFallback.slice(1).join(" ") ??
      ""
    ).toUpperCase()
  );
  const [fechaNacimiento, setFechaNacimiento] = React.useState(
    perfilInicial?.fechaNacimiento ?? ""
  );
  const [genero, setGenero] = React.useState<"VARONES" | "DAMAS" | "MIXTO">(
    perfilInicial?.genero ?? "VARONES"
  );
  const [tipoDocumento, setTipoDocumento] =
    React.useState<TipoDocumentoIdentidad>(
      perfilInicial?.tipoDocumento ?? docInit.tipo
    );
  const [numeroDocumento, setNumeroDocumento] = React.useState(docInit.numero);
  const [procedenciaPais, setProcedenciaPais] = React.useState(
    (perfilInicial?.procedenciaPais ?? "VENEZUELA").toUpperCase()
  );
  const [procedenciaEstado, setProcedenciaEstado] = React.useState(
    (perfilInicial?.procedenciaEstado ?? "").toUpperCase()
  );
  const [procedenciaCiudad, setProcedenciaCiudad] = React.useState(
    (perfilInicial?.procedenciaCiudad ?? "").toUpperCase()
  );
  const [postura, setPostura] = React.useState<"REGULAR" | "GOOFY">(
    perfilInicial?.postura ?? "REGULAR"
  );
  const [disciplinaPrincipal, setDisciplinaPrincipal] = React.useState(
    (perfilInicial?.disciplinaPrincipal ?? "TABLA CORTA").toUpperCase()
  );
  const [categoriaHabitual, setCategoriaHabitual] = React.useState(
    (perfilInicial?.categoriaHabitual ?? "").toUpperCase()
  );
  const [telefono, setTelefono] = React.useState(perfilInicial?.telefono ?? "");
  const [biografia, setBiografia] = React.useState(
    perfilInicial?.biografia ?? ""
  );
  const [publico, setPublico] = React.useState(perfilInicial?.publico ?? true);
  const [fotoUrlActual, setFotoUrlActual] = React.useState<string | null>(
    perfilInicial?.fotoUrl ?? null
  );
  const [archivoFoto, setArchivoFoto] = React.useState<File | null>(null);
  const [previewLocal, setPreviewLocal] = React.useState<string | null>(null);
  const [guardandoPerfil, setGuardandoPerfil] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  // Participaciones en campeonatos + buscador en tiempo real sobre catálogo compartido
  const [participaciones, setParticipaciones] = React.useState<
    ParticipacionSurfistaDTO[]
  >(perfilInicial?.participaciones ?? []);
  const [nombreCamp, setNombreCamp] = React.useState("");
  const [anioCamp, setAnioCamp] = React.useState(String(new Date().getFullYear()));
  const [lugarCamp, setLugarCamp] = React.useState("");
  const [catCamp, setCatCamp] = React.useState("");
  const [discCamp, setDiscCamp] = React.useState("TABLA CORTA");
  const [resultadoCamp, setResultadoCamp] = React.useState("");
  const [sugerenciasCamp, setSugerenciasCamp] = React.useState<
    CampeonatoCatalogoDTO[]
  >(campeonatosIniciales);
  const [buscandoCamp, setBuscandoCamp] = React.useState(false);
  const [agregandoCamp, setAgregandoCamp] = React.useState(false);

  // Solicitud de ascenso a Juez Oficial (solo cuentas SURFISTA)
  const [cargoSol, setCargoSol] = React.useState("JUEZ DE PANEL");
  const [especialidadSol, setEspecialidadSol] = React.useState("");
  const [certificacionSol, setCertificacionSol] = React.useState("");
  const [experienciaSol, setExperienciaSol] = React.useState("");
  const [motivacionSol, setMotivacionSol] = React.useState("");
  const [enviandoSolicitud, setEnviandoSolicitud] = React.useState(false);

  const manejarSolicitarJuez = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnviandoSolicitud(true);
    try {
      const res = await solicitarAscensoAJuezAction({
        cargoSolicitado: cargoSol,
        especialidad: especialidadSol.trim() || null,
        certificacion: certificacionSol.trim() || null,
        experienciaAnos: experienciaSol.trim() ? Number(experienciaSol) : null,
        motivo: motivacionSol,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Solicitud enviada al Super Administrador.");
      setMotivacionSol("");
      router.refresh();
    } finally {
      setEnviandoSolicitud(false);
    }
  };

  React.useEffect(() => {
    return () => {
      if (previewLocal) URL.revokeObjectURL(previewLocal);
    };
  }, [previewLocal]);

  // Búsqueda en tiempo real de campeonatos ya registrados por otros surfistas o de la plataforma
  React.useEffect(() => {
    let cancelado = false;
    const t = setTimeout(async () => {
      setBuscandoCamp(true);
      try {
        const resp = await fetch(
          `/api/campeonatos-catalogo?q=${encodeURIComponent(nombreCamp.trim())}&limite=20`,
          { cache: "no-store" }
        );
        if (!resp.ok) return;
        const json = (await resp.json()) as {
          ok: boolean;
          campeonatos?: CampeonatoCatalogoDTO[];
        };
        if (!cancelado && json.ok && json.campeonatos) {
          setSugerenciasCamp(json.campeonatos);
        }
      } catch {
        // Silenciar error transitorio al escribir
      } finally {
        if (!cancelado) setBuscandoCamp(false);
      }
    }, 160);
    return () => {
      cancelado = true;
      clearTimeout(t);
    };
  }, [nombreCamp]);

  const manejarSeleccionFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Selecciona una imagen JPG, PNG, WebP o AVIF.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("La imagen no puede superar los 5 MB.");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewLocal((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setArchivoFoto(file);
  };

  const manejarGuardarPerfil = async (e: React.FormEvent) => {
    e.preventDefault();
    const doc = formatearDocumentoIdentidad(tipoDocumento, numeroDocumento);
    if (!doc) {
      toast.error("Ingresa tu número de cédula (V-/E-) o pasaporte.");
      return;
    }
    setGuardandoPerfil(true);
    try {
      const fd = new FormData();
      fd.append("nombre", nombre.toUpperCase());
      fd.append("apellido", apellido.toUpperCase());
      fd.append("fechaNacimiento", fechaNacimiento);
      fd.append("genero", genero);
      fd.append("tipoDocumento", tipoDocumento);
      fd.append("documento", doc);
      fd.append(
        "nacionalidad",
        procedenciaPais.slice(0, 2).toUpperCase() || "VE"
      );
      fd.append("procedenciaPais", procedenciaPais.toUpperCase());
      fd.append("procedenciaEstado", procedenciaEstado.toUpperCase());
      fd.append("procedenciaCiudad", procedenciaCiudad.toUpperCase());
      fd.append("postura", postura);
      fd.append("disciplinaPrincipal", disciplinaPrincipal.toUpperCase());
      fd.append("categoriaHabitual", categoriaHabitual.toUpperCase());
      fd.append("telefono", telefono);
      fd.append("biografia", biografia);
      fd.append("publico", String(publico));
      if (fotoUrlActual) fd.append("fotoUrl", fotoUrlActual);
      if (archivoFoto) fd.append("foto", archivoFoto);

      const resp = await fetch("/api/surfistas/mi-perfil", {
        method: "PUT",
        body: fd,
      });
      const json = (await resp.json()) as {
        ok: boolean;
        mensaje?: string;
        error?: string;
        perfil?: { id: string; fotoUrl?: string | null };
      };
      if (!resp.ok || !json.ok) {
        toast.error(json.error ?? "No se pudo guardar tu perfil.");
        return;
      }
      if (json.perfil) {
        setPerfilId(json.perfil.id);
        setFotoUrlActual(json.perfil.fotoUrl ?? null);
        setArchivoFoto(null);
        setPreviewLocal((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
      }
      toast.exito(json.mensaje ?? "Perfil de surfista guardado.");
      router.refresh();
    } catch {
      toast.error("Error de red al guardar tu perfil.");
    } finally {
      setGuardandoPerfil(false);
    }
  };

  const manejarAgregarCampeonato = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombreCamp.trim()) {
      toast.error("Escribe o selecciona el nombre del campeonato.");
      return;
    }
    setAgregandoCamp(true);
    try {
      const resp = await fetch("/api/surfistas/mi-perfil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombreCampeonato: nombreCamp.toUpperCase(),
          anio: anioCamp.trim() ? Number(anioCamp) : null,
          lugar: lugarCamp.toUpperCase() || null,
          categoria: catCamp.toUpperCase() || null,
          disciplina: discCamp.toUpperCase() || null,
          resultado: resultadoCamp.toUpperCase() || null,
        }),
      });
      const json = (await resp.json()) as {
        ok: boolean;
        mensaje?: string;
        error?: string;
        participacion?: ParticipacionSurfistaDTO;
      };
      if (!resp.ok || !json.ok || !json.participacion) {
        toast.error(json.error ?? "No se pudo registrar el campeonato.");
        return;
      }

      const nueva = json.participacion;
      setParticipaciones((prev) => {
        const existe = prev.some((p) => p.id === nueva.id);
        return existe
          ? prev.map((p) => (p.id === nueva.id ? nueva : p))
          : [nueva, ...prev];
      });
      setNombreCamp("");
      setLugarCamp("");
      setCatCamp("");
      setResultadoCamp("");
      toast.exito(
        json.mensaje ??
          "Campeonato añadido y disponible para toda la comunidad."
      );
      router.refresh();
    } catch {
      toast.error("Error de red al guardar el campeonato.");
    } finally {
      setAgregandoCamp(false);
    }
  };

  const manejarEliminarCampeonato = async (participacionId: string) => {
    const ok = await confirmar({
      titulo: "Quitar campeonato de tu historial",
      mensaje:
        "Se quitará este campeonato de tu perfil de surfista. ¿Deseas continuar?",
      textoConfirmar: "Quitar",
      variante: "peligro",
    });
    if (!ok) return;

    const resp = await fetch(
      `/api/surfistas/mi-perfil?participacionId=${encodeURIComponent(participacionId)}`,
      { method: "DELETE" }
    );
    const json = (await resp.json()) as { ok: boolean; error?: string };
    if (!resp.ok || !json.ok) {
      toast.error(json.error ?? "No se pudo quitar la participación.");
      return;
    }
    setParticipaciones((prev) => prev.filter((p) => p.id !== participacionId));
    toast.exito("Participación eliminada de tu perfil.");
    router.refresh();
  };

  const imagenMostrar = previewLocal || fotoUrlActual;

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col gap-4 rounded-2xl border border-ocean-light bg-ocean p-5 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sun px-3 py-0.5 text-xs font-bold text-ocean-deep uppercase">
            <Waves className="size-3.5" aria-hidden="true" />
            PERFIL DEL SURFISTA
          </span>
          <h1 className="font-display text-2xl font-bold uppercase sm:text-3xl">
            MI PERFIL DEPORTIVO Y CAMPEONATOS
          </h1>
          <p className="text-sm text-foam-dark">
            Todos tus datos y campeonatos se guardan normalizados en MAYÚSCULAS
            para el directorio público de surfistas.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {perfilId ? (
            <Link
              href={`/surfistas/${perfilId}`}
              className="boton-tactil inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-sun px-4 py-2 text-xs font-bold uppercase text-ocean-deep hover:bg-sun-dark"
            >
              <span>VER MI FICHA PÚBLICA</span>
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null}
          <Link
            href="/surfistas"
            className="boton-tactil inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold uppercase text-white hover:bg-white/20"
          >
            <span>DIRECTORIO /SURFISTAS</span>
          </Link>
        </div>
      </div>

      {/* Formulario principal de datos del surfista */}
      <form
        onSubmit={(e) => void manejarGuardarPerfil(e)}
        className="space-y-5 rounded-2xl border border-foam-dark bg-white p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-foam-dark bg-foam/30 p-4">
          {imagenMostrar ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={imagenMostrar}
              alt="Foto oficial del surfista"
              className="size-24 shrink-0 rounded-2xl border border-foam-dark object-cover shadow-xs"
            />
          ) : (
            <div className="flex size-24 shrink-0 items-center justify-center rounded-2xl bg-ocean font-display text-2xl font-extrabold text-sun">
              {`${nombre.charAt(0)}${apellido.charAt(0)}`.toUpperCase() || "SF"}
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-sm font-bold uppercase text-ocean">
              FOTOGRAFÍA OFICIAL DEL SURFISTA (CLOUDFLARE R2)
            </p>
            <p className="text-xs text-slate-600">
              Vista previa instantánea en tiempo real antes de guardar (máx. 5 MB).
            </p>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="boton-tactil inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-ocean px-3.5 py-1.5 text-xs font-bold text-white hover:bg-ocean-deep"
            >
              <Camera className="size-3.5" aria-hidden="true" />
              <span>{imagenMostrar ? "Cambiar fotografía" : "Subir fotografía"}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="sr-only"
              onChange={manejarSeleccionFoto}
            />
          </div>
        </div>

        <CampoDocumentoIdentidad
          idPrefijo="surf-panel-doc"
          obligatorio
          tipo={tipoDocumento}
          numero={numeroDocumento}
          alCambiarTipo={setTipoDocumento}
          alCambiarNumero={setNumeroDocumento}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">
              NOMBRES <span className="text-coral">*</span>
            </label>
            <input
              type="text"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value.toUpperCase())}
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">
              APELLIDOS <span className="text-coral">*</span>
            </label>
            <input
              type="text"
              required
              value={apellido}
              onChange={(e) => setApellido(e.target.value.toUpperCase())}
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">
              FECHA DE NACIMIENTO <span className="text-coral">*</span>
            </label>
            <input
              type="date"
              required
              value={fechaNacimiento}
              onChange={(e) => setFechaNacimiento(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">
              DIVISIÓN <span className="text-coral">*</span>
            </label>
            <select
              value={genero}
              onChange={(e) => setGenero(e.target.value as typeof genero)}
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
            >
              <option value="VARONES">VARONES</option>
              <option value="DAMAS">DAMAS</option>
              <option value="MIXTO">MIXTO</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">
              PAÍS DE PROCEDENCIA <span className="text-coral">*</span>
            </label>
            <input
              type="text"
              required
              value={procedenciaPais}
              onChange={(e) => setProcedenciaPais(e.target.value.toUpperCase())}
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">
              ESTADO / REGIÓN DE PROCEDENCIA{" "}
              <span className="text-coral">*</span>
            </label>
            <input
              type="text"
              required
              value={procedenciaEstado}
              onChange={(e) =>
                setProcedenciaEstado(e.target.value.toUpperCase())
              }
              placeholder="CARABOBO / LA GUAIRA"
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">
              CIUDAD / PLAYA DE PROCEDENCIA
            </label>
            <input
              type="text"
              value={procedenciaCiudad}
              onChange={(e) =>
                setProcedenciaCiudad(e.target.value.toUpperCase())
              }
              placeholder="PUERTO CABELLO"
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">POSTURA</label>
            <select
              value={postura}
              onChange={(e) =>
                setPostura(e.target.value as "REGULAR" | "GOOFY")
              }
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
            >
              <option value="REGULAR">REGULAR</option>
              <option value="GOOFY">GOOFY</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">
              DISCIPLINA PRINCIPAL
            </label>
            <input
              type="text"
              value={disciplinaPrincipal}
              onChange={(e) =>
                setDisciplinaPrincipal(e.target.value.toUpperCase())
              }
              placeholder="TABLA CORTA"
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">
              CATEGORÍA HABITUAL
            </label>
            <input
              type="text"
              value={categoriaHabitual}
              onChange={(e) =>
                setCategoriaHabitual(e.target.value.toUpperCase())
              }
              placeholder="OPEN TABLA CORTA"
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">
              TELÉFONO (PRIVADO)
            </label>
            <input
              type="text"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
            />
          </div>

          <div className="space-y-1 sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-bold text-ocean">
              BIOGRAFÍA DEPORTIVA
            </label>
            <textarea
              rows={2}
              value={biografia}
              onChange={(e) => setBiografia(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs font-bold text-ocean">
          <input
            type="checkbox"
            checked={publico}
            onChange={(e) => setPublico(e.target.checked)}
          />
          <span>
            Mostrar mi perfil en el directorio público (`/surfistas`)
          </span>
        </label>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={guardandoPerfil}
            className="boton-tactil inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-ocean px-6 py-2.5 text-sm font-bold text-white hover:bg-ocean-deep disabled:opacity-55"
          >
            {guardandoPerfil ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="size-4" aria-hidden="true" />
            )}
            <span>
              {guardandoPerfil
                ? "GUARDANDO PERFIL..."
                : "GUARDAR MI PERFIL DE SURFISTA"}
            </span>
          </button>
        </div>
      </form>

      {/* Sección compartida de Campeonatos en los que ha participado */}
      <section className="space-y-5 rounded-2xl border border-foam-dark bg-white p-5 shadow-xs sm:p-6">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase text-ocean">
            <Trophy className="size-5 text-sun-dark" aria-hidden="true" />
            <span>CAMPEONATOS EN LOS QUE HAS PARTICIPADO</span>
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Al escribir el nombre de un campeonato (ejemplo:{" "}
            <strong className="uppercase">CAMPEONATO PUERTO CABELLO 2026</strong>
            ) se guarda en <strong>MAYÚSCULAS</strong> y queda disponible al
            instante para todos los demás surfistas.
          </p>
        </div>

        <form
          onSubmit={(e) => void manejarAgregarCampeonato(e)}
          className="space-y-4 rounded-2xl border border-foam-dark bg-foam/25 p-4"
        >
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase text-ocean">
              NOMBRE DEL CAMPEONATO (BÚSQUEDA EN TIEMPO REAL O NUEVO){" "}
              <span className="text-coral">*</span>
            </label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ocean-light"
                aria-hidden="true"
              />
              <input
                type="text"
                required
                value={nombreCamp}
                onChange={(e) => setNombreCamp(e.target.value.toUpperCase())}
                placeholder="EJ. CAMPEONATO PUERTO CABELLO 2026"
                className="w-full rounded-xl border border-foam-dark bg-white py-2.5 pl-9 pr-9 text-sm font-bold uppercase text-ocean placeholder:font-normal placeholder:text-slate-400"
              />
              {buscandoCamp ? (
                <Loader2
                  className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-ocean-light"
                  aria-hidden="true"
                />
              ) : null}
            </div>

            {sugerenciasCamp.length > 0 ? (
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  CAMPEONATOS DISPONIBLES EN LA LISTA COMPARTIDA (HAZ CLIC PARA ELEGIR):
                </p>
                <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
                  {sugerenciasCamp.map((c) => (
                    <button
                      key={`${c.origen}-${c.id}-${c.nombre}`}
                      type="button"
                      onClick={() => {
                        setNombreCamp(c.nombre);
                        if (c.anio) setAnioCamp(String(c.anio));
                        if (c.lugar) setLugarCamp(c.lugar);
                      }}
                      className="rounded-lg border border-foam-dark bg-white px-2.5 py-1 text-[11px] font-bold uppercase text-ocean hover:border-ocean hover:bg-foam"
                    >
                      {c.nombre}
                      {c.totalAtletas > 0 ? ` (${c.totalAtletas})` : ""}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="number"
              min={1960}
              max={2100}
              placeholder="AÑO"
              value={anioCamp}
              onChange={(e) => setAnioCamp(e.target.value)}
              className="rounded-lg border border-foam-dark bg-white px-3 py-2 font-mono text-xs text-ocean"
            />
            <input
              type="text"
              placeholder="LUGAR / PLAYA"
              value={lugarCamp}
              onChange={(e) => setLugarCamp(e.target.value.toUpperCase())}
              className="rounded-lg border border-foam-dark bg-white px-3 py-2 text-xs uppercase text-ocean"
            />
            <input
              type="text"
              placeholder="DISCIPLINA (TC / BB / SUP)"
              value={discCamp}
              onChange={(e) => setDiscCamp(e.target.value.toUpperCase())}
              className="rounded-lg border border-foam-dark bg-white px-3 py-2 text-xs uppercase text-ocean"
            />
            <input
              type="text"
              placeholder="CATEGORÍA (OPEN / SUB-18)"
              value={catCamp}
              onChange={(e) => setCatCamp(e.target.value.toUpperCase())}
              className="rounded-lg border border-foam-dark bg-white px-3 py-2 text-xs uppercase text-ocean"
            />
            <input
              type="text"
              placeholder="RESULTADO (1ER LUGAR...)"
              value={resultadoCamp}
              onChange={(e) => setResultadoCamp(e.target.value.toUpperCase())}
              className="rounded-lg border border-foam-dark bg-white px-3 py-2 text-xs uppercase text-ocean"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={agregandoCamp || !perfilId}
              className="boton-tactil inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sun px-4 py-2 text-xs font-bold uppercase text-ocean-deep hover:bg-sun-dark disabled:opacity-55"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>
                {agregandoCamp
                  ? "AGREGANDO..."
                  : "AGREGAR CAMPEONATO A MI HISTORIAL"}
              </span>
            </button>
          </div>
          {!perfilId ? (
            <p className="text-xs font-semibold text-coral">
              Primero guarda tus datos personales de arriba para poder agregar
              campeonatos a tu historial.
            </p>
          ) : null}
        </form>

        {participaciones.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-foam-dark p-6 text-center text-sm text-slate-500">
            Aún no has agregado campeonatos a tu trayectoria.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {participaciones.map((p) => (
              <div
                key={p.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-foam-dark bg-white p-4 shadow-xs uppercase"
              >
                <div className="min-w-0 space-y-1">
                  <p className="font-display text-sm font-bold text-ocean">
                    {p.nombreCampeonato}
                  </p>
                  <p className="text-xs text-slate-600">
                    {[
                      p.anio ? `AÑO ${p.anio}` : null,
                      p.lugar,
                      p.disciplina,
                      p.categoria,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "PARTICIPACIÓN"}
                  </p>
                  {p.resultado ? (
                    <span className="inline-block rounded-md bg-sand-light px-2 py-0.5 text-[11px] font-bold text-ocean">
                      {p.resultado}
                    </span>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => void manejarEliminarCampeonato(p.id)}
                  aria-label={`Quitar ${p.nombreCampeonato}`}
                  className="rounded-lg p-1.5 text-coral hover:bg-coral/10"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {rolUsuario === "JUEZ" ? (
        <div className="flex items-start gap-3 rounded-2xl border border-ocean-light/40 bg-foam/70 p-4 text-xs text-ocean">
          <ShieldAlert className="mt-0.5 size-5 shrink-0 text-ocean-light" aria-hidden="true" />
          <p>
            Tienes habilitado tu <strong>perfil dual de Juez + Surfista</strong>. Podrás inscribirte y competir normalmente,
            pero por reglamento oficial el sistema bloqueará que puntúes o cierres cualquier heat donde participes.
          </p>
        </div>
      ) : null}

      {rolUsuario === "SURFISTA" ? (
        <section className="space-y-4 rounded-2xl border border-foam-dark bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-ocean text-sun">
                <ShieldCheck className="size-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-ocean">
                  Solicitar acceso también como Juez Oficial
                </h2>
                <p className="text-xs text-slate-600">
                  Si deseas escalar y formar parte del cuerpo de jueces, envía tu solicitud.
                  Únicamente el <strong>Super Administrador</strong> puede aprobar esta habilitación.
                </p>
              </div>
            </div>

            {solicitudJuezInicial ? (
              <span
                className={
                  solicitudJuezInicial.estado === "APROBADA"
                    ? "rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900"
                    : solicitudJuezInicial.estado === "PENDIENTE"
                      ? "rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900"
                      : "rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-900"
                }
              >
                Solicitud {solicitudJuezInicial.estado}
              </span>
            ) : null}
          </div>

          {solicitudJuezInicial?.estado === "PENDIENTE" ? (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
              <Clock className="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-bold">
                  Tu solicitud para {solicitudJuezInicial.cargoDeseado} está en revisión por el Super Administrador.
                </p>
                <p className="text-amber-900">
                  Motivo enviado: {solicitudJuezInicial.motivacion}
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={manejarSolicitarJuez} className="space-y-4">
              {solicitudJuezInicial?.estado === "RECHAZADA" ? (
                <div className="rounded-xl border border-coral/40 bg-coral/10 p-3 text-xs text-coral-dark">
                  Tu solicitud anterior fue rechazada:{" "}
                  <strong>{solicitudJuezInicial.respuestaAdmin || "Sin motivo detallado"}</strong>.
                  Puedes actualizar tu respaldo y volver a postularte.
                </div>
              ) : null}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ocean">
                    Cargo al que aspiras *
                  </label>
                  <input
                    type="text"
                    required
                    value={cargoSol}
                    onChange={(e) => setCargoSol(e.target.value.toUpperCase())}
                    placeholder="JUEZ DE PANEL"
                    className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ocean">
                    Especialidad
                  </label>
                  <input
                    type="text"
                    value={especialidadSol}
                    onChange={(e) => setEspecialidadSol(e.target.value.toUpperCase())}
                    placeholder="TABLA CORTA / BODYBOARD"
                    className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ocean">
                    Certificación / Nivel
                  </label>
                  <input
                    type="text"
                    value={certificacionSol}
                    onChange={(e) => setCertificacionSol(e.target.value.toUpperCase())}
                    placeholder="ISA LEVEL 1"
                    className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-ocean">
                    Años de experiencia
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={experienciaSol}
                    onChange={(e) => setExperienciaSol(e.target.value)}
                    placeholder="2"
                    className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                  />
                </div>
                <div className="space-y-1 sm:col-span-2 lg:col-span-4">
                  <label className="block text-xs font-bold text-ocean">
                    Trayectoria y justificación de la petición *
                  </label>
                  <textarea
                    rows={2}
                    required
                    minLength={10}
                    value={motivacionSol}
                    onChange={(e) => setMotivacionSol(e.target.value)}
                    placeholder="Describe tu experiencia como competidor o juez auxiliar en campeonatos oficiales..."
                    className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={enviandoSolicitud}
                  className="boton-tactil inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-ocean px-5 py-2 text-xs font-bold text-white hover:bg-ocean-deep disabled:opacity-55"
                >
                  <ShieldCheck className="size-4 text-sun" aria-hidden="true" />
                  <span>
                    {enviandoSolicitud
                      ? "Enviando solicitud..."
                      : "Enviar solicitud al Super Administrador"}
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
