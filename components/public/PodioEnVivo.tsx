"use client";

import * as React from "react";
import Link from "next/link";
import {
  ExternalLink,
  Maximize2,
  Medal,
  Radio,
  Trophy,
  Waves,
  Wifi,
  WifiOff,
} from "lucide-react";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import type {
  HeatEnVivoDetalle,
  PodioCategoriaPublico,
} from "@/lib/queries/podio";
import { cn } from "@/lib/utils";
import {
  LycraChip,
  formatearFechaSinDesfase,
  normalizarUrlTransmision,
} from "./LycraChip";

/** Propiedades de la vista en tiempo real de Podio y Heat en Vivo. */
export interface PodioEnVivoProps {
  eventoId: string;
  estadoEvento: string;
  fechaInicio: string;
  podioInicial: PodioCategoriaPublico[];
  heatEnVivoInicial: HeatEnVivoDetalle | null;
  esSoloDemo?: boolean;
}

interface PayloadSsePodio {
  type: "init" | "update";
  eventoId: string;
  timestamp: string;
  podio: PodioCategoriaPublico[];
  heatEnVivo: HeatEnVivoDetalle | null;
}

const ESTILOS_LUGAR_PODIO: Record<
  number,
  { etiqueta: string; borde: string; fondo: string; insignia: string }
> = {
  1: {
    etiqueta: "1.º Lugar · Oro",
    borde: "border-sun-dark",
    fondo: "bg-gradient-to-br from-sand-light via-white to-sand",
    insignia: "bg-sun text-ocean-deep",
  },
  2: {
    etiqueta: "2.º Lugar · Plata",
    borde: "border-foam-dark",
    fondo: "bg-gradient-to-br from-white to-foam",
    insignia: "bg-ocean-light text-white",
  },
  3: {
    etiqueta: "3.º Lugar · Bronce",
    borde: "border-sand",
    fondo: "bg-gradient-to-br from-white to-sand-light",
    insignia: "bg-ocean text-sand",
  },
};

/**
 * Panel público en vivo conectado vía Server-Sent Events (`/api/eventos/[id]/podio/stream`).
 * Muestra el heat actualmente en disputa (`EN_CURSO`), transmisión segura opcional,
 * tabla de olas por lycra y tarjetas de podio 1.º / 2.º / 3.º por categoría.
 */
