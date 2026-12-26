"use client";

import * as React from "react";
import { Award, CalendarClock, GitBranch, Trophy, Users } from "lucide-react";
import type {
  HeatEnVivoDetalle,
  PodioCategoriaPublico,
} from "@/lib/queries/podio";
import type {
  getCronogramaEvento,
  getProgresionEvento,
  getPuntajesEvento,
  getSeriesEvento,
} from "@/lib/queries/progresion";
import { cn } from "@/lib/utils";
import { CronogramaPanel } from "./CronogramaPanel";
import { PodioEnVivo } from "./PodioEnVivo";
import { ProgresionCuadro } from "./ProgresionCuadro";
import { PuntajesAcordeon } from "./PuntajesAcordeon";
import { SeriesAcordeon } from "./SeriesAcordeon";

export type ClaveTabEvento =
  | "podio"
  | "cronograma"
  | "series"
  | "progresion"
  | "puntajes";

const PESTAÑAS_CONFIG: Array<{
  clave: ClaveTabEvento;
  etiqueta: string;
  Icono: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}> = [
  { clave: "podio", etiqueta: "Podio", Icono: Trophy },
  { clave: "cronograma", etiqueta: "Cronograma", Icono: CalendarClock },
  { clave: "series", etiqueta: "Series", Icono: Users },
  { clave: "progresion", etiqueta: "Progresión", Icono: GitBranch },
  { clave: "puntajes", etiqueta: "Puntajes", Icono: Award },
];

/** Normaliza el parámetro `?tab=` hacia una de las 5 pestañas válidas. */
export function normalizarTabEvento(valor?: string | null): ClaveTabEvento {
  const limpio = (valor ?? "").trim().toLowerCase();
  if (
    limpio === "cronograma" ||
    limpio === "series" ||
    limpio === "progresion" ||
    limpio === "puntajes"
  ) {
    return limpio;
  }
  return "podio";
}

/** Propiedades de la barra de 5 pestañas del detalle público del evento. */
export interface EventoDetalleTabsProps {
  eventoId: string;
  estadoEvento: string;
  fechaInicio: string;
  tabInicial?: string;
  podioInicial: PodioCategoriaPublico[];
  heatEnVivoInicial: HeatEnVivoDetalle | null;
  cronograma: Awaited<ReturnType<typeof getCronogramaEvento>>;
  seriesPorCategoria: Awaited<ReturnType<typeof getSeriesEvento>>;
  progresionPorCategoria: Awaited<ReturnType<typeof getProgresionEvento>>;
  puntajesPorCategoria: Awaited<ReturnType<typeof getPuntajesEvento>>;
  esSoloDemo?: boolean;
}

/**
 * Contenedor de 5 pestañas accesibles (`Podio`, `Cronograma`, `Series`, `Progresión`, `Puntajes`)
 * sincronizado por estado local, navegación por teclado y query param `?tab=`.
 */
