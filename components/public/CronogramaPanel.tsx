"use client";

import * as React from "react";
import { CalendarClock, FileDown, MapPin } from "lucide-react";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import type { getCronogramaEvento } from "@/lib/queries/progresion";
import { nombreRondaSurf } from "@/lib/surf/constantes";
import { cn } from "@/lib/utils";
import { LycraChip, formatearFechaSinDesfase } from "./LycraChip";

type DatosCronograma = Awaited<ReturnType<typeof getCronogramaEvento>>;

/** Propiedades del panel público de Cronograma oficial por fechas. */
export interface CronogramaPanelProps {
  eventoId: string;
  cronograma: DatosCronograma;
}

/**
 * Muestra el cronograma oficial de heats agrupado por jornada, con tabla responsive
 * que se transforma en tarjetas en móvil y descarga directa del PDF por fecha.
 */
export function CronogramaPanel({
  eventoId,
  cronograma,
}: CronogramaPanelProps) {
  const opcionesFecha = React.useMemo(() => {
    const lista = cronograma.fechas.map((f) => ({
      clave: f.id,
      fechaParam: f.fecha,
      titulo: formatearFechaSinDesfase(f.fecha),
      subtitulo: f.nombre,
      notas: f.notas,
      heats: f.heats,
    }));

    if (cronograma.sinFecha.length > 0) {
      lista.push({
        clave: "sin-fecha",
        fechaParam: "sin-fecha",
        titulo: "Por programar",
        subtitulo: "Heats sin fecha asignada",
        notas: null,
        heats: cronograma.sinFecha,
      });
    }

    return lista;
  }, [cronograma]);

  const [claveActiva, setClaveActiva] = React.useState<string>(
    opcionesFecha[0]?.clave ?? ""
  );

  const diaActivo =
    opcionesFecha.find((d) => d.clave === claveActiva) ?? opcionesFecha[0];

  // Estimar rondas máximas por categoría para nombrar Semifinal / Final correctamente
  const maxRondaPorCategoria = React.useMemo(() => {
    const mapa = new Map<string, number>();
    const todos = [
      ...cronograma.fechas.flatMap((f) => f.heats),
      ...cronograma.sinFecha,
    ];
    for (const h of todos) {
      const prev = mapa.get(h.categoriaId) ?? 1;
      if (h.ronda > prev) mapa.set(h.categoriaId, h.ronda);
    }
    return mapa;
  }, [cronograma]);

  if (!diaActivo) {
    return (
      <div className="rounded-2xl border border-foam-dark bg-white p-8 text-center">
        <CalendarClock
          className="mx-auto size-10 text-ocean-light"
          aria-hidden="true"
        />
        <h2 className="mt-3 font-display text-lg font-bold text-ocean">
          Cronograma aún no publicado
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          La organización todavía no ha programado las fechas oficiales de heats.
        </p>
      </div>
    );
  }

  const urlPdf = `/api/eventos/${encodeURIComponent(eventoId)}/pdfs/cronograma?fecha=${encodeURIComponent(diaActivo.fechaParam)}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-foam-dark bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          {opcionesFecha.map((opcion) => {
            const activa = opcion.clave === diaActivo.clave;
            return (
              <button
                key={opcion.clave}
                type="button"
                aria-pressed={activa}
                onClick={() => setClaveActiva(opcion.clave)}
                className={cn(
                  "boton-tactil inline-flex min-h-[44px] flex-col items-start justify-center rounded-xl border px-4 py-2 text-left transition-colors",
                  activa
                    ? "border-ocean bg-ocean text-white shadow-sm"
                    : "border-foam-dark bg-foam/50 text-ocean hover:bg-foam"
                )}
              >
                <span className="font-display text-sm font-bold">
                  {opcion.titulo}
                </span>
                {opcion.subtitulo ? (
                  <span
                    className={cn(
                      "text-[11px]",
                      activa ? "text-sun" : "text-slate-600"
                    )}
                  >
                    {opcion.subtitulo}
                  </span>
                ) : null}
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
          <span>Descargar cronograma (PDF)</span>
        </a>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex flex-wrap items-center gap-3">
          {cronograma.playa ? (
            <span className="inline-flex items-center gap-1.5 font-medium text-ocean">
              <MapPin className="size-3.5 text-sun-dark" aria-hidden="true" />
              <span>
                {cronograma.playa.nombre}
                {cronograma.playa.region ? ` · ${cronograma.playa.region}` : ""}
              </span>
            </span>
          ) : null}
          <span>Zona horaria: {cronograma.zonaHoraria}</span>
        </div>

        {diaActivo.notas ? (
          <p className="font-medium text-ocean-light">{diaActivo.notas}</p>
        ) : null}
      </div>

      {diaActivo.heats.length === 0 ? (
        <div className="rounded-2xl border border-foam-dark bg-white p-6 text-center text-sm text-slate-600">
          No hay heats asignados a esta fecha todavía.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs">
          <div className="tabla-contenedor">
            <table className="tabla-responsive w-full border-collapse text-sm">
              <thead>
                <tr className="border-b-2 border-foam-dark bg-ocean text-left text-xs font-bold tracking-wide text-white uppercase">
                  <th className="px-4 py-3.5">Hora</th>
                  <th className="px-4 py-3.5">Heat</th>
                  <th className="px-4 py-3.5">Categoría</th>
                  <th className="px-4 py-3.5">Ronda</th>
                  <th className="px-4 py-3.5">Surfistas</th>
                  <th className="px-4 py-3.5 text-right">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-foam-dark/70">
                {diaActivo.heats.map((heat) => {
                  const maxRonda =
                    maxRondaPorCategoria.get(heat.categoriaId) ?? heat.ronda;
                  const etiquetaRonda = nombreRondaSurf(heat.ronda, maxRonda);

                  return (
                    <tr
                      key={heat.heatId}
                      className={cn(
                        "transition-colors hover:bg-foam/40",
                        heat.estado === "EN_CURSO" && "bg-sand-light/60"
                      )}
                    >
                      <td
                        data-label="Hora"
                        className="px-4 py-3.5 font-mono text-xs font-bold text-ocean whitespace-nowrap"
                      >
                        {heat.horaInicio
                          ? `${heat.horaInicio}${heat.horaFin ? ` - ${heat.horaFin}` : ""}`
                          : "Por definir"}
                      </td>

                      <td
                        data-label="Heat"
                        className="px-4 py-3.5 font-display font-bold text-ocean"
                      >
                        {heat.nombre}
                      </td>

                      <td data-label="Categoría" className="px-4 py-3.5">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="rounded bg-foam px-1.5 py-0.5 font-mono text-[11px] font-bold text-ocean">
                            {heat.disciplinaCodigo}
                          </span>
                          <span className="font-medium text-ocean">
                            {heat.categoriaNombre}
                          </span>
                        </div>
                      </td>

                      <td
                        data-label="Ronda"
                        className="px-4 py-3.5 text-slate-700"
                      >
                        {etiquetaRonda}
                      </td>

                      <td data-label="Surfistas" className="px-4 py-3.5">
                        {heat.surfistas.length === 0 ? (
                          <span className="text-xs text-slate-500">
                            Por definir según progresión
                          </span>
                        ) : (
                          <ul className="flex flex-wrap justify-end gap-1.5 md:justify-start">
                            {heat.surfistas.map((s, idx) => (
                              <li
                                key={`${heat.heatId}-${idx}`}
                                className="inline-flex items-center gap-1 rounded-md border border-foam-dark bg-foam/40 px-2 py-0.5 text-xs text-ocean"
                              >
                                <LycraChip color={s.color} />
                                {s.dorsal ? (
                                  <span className="font-mono font-bold">
                                    #{s.dorsal}
                                  </span>
                                ) : null}
                                <span>{s.nombreCompleto}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>

                      <td data-label="Estado" className="px-4 py-3.5 text-right">
                        <BadgeEstado estado={heat.estado} tamano="sm" />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
