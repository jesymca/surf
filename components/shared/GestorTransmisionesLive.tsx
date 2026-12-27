"use client";

import * as React from "react";
import { Plus, Radio, Trash2, Video } from "lucide-react";
import {
  detectarPlataformaUrl,
  type PlataformaTransmision,
} from "@/lib/surf/transmisiones";

export interface TransmisionFormularioItem {
  id?: string;
  plataforma: PlataformaTransmision;
  titulo: string;
  url: string;
  activa: boolean;
}

export interface GestorTransmisionesLiveProps {
  transmisiones: TransmisionFormularioItem[];
  deshabilitado?: boolean;
  alCambiar: (items: TransmisionFormularioItem[]) => void;
}

const ETIQUETAS_PLATAFORMA: Record<PlataformaTransmision, string> = {
  YOUTUBE: "YouTube",
  INSTAGRAM: "Instagram",
  TIKTOK: "TikTok",
  OTRA: "Otra / Vimeo",
};

/**
 * Editor múltiple de enlaces de transmisión en vivo (YouTube, Instagram, TikTok).
 * Permite agregar, rotular, activar/pausar o eliminar tantos canales como requiera el evento.
 */
export function GestorTransmisionesLive({
  transmisiones,
  deshabilitado = false,
  alCambiar,
}: GestorTransmisionesLiveProps) {
  const agregarEnlace = () => {
    alCambiar([
      ...transmisiones,
      {
        plataforma: "YOUTUBE",
        titulo: `Señal ${transmisiones.length + 1}`,
        url: "",
        activa: true,
      },
    ]);
  };

  const actualizarItem = (
    idx: number,
    parcial: Partial<TransmisionFormularioItem>
  ) => {
    const siguientes = transmisiones.map((item, i) => {
      if (i !== idx) return item;
      const combinado = { ...item, ...parcial };
      if (parcial.url !== undefined && parcial.url.trim()) {
        combinado.plataforma = detectarPlataformaUrl(parcial.url);
      }
      return combinado;
    });
    alCambiar(siguientes);
  };

  const eliminarItem = (idx: number) => {
    alCambiar(transmisiones.filter((_, i) => i !== idx));
  };

  return (
    <div className="space-y-3 rounded-2xl border border-foam-dark bg-foam/25 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-bold text-ocean">
            <Radio className="size-4 text-coral" aria-hidden="true" />
            <span>Transmisiones en vivo (YouTube · Instagram · TikTok)</span>
          </p>
          <p className="text-xs text-slate-500">
            Agrega uno o varios links en vivo; se mostrarán integrados en tiempo
            real en la vista pública del campeonato.
          </p>
        </div>

        <button
          type="button"
          disabled={deshabilitado || transmisiones.length >= 12}
          onClick={agregarEnlace}
          className="boton-tactil inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-ocean px-3 py-1.5 text-xs font-bold text-white hover:bg-ocean-deep disabled:opacity-50"
        >
          <Plus className="size-3.5" aria-hidden="true" />
          <span>Agregar transmisión</span>
        </button>
      </div>

      {transmisiones.length === 0 ? (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-foam-dark bg-white/80 px-4 py-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-2">
            <Video className="size-4 text-ocean-light" aria-hidden="true" />
            Aún no hay enlaces de transmisión configurados.
          </span>
          <button
            type="button"
            disabled={deshabilitado}
            onClick={agregarEnlace}
            className="font-bold text-ocean underline-offset-2 hover:underline"
          >
            + Añadir el primero
          </button>
        </div>
      ) : (
        <div className="space-y-2.5">
          {transmisiones.map((item, idx) => (
            <div
              key={item.id ?? `stream-${idx}`}
              className="grid grid-cols-1 gap-2 rounded-xl border border-foam-dark bg-white p-3 sm:grid-cols-12 sm:items-center"
            >
              <div className="sm:col-span-3">
                <select
                  aria-label={`Plataforma de transmisión ${idx + 1}`}
                  disabled={deshabilitado}
                  value={item.plataforma}
                  onChange={(e) =>
                    actualizarItem(idx, {
                      plataforma: e.target.value as PlataformaTransmision,
                    })
                  }
                  className="w-full rounded-lg border border-foam-dark px-2.5 py-2 text-xs font-semibold text-ocean"
                >
                  {(
                    Object.keys(ETIQUETAS_PLATAFORMA) as PlataformaTransmision[]
                  ).map((plat) => (
                    <option key={plat} value={plat}>
                      {ETIQUETAS_PLATAFORMA[plat]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <input
                  type="text"
                  disabled={deshabilitado}
                  placeholder="Ej. Cámara Principal / TikTok Live"
                  value={item.titulo}
                  onChange={(e) => actualizarItem(idx, { titulo: e.target.value })}
                  className="w-full rounded-lg border border-foam-dark px-2.5 py-2 text-xs text-ocean"
                />
              </div>

              <div className="sm:col-span-5">
                <input
                  type="url"
                  disabled={deshabilitado}
                  placeholder="https://youtube.com/live/... o instagram.com/... o tiktok.com/..."
                  value={item.url}
                  onChange={(e) => actualizarItem(idx, { url: e.target.value })}
                  className="w-full rounded-lg border border-foam-dark px-2.5 py-2 font-mono text-xs text-ocean"
                />
              </div>

              <div className="flex items-center justify-end gap-2 sm:col-span-1">
                {!deshabilitado ? (
                  <button
                    type="button"
                    aria-label={`Eliminar transmisión ${idx + 1}`}
                    onClick={() => eliminarItem(idx)}
                    className="rounded-lg border border-coral/35 p-2 text-coral hover:bg-coral/5"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
