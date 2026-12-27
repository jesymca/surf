"use client";

import * as React from "react";
import { Camera, Loader2, Save, ShieldCheck } from "lucide-react";
import { CampoDocumentoIdentidad } from "@/components/shared/CampoDocumentoIdentidad";
import { useToast } from "@/components/ui/ToastProvider";
import {
  descomponerDocumento,
  formatearDocumentoIdentidad,
  type TipoDocumentoIdentidad,
} from "@/lib/surf/documentos";

export interface FichaJuradoEditableDTO {
  nombreCompleto: string;
  tipoDocumento?: "V" | "E" | "PASAPORTE";
  documento?: string | null;
  cargo: string;
  especialidad: string | null;
  certificacion: string | null;
  experienciaAnos: number | null;
  pais: string;
  ciudad: string | null;
  biografia: string | null;
  telefono: string | null;
  fotoUrl: string | null;
  publico: boolean;
  disponible: boolean;
}

/**
 * Formulario reutilizable para que un juez edite y personalice su ficha profesional
 * (nombre, cargo, especialidad, certificación, biografía y foto en R2 con vista previa).
 */
export function FormularioFichaJurado({
  fichaInicial,
  nombreUsuarioFallback,
  alGuardarExito,
}: {
  fichaInicial: FichaJuradoEditableDTO | null;
  nombreUsuarioFallback: string;
  alGuardarExito?: (ficha: FichaJuradoEditableDTO) => void;
}) {
  const toast = useToast();
  const inputFileRef = React.useRef<HTMLInputElement>(null);

  const docInit = descomponerDocumento(fichaInicial?.documento);
  const [nombreCompleto, setNombreCompleto] = React.useState(
    (fichaInicial?.nombreCompleto ?? nombreUsuarioFallback).toUpperCase()
  );
  const [tipoDocumento, setTipoDocumento] = React.useState<TipoDocumentoIdentidad>(
    fichaInicial?.tipoDocumento ?? docInit.tipo
  );
  const [numeroDocumento, setNumeroDocumento] = React.useState(docInit.numero);
  const [cargo, setCargo] = React.useState(
    (fichaInicial?.cargo ?? "JUEZ DE COMPETICIÓN").toUpperCase()
  );
  const [especialidad, setEspecialidad] = React.useState(
    (fichaInicial?.especialidad ?? "").toUpperCase()
  );
  const [certificacion, setCertificacion] = React.useState(
    (fichaInicial?.certificacion ?? "").toUpperCase()
  );
  const [experienciaAnos, setExperienciaAnos] = React.useState(
    fichaInicial?.experienciaAnos !== null &&
      fichaInicial?.experienciaAnos !== undefined
      ? String(fichaInicial.experienciaAnos)
      : ""
  );
  const [pais, setPais] = React.useState(fichaInicial?.pais ?? "VE");
  const [ciudad, setCiudad] = React.useState(fichaInicial?.ciudad ?? "");
  const [telefono, setTelefono] = React.useState(fichaInicial?.telefono ?? "");
  const [biografia, setBiografia] = React.useState(
    fichaInicial?.biografia ?? ""
  );
  const [publico, setPublico] = React.useState(fichaInicial?.publico ?? true);
  const [disponible, setDisponible] = React.useState(
    fichaInicial?.disponible ?? true
  );
  const [fotoUrlActual, setFotoUrlActual] = React.useState<string | null>(
    fichaInicial?.fotoUrl ?? null
  );
  const [archivoFoto, setArchivoFoto] = React.useState<File | null>(null);
  const [previewLocal, setPreviewLocal] = React.useState<string | null>(null);
  const [guardando, setGuardando] = React.useState(false);

  React.useEffect(() => {
    return () => {
      if (previewLocal) URL.revokeObjectURL(previewLocal);
    };
  }, [previewLocal]);

  const manejarSeleccionFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Selecciona una imagen válida (JPG, PNG, WebP o AVIF).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("La foto no puede superar los 5 MB.");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewLocal((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setArchivoFoto(file);
  };

  const manejarGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    try {
      const fd = new FormData();
      fd.append("nombreCompleto", nombreCompleto.toUpperCase());
      fd.append("tipoDocumento", tipoDocumento);
      fd.append(
        "documento",
        formatearDocumentoIdentidad(tipoDocumento, numeroDocumento) ?? ""
      );
      fd.append("cargo", cargo.toUpperCase());
      fd.append("especialidad", especialidad.toUpperCase());
      fd.append("certificacion", certificacion.toUpperCase());
      fd.append("experienciaAnos", experienciaAnos);
      fd.append("pais", pais.toUpperCase());
      fd.append("ciudad", ciudad.toUpperCase());
      fd.append("telefono", telefono);
      fd.append("biografia", biografia);
      fd.append("publico", String(publico));
      fd.append("disponible", String(disponible));
      if (fotoUrlActual) fd.append("fotoUrl", fotoUrlActual);
      if (archivoFoto) fd.append("foto", archivoFoto);

      const resp = await fetch("/api/jurados/mi-ficha", {
        method: "PUT",
        body: fd,
      });
      const json = (await resp.json()) as {
        ok: boolean;
        mensaje?: string;
        error?: string;
        ficha?: FichaJuradoEditableDTO;
      };
      if (!resp.ok || !json.ok) {
        toast.error(json.error ?? "No se pudo guardar tu ficha.");
        return;
      }

      if (json.ficha) {
        setFotoUrlActual(json.ficha.fotoUrl ?? null);
        setArchivoFoto(null);
        setPreviewLocal((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return null;
        });
        alGuardarExito?.(json.ficha);
      }
      toast.exito(json.mensaje ?? "Ficha de jurado actualizada.");
    } catch {
      toast.error("Error de red al guardar tu ficha de jurado.");
    } finally {
      setGuardando(false);
    }
  };

  const imagenMostrar = previewLocal || fotoUrlActual;

  return (
    <form onSubmit={(e) => void manejarGuardar(e)} className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-foam-dark bg-foam/30 p-3.5">
        {imagenMostrar ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={imagenMostrar}
            alt="Foto de perfil de jurado"
            className="size-20 shrink-0 rounded-2xl border border-foam-dark object-cover shadow-xs"
          />
        ) : (
          <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-ocean text-lg font-bold text-sun">
            {nombreCompleto.slice(0, 2).toUpperCase() || "JZ"}
          </div>
        )}

        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-sm font-bold text-ocean">
            <ShieldCheck className="size-4 text-ocean-light" aria-hidden="true" />
            <span>Fotografía oficial de jurado (Cloudflare R2)</span>
          </p>
          <p className="text-xs text-slate-600">
            Previsualización en vivo al instante. Se publicará en el directorio
            público `/jurado`.
          </p>
          <button
            type="button"
            onClick={() => inputFileRef.current?.click()}
            className="boton-tactil inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-ocean px-3 py-1.5 text-xs font-bold text-white hover:bg-ocean-deep"
          >
            <Camera className="size-3.5" aria-hidden="true" />
            <span>{imagenMostrar ? "Cambiar fotografía" : "Subir fotografía"}</span>
          </button>
          <input
            ref={inputFileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="sr-only"
            onChange={manejarSeleccionFoto}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <CampoDocumentoIdentidad
            idPrefijo="ficha-juez-doc"
            tipo={tipoDocumento}
            numero={numeroDocumento}
            alCambiarTipo={setTipoDocumento}
            alCambiarNumero={setNumeroDocumento}
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-ocean">
            Nombre completo <span className="text-coral">*</span>
          </label>
          <input
            type="text"
            required
            value={nombreCompleto}
            onChange={(e) => setNombreCompleto(e.target.value.toUpperCase())}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-ocean">
            Cargo / Función <span className="text-coral">*</span>
          </label>
          <input
            type="text"
            required
            placeholder="HEAD JUDGE · JUEZ PRINCIPAL ISA"
            value={cargo}
            onChange={(e) => setCargo(e.target.value.toUpperCase())}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-ocean">
            Especialidad / Disciplinas
          </label>
          <input
            type="text"
            placeholder="TABLA CORTA, BODYBOARD, SUP, LONGBOARD"
            value={especialidad}
            onChange={(e) => setEspecialidad(e.target.value.toUpperCase())}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-ocean">
            Certificación / Acreditación
          </label>
          <input
            type="text"
            placeholder="ISA NIVEL 2 · FEDERACIÓN VENEZOLANA DE SURF"
            value={certificacion}
            onChange={(e) => setCertificacion(e.target.value.toUpperCase())}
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
            max={80}
            value={experienciaAnos}
            onChange={(e) => setExperienciaAnos(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 font-mono text-sm text-ocean"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-ocean">
            Teléfono de contacto (privado)
          </label>
          <input
            type="text"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-ocean">País</label>
          <input
            type="text"
            required
            value={pais}
            onChange={(e) => setPais(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
          />
        </div>

        <div className="space-y-1">
          <label className="block text-xs font-bold text-ocean">Ciudad</label>
          <input
            type="text"
            value={ciudad}
            onChange={(e) => setCiudad(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
          />
        </div>

        <div className="space-y-1 sm:col-span-2">
          <label className="block text-xs font-bold text-ocean">
            Resumen profesional / Biografía
          </label>
          <textarea
            rows={3}
            value={biografia}
            onChange={(e) => setBiografia(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-4 text-xs font-semibold text-ocean">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={publico}
            onChange={(e) => setPublico(e.target.checked)}
          />
          <span>Mostrar mi ficha en el directorio público (`/jurado`)</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={disponible}
            onChange={(e) => setDisponible(e.target.checked)}
          />
          <span>Disponible para ser convocado a campeonatos</span>
        </label>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={guardando}
          className="boton-tactil inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-ocean px-5 py-2 text-sm font-bold text-white hover:bg-ocean-deep disabled:opacity-50"
        >
          {guardando ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="size-4" aria-hidden="true" />
          )}
          <span>{guardando ? "Guardando..." : "Guardar ficha de jurado"}</span>
        </button>
      </div>
    </form>
  );
}
