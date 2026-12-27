"use client";

import * as React from "react";
import {
  ExternalLink,
  EyeOff,
  LayoutGrid,
  Maximize2,
  Radio,
  Tv,
  Video,
} from "lucide-react";
import type { TransmisionEventoVivo } from "@/lib/queries/podio";
import { normalizarUrlTransmision } from "@/lib/surf/transmisiones";
import { cn } from "@/lib/utils";

const BADGE_PLATAFORMA: Record<string, string> = {
  YOUTUBE: "bg-[#dc2626] text-white",
  INSTAGRAM: "bg-gradient-to-r from-[#833ab4] via-[#fd1d1d] to-[#fcb045] text-white",
  TIKTOK: "bg-[#0f172a] text-white",
  OTRA: "bg-ocean text-white",
};

/**
 * Reproductor multipantalla seguro de transmisiones en vivo (YouTube, Instagram, TikTok).
 */
export function ReproductorTransmisionesVivo({
  transmisiones,
  nombreEvento,
}: {
  transmisiones: TransmisionEventoVivo[];
  nombreEvento: string;
}) {
  const activas = React.useMemo(
    () => transmisiones.filter((t) => t.activa && t.url.trim()),
    [transmisiones]
  );
  const [modoVista, setModoVista] = React.useState<"UNICA" | "MOSAICO" | "OCULTA">(
    activas.length > 1 ? "MOSAICO" : "UNICA"
  );
  const [indiceActivo, setIndiceActivo] = React.useState(0);
  const contenedorRef = React.useRef<HTMLDivElement>(null);

  if (activas.length === 0) {
    return null;
  }

  const seguroIdx = Math.min(indiceActivo, activas.length - 1);

  const abrirFullscreen = async () => {
    const el = contenedorRef.current;
    if (!el || typeof el.requestFullscreen !== "function") return;
    try {
      await el.requestFullscreen();
    } catch {
      // Navegador bloqueó pantalla completa
    }
  };

  return (
    <section
      ref={contenedorRef}
      aria-label="Transmisiones en vivo del evento"
      className="overflow-hidden rounded-2xl border border-ocean-light/30 bg-white shadow-md"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 bg-ocean px-4 py-3 text-white sm:px-5">
        <div className="flex items-center gap-2">
          <Radio className="size-4 text-coral motion-safe:animate-pulse" aria-hidden="true" />
          <h2 className="font-display text-sm font-bold tracking-wide uppercase sm:text-base">
            Señal de Transmisión en Vivo ({activas.length})
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {activas.length > 1 ? (
            <>
              <button
                type="button"
                onClick={() => setModoVista("MOSAICO")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors",
                  modoVista === "MOSAICO"
                    ? "bg-sun text-ocean-deep"
                    : "bg-white/10 text-white hover:bg-white/20"
                )}
              >
                <LayoutGrid className="size-3.5" aria-hidden="true" />
                <span>Multipantalla</span>
              </button>
              <button
                type="button"
                onClick={() => setModoVista("UNICA")}
                className={cn(
                  "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold transition-colors",
                  modoVista === "UNICA"
                    ? "bg-sun text-ocean-deep"
                    : "bg-white/10 text-white hover:bg-white/20"
                )}
              >
                <Tv className="size-3.5" aria-hidden="true" />
                <span>Principal</span>
              </button>
            </>
          ) : null}

          <button
            type="button"
            onClick={() =>
              setModoVista((m) =>
                m === "OCULTA"
                  ? activas.length > 1
                    ? "MOSAICO"
                    : "UNICA"
                  : "OCULTA"
              )
            }
            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/20"
          >
            <EyeOff className="size-3.5" aria-hidden="true" />
            <span>{modoVista === "OCULTA" ? "Mostrar video" : "Solo marcador"}</span>
          </button>

          {modoVista !== "OCULTA" ? (
            <button
              type="button"
              onClick={() => void abrirFullscreen()}
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/25"
            >
              <Maximize2 className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Pantalla completa</span>
            </button>
          ) : null}
        </div>
      </div>

      {modoVista === "OCULTA" ? null : (
        <div className="space-y-4 bg-ocean-deep/5 p-4 sm:p-5">
          {modoVista === "UNICA" && activas.length > 1 ? (
            <div className="flex flex-wrap gap-2">
              {activas.map((t, idx) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setIndiceActivo(idx)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors",
                    seguroIdx === idx
                      ? "border-ocean bg-ocean text-white"
                      : "border-foam-dark bg-white text-ocean hover:bg-foam"
                  )}
                >
                  <Video className="size-3.5" aria-hidden="true" />
                  <span>{t.titulo || `${t.plataforma} #${idx + 1}`}</span>
                </button>
              ))}
            </div>
          ) : null}

          <div
            className={cn(
              "grid gap-4",
              modoVista === "MOSAICO" && activas.length > 1
                ? "grid-cols-1 lg:grid-cols-2"
                : "grid-cols-1"
            )}
          >
            {(modoVista === "UNICA" ? [activas[seguroIdx]] : activas).map(
              (streamItem) => {
                const norm = normalizarUrlTransmision(
                  streamItem.url,
                  streamItem.plataforma
                );
                const etiqueta =
                  streamItem.titulo || `${streamItem.plataforma} en vivo`;

                return (
                  <div
                    key={streamItem.id}
                    className="overflow-hidden rounded-xl border border-foam-dark bg-white shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-foam-dark bg-foam/40 px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={cn(
                            "rounded px-2 py-0.5 text-[10px] font-bold uppercase",
                            BADGE_PLATAFORMA[norm.plataforma] ??
                              BADGE_PLATAFORMA.OTRA
                          )}
                        >
                          {norm.plataforma}
                        </span>
                        <span className="truncate text-xs font-bold text-ocean">
                          {etiqueta}
                        </span>
                      </div>

                      {norm.externalUrl ? (
                        <a
                          href={norm.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-ocean-light hover:underline"
                        >
                          <span>Abrir</span>
                          <ExternalLink className="size-3" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>

                    {norm.embedUrl ? (
                      <div className="aspect-video w-full bg-ocean-deep">
                        <iframe
                          src={norm.embedUrl}
                          title={`${etiqueta} — ${nombreEvento}`}
                          className="h-full w-full"
                          loading="lazy"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          referrerPolicy="strict-origin-when-cross-origin"
                        />
                      </div>
                    ) : (
                      <div className="flex aspect-video flex-col items-center justify-center gap-3 bg-gradient-to-br from-ocean to-ocean-deep p-6 text-center text-white">
                        <Radio
                          className="size-8 text-sun"
                          aria-hidden="true"
                        />
                        <div className="space-y-1">
                          <p className="font-display text-sm font-bold">
                            Transmisión externa en {norm.plataforma}
                          </p>
                          <p className="max-w-sm text-xs text-foam-dark">
                            Esta plataforma requiere abrir el directo en su
                            reproductor oficial cuando es una emisión de perfil.
                          </p>
                        </div>
                        {norm.externalUrl ? (
                          <a
                            href={norm.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="boton-tactil inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-sun px-4 py-2 text-xs font-bold text-ocean-deep hover:bg-sun-dark"
                          >
                            <ExternalLink className="size-4" aria-hidden="true" />
                            <span>Ver en vivo en {norm.plataforma}</span>
                          </a>
                        ) : null}
                      </div>
                    )}
                  </div>
                );
              }
            )}
          </div>
        </div>
      )}
    </section>
  );
}
