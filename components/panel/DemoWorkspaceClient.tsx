"use client";

import * as React from "react";
import {
  Award,
  CalendarClock,
  Eye,
  GitBranch,
  Lock,
  MapPin,
  Medal,
  Radio,
  Trophy,
  Users,
} from "lucide-react";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";
import { ESTILOS_LYCRA, formatearFechaCorta } from "./tipos";
import type { PodioCategoriaPublico } from "@/lib/queries/podio";
import type {
  getCronogramaEvento,
  getProgresionEvento,
  getPuntajesEvento,
  getSeriesEvento,
} from "@/lib/queries/progresion";

type CronogramaData = Awaited<ReturnType<typeof getCronogramaEvento>>;
type SeriesData = Awaited<ReturnType<typeof getSeriesEvento>>;
type ProgresionData = Awaited<ReturnType<typeof getProgresionEvento>>;
type PuntajesData = Awaited<ReturnType<typeof getPuntajesEvento>>;

export interface EventoDemoItem {
  id: string;
  nombre: string;
  slug: string;
  descripcion: string | null;
  estado: string;
  fechaInicio: string;
  fechaFin: string;
  playaNombre: string | null;
  playaRegion: string | null;
  podio: PodioCategoriaPublico[];
  cronograma: CronogramaData;
  series: SeriesData;
  progresion: ProgresionData;
  puntajes: PuntajesData;
}

type PestanaDemo =
  | "podio"
  | "cronograma"
  | "series"
  | "progresion"
  | "puntajes";

/**
 * Espacio exclusivo de demostración (solo lectura) para explorar un campeonato
 * completo con podio, cronograma, series, progresión y puntajes por heat.
 */
