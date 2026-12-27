"use client";

import * as React from "react";
import { ImagePlus, Loader2, Trash2, UploadCloud } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

export interface GestorFlyerR2Props {
  flyerUrl: string | null;
  flyerKey?: string | null;
  scopeId?: string;
  deshabilitado?: boolean;
  alCambiar: (url: string | null, key: string | null) => void;
}

/**
 * Selector y cargador de flyer oficial del campeonato hacia Cloudflare R2
 * con previsualización instantánea en tiempo real antes y después de subir.
 */
export function GestorFlyerR2({
  flyerUrl,
  scopeId,
  deshabilitado = false,
  alCambiar,
}: GestorFlyerR2Props) {
  const toast = useToast();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [previewLocal, setPreviewLocal] = React.useState<string | null>(null);
  const [subiendo, setSubiendo] = React.useState(false);

  React.useEffect(() => {
    return () => {
      if (previewLocal) URL.revokeObjectURL(previewLocal);
    };
  }, [previewLocal]);

  const manejarArchivo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Selecciona un archivo de imagen válido (JPG, PNG, WebP o AVIF).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("El flyer no puede superar los 5 MB.");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewLocal((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return objectUrl;
    });

    setSubiendo(true);
    try {
      const fd = new FormData();
      fd.append("archivo", file);
      fd.append("tipo", "flyer");
      if (scopeId) fd.append("scopeId", scopeId);

      const resp = await fetch("/api/upload/r2", {
        method: "POST",
        body: fd,
      });
      const json = (await resp.json()) as {
        ok: boolean;
        url?: string;
        key?: string;
        error?: string;
      };
      if (!resp.ok || !json.ok || !json.url) {
        toast.error(json.error ?? "No se pudo subir el flyer a la nube.");
        return;
      }

      alCambiar(json.url, json.key ?? null);
      toast.exito("Flyer subido y vinculado al campeonato.");
    } catch {
      toast.error("Error de red al subir el flyer.");
    } finally {
      setSubiendo(false);
    }
  };

  const imagenVisible = previewLocal || flyerUrl;

  return (
    <div className="space-y-3 rounded-2xl border border-foam-dark bg-foam/25 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-bold text-ocean">
            Flyer oficial del evento (Cloudflare R2)
          </p>
          <p className="text-xs text-slate-500">
            Adjunta el póster o afiche (JPG, PNG, WebP o AVIF · máx. 5 MB) con
            vista previa en tiempo real.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={deshabilitado || subiendo}
            onClick={() => inputRef.current?.click()}
            className="boton-tactil inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-ocean px-3.5 py-1.5 text-xs font-bold text-white hover:bg-ocean-deep disabled:opacity-50"
          >
            {subiendo ? (
              <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <UploadCloud className="size-3.5" aria-hidden="true" />
            )}
            <span>
              {subiendo
                ? "Subiendo flyer..."
                : imagenVisible
                  ? "Cambiar flyer"
                  : "Adjuntar flyer"}
            </span>
          </button>

          {imagenVisible && !deshabilitado ? (
            <button
              type="button"
              disabled={subiendo}
              onClick={() => {
                setPreviewLocal((prev) => {
                  if (prev) URL.revokeObjectURL(prev);
                  return null;
                });
                if (inputRef.current) inputRef.current.value = "";
                alCambiar(null, null);
              }}
              className="boton-tactil inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-coral/40 bg-white px-3 py-1.5 text-xs font-semibold text-coral hover:bg-coral/5"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              <span>Quitar</span>
            </button>
          ) : null}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="sr-only"
        onChange={(e) => void manejarArchivo(e)}
      />

      {imagenVisible ? (
        <div className="relative overflow-hidden rounded-xl border border-foam-dark bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imagenVisible}
            alt="Vista previa en tiempo real del flyer del campeonato"
            className="max-h-72 w-full object-contain bg-ocean-deep/5"
          />
          {subiendo ? (
            <div className="absolute inset-0 flex items-center justify-center bg-ocean/50 backdrop-blur-[1px]">
              <span className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-bold text-ocean shadow">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Subiendo imagen a almacenamiento R2...
              </span>
            </div>
          ) : null}
        </div>
      ) : (
        <button
          type="button"
          disabled={deshabilitado}
          onClick={() => inputRef.current?.click()}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-foam-dark bg-white/80 px-4 py-8 text-center transition-colors hover:border-ocean-light hover:bg-white"
        >
          <ImagePlus className="size-8 text-ocean-light" aria-hidden="true" />
          <span className="text-xs font-semibold text-ocean">
            Haz clic aquí para adjuntar y previsualizar el flyer en tiempo real
          </span>
        </button>
      )}
    </div>
  );
}