export function PodioEnVivo({
  eventoId,
  estadoEvento,
  fechaInicio,
  podioInicial,
  heatEnVivoInicial,
  esSoloDemo = false,
}: PodioEnVivoProps) {
  const [podio, setPodio] = React.useState<PodioCategoriaPublico[]>(podioInicial);
  const [heatEnVivo, setHeatEnVivo] = React.useState<HeatEnVivoDetalle | null>(
    heatEnVivoInicial
  );
  const [estadoConexion, setEstadoConexion] = React.useState<
    "conectando" | "conectado" | "reconectando"
  >("conectando");
  const [ultimaActualizacion, setUltimaActualizacion] = React.useState<
    string | null
  >(null);
  const [idsDestacados, setIdsDestacados] = React.useState<Set<string>>(
    new Set()
  );

  const puntajesPreviosRef = React.useRef<Map<string, number | null>>(new Map());
  const iframeContenedorRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const mapaInicial = new Map<string, number | null>();
    if (heatEnVivoInicial) {
      for (const s of heatEnVivoInicial.surfistas) {
        mapaInicial.set(s.heatSurfistaId, s.totalPuntaje);
      }
    }
    puntajesPreviosRef.current = mapaInicial;
  }, [heatEnVivoInicial]);

  React.useEffect(() => {
    const url = `/api/eventos/${encodeURIComponent(eventoId)}/podio/stream`;
    const eventSource = new EventSource(url);
    let timeoutResaltado: ReturnType<typeof setTimeout> | null = null;

    eventSource.onopen = () => {
      setEstadoConexion("conectado");
    };

    eventSource.onmessage = (eventoMensaje) => {
      try {
        const datos = JSON.parse(eventoMensaje.data) as PayloadSsePodio;
        setEstadoConexion("conectado");
        setUltimaActualizacion(datos.timestamp);

        if (Array.isArray(datos.podio)) {
          setPodio(datos.podio);
        }

        if (datos.heatEnVivo) {
          const cambiados = new Set<string>();
          const siguienteMapa = new Map<string, number | null>();

          for (const surfista of datos.heatEnVivo.surfistas) {
            siguienteMapa.set(surfista.heatSurfistaId, surfista.totalPuntaje);
            const previo = puntajesPreviosRef.current.get(
              surfista.heatSurfistaId
            );
            if (previo !== undefined && previo !== surfista.totalPuntaje) {
              cambiados.add(surfista.heatSurfistaId);
            }
          }

          puntajesPreviosRef.current = siguienteMapa;
          if (cambiados.size > 0) {
            setIdsDestacados(cambiados);
            if (timeoutResaltado) clearTimeout(timeoutResaltado);
            timeoutResaltado = setTimeout(() => {
              setIdsDestacados(new Set());
            }, 1200);
          }
        }

        setHeatEnVivo(datos.heatEnVivo ?? null);
      } catch {
        // Ignorar paquetes malformados sin interrumpir la escucha SSE
      }
    };

    eventSource.onerror = () => {
      setEstadoConexion("reconectando");
    };

    return () => {
      if (timeoutResaltado) clearTimeout(timeoutResaltado);
      eventSource.close();
    };
  }, [eventoId]);

  const abrirPantallaCompleta = async () => {
    const el = iframeContenedorRef.current;
    if (!el || typeof el.requestFullscreen !== "function") return;
    try {
      await el.requestFullscreen();
    } catch {
      // Ignorar si el navegador bloquea fullscreen sin gesto compatible
    }
  };

  const maxOlasEnVivo = heatEnVivo
    ? Math.max(...heatEnVivo.surfistas.map((s) => s.olas.length), 2)
    : 0;

  const transmision = normalizarUrlTransmision(heatEnVivo?.iframeLiveUrl);

  return (
    <div className="space-y-8">
      {/* Barra de estado SSE en tiempo real */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-foam-dark bg-white px-4 py-3 shadow-xs">
        <div className="flex items-center gap-2.5 text-sm font-medium text-ocean">
          {estadoConexion === "conectado" ? (
            <>
              <Wifi className="size-4 text-[#15803d]" aria-hidden="true" />
              <span>Transmisión de puntajes conectada en tiempo real</span>
            </>
          ) : estadoConexion === "conectando" ? (
            <>
              <Radio
                className="size-4 text-ocean-light motion-safe:animate-pulse"
                aria-hidden="true"
              />
              <span>Conectando señal de podio en vivo...</span>
            </>
          ) : (
            <>
              <WifiOff className="size-4 text-sun-dark" aria-hidden="true" />
              <span>Reconectando señal en vivo...</span>
            </>
          )}
        </div>

        {ultimaActualizacion ? (
          <p className="font-mono text-xs text-slate-500">
            Último pulso:{" "}
            {new Date(ultimaActualizacion).toLocaleTimeString("es-VE", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })}
          </p>
        ) : null}
      </div>

      {/* Heat en vivo (EN_CURSO) */}
      {heatEnVivo ? (
        <section
          aria-labelledby="titulo-heat-en-vivo"
          className="overflow-hidden rounded-2xl border border-ocean-light/25 bg-white shadow-md"
        >
          <div className="bg-ocean px-5 py-4 text-white sm:px-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <BadgeEstado estado="EN_CURSO" />
                  <span className="rounded-md border border-sun/40 bg-ocean-deep/70 px-2.5 py-0.5 font-mono text-xs font-bold text-sun">
                    {heatEnVivo.disciplinaCodigo}
                  </span>
                  <span className="text-xs font-semibold tracking-wide text-foam-dark uppercase">
                    {heatEnVivo.categoriaNombre}
                  </span>
                </div>
                <h2
                  id="titulo-heat-en-vivo"
                  className="font-display text-xl font-bold text-white sm:text-2xl"
                >
                  {heatEnVivo.nombre}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-foam-dark">
                {heatEnVivo.fecha ? (
                  <span className="rounded-lg border border-ocean-light bg-ocean-deep/60 px-3 py-1.5">
                    {formatearFechaSinDesfase(heatEnVivo.fecha)}
                  </span>
                ) : null}
                {heatEnVivo.horaInicio ? (
                  <span className="rounded-lg border border-ocean-light bg-ocean-deep/60 px-3 py-1.5 font-mono text-white">
                    {heatEnVivo.horaInicio}
                    {heatEnVivo.horaFin ? ` - ${heatEnVivo.horaFin}` : ""}
                  </span>
                ) : null}
                {heatEnVivo.duracionMin ? (
                  <span className="rounded-lg border border-ocean-light bg-ocean-deep/60 px-3 py-1.5 font-mono">
                    {heatEnVivo.duracionMin} min
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {transmision.embedUrl || transmision.externalUrl ? (
            <div className="border-b border-foam-dark bg-ocean-deep/5 p-4 sm:p-6">
              {transmision.embedUrl ? (
                <div
                  ref={iframeContenedorRef}
                  className="aspect-video w-full overflow-hidden rounded-xl border border-foam-dark bg-ocean-deep shadow-sm"
                >
                  <iframe
                    src={transmision.embedUrl}
                    title={`Transmisión en vivo — ${heatEnVivo.nombre}`}
                    className="h-full w-full"
                    loading="lazy"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    referrerPolicy="strict-origin-when-cross-origin"
                  />
                </div>
              ) : null}

              <div className="mt-3 flex flex-wrap items-center justify-end gap-2.5">
                {transmision.embedUrl ? (
                  <button
                    type="button"
                    onClick={abrirPantallaCompleta}
                    className="boton-tactil inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-ocean-light/30 bg-white px-3.5 py-2 text-xs font-semibold text-ocean hover:bg-foam"
                  >
                    <Maximize2 className="size-4" aria-hidden="true" />
                    <span>Pantalla completa</span>
                  </button>
                ) : null}

                {transmision.externalUrl ? (
                  <a
                    href={transmision.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="boton-tactil inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-ocean px-3.5 py-2 text-xs font-semibold text-white hover:bg-ocean-deep"
                  >
                    <ExternalLink className="size-4" aria-hidden="true" />
                    <span>Abrir transmisión externa</span>
                  </a>
                ) : null}
              </div>
            </div>
          ) : null}

          <div className="p-4 sm:p-6">
            <div className="tabla-contenedor">
              <table className="tabla-responsive w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-foam-dark bg-foam/70 text-left text-xs font-bold tracking-wide text-ocean uppercase">
                    <th className="px-3 py-3">Pos.</th>
                    <th className="px-3 py-3">Surfista y Lycra</th>
                    {Array.from({ length: maxOlasEnVivo }).map((_, idx) => (
                      <th key={idx} className="px-2.5 py-3 text-center">
                        Ola {idx + 1}
                      </th>
                    ))}
                    <th className="px-3 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-foam-dark/70">
                  {heatEnVivo.surfistas.map((surfista) => {
                    const resaltado = idsDestacados.has(surfista.heatSurfistaId);
                    const posicion =
                      surfista.lugarFinal ?? surfista.posicionSalida;
                    return (
                      <tr
                        key={surfista.heatSurfistaId}
                        className={cn(
                          "transition-colors duration-500",
                          resaltado
                            ? "bg-sun/25"
                            : posicion === 1
                              ? "bg-sand-light/60"
                              : "bg-white"
                        )}
                      >
                        <td data-label="Posición" className="px-3 py-3">
                          <span className="inline-flex size-7 items-center justify-center rounded-full bg-ocean font-mono text-xs font-bold text-white">
                            {posicion}.º
                          </span>
                        </td>

                        <td data-label="Surfista" className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <LycraChip color={surfista.color} />
                            <div className="min-w-0 text-left">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {surfista.dorsal ? (
                                  <span className="rounded bg-foam px-1.5 py-0.5 font-mono text-xs font-bold text-ocean">
                                    #{surfista.dorsal}
                                  </span>
                                ) : null}
                                {esSoloDemo ? (
                                  <span className="font-semibold text-ocean">
                                    {surfista.nombreCompleto}
                                  </span>
                                ) : (
                                  <Link
                                    href={`/surfistas/${surfista.surfistaId}`}
                                    className="font-semibold text-ocean underline-offset-2 hover:text-ocean-light hover:underline"
                                  >
                                    {surfista.nombreCompleto}
                                  </Link>
                                )}
                              </div>
                              <p className="text-xs text-slate-600">
                                {surfista.clubAbreviatura ||
                                  surfista.clubNombre ||
                                  "Independiente"}
                              </p>
                            </div>
                          </div>
                        </td>

                        {Array.from({ length: maxOlasEnVivo }).map((_, idx) => {
                          const ola = surfista.olas[idx];
                          return (
                            <td
                              key={idx}
                              data-label={`Ola ${idx + 1}`}
                              className="px-2.5 py-3 text-center font-mono"
                            >
                              {ola ? (
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-0.5 rounded-md px-2 py-1 text-xs",
                                    ola.interferencia
                                      ? "bg-coral/15 font-bold text-coral"
                                      : ola.contabiliza
                                        ? "bg-sand font-bold text-ocean ring-1 ring-sun-dark/40"
                                        : "text-slate-500"
                                  )}
                                  title={
                                    ola.interferencia
                                      ? "Ola con penalización por interferencia"
                                      : ola.contabiliza
                                        ? "Mejor ola contabilizada"
                                        : "Ola descartada"
                                  }
                                >
                                  {ola.puntaje.toFixed(2)}
                                  {ola.interferencia ? "*" : ""}
                                  {ola.prioridad ? " P" : ""}
                                </span>
                              ) : (
                                <span className="text-slate-400">--</span>
                              )}
                            </td>
                          );
                        })}

                        <td
                          data-label="Total"
                          className="px-3 py-3 text-right font-mono text-base font-bold text-ocean"
                        >
                          {surfista.totalPuntaje !== null
                            ? surfista.totalPuntaje.toFixed(2)
                            : "--"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <p className="mt-3 text-xs text-slate-600">
              Las olas resaltadas en arena corresponden a las mejores olas
              contabilizadas del heat. El asterisco{" "}
              <span className="font-mono font-bold text-coral">*</span> indica
              interferencia y <span className="font-mono font-bold">P</span>{" "}
              prioridad en el agua.
            </p>
          </div>
        </section>
      ) : (
        <div className="rounded-2xl border border-foam-dark bg-white p-6 text-center shadow-xs">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-foam text-ocean">
            <Waves className="size-6" aria-hidden="true" />
          </div>
          <h2 className="mt-3 font-display text-lg font-bold text-ocean">
            Sin heat en disputa en este momento
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {estadoEvento === "FINALIZADO"
              ? "El campeonato ha concluido. Consulta el podio oficial de cada categoría a continuación."
              : `No hay heats activos en el agua ahora mismo. Inicio programado: ${formatearFechaSinDesfase(fechaInicio)}.`}
          </p>
        </div>
      )}

      {/* Tarjetas de Podio por Categoría */}
      <section aria-labelledby="titulo-podios-categoria" className="space-y-5">
        <div className="flex items-center gap-2.5">
          <Trophy className="size-5 text-sun-dark" aria-hidden="true" />
          <h2
            id="titulo-podios-categoria"
            className="font-display text-xl font-bold text-ocean"
          >
            Podio por categoría
          </h2>
        </div>

        {podio.length === 0 ? (
          <div className="rounded-2xl border border-foam-dark bg-white p-6 text-sm text-slate-600">
            Este campeonato aún no tiene categorías habilitadas para podio.
          </div>
        ) : (
          <div className="space-y-6">
            {podio.map((cat) => (
              <article
                key={cat.eventoCategoriaId}
                className="overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foam-dark bg-foam/60 px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-md bg-ocean px-2.5 py-0.5 font-mono text-xs font-bold text-sun">
                      {cat.disciplinaCodigo}
                    </span>
                    <h3 className="font-display text-base font-bold text-ocean sm:text-lg">
                      {cat.categoriaNombre}
                    </h3>
                  </div>

                  <div className="flex items-center gap-2">
                    {cat.enVivo && cat.estadoCategoria !== "FINALIZADO" ? (
                      <span className="text-xs font-semibold text-coral">
                        Podio provisional en vivo
                      </span>
                    ) : null}
                    <BadgeEstado
                      estado={cat.enVivo ? "EN_CURSO" : cat.estadoCategoria}
                      tamano="sm"
                    />
                  </div>
                </div>

                {cat.lugares.length === 0 ? (
                  <div className="p-5 text-sm text-slate-600">
                    Podio pendiente de definición en las rondas finales de{" "}
                    <span className="font-semibold text-ocean">
                      {cat.categoriaNombre}
                    </span>
                    .
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3">
                    {cat.lugares.slice(0, 3).map((lugar) => {
                      const estilo = ESTILOS_LUGAR_PODIO[lugar.lugar] ?? {
                        etiqueta: `${lugar.lugar}.º Lugar`,
                        borde: "border-foam-dark",
                        fondo: "bg-white",
                        insignia: "bg-foam text-ocean",
                      };

                      return (
                        <div
                          key={`${cat.eventoCategoriaId}-${lugar.lugar}`}
                          className={cn(
                            "flex flex-col justify-between rounded-xl border p-4 shadow-xs",
                            estilo.borde,
                            estilo.fondo
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-display text-xs font-bold",
                                estilo.insignia
                              )}
                            >
                              <Medal className="size-3.5" aria-hidden="true" />
                              <span>{estilo.etiqueta}</span>
                            </span>

                            {lugar.dorsal ? (
                              <span className="font-mono text-xs font-bold text-slate-600">
                                Dorsal #{lugar.dorsal}
                              </span>
                            ) : null}
                          </div>

                          <div className="mt-4">
                            {esSoloDemo ? (
                              <p className="font-display text-lg font-bold text-ocean">
                                {lugar.nombreCompleto}
                              </p>
                            ) : (
                              <Link
                                href={`/surfistas/${lugar.surfistaId}`}
                                className="font-display text-lg font-bold text-ocean underline-offset-2 hover:text-ocean-light hover:underline"
                              >
                                {lugar.nombreCompleto}
                              </Link>
                            )}
                            <p className="mt-0.5 text-xs font-medium text-slate-600">
                              {lugar.clubNombre || "Surfista independiente"}
                              {lugar.clubAbreviatura
                                ? ` (${lugar.clubAbreviatura})`
                                : ""}
                            </p>
                          </div>

                          <div className="mt-4 flex items-baseline justify-between border-t border-foam-dark/60 pt-3">
                            <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                              Puntaje Final
                            </span>
                            <span className="font-mono text-xl font-bold text-ocean">
                              {lugar.puntajeTotal !== null
                                ? `${lugar.puntajeTotal.toFixed(2)} pts`
                                : "--"}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