export function DemoWorkspaceClient({
  eventos,
}: {
  eventos: EventoDemoItem[];
}) {
  const toast = useToast();
  const [eventoIdx, setEventoIdx] = React.useState(0);
  const [pestana, setPestana] = React.useState<PestanaDemo>("podio");

  const evento = eventos[eventoIdx];

  const avisarSoloLectura = () => {
    toast.aviso(
      "Modo Demostración (Solo Lectura): las acciones de edición, sorteo o carga de puntajes están deshabilitadas.",
      "Solo lectura"
    );
  };

  if (!evento) {
    return (
      <div className="rounded-2xl border border-foam-dark bg-white p-8 text-center">
        <p className="font-display text-lg font-bold text-ocean">
          No hay campeonatos de demostración sembrados
        </p>
        <p className="mt-1 text-sm text-slate-600">
          Ejecuta la semilla inicial de base de datos para visualizar el clásico
          demo exclusivo.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabecera Demo */}
      <div className="rounded-2xl border border-ocean-light bg-ocean p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <BadgeEstado estado="DEMO" />
              <BadgeEstado estado={evento.estado} />
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-foam">
                <Lock className="size-3" aria-hidden="true" />
                Ejemplo aislado del portal público
              </span>
            </div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              {evento.nombre}
            </h1>
            {evento.descripcion ? (
              <p className="max-w-3xl text-sm text-foam-dark">
                {evento.descripcion}
              </p>
            ) : null}
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-foam">
              <span className="inline-flex items-center gap-1.5">
                <CalendarClock className="size-4 text-sun" aria-hidden="true" />
                {formatearFechaCorta(evento.fechaInicio)} —{" "}
                {formatearFechaCorta(evento.fechaFin)}
              </span>
              {evento.playaNombre ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-4 text-sun" aria-hidden="true" />
                  {evento.playaNombre}
                  {evento.playaRegion ? ` (${evento.playaRegion})` : ""}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {eventos.length > 1 ? (
              <select
                aria-label="Seleccionar evento demo"
                value={eventoIdx}
                onChange={(e) => setEventoIdx(Number(e.target.value))}
                className="rounded-xl border border-ocean-light bg-ocean-deep px-3 py-2 text-xs font-semibold text-white"
              >
                {eventos.map((ev, idx) => (
                  <option key={ev.id} value={idx}>
                    {ev.nombre}
                  </option>
                ))}
              </select>
            ) : null}

            <button
              type="button"
              onClick={avisarSoloLectura}
              className="boton-tactil inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-sun/40 bg-ocean-deep/75 px-3.5 py-2 text-xs font-semibold text-sun hover:bg-ocean-light"
            >
              <Eye className="size-4" aria-hidden="true" />
              <span>Simular acción (bloqueada)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Pestañas interactivas de consulta */}
      <div
        role="tablist"
        aria-label="Vistas del campeonato demo"
        className="grid grid-cols-2 gap-2 rounded-2xl border border-foam-dark bg-white p-2 sm:grid-cols-5"
      >
        {(
          [
            {
              id: "podio",
              etiqueta: "Podio",
              icono: <Trophy className="size-4" />,
            },
            {
              id: "cronograma",
              etiqueta: "Cronograma",
              icono: <CalendarClock className="size-4" />,
            },
            {
              id: "series",
              etiqueta: "Series",
              icono: <Users className="size-4" />,
            },
            {
              id: "progresion",
              etiqueta: "Progresión",
              icono: <GitBranch className="size-4" />,
            },
            {
              id: "puntajes",
              etiqueta: "Puntajes",
              icono: <Award className="size-4" />,
            },
          ] as const
        ).map((tab) => {
          const activa = pestana === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activa}
              onClick={() => setPestana(tab.id)}
              className={cn(
                "boton-tactil flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition-colors sm:text-sm",
                activa
                  ? "bg-ocean text-sun shadow-xs"
                  : "text-ocean hover:bg-foam"
              )}
            >
              <span aria-hidden="true">{tab.icono}</span>
              <span>{tab.etiqueta}</span>
            </button>
          );
        })}
      </div>

      {/* Contenido de la pestaña */}
      {pestana === "podio" ? (
        <div className="space-y-4">
          {evento.podio.map((cat) => (
            <section
              key={cat.eventoCategoriaId}
              className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-ocean-light uppercase">
                    {cat.disciplinaNombre} ({cat.disciplinaCodigo})
                  </span>
                  <h2 className="font-display text-lg font-bold text-ocean">
                    Podio — {cat.categoriaNombre}
                  </h2>
                </div>
                {cat.enVivo ? (
                  <BadgeEstado estado="EN_CURSO" etiqueta="Final en vivo" />
                ) : (
                  <BadgeEstado estado={cat.estadoCategoria} />
                )}
              </div>

              {cat.lugares.length === 0 ? (
                <p className="text-sm text-slate-600">
                  El podio se actualizará al iniciar la ronda final de esta
                  categoría.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {cat.lugares.map((lugar) => (
                    <div
                      key={lugar.inscripcionId}
                      className={cn(
                        "rounded-2xl border p-4",
                        lugar.lugar === 1
                          ? "border-sun bg-sand-light"
                          : "border-foam-dark bg-foam/40"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-ocean">
                          <Medal
                            className={cn(
                              "size-4",
                              lugar.lugar === 1
                                ? "text-sun-dark"
                                : "text-slate-500"
                            )}
                            aria-hidden="true"
                          />
                          {lugar.lugar}.º Lugar
                        </span>
                        <span className="font-mono text-xl font-bold text-ocean">
                          {lugar.puntajeTotal?.toFixed(2) ?? "0.00"}
                        </span>
                      </div>
                      <p className="mt-2 font-display text-base font-bold text-ocean">
                        {lugar.nombreCompleto}
                      </p>
                      <p className="text-xs text-slate-600">
                        {lugar.clubNombre || "Independiente"}
                        {lugar.dorsal ? ` · Dorsal #${lugar.dorsal}` : ""}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      ) : null}

      {pestana === "cronograma" ? (
        <div className="space-y-4">
          {evento.cronograma.fechas.map((f) => (
            <section
              key={f.id}
              className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs"
            >
              <h2 className="font-display text-lg font-bold text-ocean">
                {f.nombre || formatearFechaCorta(f.fecha)} ·{" "}
                <span className="font-mono text-sm text-ocean-light">
                  {formatearFechaCorta(f.fecha)}
                </span>
              </h2>
              {f.notas ? (
                <p className="mt-1 text-xs text-slate-600">{f.notas}</p>
              ) : null}

              <div className="mt-4 overflow-x-auto">
                <table className="tabla-responsive w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-foam-dark text-xs font-bold text-slate-600 uppercase">
                      <th className="py-2 pr-3">Horario</th>
                      <th className="py-2 pr-3">Heat</th>
                      <th className="py-2 pr-3">Categoría</th>
                      <th className="py-2 pr-3">Surfistas</th>
                      <th className="py-2">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-foam-dark/60">
                    {f.heats.map((h) => (
                      <tr key={h.heatId}>
                        <td
                          data-label="Horario"
                          className="py-3 pr-3 font-mono text-xs font-semibold text-ocean"
                        >
                          {h.horaInicio || "—"} – {h.horaFin || "—"}
                        </td>
                        <td
                          data-label="Heat"
                          className="py-3 pr-3 font-semibold text-ocean"
                        >
                          {h.nombre}
                        </td>
                        <td data-label="Categoría" className="py-3 pr-3 text-xs">
                          {h.categoriaNombre}
                        </td>
                        <td data-label="Surfistas" className="py-3 pr-3 text-xs">
                          {h.surfistas.length} participantes
                        </td>
                        <td data-label="Estado" className="py-3">
                          <BadgeEstado estado={h.estado} tamano="sm" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </div>
      ) : null}

      {pestana === "series" ? (
        <div className="space-y-4">
          {evento.series.map((cat) => (
            <section
              key={cat.eventoCategoriaId}
              className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs"
            >
              <h2 className="font-display text-lg font-bold text-ocean">
                Series — {cat.categoriaNombre}
              </h2>
              {cat.series.length === 0 ? (
                <p className="mt-2 text-sm text-slate-600">
                  Aún no se han sorteado series para esta categoría.
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  {cat.series.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl border border-foam-dark bg-foam/40 p-4"
                    >
                      <h3 className="font-display text-sm font-bold text-ocean">
                        {s.nombre}
                      </h3>
                      <ul className="mt-2.5 space-y-2">
                        {s.participantes.map((p) => (
                          <li
                            key={p.inscripcionId}
                            className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs"
                          >
                            <span className="font-semibold text-ocean">
                              {p.posicion}. {p.nombreListado}
                            </span>
                            <span className="font-mono text-slate-500">
                              {p.clubAbreviatura || "IND"}
                              {p.dorsal ? ` · #${p.dorsal}` : ""}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      ) : null}

      {pestana === "progresion" ? (
        <div className="space-y-4">
          {evento.progresion.map((cat) => (
            <section
              key={cat.eventoCategoriaId}
              className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs"
            >
              <h2 className="font-display text-lg font-bold text-ocean">
                Cuadro de Progresión — {cat.categoriaNombre}
              </h2>
              <div className="mt-4 flex gap-4 overflow-x-auto pb-2">
                {cat.rondas.map((ronda) => (
                  <div
                    key={ronda.ronda}
                    className="min-w-[260px] flex-1 space-y-3 rounded-xl border border-foam-dark bg-foam/40 p-3.5"
                  >
                    <h3 className="font-display text-xs font-bold tracking-wider text-ocean-light uppercase">
                      {ronda.nombreRonda}
                    </h3>
                    {ronda.nodos.map((nodo) => (
                      <div
                        key={nodo.id}
                        className="rounded-xl border border-foam-dark bg-white p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-ocean">
                            {nodo.heatNombre}
                          </span>
                          <BadgeEstado estado={nodo.heatEstado} tamano="sm" />
                        </div>
                        <ul className="space-y-1.5">
                          {nodo.participantes.map((p) => {
                            const lycra =
                              ESTILOS_LYCRA[p.color ?? "ROJO"] ??
                              ESTILOS_LYCRA.ROJO;
                            return (
                              <li
                                key={p.inscripcionId}
                                className={cn(
                                  "flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs",
                                  p.avanzo
                                    ? "bg-[#dcfce7]/70 font-semibold text-ocean"
                                    : "bg-foam/45 text-slate-700"
                                )}
                              >
                                <span className="flex items-center gap-2 truncate">
                                  <span
                                    className={cn(
                                      "inline-block size-2.5 shrink-0 rounded-full border",
                                      lycra.claseFondo
                                    )}
                                  />
                                  <span className="truncate">
                                    {p.nombreCompleto}
                                  </span>
                                </span>
                                <span className="font-mono font-bold">
                                  {p.totalPuntaje?.toFixed(2) ?? "—"}
                                </span>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}

      {pestana === "puntajes" ? (
        <div className="space-y-4">
          {evento.puntajes.map((cat) => (
            <section
              key={cat.eventoCategoriaId}
              className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-lg font-bold text-ocean">
                  Puntajes por Heat — {cat.categoriaNombre}
                </h2>
                <span className="text-xs font-medium text-slate-600">
                  Mejores {cat.mejoresOlas} olas · Escala 0.00–
                  {cat.escalaMaxima.toFixed(2)}
                </span>
              </div>

              <div className="space-y-4">
                {cat.heats.map((h) => (
                  <div
                    key={h.heatId}
                    className="rounded-xl border border-foam-dark bg-foam/35 p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {h.estado === "EN_CURSO" ? (
                          <Radio
                            className="size-4 text-coral"
                            aria-hidden="true"
                          />
                        ) : null}
                        <h3 className="font-display text-sm font-bold text-ocean">
                          {h.nombre}
                        </h3>
                      </div>
                      <BadgeEstado estado={h.estado} tamano="sm" />
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                      {h.surfistas.map((s) => {
                        const lycra =
                          ESTILOS_LYCRA[s.color] ?? ESTILOS_LYCRA.ROJO;
                        return (
                          <div
                            key={s.heatSurfistaId}
                            className="rounded-xl border border-foam-dark bg-white p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={cn(
                                    "inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase",
                                    lycra.claseFondo,
                                    lycra.claseTexto
                                  )}
                                >
                                  {lycra.etiqueta}
                                </span>
                                <span className="truncate text-sm font-bold text-ocean">
                                  {s.nombreCompleto}
                                </span>
                              </div>
                              <span className="font-mono text-base font-bold text-ocean">
                                {s.totalPuntaje?.toFixed(2) ?? "0.00"}
                              </span>
                            </div>

                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {s.olas.map((o) => (
                                <span
                                  key={o.id}
                                  className={cn(
                                    "rounded-md border px-2 py-0.5 font-mono text-xs",
                                    o.contabiliza
                                      ? "border-sun-dark bg-sand-light font-bold text-ocean"
                                      : "border-foam-dark bg-foam/50 text-slate-600"
                                  )}
                                >
                                  O{o.numero}: {o.puntaje.toFixed(2)}
                                  {o.contabiliza ? "*" : ""}
                                </span>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : null}
    </div>
  );
}
