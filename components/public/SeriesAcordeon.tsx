"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronDown, FileDown, Users } from "lucide-react";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import type { getSeriesEvento } from "@/lib/queries/progresion";
import { COLORES_LYCRA } from "@/lib/surf/constantes";
import { cn } from "@/lib/utils";
import { LycraChip } from "./LycraChip";

type CategoriasSeries = Awaited<ReturnType<typeof getSeriesEvento>>;

/** Propiedades del acordeón público de Series sorteadas por categoría. */
export interface SeriesAcordeonProps {
  eventoId: string;
  categorias: CategoriasSeries;
  esSoloDemo?: boolean;
}

/**
 * Acordeón accesible por categoría que muestra las series iniciales sorteadas
 * con dorsal, surfista, club, seed y color de lycra asignado, más descarga PDF.
 */
export function SeriesAcordeon({
  eventoId,
  categorias,
  esSoloDemo = false,
}: SeriesAcordeonProps) {
  const primeraConSeries =
    categorias.find((c) => c.series.length > 0)?.eventoCategoriaId ??
    categorias[0]?.eventoCategoriaId ??
    "";
  const [abiertas, setAbiertas] = React.useState<Set<string>>(
    () => new Set(primeraConSeries ? [primeraConSeries] : [])
  );

  const alternarCategoria = (id: string) => {
    setAbiertas((prev) => {
      const siguiente = new Set(prev);
      if (siguiente.has(id)) {
        siguiente.delete(id);
      } else {
        siguiente.add(id);
      }
      return siguiente;
    });
  };

  if (categorias.length === 0) {
    return (
      <div className="rounded-2xl border border-foam-dark bg-white p-8 text-center">
        <Users className="mx-auto size-10 text-ocean-light" aria-hidden="true" />
        <h2 className="mt-3 font-display text-lg font-bold text-ocean">
          Sin categorías disponibles
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Todavía no se han habilitado categorías ni sorteado series en este
          campeonato.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {categorias.map((cat) => {
        const estaAbierta = abiertas.has(cat.eventoCategoriaId);
        const panelId = `panel-series-${cat.eventoCategoriaId}`;
        const botonId = `boton-series-${cat.eventoCategoriaId}`;
        const urlPdf = `/api/eventos/${encodeURIComponent(eventoId)}/pdfs/series?categoria=${encodeURIComponent(cat.categoriaCodigo)}`;

        return (
          <section
            key={cat.eventoCategoriaId}
            className="overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs"
          >
            <h2 className="m-0">
              <button
                id={botonId}
                type="button"
                aria-expanded={estaAbierta}
                aria-controls={panelId}
                onClick={() => alternarCategoria(cat.eventoCategoriaId)}
                className="flex min-h-[56px] w-full items-center justify-between gap-3 bg-white px-5 py-4 text-left transition-colors hover:bg-foam/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sun"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-md bg-ocean px-2.5 py-0.5 font-mono text-xs font-bold text-sun">
                    {cat.disciplinaCodigo}
                  </span>
                  <span className="font-display text-base font-bold text-ocean sm:text-lg">
                    {cat.categoriaNombre}
                  </span>
                  <span className="text-xs font-medium text-slate-500">
                    ({cat.series.length}{" "}
                    {cat.series.length === 1 ? "serie" : "series"})
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <BadgeEstado estado={cat.estadoCategoria} tamano="sm" />
                  <ChevronDown
                    className={cn(
                      "size-5 shrink-0 text-ocean transition-transform duration-200",
                      estaAbierta && "rotate-180"
                    )}
                    aria-hidden="true"
                  />
                </div>
              </button>
            </h2>

            {estaAbierta ? (
              <div
                id={panelId}
                role="region"
                aria-labelledby={botonId}
                className="border-t border-foam-dark bg-foam/25 p-5"
              >
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-medium text-slate-600">
                    {cat.disciplinaNombre} · Sorteo oficial de primera ronda
                  </p>
                  <a
                    href={urlPdf}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="boton-tactil inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-sun px-4 py-2 text-xs font-bold text-ocean-deep shadow-xs hover:bg-sun-dark"
                  >
                    <FileDown className="size-4" aria-hidden="true" />
                    <span>Descargar series (PDF)</span>
                  </a>
                </div>

                {cat.series.length === 0 ? (
                  <div className="rounded-xl border border-foam-dark bg-white p-5 text-sm text-slate-600">
                    Aún no se han sorteado las series de{" "}
                    <span className="font-semibold text-ocean">
                      {cat.categoriaNombre}
                    </span>
                    .
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {cat.series.map((serie) => (
                      <div
                        key={serie.id}
                        className="overflow-hidden rounded-xl border border-foam-dark bg-white shadow-xs"
                      >
                        <div className="flex items-center justify-between bg-ocean px-4 py-2.5 text-white">
                          <h3 className="font-display text-sm font-bold">
                            {serie.nombre}
                          </h3>
                          <span className="font-mono text-xs font-semibold text-sun">
                            {serie.participantes.length} surfistas
                          </span>
                        </div>

                        <ul className="divide-y divide-foam-dark/60">
                          {serie.participantes.map((p) => {
                            const colorLycra =
                              COLORES_LYCRA[
                                (p.posicion - 1) % COLORES_LYCRA.length
                              ];
                            return (
                              <li
                                key={p.inscripcionId}
                                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm"
                              >
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <LycraChip
                                    color={colorLycra}
                                    mostrarTexto={false}
                                  />
                                  <span className="rounded bg-foam px-1.5 py-0.5 font-mono text-xs font-bold text-ocean">
                                    {p.dorsal ? `#${p.dorsal}` : `P${p.posicion}`}
                                  </span>
                                  {esSoloDemo ? (
                                    <span className="truncate font-semibold text-ocean">
                                      {p.nombreCompleto}
                                    </span>
                                  ) : (
                                    <Link
                                      href={`/surfistas/${p.surfistaId}`}
                                      className="truncate font-semibold text-ocean underline-offset-2 hover:text-ocean-light hover:underline"
                                    >
                                      {p.nombreCompleto}
                                    </Link>
                                  )}
                                </div>

                                <div className="flex items-center gap-2 text-xs text-slate-600">
                                  <span>
                                    {p.clubAbreviatura ||
                                      p.clubNombre ||
                                      "Independiente"}
                                  </span>
                                  {p.seed ? (
                                    <span className="rounded-full border border-sun-dark/35 bg-sand-light px-2 py-0.5 font-mono text-[11px] font-bold text-ocean">
                                      Seed {p.seed}
                                    </span>
                                  ) : null}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
