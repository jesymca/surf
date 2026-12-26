"use client";

import * as React from "react";
import Link from "next/link";
import { Award, ChevronDown, FileDown } from "lucide-react";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { DialogoModal } from "@/components/ui/DialogoModal";
import type { getPuntajesEvento } from "@/lib/queries/progresion";
import { nombreRondaSurf } from "@/lib/surf/constantes";
import { cn } from "@/lib/utils";
import { LycraChip, formatearFechaSinDesfase } from "./LycraChip";

type CategoriasPuntajes = Awaited<ReturnType<typeof getPuntajesEvento>>;
type HeatPuntajes = CategoriasPuntajes[number]["heats"][number];

/** Propiedades del acordeón público de Puntajes detallados por heat. */
export interface PuntajesAcordeonProps {
  eventoId: string;
  categorias: CategoriasPuntajes;
  esSoloDemo?: boolean;
}

/**
 * Acordeón accesible por categoría con grilla de botones `Heat 01..NN`.
 * Al hacer clic en cualquier heat abre `<DialogoModal />` con la tabla ola a ola
 * resaltando las mejores olas, marcando interferencias (`*`) y permitiendo descargar el PDF.
 */
export function PuntajesAcordeon({
  eventoId,
  categorias,
  esSoloDemo = false,
}: PuntajesAcordeonProps) {
  const primeraConHeats =
    categorias.find((c) => c.heats.length > 0)?.eventoCategoriaId ??
    categorias[0]?.eventoCategoriaId ??
    "";
  const [abiertas, setAbiertas] = React.useState<Set<string>>(
    () => new Set(primeraConHeats ? [primeraConHeats] : [])
  );

  const [heatModal, setHeatModal] = React.useState<{
    categoriaCodigo: string;
    categoriaNombre: string;
    disciplinaCodigo: string;
    mejoresOlas: number;
    escalaMaxima: number;
    maxRonda: number;
    heat: HeatPuntajes;
  } | null>(null);

  const alternar = (id: string) => {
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
        <Award className="mx-auto size-10 text-ocean-light" aria-hidden="true" />
        <h2 className="mt-3 font-display text-lg font-bold text-ocean">
          Sin puntajes disponibles todavía
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Los puntajes oficiales ola por ola aparecerán aquí cuando inicien los
          heats.
        </p>
      </div>
    );
  }

  const maxOlasModal = heatModal
    ? Math.max(...heatModal.heat.surfistas.map((s) => s.olas.length), 0)
    : 0;

  return (
    <div className="space-y-4">
      {categorias.map((cat) => {
        const estaAbierta = abiertas.has(cat.eventoCategoriaId);
        const panelId = `panel-puntajes-${cat.eventoCategoriaId}`;
        const botonId = `boton-puntajes-${cat.eventoCategoriaId}`;
        const maxRonda = cat.heats.reduce(
          (maxR, h) => Math.max(maxR, h.ronda),
          1
        );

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
                onClick={() => alternar(cat.eventoCategoriaId)}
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
                    ({cat.heats.length}{" "}
                    {cat.heats.length === 1 ? "heat" : "heats"})
                  </span>
                </div>

                <ChevronDown
                  className={cn(
                    "size-5 shrink-0 text-ocean transition-transform duration-200",
                    estaAbierta && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </button>
            </h2>

            {estaAbierta ? (
              <div
                id={panelId}
                role="region"
                aria-labelledby={botonId}
                className="border-t border-foam-dark bg-foam/25 p-5"
              >
                {cat.heats.length === 0 ? (
                  <p className="rounded-xl border border-foam-dark bg-white p-5 text-sm text-slate-600">
                    Aún no hay heats generados para esta categoría.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                    {cat.heats.map((heat, idx) => {
                      const etiquetaNumero = String(idx + 1).padStart(2, "0");
                      const rondaEtiqueta = nombreRondaSurf(
                        heat.ronda,
                        maxRonda
                      );
                      return (
                        <button
                          key={heat.heatId}
                          type="button"
                          onClick={() =>
                            setHeatModal({
                              categoriaCodigo: cat.categoriaCodigo,
                              categoriaNombre: cat.categoriaNombre,
                              disciplinaCodigo: cat.disciplinaCodigo,
                              mejoresOlas: cat.mejoresOlas,
                              escalaMaxima: cat.escalaMaxima,
                              maxRonda,
                              heat,
                            })
                          }
                          className={cn(
                            "boton-tactil flex min-h-[76px] flex-col justify-between rounded-xl border p-3.5 text-left shadow-xs transition-all hover:border-ocean hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun",
                            heat.estado === "EN_CURSO"
                              ? "border-coral bg-white ring-1 ring-coral/35"
                              : "border-foam-dark bg-white"
                          )}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span className="font-mono text-sm font-bold text-ocean">
                              Heat {etiquetaNumero}
                            </span>
                            <BadgeEstado estado={heat.estado} tamano="sm" />
                          </div>
                          <p className="mt-2 truncate text-xs font-medium text-slate-600">
                            {rondaEtiqueta} · {heat.nombre}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : null}
          </section>
        );
      })}

      {/* Modal detallado ola a ola */}
      <DialogoModal
        abierto={Boolean(heatModal)}
        alCerrar={() => setHeatModal(null)}
        titulo={heatModal?.heat.nombre ?? "Puntajes del heat"}
        descripcion={
          heatModal
            ? `${heatModal.disciplinaCodigo} · ${heatModal.categoriaNombre} · ${nombreRondaSurf(heatModal.heat.ronda, heatModal.maxRonda)}`
            : undefined
        }
        tamano="xl"
        pie={
          heatModal ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-600">
                Mejores {heatModal.mejoresOlas} olas válidas · Escala máxima{" "}
                {heatModal.escalaMaxima.toFixed(1)}
              </p>
              <a
                href={`/api/eventos/${encodeURIComponent(eventoId)}/pdfs/puntajes?categoria=${encodeURIComponent(heatModal.categoriaCodigo)}&heat=${encodeURIComponent(heatModal.heat.heatId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="boton-tactil inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-sun px-4 py-2 text-xs font-bold text-ocean-deep shadow-xs hover:bg-sun-dark"
              >
                <FileDown className="size-4" aria-hidden="true" />
                <span>Descargar puntajes del heat (PDF)</span>
              </a>
            </div>
          ) : undefined
        }
      >
        {heatModal ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <BadgeEstado estado={heatModal.heat.estado} />
              {heatModal.heat.fecha ? (
                <span className="rounded-lg bg-foam px-2.5 py-1 font-medium text-ocean">
                  {formatearFechaSinDesfase(heatModal.heat.fecha)}
                </span>
              ) : null}
              {heatModal.heat.horaInicio ? (
                <span className="rounded-lg bg-foam px-2.5 py-1 font-mono font-semibold text-ocean">
                  {heatModal.heat.horaInicio}
                  {heatModal.heat.horaFin ? ` - ${heatModal.heat.horaFin}` : ""}
                </span>
              ) : null}
            </div>

            {heatModal.heat.surfistas.length === 0 ? (
              <div className="rounded-xl border border-foam-dark bg-foam/40 p-6 text-sm text-slate-600">
                Este heat aún no tiene surfistas o puntajes registrados.
              </div>
            ) : (
              <div className="tabla-contenedor">
                <table className="tabla-responsive w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b-2 border-foam-dark bg-ocean text-left text-xs font-bold text-white uppercase">
                      <th className="px-3 py-3">Surfista</th>
                      {Array.from({ length: maxOlasModal }).map((_, idx) => (
                        <th key={idx} className="px-2.5 py-3 text-center">
                          Ola {idx + 1}
                        </th>
                      ))}
                      <th className="px-3 py-3 text-right">Total</th>
                      <th className="px-3 py-3 text-center">Lugar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-foam-dark/70">
                    {heatModal.heat.surfistas.map((surfista) => (
                      <tr
                        key={surfista.heatSurfistaId}
                        className={cn(
                          surfista.avanzo ? "bg-sand-light/65" : "bg-white"
                        )}
                      >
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
                                    className="font-semibold text-ocean underline-offset-2 hover:underline"
                                  >
                                    {surfista.nombreCompleto}
                                  </Link>
                                )}
                                {surfista.avanzo ? (
                                  <span className="rounded bg-sun px-1.5 py-0.5 text-[10px] font-bold text-ocean-deep uppercase">
                                    Avanza
                                  </span>
                                ) : null}
                              </div>
                              <p className="text-xs text-slate-600">
                                {surfista.clubAbreviatura ||
                                  surfista.clubNombre ||
                                  "Independiente"}
                              </p>
                            </div>
                          </div>
                        </td>

                        {Array.from({ length: maxOlasModal }).map((_, idx) => {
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
                                      ? "Ola penalizada por interferencia"
                                      : ola.contabiliza
                                        ? "Mejor ola contabilizada"
                                        : "Ola no contabilizada"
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

                        <td
                          data-label="Lugar"
                          className="px-3 py-3 text-center font-mono font-bold text-ocean"
                        >
                          {surfista.lugarFinal
                            ? `${surfista.lugarFinal}.º`
                            : `${surfista.posicionSalida}.º`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <p className="rounded-xl border border-foam-dark bg-foam/50 px-3.5 py-2.5 text-xs text-slate-600">
              <span className="font-mono font-bold text-coral">*</span> Ola
              penalizada por interferencia. Las olas resaltadas corresponden a
              las {heatModal.mejoresOlas} mejores olas válidas del heat.
            </p>
          </div>
        ) : null}
      </DialogoModal>
    </div>
  );
}
