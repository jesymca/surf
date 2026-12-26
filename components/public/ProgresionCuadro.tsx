"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, FileDown, GitBranch, Trophy } from "lucide-react";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { DialogoModal } from "@/components/ui/DialogoModal";
import type {
  getProgresionEvento,
  getPuntajesEvento,
} from "@/lib/queries/progresion";
import { cn } from "@/lib/utils";
import { LycraChip } from "./LycraChip";

type CategoriasProgresion = Awaited<ReturnType<typeof getProgresionEvento>>;
type CategoriasPuntajes = Awaited<ReturnType<typeof getPuntajesEvento>>;
type NodoProgresion = CategoriasProgresion[number]["rondas"][number]["nodos"][number];

/** Propiedades del cuadro visual interactivo de Progresión eliminatoria. */
export interface ProgresionCuadroProps {
  eventoId: string;
  categorias: CategoriasProgresion;
  puntajesPorCategoria?: CategoriasPuntajes;
  esSoloDemo?: boolean;
}

/**
 * Cuadro eliminatorio de progresión por columnas de rondas con scroll horizontal suave
 * en móviles, apertura de modal por heat al hacer clic y descarga PDF oficial.
 */
export function ProgresionCuadro({
  eventoId,
  categorias,
  puntajesPorCategoria = [],
  esSoloDemo = false,
}: ProgresionCuadroProps) {
  const primeraConRondas =
    categorias.find((c) => c.rondas.length > 0)?.eventoCategoriaId ??
    categorias[0]?.eventoCategoriaId ??
    "";
  const [catActivaId, setCatActivaId] = React.useState(primeraConRondas);
  const [nodoSeleccionado, setNodoSeleccionado] = React.useState<{
    nodo: NodoProgresion;
    nombreRonda: string;
    categoriaCodigo: string;
    categoriaNombre: string;
  } | null>(null);

  const categoriaActiva =
    categorias.find((c) => c.eventoCategoriaId === catActivaId) ?? categorias[0];

  const mapaHeatsPuntajes = React.useMemo(() => {
    const mapa = new Map<
      string,
      CategoriasPuntajes[number]["heats"][number]
    >();
    for (const cat of puntajesPorCategoria) {
      for (const h of cat.heats) {
        mapa.set(h.heatId, h);
      }
    }
    return mapa;
  }, [puntajesPorCategoria]);

  if (!categoriaActiva) {
    return (
      <div className="rounded-2xl border border-foam-dark bg-white p-8 text-center">
        <GitBranch
          className="mx-auto size-10 text-ocean-light"
          aria-hidden="true"
        />
        <h2 className="mt-3 font-display text-lg font-bold text-ocean">
          Cuadro de progresión no disponible
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Las llaves eliminatorias aparecerán en cuanto se sorteen las series de
          la primera ronda.
        </p>
      </div>
    );
  }

  const urlPdf = `/api/eventos/${encodeURIComponent(eventoId)}/pdfs/progresion?categoria=${encodeURIComponent(categoriaActiva.categoriaCodigo)}`;
  const detalleHeatModal = nodoSeleccionado?.nodo.heatId
    ? mapaHeatsPuntajes.get(nodoSeleccionado.nodo.heatId)
    : undefined;

  return (
    <div className="space-y-6">
      {/* Selector de categoría */}
      <div className="flex flex-col gap-4 rounded-2xl border border-foam-dark bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          {categorias.map((cat) => {
            const activa = cat.eventoCategoriaId === categoriaActiva.eventoCategoriaId;
            return (
              <button
                key={cat.eventoCategoriaId}
                type="button"
                aria-pressed={activa}
                onClick={() => setCatActivaId(cat.eventoCategoriaId)}
                className={cn(
                  "boton-tactil inline-flex min-h-[42px] items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-semibold transition-colors",
                  activa
                    ? "border-ocean bg-ocean text-white shadow-xs"
                    : "border-foam-dark bg-foam/50 text-ocean hover:bg-foam"
                )}
              >
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 font-mono text-[11px] font-bold",
                    activa ? "bg-sun text-ocean-deep" : "bg-white text-ocean"
                  )}
                >
                  {cat.disciplinaCodigo}
                </span>
                <span>{cat.categoriaNombre}</span>
              </button>
            );
          })}
        </div>

        <a
          href={urlPdf}
          target="_blank"
          rel="noopener noreferrer"
          className="boton-tactil inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-sun px-4 py-2.5 text-sm font-bold text-ocean-deep shadow-xs hover:bg-sun-dark"
        >
          <FileDown className="size-4" aria-hidden="true" />
          <span>Descargar progresión (PDF)</span>
        </a>
      </div>

      {/* Cuadro visual por rondas */}
      <div className="rounded-2xl border border-foam-dark bg-white p-4 shadow-xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-lg font-bold text-ocean">
              {categoriaActiva.categoriaNombre}
            </h2>
            <BadgeEstado estado={categoriaActiva.estadoCategoria} tamano="sm" />
          </div>

          {categoriaActiva.rondas.length > 1 ? (
            <p className="inline-flex items-center gap-1 rounded-full bg-foam px-3 py-1 text-xs font-semibold text-ocean md:hidden">
              <span>Desliza para ver más</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </p>
          ) : null}
        </div>

        {categoriaActiva.rondas.length === 0 ? (
          <div className="rounded-xl border border-foam-dark bg-foam/40 p-6 text-center text-sm text-slate-600">
            Aún no se han generado rondas de progresión para esta categoría.
          </div>
        ) : (
          <div className="overflow-x-auto pb-3">
            <div className="flex min-w-max items-stretch gap-5">
              {categoriaActiva.rondas.map((rondaObj) => (
                <div
                  key={rondaObj.ronda}
                  className="flex w-[272px] shrink-0 flex-col gap-3 sm:w-[296px]"
                >
                  <div className="rounded-xl border border-foam-dark bg-ocean px-3.5 py-2.5 text-center text-white">
                    <p className="font-display text-sm font-bold">
                      {rondaObj.nombreRonda}
                    </p>
                    <p className="text-[11px] text-sun">
                      {rondaObj.nodos.length}{" "}
                      {rondaObj.nodos.length === 1 ? "heat" : "heats"}
                    </p>
                  </div>

                  <div className="flex flex-1 flex-col justify-around gap-3">
                    {rondaObj.nodos.map((nodo) => (
                      <button
                        key={nodo.id}
                        type="button"
                        onClick={() =>
                          setNodoSeleccionado({
                            nodo,
                            nombreRonda: rondaObj.nombreRonda,
                            categoriaCodigo: categoriaActiva.categoriaCodigo,
                            categoriaNombre: categoriaActiva.categoriaNombre,
                          })
                        }
                        className={cn(
                          "boton-tactil group w-full overflow-hidden rounded-xl border text-left shadow-xs transition-all hover:border-ocean hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun",
                          nodo.esFinal
                            ? "border-sun-dark bg-sand-light/40"
                            : "border-foam-dark bg-white"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-foam-dark bg-foam/60 px-3 py-2">
                          <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-ocean">
                            {nodo.esFinal ? (
                              <Trophy
                                className="size-3.5 text-sun-dark"
                                aria-hidden="true"
                              />
                            ) : null}
                            <span className="truncate">{nodo.heatNombre}</span>
                          </span>
                          <BadgeEstado estado={nodo.heatEstado} tamano="sm" />
                        </div>

                        {nodo.participantes.length === 0 ? (
                          <p className="px-3 py-4 text-xs text-slate-500">
                            Cupos por definir según ronda anterior
                          </p>
                        ) : (
                          <ul className="divide-y divide-foam-dark/60">
                            {nodo.participantes.map((p) => (
                              <li
                                key={p.inscripcionId}
                                className={cn(
                                  "flex items-center justify-between gap-2 px-3 py-2 text-xs",
                                  p.avanzo && "bg-sand-light/85 font-semibold"
                                )}
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <LycraChip color={p.color} />
                                  <span className="truncate text-ocean">
                                    {p.dorsal ? `#${p.dorsal} ` : ""}
                                    {p.nombreCompleto}
                                  </span>
                                </div>

                                <div className="flex shrink-0 items-center gap-1.5">
                                  {p.avanzo ? (
                                    <span className="rounded bg-sun px-1.5 py-0.5 text-[10px] font-bold text-ocean-deep uppercase">
                                      Avanza
                                    </span>
                                  ) : null}
                                  <span className="font-mono font-bold text-ocean">
                                    {p.totalPuntaje !== null
                                      ? p.totalPuntaje.toFixed(2)
                                      : "--"}
                                  </span>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="border-t border-foam-dark/50 bg-foam/30 px-3 py-1.5 text-[11px] font-medium text-ocean-light group-hover:text-ocean">
                          Ver detalle del heat →
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Modal con el detalle del heat al hacer clic en un nodo */}
      <DialogoModal
        abierto={Boolean(nodoSeleccionado)}
        alCerrar={() => setNodoSeleccionado(null)}
        titulo={nodoSeleccionado?.nodo.heatNombre ?? "Detalle del heat"}
        descripcion={
          nodoSeleccionado
            ? `${nodoSeleccionado.categoriaNombre} · ${nodoSeleccionado.nombreRonda}`
            : undefined
        }
        tamano="lg"
        pie={
          nodoSeleccionado?.nodo.heatId ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-slate-600">
                Hoja oficial de puntajes ola por ola
              </span>
              <a
                href={`/api/eventos/${encodeURIComponent(eventoId)}/pdfs/puntajes?categoria=${encodeURIComponent(nodoSeleccionado.categoriaCodigo)}&heat=${encodeURIComponent(nodoSeleccionado.nodo.heatId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="boton-tactil inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-sun px-4 py-2 text-xs font-bold text-ocean-deep hover:bg-sun-dark"
              >
                <FileDown className="size-4" aria-hidden="true" />
                <span>Descargar puntajes (PDF)</span>
              </a>
            </div>
          ) : undefined
        }
      >
        {nodoSeleccionado ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3">
              <BadgeEstado estado={nodoSeleccionado.nodo.heatEstado} />
              {nodoSeleccionado.nodo.horaInicio ? (
                <span className="rounded-lg bg-foam px-2.5 py-1 font-mono text-xs font-semibold text-ocean">
                  {nodoSeleccionado.nodo.horaInicio}
                  {nodoSeleccionado.nodo.horaFin
                    ? ` - ${nodoSeleccionado.nodo.horaFin}`
                    : ""}
                </span>
              ) : null}
            </div>

            {detalleHeatModal && detalleHeatModal.surfistas.length > 0 ? (
              <div className="tabla-contenedor">
                <table className="tabla-responsive w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-foam-dark bg-foam text-left text-xs font-bold text-ocean uppercase">
                      <th className="px-3 py-2.5">Surfista</th>
                      <th className="px-3 py-2.5">Olas</th>
                      <th className="px-3 py-2.5 text-right">Total</th>
                      <th className="px-3 py-2.5 text-center">Lugar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-foam-dark/60">
                    {detalleHeatModal.surfistas.map((s) => (
                      <tr
                        key={s.heatSurfistaId}
                        className={cn(s.avanzo && "bg-sand-light/65")}
                      >
                        <td data-label="Surfista" className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <LycraChip color={s.color} />
                            <div>
                              {esSoloDemo ? (
                                <span className="font-semibold text-ocean">
                                  {s.dorsal ? `#${s.dorsal} ` : ""}
                                  {s.nombreCompleto}
                                </span>
                              ) : (
                                <Link
                                  href={`/surfistas/${s.surfistaId}`}
                                  className="font-semibold text-ocean hover:underline"
                                >
                                  {s.dorsal ? `#${s.dorsal} ` : ""}
                                  {s.nombreCompleto}
                                </Link>
                              )}
                              <p className="text-xs text-slate-600">
                                {s.clubAbreviatura ||
                                  s.clubNombre ||
                                  "Independiente"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td data-label="Olas" className="px-3 py-2.5">
                          <div className="flex flex-wrap justify-end gap-1.5 md:justify-start">
                            {s.olas.length === 0 ? (
                              <span className="text-xs text-slate-500">
                                Sin olas registradas
                              </span>
                            ) : (
                              s.olas.map((o) => (
                                <span
                                  key={o.id}
                                  className={cn(
                                    "rounded px-1.5 py-0.5 font-mono text-xs",
                                    o.interferencia
                                      ? "bg-coral/15 font-bold text-coral"
                                      : o.contabiliza
                                        ? "bg-sand font-bold text-ocean"
                                        : "bg-foam/60 text-slate-500"
                                  )}
                                >
                                  {o.puntaje.toFixed(2)}
                                  {o.interferencia ? "*" : ""}
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                        <td
                          data-label="Total"
                          className="px-3 py-2.5 text-right font-mono font-bold text-ocean"
                        >
                          {s.totalPuntaje !== null
                            ? s.totalPuntaje.toFixed(2)
                            : "--"}
                        </td>
                        <td
                          data-label="Lugar"
                          className="px-3 py-2.5 text-center font-mono font-bold text-ocean"
                        >
                          {s.lugarFinal ? `${s.lugarFinal}.º` : "--"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : nodoSeleccionado.nodo.participantes.length === 0 ? (
              <p className="text-sm text-slate-600">
                Los surfistas de este heat se completarán automáticamente al
                finalizar la ronda previa.
              </p>
            ) : (
              <ul className="divide-y divide-foam-dark rounded-xl border border-foam-dark">
                {nodoSeleccionado.nodo.participantes.map((p) => (
                  <li
                    key={p.inscripcionId}
                    className="flex items-center justify-between px-4 py-3 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <LycraChip color={p.color} />
                      <span className="font-semibold text-ocean">
                        {p.dorsal ? `#${p.dorsal} ` : ""}
                        {p.nombreCompleto}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-ocean">
                      {p.totalPuntaje !== null
                        ? `${p.totalPuntaje.toFixed(2)} pts`
                        : "--"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </DialogoModal>
    </div>
  );
}
