import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarDays,
  MapPin,
  Search,
  Trophy,
  User,
} from "lucide-react";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { BuscadorFormulario } from "@/components/public/BuscadorFormulario";
import { formatearFechaSinDesfase } from "@/components/public/LycraChip";
import { buscarPortalPublico } from "@/lib/queries/buscador";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Buscar campeonatos, surfistas y clubes",
  description:
    "Buscador público unificado de eventos oficiales, surfistas y clubes en SISTEMAS JH — Puerto Surf.",
};

/**
 * Buscador público global de campeonatos, surfistas y clubes.
 * Excluye estrictamente eventos demo y datos personales privados.
 */
export default async function BuscarPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const consulta = q.trim();
  const resultados =
    consulta.length >= 2 ? await buscarPortalPublico(consulta) : null;

  const totalResultados = resultados
    ? resultados.eventos.length +
      resultados.surfistas.length +
      resultados.clubes.length
    : 0;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-2xl bg-ocean px-6 py-8 text-white shadow-md sm:px-8">
        <p className="font-mono text-xs font-bold tracking-wider text-sun uppercase">
          Explorador público
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Buscar campeonatos, surfistas y clubes
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-foam-dark sm:text-base">
          Encuentra rápidamente sedes, resultados, fichas públicas de atletas y
          delegaciones afiliadas.
        </p>

        <div className="mt-6">
          <BuscadorFormulario key={consulta} consultaInicial={consulta} />
        </div>
      </div>

      {!resultados ? (
        <div className="rounded-2xl border border-foam-dark bg-white p-8 text-center shadow-xs">
          <Search
            className="mx-auto size-10 text-ocean-light"
            aria-hidden="true"
          />
          <h2 className="mt-3 font-display text-lg font-bold text-ocean">
            Escribe un término para comenzar
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Ingresa al menos 2 caracteres (nombre de evento, playa, surfista o
            club) o utiliza una sugerencia rápida.
          </p>
        </div>
      ) : totalResultados === 0 ? (
        <div className="rounded-2xl border border-foam-dark bg-white p-8 text-center shadow-xs">
          <Search
            className="mx-auto size-10 text-ocean-light"
            aria-hidden="true"
          />
          <h2 className="mt-3 font-display text-lg font-bold text-ocean">
            Sin coincidencias para &ldquo;{consulta}&rdquo;
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Verifica la ortografía o prueba con el nombre de una playa, club o
            campeonato activo.
          </p>
        </div>
      ) : (
        <div className="space-y-10">
          {/* Eventos */}
          <section aria-labelledby="res-eventos" className="space-y-4">
            <div className="flex items-center gap-2">
              <Trophy className="size-5 text-sun-dark" aria-hidden="true" />
              <h2
                id="res-eventos"
                className="font-display text-xl font-bold text-ocean"
              >
                Campeonatos ({resultados.eventos.length})
              </h2>
            </div>

            {resultados.eventos.length === 0 ? (
              <p className="rounded-xl border border-foam-dark bg-white px-4 py-3 text-sm text-slate-600">
                No se encontraron campeonatos públicos para esta búsqueda.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {resultados.eventos.map((ev) => (
                  <Link
                    key={ev.id}
                    href={`/eventos/${ev.slug || ev.id}`}
                    className="boton-tactil flex flex-col justify-between rounded-2xl border border-foam-dark bg-white p-5 shadow-xs transition-all hover:border-ocean hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <BadgeEstado estado={ev.estado} tamano="sm" />
                        <span className="truncate text-xs text-slate-500">
                          {ev.organizacionNombre}
                        </span>
                      </div>
                      <h3 className="mt-3 font-display text-lg font-bold text-ocean">
                        {ev.nombre}
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-3 text-xs text-slate-600">
                        {ev.playaNombre ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3.5 text-sun-dark" aria-hidden="true" />
                            {ev.playaNombre}
                          </span>
                        ) : null}
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="size-3.5 text-ocean-light" aria-hidden="true" />
                          {formatearFechaSinDesfase(ev.fechaInicio)}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Surfistas */}
          <section aria-labelledby="res-surfistas" className="space-y-4">
            <div className="flex items-center gap-2">
              <User className="size-5 text-ocean-light" aria-hidden="true" />
              <h2
                id="res-surfistas"
                className="font-display text-xl font-bold text-ocean"
              >
                Surfistas ({resultados.surfistas.length})
              </h2>
            </div>

            {resultados.surfistas.length === 0 ? (
              <p className="rounded-xl border border-foam-dark bg-white px-4 py-3 text-sm text-slate-600">
                No se encontraron surfistas para esta búsqueda.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {resultados.surfistas.map((s) => (
                  <Link
                    key={s.id}
                    href={`/surfistas/${s.id}`}
                    className="boton-tactil flex items-center justify-between gap-3 rounded-2xl border border-foam-dark bg-white p-4 shadow-xs hover:border-ocean hover:shadow-md"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-bold text-ocean">
                        {s.nombreCompleto}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-600">
                        {s.clubNombre || "Independiente"} · {s.genero}
                      </p>
                    </div>
                    <ArrowRight
                      className="size-4 shrink-0 text-ocean-light"
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Clubes */}
          <section aria-labelledby="res-clubes" className="space-y-4">
            <div className="flex items-center gap-2">
              <Building2 className="size-5 text-ocean-light" aria-hidden="true" />
              <h2
                id="res-clubes"
                className="font-display text-xl font-bold text-ocean"
              >
                Clubes ({resultados.clubes.length})
              </h2>
            </div>

            {resultados.clubes.length === 0 ? (
              <p className="rounded-xl border border-foam-dark bg-white px-4 py-3 text-sm text-slate-600">
                No se encontraron clubes para esta búsqueda.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {resultados.clubes.map((c) => (
                  <Link
                    key={c.id}
                    href={`/clubes/${c.id}`}
                    className="boton-tactil flex items-center justify-between gap-3 rounded-2xl border border-foam-dark bg-white p-4 shadow-xs hover:border-ocean hover:shadow-md"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-bold text-ocean">
                        {c.nombre}
                        {c.abreviatura ? ` (${c.abreviatura})` : ""}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-600">
                        {c.organizacionNombre}
                      </p>
                    </div>
                    <ArrowRight
                      className="size-4 shrink-0 text-ocean-light"
                      aria-hidden="true"
                    />
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
