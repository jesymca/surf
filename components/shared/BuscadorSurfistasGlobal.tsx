"use client";

import * as React from "react";
import { Loader2, Search, UserCheck } from "lucide-react";
import type { SurfistaSeleccionGlobalDTO } from "@/lib/queries/surfistas";
import { cn } from "@/lib/utils";

/**
 * Buscador en tiempo real sobre todo el padrón global de surfistas del sistema
 * (cualquier federación o surfista independiente registrado), filtrando al escribir
 * por nombre, apellido, cédula (`V-`, `E-`), pasaporte o procedencia.
 */
export function BuscadorSurfistasGlobal({
  etiqueta = "Buscar surfista global (nombre, apellido, cédula V-/E- o pasaporte)",
  surfistaSeleccionadoId = "",
  deshabilitado = false,
  textoAccion = "Seleccionar",
  alSeleccionar,
}: {
  etiqueta?: string;
  surfistaSeleccionadoId?: string;
  deshabilitado?: boolean;
  textoAccion?: string;
  alSeleccionar: (surfista: SurfistaSeleccionGlobalDTO) => void;
}) {
  const [consulta, setConsulta] = React.useState("");
  const [resultados, setResultados] = React.useState<
    SurfistaSeleccionGlobalDTO[]
  >([]);
  const [cargando, setCargando] = React.useState(false);

  React.useEffect(() => {
    let cancelado = false;
    const temporizador = setTimeout(async () => {
      setCargando(true);
      try {
        const resp = await fetch(
          `/api/surfistas/buscar?q=${encodeURIComponent(consulta.trim())}&limite=25`,
          { cache: "no-store" }
        );
        if (!resp.ok) return;
        const json = (await resp.json()) as {
          ok: boolean;
          surfistas?: SurfistaSeleccionGlobalDTO[];
        };
        if (!cancelado && json.ok && Array.isArray(json.surfistas)) {
          setResultados(json.surfistas);
        }
      } catch {
        // Silenciar error transitorio mientras se escribe
      } finally {
        if (!cancelado) setCargando(false);
      }
    }, 180);

    return () => {
      cancelado = true;
      clearTimeout(temporizador);
    };
  }, [consulta]);

  return (
    <div className="space-y-2 rounded-xl border border-foam-dark bg-foam/30 p-3">
      <label className="block text-[11px] font-bold text-ocean uppercase">
        {etiqueta}
      </label>

      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ocean-light"
          aria-hidden="true"
        />
        <input
          type="search"
          disabled={deshabilitado}
          value={consulta}
          onChange={(e) => setConsulta(e.target.value)}
          placeholder="Escribe nombre, apellido, V-..., E-..., pasaporte o ciudad..."
          className="w-full rounded-lg border border-foam-dark bg-white py-2 pl-9 pr-9 text-xs text-ocean placeholder:text-slate-400"
        />
        {cargando ? (
          <Loader2
            className="absolute right-3 top-1/2 size-3.5 -translate-y-1/2 animate-spin text-ocean-light"
            aria-hidden="true"
          />
        ) : null}
      </div>

      {resultados.length === 0 ? (
        <p className="py-2 text-center text-xs text-slate-500">
          {cargando
            ? "Buscando surfistas..."
            : "Sin coincidencias para esa búsqueda."}
        </p>
      ) : (
        <ul className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
          {resultados.map((s) => {
            const seleccionado = surfistaSeleccionadoId === s.id;
            return (
              <li
                key={s.id}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs transition-colors",
                  seleccionado
                    ? "border-ocean bg-white shadow-xs ring-1 ring-sun"
                    : "border-foam-dark bg-white/90 hover:border-ocean-light"
                )}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate font-bold uppercase text-ocean">
                      {s.nombreCompleto}
                    </span>
                    {s.documento ? (
                      <span className="rounded bg-sand-light px-1.5 py-0.5 font-mono text-[10px] font-bold text-ocean">
                        {s.documento}
                      </span>
                    ) : null}
                    <span className="rounded bg-foam px-1.5 py-0.5 text-[10px] font-bold text-ocean-light">
                      {s.genero}
                    </span>
                  </div>
                  <p className="truncate text-[10px] uppercase text-slate-500">
                    {[
                      s.procedenciaCiudad,
                      s.procedenciaEstado,
                      s.procedenciaPais ?? s.nacionalidad,
                      s.clubNombre ?? s.organizacionNombre,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={deshabilitado}
                  onClick={() => alSeleccionar(s)}
                  className={cn(
                    "boton-tactil inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors",
                    seleccionado
                      ? "bg-ocean text-sun"
                      : "bg-sun text-ocean-deep hover:bg-sun-dark"
                  )}
                >
                  <UserCheck className="size-3" aria-hidden="true" />
                  <span>{seleccionado ? "Elegido" : textoAccion}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