export function EventoDetalleTabs({
  eventoId,
  estadoEvento,
  fechaInicio,
  tabInicial,
  podioInicial,
  heatEnVivoInicial,
  cronograma,
  seriesPorCategoria,
  progresionPorCategoria,
  puntajesPorCategoria,
  esSoloDemo = false,
}: EventoDetalleTabsProps) {
  const [tabActiva, setTabActiva] = React.useState<ClaveTabEvento>(() =>
    normalizarTabEvento(tabInicial)
  );
  const tabsRef = React.useRef<Array<HTMLButtonElement | null>>([]);

  React.useEffect(() => {
    const manejarPopState = () => {
      const params = new URLSearchParams(window.location.search);
      setTabActiva(normalizarTabEvento(params.get("tab")));
    };
    window.addEventListener("popstate", manejarPopState);
    return () => window.removeEventListener("popstate", manejarPopState);
  }, []);

  const seleccionarTab = (nuevaTab: ClaveTabEvento) => {
    setTabActiva(nuevaTab);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", nuevaTab);
      window.history.replaceState(null, "", url.toString());
    }
  };

  const manejarTeclado = (
    evento: React.KeyboardEvent<HTMLButtonElement>,
    indiceActual: number
  ) => {
    let siguienteIndice: number | null = null;
    if (evento.key === "ArrowRight") {
      siguienteIndice = (indiceActual + 1) % PESTAÑAS_CONFIG.length;
    } else if (evento.key === "ArrowLeft") {
      siguienteIndice =
        (indiceActual - 1 + PESTAÑAS_CONFIG.length) % PESTAÑAS_CONFIG.length;
    } else if (evento.key === "Home") {
      siguienteIndice = 0;
    } else if (evento.key === "End") {
      siguienteIndice = PESTAÑAS_CONFIG.length - 1;
    }

    if (siguienteIndice !== null) {
      evento.preventDefault();
      const destino = PESTAÑAS_CONFIG[siguienteIndice];
      seleccionarTab(destino.clave);
      tabsRef.current[siguienteIndice]?.focus();
    }
  };

  const hayEnVivo = Boolean(heatEnVivoInicial);

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Secciones del campeonato"
        className="grid grid-cols-2 gap-2 rounded-2xl border border-foam-dark bg-white p-2 shadow-xs sm:grid-cols-3 md:grid-cols-5"
      >
        {PESTAÑAS_CONFIG.map((item, idx) => {
          const activa = tabActiva === item.clave;
          const Icono = item.Icono;
          return (
            <button
              key={item.clave}
              ref={(el) => {
                tabsRef.current[idx] = el;
              }}
              id={`tab-${item.clave}`}
              type="button"
              role="tab"
              aria-selected={activa}
              aria-controls={`panel-${item.clave}`}
              tabIndex={activa ? 0 : -1}
              onClick={() => seleccionarTab(item.clave)}
              onKeyDown={(e) => manejarTeclado(e, idx)}
              className={cn(
                "boton-tactil inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 font-display text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun",
                activa
                  ? "bg-ocean text-white shadow-sm"
                  : "text-ocean hover:bg-foam"
              )}
            >
              <Icono
                className={cn(
                  "size-4 shrink-0",
                  activa ? "text-sun" : "text-ocean-light"
                )}
                aria-hidden={true}
              />
              <span>{item.etiqueta}</span>
              {item.clave === "podio" && hayEnVivo ? (
                <span
                  className="inline-flex size-2 rounded-full bg-coral motion-safe:animate-ping"
                  aria-label="En vivo"
                />
              ) : null}
            </button>
          );
        })}
      </div>

      <div>
        {tabActiva === "podio" ? (
          <div
            id="panel-podio"
            role="tabpanel"
            aria-labelledby="tab-podio"
            tabIndex={0}
          >
            <PodioEnVivo
              eventoId={eventoId}
              estadoEvento={estadoEvento}
              fechaInicio={fechaInicio}
              podioInicial={podioInicial}
              heatEnVivoInicial={heatEnVivoInicial}
              esSoloDemo={esSoloDemo}
            />
          </div>
        ) : null}

        {tabActiva === "cronograma" ? (
          <div
            id="panel-cronograma"
            role="tabpanel"
            aria-labelledby="tab-cronograma"
            tabIndex={0}
          >
            <CronogramaPanel eventoId={eventoId} cronograma={cronograma} />
          </div>
        ) : null}

        {tabActiva === "series" ? (
          <div
            id="panel-series"
            role="tabpanel"
            aria-labelledby="tab-series"
            tabIndex={0}
          >
            <SeriesAcordeon
              eventoId={eventoId}
              categorias={seriesPorCategoria}
              esSoloDemo={esSoloDemo}
            />
          </div>
        ) : null}

        {tabActiva === "progresion" ? (
          <div
            id="panel-progresion"
            role="tabpanel"
            aria-labelledby="tab-progresion"
            tabIndex={0}
          >
            <ProgresionCuadro
              eventoId={eventoId}
              categorias={progresionPorCategoria}
              puntajesPorCategoria={puntajesPorCategoria}
              esSoloDemo={esSoloDemo}
            />
          </div>
        ) : null}

        {tabActiva === "puntajes" ? (
          <div
            id="panel-puntajes"
            role="tabpanel"
            aria-labelledby="tab-puntajes"
            tabIndex={0}
          >
            <PuntajesAcordeon
              eventoId={eventoId}
              categorias={puntajesPorCategoria}
              esSoloDemo={esSoloDemo}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
