"use client";

import * as React from "react";
import Link from "next/link";
import {
  CalendarDays,
  Check,
  Copy,
  ExternalLink,
  MapPin,
  Maximize2,
  Medal,
  Radio,
  ShieldCheck,
  Trophy,
  Users,
  Waves,
  Wifi,
  WifiOff,
} from "lucide-react";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { useToast } from "@/components/ui/ToastProvider";
import type {
  EstadoEventoVivoDTO,
  HeatEnVivoDetalle,
} from "@/lib/queries/podio";
import { cn } from "@/lib/utils";
import { LycraChip, formatearFechaSinDesfase } from "./LycraChip";
import { ReproductorTransmisionesVivo } from "./ReproductorTransmisionesVivo";

interface PayloadSseMonitor extends Partial<EstadoEventoVivoDTO> {
  type?: "init" | "update";
  timestamp?: string;
}

/**
 * Vista pública en tiempo real (`/[eventoSlug]`) optimizada para proyección en monitor/TV
 * y seguimiento en internet: combina flyer oficial, múltiples iframes de transmisión,
 * tablatura de puntajes por ola sin lag vía SSE, podio provisional y panel de jurados.
 */
export function EventoEnVivoMonitorClient({
  estadoInicial,
}: {
  estadoInicial: EstadoEventoVivoDTO;
}) {
  const toast = useToast();
  const [estado, setEstado] = React.useState<EstadoEventoVivoDTO>(estadoInicial);
  const [estadoConexion, setEstadoConexion] = React.useState<
    "conectando" | "conectado" | "reconectando"
  >("conectando");
  const [ultimaActualizacion, setUltimaActualizacion] = React.useState<
    string | null
  >(null);
  const [heatManualId, setHeatManualId] = React.useState<string | null>(null);
  const [modoProyector, setModoProyector] = React.useState(false);
  const [flyerAmpliado, setFlyerAmpliado] = React.useState(false);
  const [copiadoMonitor, setCopiadoMonitor] = React.useState(false);
  const [idsDestacados, setIdsDestacados] = React.useState<Set<string>>(
    new Set()
  );

  const puntajesPreviosRef = React.useRef<Map<string, number | null>>(new Map());
  const contenedorMonitorRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const mapa = new Map<string, number | null>();
    for (const h of estadoInicial.heatsTablero) {
      for (const s of h.surfistas) {
        mapa.set(s.heatSurfistaId, s.totalPuntaje);
      }
    }
    puntajesPreviosRef.current = mapa;
  }, [estadoInicial]);

  React.useEffect(() => {
    const es = new EventSource(
      `/api/eventos/${encodeURIComponent(estadoInicial.evento.id)}/podio/stream`
    );
    let timeoutResaltado: ReturnType<typeof setTimeout> | null = null;

    es.onopen = () => setEstadoConexion("conectado");
    es.onmessage = (ev) => {
      try {
        const datos = JSON.parse(ev.data) as PayloadSseMonitor;
        setEstadoConexion("conectado");
        if (datos.timestamp) setUltimaActualizacion(datos.timestamp);

        const cambiados = new Set<string>();
        const nuevoMapa = new Map<string, number | null>();
        const tablero = datos.heatsTablero ?? [];
        for (const h of tablero) {
          for (const s of h.surfistas) {
            nuevoMapa.set(s.heatSurfistaId, s.totalPuntaje);
            const previo = puntajesPreviosRef.current.get(s.heatSurfistaId);
            if (previo !== undefined && previo !== s.totalPuntaje) {
              cambiados.add(s.heatSurfistaId);
            }
          }
        }
        puntajesPreviosRef.current = nuevoMapa;

        if (cambiados.size > 0) {
          setIdsDestacados(cambiados);
          if (timeoutResaltado) clearTimeout(timeoutResaltado);
          timeoutResaltado = setTimeout(() => setIdsDestacados(new Set()), 1400);
        }

        setEstado((prev) => ({
          evento: datos.evento ?? prev.evento,
          transmisiones: datos.transmisiones ?? prev.transmisiones,
          jurados: datos.jurados ?? prev.jurados,
          podio: datos.podio ?? prev.podio,
          heatEnVivo:
            datos.heatEnVivo !== undefined ? datos.heatEnVivo : prev.heatEnVivo,
          heatsTablero: datos.heatsTablero ?? prev.heatsTablero,
        }));
      } catch {
        // Ignorar paquete malformado
      }
    };
    es.onerror = () => setEstadoConexion("reconectando");

    return () => {
      if (timeoutResaltado) clearTimeout(timeoutResaltado);
      es.close();
    };
  }, [estadoInicial.evento.id]);

  const heatMostrado: HeatEnVivoDetalle | null = React.useMemo(() => {
    if (heatManualId) {
      const encontrado = estado.heatsTablero.find(
        (h) => h.heatId === heatManualId
      );
      if (encontrado) return encontrado;
    }
    return (
      estado.heatEnVivo ??
      estado.heatsTablero.find((h) => h.estado === "PROGRAMADO") ??
      estado.heatsTablero[0] ??
      null
    );
  }, [estado.heatEnVivo, estado.heatsTablero, heatManualId]);

  const maxOlas = heatMostrado
    ? Math.max(...heatMostrado.surfistas.map((s) => s.olas.length), 2)
    : 2;

  const copiarUrlMonitor = async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiadoMonitor(true);
      toast.exito("Enlace en vivo del campeonato copiado.");
      setTimeout(() => setCopiadoMonitor(false), 2000);
    } catch {
      toast.error("No se pudo copiar la URL.");
    }
  };

  const togglePantallaCompleta = async () => {
    setModoProyector((prev) => !prev);
    const el = contenedorMonitorRef.current;
    if (el && !document.fullscreenElement && typeof el.requestFullscreen === "function") {
      try {
        await el.requestFullscreen();
      } catch {
        // Fallback visual sin fullscreen del navegador
      }
    } else if (document.fullscreenElement) {
      try {
        await document.exitFullscreen();
      } catch {
        // Ignorar
      }
    }
  };

  return (
    <div
      ref={contenedorMonitorRef}
      className={cn(
        "mx-auto space-y-6 px-4 py-6 sm:px-6 lg:px-8",
        modoProyector ? "min-h-screen max-w-none bg-foam" : "max-w-7xl"
      )}
    >
      {/* Barra superior de telemetría SSE y acciones */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foam-dark bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-ocean sm:text-sm">
          {estadoConexion === "conectado" ? (
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <Wifi className="size-4" aria-hidden="true" />
              <span>Tablero en vivo sincronizado</span>
            </span>
          ) : estadoConexion === "conectando" ? (
            <span className="inline-flex items-center gap-1.5 text-ocean-light">
              <Radio className="size-4 motion-safe:animate-pulse" aria-hidden="true" />
              <span>Conectando señal del campeonato...</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-sun-dark">
              <WifiOff className="size-4" aria-hidden="true" />
              <span>Reconectando señal...</span>
            </span>
          )}

          <span className="font-mono text-[11px] text-slate-500">
            v{estado.evento.liveVersion}
            {ultimaActualizacion
              ? ` · ${new Date(ultimaActualizacion).toLocaleTimeString("es-VE", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                })}`
              : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void copiarUrlMonitor()}
            className="boton-tactil inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-foam-dark bg-foam/50 px-3 py-1.5 text-xs font-bold text-ocean hover:bg-foam"
          >
            {copiadoMonitor ? (
              <Check className="size-3.5 text-emerald-700" aria-hidden="true" />
            ) : (
              <Copy className="size-3.5" aria-hidden="true" />
            )}
            <span>{copiadoMonitor ? "URL copiada" : "Compartir vista en vivo"}</span>
          </button>

          <button
            type="button"
            onClick={() => void togglePantallaCompleta()}
            className="boton-tactil inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-foam-dark bg-white px-3 py-1.5 text-xs font-bold text-ocean hover:bg-foam"
          >
            <Maximize2 className="size-3.5" aria-hidden="true" />
            <span>{modoProyector ? "Salir Modo Monitor" : "Modo Monitor TV"}</span>
          </button>

          <Link
            href={`/jurado/${estado.evento.slug}`}
            className="boton-tactil inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-ocean px-3.5 py-1.5 text-xs font-bold text-white hover:bg-ocean-deep"
          >
            <ShieldCheck className="size-3.5 text-sun" aria-hidden="true" />
            <span>Acceso Jurados</span>
          </Link>

          <Link
            href={`/eventos/${estado.evento.slug}`}
            className="boton-tactil inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-foam-dark bg-white px-3 py-1.5 text-xs font-semibold text-ocean hover:bg-foam"
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
            <span>Cuadro y PDFs</span>
          </Link>
        </div>
      </div>

      {/* Cabecera del campeonato con Flyer R2 (compacta en Modo Monitor) */}
      {!modoProyector ? (
        <header className="overflow-hidden rounded-3xl border border-foam-dark bg-gradient-to-br from-ocean via-ocean to-ocean-deep text-white shadow-lg">
          <div className="grid grid-cols-1 gap-6 p-5 sm:p-7 lg:grid-cols-12 lg:items-center">
            <div
              className={cn(
                "space-y-3",
                estado.evento.flyerUrl ? "lg:col-span-8" : "lg:col-span-12"
              )}
            >
              <div className="flex flex-wrap items-center gap-2">
                <BadgeEstado estado={estado.evento.estado} />
                <span className="rounded-full bg-white/10 px-3 py-0.5 font-mono text-xs font-semibold text-sun">
                  /{estado.evento.slug}
                </span>
              </div>

              <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-4xl">
                {estado.evento.nombre}
              </h1>

              {estado.evento.descripcion ? (
                <p className="max-w-2xl text-sm text-foam-dark">
                  {estado.evento.descripcion}
                </p>
              ) : null}

              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-foam sm:text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-4 text-sun" aria-hidden="true" />
                  <span>
                    {estado.evento.playaNombre || "Playa oficial"}
                    {estado.evento.playaRegion
                      ? `, ${estado.evento.playaRegion}`
                      : ""}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="size-4 text-sun" aria-hidden="true" />
                  <span>
                    {formatearFechaSinDesfase(estado.evento.fechaInicio)} —{" "}
                    {formatearFechaSinDesfase(estado.evento.fechaFin)}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <Waves className="size-4 text-sun" aria-hidden="true" />
                  <span>
                    Top {estado.evento.mejoresOlas} olas · Escala 0–
                    {estado.evento.escalaMaxima}
                  </span>
                </span>
              </div>
            </div>

            {estado.evento.flyerUrl ? (
              <div className="lg:col-span-4">
                <button
                  type="button"
                  onClick={() => setFlyerAmpliado((v) => !v)}
                  className="group relative block w-full overflow-hidden rounded-2xl border border-white/20 bg-white/5 shadow-md"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={estado.evento.flyerUrl}
                    alt={`Flyer oficial ${estado.evento.nombre}`}
                    className={cn(
                      "w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]",
                      flyerAmpliado ? "max-h-[520px]" : "max-h-56"
                    )}
                  />
                  <span className="absolute right-2 bottom-2 rounded-lg bg-ocean/85 px-2.5 py-1 text-[11px] font-bold text-white">
                    {flyerAmpliado ? "Reducir flyer" : "Ampliar flyer"}
                  </span>
                </button>
              </div>
            ) : null}
          </div>
        </header>
      ) : null}

      {/* Transmisiones en vivo múltiples (YouTube / Instagram / TikTok) */}
      <ReproductorTransmisionesVivo
        transmisiones={estado.transmisiones}
        nombreEvento={estado.evento.nombre}
      />

      {/* Tablatura de puntuación en tiempo real */}
      <section
        aria-labelledby="titulo-tablatura-vivo"
        className="overflow-hidden rounded-3xl border border-ocean-light/25 bg-white shadow-md"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 bg-ocean px-5 py-4 text-white">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              {heatMostrado ? (
                <BadgeEstado estado={heatMostrado.estado} />
              ) : null}
              <h2
                id="titulo-tablatura-vivo"
                className="font-display text-lg font-bold sm:text-2xl"
              >
                {heatMostrado
                  ? `${heatMostrado.nombre} · ${heatMostrado.categoriaNombre}`
                  : "Tablatura de Puntuación en Tiempo Real"}
              </h2>
            </div>
            {heatMostrado ? (
              <p className="text-xs text-foam-dark">
                Disciplina {heatMostrado.disciplinaCodigo} · Ronda{" "}
                {heatMostrado.ronda} · Contabilizan mejores{" "}
                {heatMostrado.mejoresOlas ?? estado.evento.mejoresOlas} olas
                (máx. {(heatMostrado.escalaMaxima ?? estado.evento.escalaMaxima).toFixed(1)})
              </p>
            ) : null}
          </div>

          {estado.heatsTablero.length > 1 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {estado.heatsTablero.map((h) => {
                const seleccionado = heatMostrado?.heatId === h.heatId;
                return (
                  <button
                    key={h.heatId}
                    type="button"
                    onClick={() => setHeatManualId(h.heatId)}
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-bold transition-colors",
                      seleccionado
                        ? "bg-sun text-ocean-deep"
                        : h.estado === "EN_CURSO"
                          ? "bg-coral text-white"
                          : "bg-white/10 text-white hover:bg-white/20"
                    )}
                  >
                    {h.nombre}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {!heatMostrado || heatMostrado.surfistas.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            <Trophy
              className="mx-auto mb-2 size-8 text-ocean-light"
              aria-hidden="true"
            />
            <p className="font-display text-base font-bold text-ocean">
              Esperando inicio de mangas o asignación de surfistas en el heat
            </p>
            <p className="mt-1 text-xs text-slate-500">
              En cuanto los jueces registren puntajes de ola, aparecerán aquí de
              forma automática sin recargar la página.
            </p>
          </div>
        ) : (
          <div className="p-4 sm:p-6">
            <div className="tabla-contenedor">
              <table className="tabla-responsive w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-foam-dark bg-foam/70 text-left text-xs font-bold tracking-wide text-ocean uppercase">
                    <th className="px-3 py-3">Pos.</th>
                    <th className="px-3 py-3">Surfista y Lycra</th>
                    {Array.from({ length: maxOlas }).map((_, idx) => (
                      <th key={idx} className="px-2.5 py-3 text-center">
                        Ola {idx + 1}
                      </th>
                    ))}
                    <th className="px-3 py-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-foam-dark/70">
                  {heatMostrado.surfistas.map((s) => {
                    const resaltado = idsDestacados.has(s.heatSurfistaId);
                    const pos = s.lugarFinal ?? s.posicionSalida;
                    return (
                      <tr
                        key={s.heatSurfistaId}
                        className={cn(
                          "transition-colors duration-500",
                          resaltado
                            ? "bg-sun/30"
                            : pos === 1
                              ? "bg-sand-light/60"
                              : "bg-white"
                        )}
                      >
                        <td data-label="Posición" className="px-3 py-3.5">
                          <span className="inline-flex size-8 items-center justify-center rounded-full bg-ocean font-mono text-sm font-bold text-white">
                            {pos}.º
                          </span>
                        </td>

                        <td data-label="Surfista" className="px-3 py-3.5">
                          <div className="flex items-center gap-2.5">
                            <LycraChip color={s.color} />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {s.dorsal ? (
                                  <span className="rounded bg-foam px-1.5 py-0.5 font-mono text-xs font-bold text-ocean">
                                    #{s.dorsal}
                                  </span>
                                ) : null}
                                <span className="font-display text-sm font-bold text-ocean sm:text-base">
                                  {s.nombreCompleto}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500">
                                {s.clubAbreviatura || s.clubNombre || "Independiente"}
                              </p>
                            </div>
                          </div>
                        </td>

                        {Array.from({ length: maxOlas }).map((_, idx) => {
                          const ola = s.olas[idx];
                          return (
                            <td
                              key={idx}
                              data-label={`Ola ${idx + 1}`}
                              className="px-2.5 py-3 text-center font-mono"
                            >
                              {ola ? (
                                <span
                                  title={
                                    ola.interferencia
                                      ? "Penalización por interferencia"
                                      : ola.contabiliza
                                        ? "Ola contabilizada (Top)"
                                        : "Ola no contabilizada"
                                  }
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold",
                                    ola.interferencia
                                      ? "border border-coral/40 bg-coral/10 text-coral line-through"
                                      : ola.contabiliza
                                        ? "border border-sun-dark bg-sun/25 text-ocean-deep"
                                        : "bg-foam/60 text-slate-600"
                                  )}
                                >
                                  {ola.puntaje.toFixed(2)}
                                  {ola.prioridad ? (
                                    <span className="rounded bg-ocean px-1 text-[9px] text-sun">
                                      P
                                    </span>
                                  ) : null}
                                </span>
                              ) : (
                                <span className="text-slate-300">—</span>
                              )}
                            </td>
                          );
                        })}

                        <td
                          data-label="Total"
                          className="px-3 py-3.5 text-right font-mono text-lg font-extrabold text-ocean"
                        >
                          {s.totalPuntaje !== null
                            ? s.totalPuntaje.toFixed(2)
                            : "0.00"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Podio provisional / oficial */}
      {estado.podio.some((p) => p.lugares.length > 0) ? (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ocean">
            <Medal className="size-5 text-sun-dark" aria-hidden="true" />
            <span>Podio por Categoría</span>
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {estado.podio
              .filter((p) => p.lugares.length > 0)
              .map((cat) => (
                <div
                  key={cat.eventoCategoriaId}
                  className="rounded-2xl border border-foam-dark bg-white p-4 shadow-xs"
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-bold text-ocean">
                      {cat.categoriaNombre}
                    </h3>
                    <span className="rounded bg-foam px-2 py-0.5 font-mono text-[11px] font-bold text-ocean">
                      {cat.disciplinaCodigo}
                    </span>
                  </div>
                  <ol className="space-y-2">
                    {cat.lugares.slice(0, 3).map((l) => (
                      <li
                        key={`${cat.eventoCategoriaId}-${l.lugar}`}
                        className="flex items-center justify-between gap-2 rounded-xl bg-foam/40 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ocean font-mono text-[11px] font-bold text-sun">
                            {l.lugar}.º
                          </span>
                          <span className="truncate font-bold text-ocean">
                            {l.nombreCompleto}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-ocean">
                          {l.puntajeTotal !== null
                            ? l.puntajeTotal.toFixed(2)
                            : "—"}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
          </div>
        </section>
      ) : null}

      {/* Panel de jurados asignados al campeonato */}
      {estado.jurados.length > 0 && !modoProyector ? (
        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ocean">
              <Users className="size-5 text-ocean-light" aria-hidden="true" />
              <span>Cuerpo Oficial de Jurados ({estado.jurados.length})</span>
            </h2>
            <Link
              href="/jurado"
              className="text-xs font-bold text-ocean-light hover:underline"
            >
              Ver todos los jurados →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {estado.jurados.map((j) => (
              <div
                key={j.asignacionId}
                className="flex items-center gap-3 rounded-xl border border-foam-dark bg-foam/25 p-3"
              >
                {j.fotoUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={j.fotoUrl}
                    alt={j.nombreCompleto}
                    className="size-12 shrink-0 rounded-full border border-foam-dark object-cover"
                  />
                ) : (
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-ocean text-xs font-bold text-sun">
                    {j.nombreCompleto.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-ocean">
                    {j.nombreCompleto}
                  </p>
                  <p className="truncate text-xs font-medium text-ocean-light">
                    {j.cargo}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {j.rolEnEvento}
                    {j.certificacion ? ` · ${j.certificacion}` : ""}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
