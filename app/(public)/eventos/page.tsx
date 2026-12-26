import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays, MapPin, Trophy } from "lucide-react";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { formatearFechaSinDesfase } from "@/components/public/LycraChip";
import { listarEventosPublicos } from "@/lib/queries/eventos";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Campeonatos de surf",
  description:
    "Listado oficial de campeonatos públicos de surf con podio en vivo, cronogramas, series, progresión y puntajes por heat.",
};

const FILTROS_ESTADO = [
  { clave: "TODOS", etiqueta: "Todos" },
  { clave: "EN_CURSO", etiqueta: "En vivo" },
  { clave: "PROGRAMADO", etiqueta: "Programados" },
  { clave: "FINALIZADO", etiqueta: "Finalizados" },
] as const;

/**
 * Página pública con el catálogo de campeonatos habilitados en el portal.
 */
export default async function EventosPublicosPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string }>;
}) {
  const { estado } = await searchParams;
  const filtroActivo = (estado ?? "TODOS").trim().toUpperCase();
  const todosEventos = await listarEventosPublicos();

  const eventosFiltrados =
    filtroActivo === "TODOS"
      ? todosEventos
      : todosEventos.filter((ev) => ev.estado === filtroActivo);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-5 rounded-2xl bg-ocean px-6 py-8 text-white shadow-md sm:flex-row sm:items-end sm:px-8">
        <div className="space-y-2">
          <p className="font-mono text-xs font-bold tracking-wider text-sun uppercase">
            Circuito público · SISTEMAS JH
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Campeonatos de surf
          </h1>
          <p className="max-w-2xl text-sm text-foam-dark sm:text-base">
            Consulta heats en disputa, podios por categoría, cronogramas
            oficiales, series sorteadas y documentos PDF descargables.
          </p>
        </div>

        <Link
          href="/buscar"
          className="boton-tactil inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl border border-sun/55 bg-ocean-deep/70 px-4 py-2.5 text-sm font-semibold text-sun hover:bg-ocean-deep"
        >
          Buscar surfista o club
        </Link>
      </div>

      {/* Filtros por estado */}
      <nav
        aria-label="Filtrar campeonatos por estado"
        className="flex flex-wrap items-center gap-2"
      >
        {FILTROS_ESTADO.map((item) => {
          const activo = filtroActivo === item.clave;
          const href =
            item.clave === "TODOS"
              ? "/eventos"
              : `/eventos?estado=${encodeURIComponent(item.clave)}`;
          return (
            <Link
              key={item.clave}
              href={href}
              aria-current={activo ? "page" : undefined}
              className={cn(
                "boton-tactil inline-flex min-h-[42px] items-center rounded-xl border px-4 py-2 text-sm font-semibold transition-colors",
                activo
                  ? "border-ocean bg-ocean text-white shadow-xs"
                  : "border-foam-dark bg-white text-ocean hover:bg-foam"
              )}
            >
              {item.etiqueta}
            </Link>
          );
        })}
      </nav>

      {eventosFiltrados.length === 0 ? (
        <div className="rounded-2xl border border-foam-dark bg-white p-10 text-center shadow-xs">
          <Trophy
            className="mx-auto size-10 text-ocean-light"
            aria-hidden="true"
          />
          <h2 className="mt-3 font-display text-lg font-bold text-ocean">
            No hay campeonatos con este filtro
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Prueba seleccionando &ldquo;Todos&rdquo; o regresa más adelante para
            ver las próximas válidas del circuito.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {eventosFiltrados.map((ev) => {
            const disciplinas = Array.from(
              new Set(
                ev.eventosCategorias.map((ec) => ec.categoria.disciplina.codigo)
              )
            );
            return (
              <article
                key={ev.id}
                className="flex flex-col justify-between rounded-2xl border border-foam-dark bg-white p-6 shadow-xs transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <BadgeEstado estado={ev.estado} tamano="sm" />
                    <span className="truncate text-xs font-semibold text-slate-500">
                      {ev.cliente?.nombre}
                    </span>
                  </div>

                  <h2 className="mt-4 font-display text-xl font-bold text-ocean">
                    <Link
                      href={`/eventos/${ev.slug || ev.id}`}
                      className="hover:text-ocean-light hover:underline"
                    >
                      {ev.nombre}
                    </Link>
                  </h2>

                  {ev.descripcion ? (
                    <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                      {ev.descripcion}
                    </p>
                  ) : null}

                  <div className="mt-4 space-y-2 text-xs text-slate-700">
                    {ev.playa ? (
                      <p className="flex items-center gap-2">
                        <MapPin
                          className="size-4 shrink-0 text-sun-dark"
                          aria-hidden="true"
                        />
                        <span>
                          {ev.playa.nombre}
                          {ev.playa.region ? ` · ${ev.playa.region}` : ""}
                        </span>
                      </p>
                    ) : null}
                    <p className="flex items-center gap-2">
                      <CalendarDays
                        className="size-4 shrink-0 text-ocean-light"
                        aria-hidden="true"
                      />
                      <span>
                        {formatearFechaSinDesfase(ev.fechaInicio)} —{" "}
                        {formatearFechaSinDesfase(ev.fechaFin)}
                      </span>
                    </p>
                  </div>

                  {disciplinas.length > 0 ? (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {disciplinas.map((cod) => (
                        <span
                          key={cod}
                          className="rounded-md bg-foam px-2 py-0.5 font-mono text-[11px] font-bold text-ocean"
                        >
                          {cod}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div className="mt-6 border-t border-foam-dark pt-4">
                  <Link
                    href={`/eventos/${ev.slug || ev.id}`}
                    className="boton-tactil inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-ocean px-4 py-2.5 text-sm font-bold text-white hover:bg-ocean-deep"
                  >
                    <span>Ver campeonato completo</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
