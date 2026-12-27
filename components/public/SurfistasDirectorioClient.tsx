"use client";

import * as React from "react";
import Link from "next/link";
import {
  Award,
  Calendar,
  MapPin,
  Search,
  Trophy,
  UserPlus,
  Waves,
} from "lucide-react";
import type { SurfistaPublicoDirectorioDTO } from "@/lib/queries/surfistas";
import { calcularEdadSurfista } from "@/lib/surf/documentos";
import { formatearFechaSinDesfase } from "@/components/public/LycraChip";

/**
 * Directorio público de surfistas registrados (`/surfistas`) con búsqueda en tiempo real
 * por nombre, apellido, procedencia, club, disciplina o campeonatos participados.
 */
export function SurfistasDirectorioClient({
  surfistas,
  usuarioEsSurfista,
}: {
  surfistas: SurfistaPublicoDirectorioDTO[];
  usuarioEsSurfista: boolean;
}) {
  const [busqueda, setBusqueda] = React.useState("");
  const [generoFiltro, setGeneroFiltro] = React.useState<string>("TODOS");

  const filtrados = React.useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return surfistas.filter((s) => {
      if (generoFiltro !== "TODOS" && s.genero !== generoFiltro) {
        return false;
      }
      if (!q) return true;
      const camps = s.participacionesHistoricas
        .map((p) => `${p.nombreCampeonato} ${p.lugar ?? ""}`)
        .join(" ");
      const texto = [
        s.nombreCompleto,
        s.procedenciaPais ?? "",
        s.procedenciaEstado ?? "",
        s.procedenciaCiudad ?? "",
        s.nacionalidad ?? "",
        s.clubNombre ?? "",
        s.disciplinaPrincipal ?? "",
        s.categoriaHabitual ?? "",
        s.organizacionNombre,
        camps,
      ]
        .join(" ")
        .toLowerCase();
      return texto.includes(q);
    });
  }, [surfistas, busqueda, generoFiltro]);

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <header className="rounded-3xl bg-ocean p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sun px-3 py-0.5 text-xs font-bold text-ocean-deep uppercase">
              <Waves className="size-3.5" aria-hidden="true" />
              ATLETAS OFICIALES · PUERTO SURF
            </span>
            <h1 className="font-display text-2xl font-extrabold uppercase tracking-tight sm:text-4xl">
              DIRECTORIO OFICIAL DE SURFISTAS
            </h1>
            <p className="max-w-2xl text-sm text-foam-dark">
              Consulta el padrón público de surfistas registrados en el sistema,
              su procedencia, fecha de nacimiento, postura y campeonatos en los
              que han participado.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {usuarioEsSurfista ? (
              <Link
                href="/panel/surfista"
                className="boton-tactil inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sun px-5 py-2.5 text-sm font-bold text-ocean-deep hover:bg-sun-dark"
              >
                <Award className="size-4" aria-hidden="true" />
                <span>MI PERFIL Y CAMPEONATOS</span>
              </Link>
            ) : (
              <>
                <Link
                  href="/registro?tipo=SURFISTA"
                  className="boton-tactil inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sun px-5 py-2.5 text-sm font-bold text-ocean-deep hover:bg-sun-dark"
                >
                  <UserPlus className="size-4" aria-hidden="true" />
                  <span>REGISTRARME COMO SURFISTA</span>
                </Link>
                <Link
                  href="/login?callbackUrl=/panel/surfista"
                  className="boton-tactil inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/20"
                >
                  <span>INICIAR SESIÓN</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-xl">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            placeholder="Buscar surfista en tiempo real por nombre, procedencia, club o campeonato..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full rounded-xl border border-foam-dark bg-white py-2.5 pr-4 pl-10 text-sm text-ocean shadow-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filtrar por división"
            value={generoFiltro}
            onChange={(e) => setGeneroFiltro(e.target.value)}
            className="rounded-xl border border-foam-dark bg-white px-3.5 py-2.5 text-xs font-bold uppercase text-ocean"
          >
            <option value="TODOS">TODAS LAS DIVISIONES</option>
            <option value="VARONES">VARONES</option>
            <option value="DAMAS">DAMAS</option>
            <option value="MIXTO">MIXTO</option>
          </select>

          <p className="text-xs font-bold uppercase text-slate-600">
            {filtrados.length}{" "}
            {filtrados.length === 1 ? "SURFISTA" : "SURFISTAS"}
          </p>
        </div>
      </div>

      {filtrados.length === 0 ? (
        <div className="rounded-2xl border border-foam-dark bg-white p-10 text-center">
          <Waves className="mx-auto mb-3 size-8 text-ocean-light" aria-hidden="true" />
          <p className="font-display text-lg font-bold uppercase text-ocean">
            NO SE ENCONTRARON SURFISTAS CON ESE CRITERIO
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Puedes probar con otro término o crear tu ficha de atleta en{" "}
            <Link
              href="/registro?tipo=SURFISTA"
              className="font-bold text-ocean underline"
            >
              /registro?tipo=SURFISTA
            </Link>
            .
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtrados.map((s) => {
            const edad = calcularEdadSurfista(s.fechaNacimiento);
            const procedencia = [
              s.procedenciaCiudad,
              s.procedenciaEstado,
              s.procedenciaPais ?? s.nacionalidad,
            ]
              .filter(Boolean)
              .join(" · ");

            return (
              <article
                key={s.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs transition-all hover:shadow-md"
              >
                <div>
                  <div className="flex items-start gap-4 border-b border-foam-dark/60 bg-gradient-to-br from-foam/60 to-white p-5">
                    {s.fotoUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={s.fotoUrl}
                        alt={s.nombreCompleto}
                        className="size-20 shrink-0 rounded-2xl border-2 border-white object-cover shadow-sm"
                      />
                    ) : (
                      <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-ocean font-display text-xl font-extrabold text-sun shadow-sm">
                        {`${s.nombre.charAt(0)}${s.apellido.charAt(0)}`.toUpperCase()}
                      </div>
                    )}

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-ocean px-2 py-0.5 text-[10px] font-bold uppercase text-sun">
                          {s.genero}
                        </span>
                        <span className="rounded-md bg-foam px-2 py-0.5 text-[10px] font-bold uppercase text-ocean">
                          {s.postura}
                        </span>
                        {s.ranking ? (
                          <span className="rounded-md bg-sand-light px-2 py-0.5 font-mono text-[10px] font-bold text-ocean">
                            RANKING #{s.ranking}
                          </span>
                        ) : null}
                      </div>

                      <h2 className="truncate font-display text-lg font-extrabold uppercase text-ocean">
                        {s.nombreCompleto}
                      </h2>

                      <p className="truncate text-xs font-bold uppercase text-ocean-light">
                        {s.disciplinaPrincipal || "TABLA CORTA"}
                        {s.categoriaHabitual ? ` · ${s.categoriaHabitual}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 p-5 text-xs uppercase text-slate-600">
                    <div className="space-y-1.5">
                      {procedencia ? (
                        <p className="flex items-center gap-1.5 font-semibold text-ocean">
                          <MapPin
                            className="size-3.5 shrink-0 text-ocean-light"
                            aria-hidden="true"
                          />
                          <span className="truncate">{procedencia}</span>
                        </p>
                      ) : null}

                      {s.fechaNacimiento ? (
                        <p className="flex items-center gap-1.5 font-medium">
                          <Calendar
                            className="size-3.5 shrink-0 text-ocean-light"
                            aria-hidden="true"
                          />
                          <span>
                            NAC.: {formatearFechaSinDesfase(s.fechaNacimiento)}
                            {edad !== null ? ` (${edad} AÑOS)` : ""}
                          </span>
                        </p>
                      ) : null}
                    </div>

                    {s.participacionesHistoricas.length > 0 ? (
                      <div className="space-y-1.5 border-t border-foam-dark/60 pt-3">
                        <p className="flex items-center gap-1 text-[11px] font-bold text-ocean">
                          <Trophy
                            className="size-3.5 text-sun-dark"
                            aria-hidden="true"
                          />
                          <span>CAMPEONATOS PARTICIPADOS</span>
                        </p>
                        <ul className="space-y-1">
                          {s.participacionesHistoricas.slice(0, 3).map((p) => (
                            <li
                              key={p.id}
                              className="flex items-center justify-between gap-2 rounded-lg bg-foam/50 px-2.5 py-1.5 text-[11px]"
                            >
                              <span className="truncate font-bold text-ocean">
                                {p.nombreCampeonato}
                              </span>
                              {p.resultado ? (
                                <span className="shrink-0 rounded bg-sand-light px-1.5 py-0.5 text-[10px] font-bold text-ocean">
                                  {p.resultado}
                                </span>
                              ) : p.anio ? (
                                <span className="shrink-0 font-mono text-[10px] text-slate-500">
                                  {p.anio}
                                </span>
                              ) : null}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-foam-dark/60 bg-foam/25 px-5 py-3 text-xs">
                  <span className="truncate font-bold uppercase text-slate-500">
                    {s.clubNombre ?? s.organizacionNombre}
                  </span>
                  <Link
                    href={`/surfistas/${s.id}`}
                    className="shrink-0 font-bold uppercase text-ocean hover:underline"
                  >
                    VER FICHA →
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
