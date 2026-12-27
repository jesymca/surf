"use client";

import * as React from "react";
import Link from "next/link";
import { Award, MapPin, Search, ShieldCheck, UserPlus, Waves } from "lucide-react";
import type { JuradoPublicoDTO } from "@/lib/queries/jurados";
import { BadgeEstado } from "@/components/ui/BadgeEstado";

/**
 * Galería pública filtrable de jurados acreditados de Puerto Surf (`/jurado`).
 */
export function JuradoDirectorioClient({
  jurados,
  usuarioEsJuez,
}: {
  jurados: JuradoPublicoDTO[];
  usuarioEsJuez: boolean;
}) {
  const [busqueda, setBusqueda] = React.useState("");

  const filtrados = React.useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return jurados;
    return jurados.filter(
      (j) =>
        j.nombreCompleto.toLowerCase().includes(q) ||
        j.cargo.toLowerCase().includes(q) ||
        (j.certificacion ?? "").toLowerCase().includes(q) ||
        (j.especialidad ?? "").toLowerCase().includes(q) ||
        j.pais.toLowerCase().includes(q)
    );
  }, [jurados, busqueda]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <header className="rounded-3xl border border-foam-dark bg-gradient-to-br from-ocean to-ocean-deep p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sun px-3 py-0.5 text-xs font-bold text-ocean-deep">
              <ShieldCheck className="size-3.5" aria-hidden="true" />
              Cuerpo Oficial de Jurados
            </span>
            <h1 className="font-display text-3xl font-extrabold sm:text-4xl">
              Jurados Acreditados de Surf
            </h1>
            <p className="max-w-2xl text-sm text-foam-dark sm:text-base">
              Conoce a los jueces oficiales registrados en SISTEMAS JH — Puerto
              Surf, sus certificaciones, trayectoria y participación en los
              campeonatos nacionales e internacionales.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {usuarioEsJuez ? (
              <Link
                href="/panel/juez"
                className="boton-tactil inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sun px-5 py-2.5 text-sm font-bold text-ocean-deep hover:bg-sun-dark"
              >
                <ShieldCheck className="size-4" aria-hidden="true" />
                <span>Mi mesa y ficha de Juez</span>
              </Link>
            ) : (
              <>
                <Link
                  href="/registro?tipo=JUEZ"
                  className="boton-tactil inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sun px-5 py-2.5 text-sm font-bold text-ocean-deep hover:bg-sun-dark"
                >
                  <UserPlus className="size-4" aria-hidden="true" />
                  <span>Registrarme como Juez</span>
                </Link>
                <Link
                  href="/login?callbackUrl=/panel/juez"
                  className="boton-tactil inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/20"
                >
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  <span>Iniciar sesión</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-lg">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            placeholder="Buscar jurado por nombre, cargo, certificación o país..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full rounded-xl border border-foam-dark bg-white py-2.5 pr-4 pl-10 text-sm text-ocean shadow-xs"
          />
        </div>
        <p className="text-xs font-semibold text-slate-600">
          {filtrados.length} {filtrados.length === 1 ? "jurado visible" : "jurados visibles"}
        </p>
      </div>

      {filtrados.length === 0 ? (
        <div className="rounded-2xl border border-foam-dark bg-white p-10 text-center">
          <Waves className="mx-auto mb-3 size-8 text-ocean-light" aria-hidden="true" />
          <p className="font-display text-lg font-bold text-ocean">
            Aún no hay jurados publicados con ese criterio
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Cuando un jurado se registre en un campeonato (`/jurado/[evento]`)
            y active su ficha pública, aparecerá aquí automáticamente.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtrados.map((j) => (
            <article
              key={j.id}
              className="flex flex-col justify-between overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs transition-all hover:shadow-md"
            >
              <div>
                <div className="flex items-start gap-4 border-b border-foam-dark/60 bg-gradient-to-br from-foam/50 to-white p-5">
                  {j.fotoUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={j.fotoUrl}
                      alt={`Fotografía oficial de ${j.nombreCompleto}`}
                      className="size-20 shrink-0 rounded-2xl border-2 border-white object-cover shadow-sm"
                    />
                  ) : (
                    <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-ocean text-xl font-bold text-sun shadow-sm">
                      {j.nombreCompleto.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {j.disponible ? (
                        <BadgeEstado
                          estado="ACTIVO"
                          etiqueta="Disponible"
                          tamano="sm"
                        />
                      ) : (
                        <BadgeEstado
                          estado="PROGRAMADO"
                          etiqueta="En evento"
                          tamano="sm"
                        />
                      )}
                    </div>
                    <h2 className="font-display text-lg font-bold text-ocean leading-snug">
                      {j.nombreCompleto}
                    </h2>
                    <p className="text-xs font-bold text-ocean-light">
                      {j.cargo}
                    </p>
                  </div>
                </div>

                <div className="space-y-3 p-5 text-xs text-slate-600">
                  {j.certificacion ? (
                    <p className="flex items-center gap-2 font-semibold text-ocean">
                      <Award className="size-4 shrink-0 text-sun-dark" aria-hidden="true" />
                      <span>{j.certificacion}</span>
                    </p>
                  ) : null}

                  <p className="flex items-center gap-2">
                    <MapPin className="size-4 shrink-0 text-ocean-light" aria-hidden="true" />
                    <span>
                      {[j.ciudad, j.pais].filter(Boolean).join(", ")}
                      {j.experienciaAnos !== null
                        ? ` · ${j.experienciaAnos} años de experiencia`
                        : ""}
                    </span>
                  </p>

                  {j.especialidad ? (
                    <p className="rounded-lg bg-foam/50 px-3 py-1.5 text-[11px] font-medium text-ocean">
                      <strong>Especialidad:</strong> {j.especialidad}
                    </p>
                  ) : null}

                  {j.biografia ? (
                    <p className="line-clamp-3 leading-relaxed text-slate-600">
                      {j.biografia}
                    </p>
                  ) : null}
                </div>
              </div>

              {j.eventosPublicos.length > 0 ? (
                <div className="border-t border-foam-dark/60 bg-foam/25 px-5 py-3">
                  <p className="mb-1.5 text-[11px] font-bold tracking-wide text-slate-500 uppercase">
                    Campeonatos vinculados
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {j.eventosPublicos.slice(0, 3).map((ev) => (
                      <Link
                        key={ev.eventoId}
                        href={`/${ev.slug}`}
                        className="rounded-lg border border-foam-dark bg-white px-2.5 py-1 text-[11px] font-semibold text-ocean hover:bg-foam"
                      >
                        {ev.nombre}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
