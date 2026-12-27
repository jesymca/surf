import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Award,
  Building2,
  CalendarDays,
  ChevronRight,
  Flag,
  MapPin,
  Trophy,
  User,
} from "lucide-react";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { formatearFechaSinDesfase } from "@/components/public/LycraChip";
import { getSurfistaPublico } from "@/lib/queries/buscador";
import { calcularEdadSurfista } from "@/lib/queries/surfistas";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ surfistaId: string }>;
}): Promise<Metadata> {
  const { surfistaId } = await params;
  const surfista = await getSurfistaPublico(surfistaId);

  if (!surfista) {
    return {
      title: "Surfista no encontrado",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: surfista.nombreCompleto,
    description: `Perfil deportivo público e historial en campeonatos de ${surfista.nombreCompleto}.`,
  };
}

/**
 * Perfil público completo del surfista en MAYÚSCULAS (sin exponer datos sensibles privados).
 */
export default async function SurfistaPublicoPage({
  params,
}: {
  params: Promise<{ surfistaId: string }>;
}) {
  const { surfistaId } = await params;
  const surfista = await getSurfistaPublico(surfistaId);

  if (!surfista) {
    notFound();
  }

  const iniciales =
    `${surfista.nombre.charAt(0)}${surfista.apellido.charAt(0)}`.toUpperCase();
  const fotoSegura =
    surfista.fotoUrl && surfista.fotoUrl.startsWith("https://")
      ? surfista.fotoUrl
      : null;
  const edad = calcularEdadSurfista(surfista.fechaNacimiento);
  const procedencia = [
    surfista.procedenciaCiudad,
    surfista.procedenciaEstado,
    surfista.procedenciaPais ?? surfista.nacionalidad,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <nav
        aria-label="Ruta de navegación"
        className="flex items-center gap-1.5 text-xs font-medium uppercase text-slate-600"
      >
        <Link href="/" className="hover:text-ocean hover:underline">
          INICIO
        </Link>
        <ChevronRight className="size-3.5" aria-hidden="true" />
        <Link href="/surfistas" className="hover:text-ocean hover:underline">
          SURFISTAS
        </Link>
        <ChevronRight className="size-3.5" aria-hidden="true" />
        <span className="truncate font-semibold text-ocean">
          {surfista.nombreCompleto}
        </span>
      </nav>

      {/* Cabecera del atleta */}
      <header className="rounded-2xl bg-ocean p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            {fotoSegura ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={fotoSegura}
                alt={surfista.nombreCompleto}
                width={80}
                height={80}
                className="size-20 shrink-0 rounded-2xl border-2 border-sun object-cover"
              />
            ) : (
              <div className="flex size-20 shrink-0 items-center justify-center rounded-2xl border-2 border-sun bg-ocean-deep font-display text-2xl font-extrabold text-sun">
                {iniciales || <User className="size-8" aria-hidden="true" />}
              </div>
            )}

            <div className="space-y-1.5 uppercase">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-ocean-light px-2.5 py-0.5 font-mono text-xs font-bold text-sun">
                  {surfista.genero}
                </span>
                <span className="rounded-md bg-white/15 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                  POSTURA {surfista.postura}
                </span>
                {surfista.disciplinaPrincipal ? (
                  <span className="rounded-md bg-white/10 px-2.5 py-0.5 text-xs font-bold text-foam">
                    {surfista.disciplinaPrincipal}
                  </span>
                ) : null}
                {surfista.ranking ? (
                  <span className="inline-flex items-center gap-1 rounded-md bg-sun px-2.5 py-0.5 font-mono text-xs font-bold text-ocean-deep">
                    <Award className="size-3.5" aria-hidden="true" />
                    <span>RANKING #{surfista.ranking}</span>
                  </span>
                ) : null}
              </div>

              <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {surfista.nombreCompleto}
              </h1>

              <p className="text-xs text-foam-dark">
                AFILIACIÓN: {surfista.organizacion.nombre}
                {surfista.categoriaHabitual
                  ? ` · CATEGORÍA HABITUAL: ${surfista.categoriaHabitual}`
                  : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 text-xs uppercase">
            {procedencia ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-ocean-light bg-ocean-deep/70 px-3.5 py-2">
                <MapPin className="size-4 text-sun" aria-hidden="true" />
                <span>PROCEDENCIA: {procedencia}</span>
              </div>
            ) : null}

            {surfista.fechaNacimiento ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-ocean-light bg-ocean-deep/70 px-3.5 py-2">
                <CalendarDays className="size-4 text-sun" aria-hidden="true" />
                <span>
                  NAC.: {formatearFechaSinDesfase(surfista.fechaNacimiento)}
                  {edad !== null ? ` (${edad} AÑOS)` : ""}
                </span>
              </div>
            ) : null}

            {surfista.nacionalidad ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-ocean-light bg-ocean-deep/70 px-3.5 py-2">
                <Flag className="size-4 text-sun" aria-hidden="true" />
                <span>NACIONALIDAD: {surfista.nacionalidad}</span>
              </div>
            ) : null}

            {surfista.club ? (
              <Link
                href={`/clubes/${surfista.club.id}`}
                className="boton-tactil inline-flex items-center gap-2 rounded-xl border border-sun/45 bg-ocean-deep/70 px-3.5 py-2 font-semibold text-sun hover:bg-ocean-deep"
              >
                <Building2 className="size-4" aria-hidden="true" />
                <span>
                  {surfista.club.nombre}
                  {surfista.club.abreviatura
                    ? ` (${surfista.club.abreviatura})`
                    : ""}
                </span>
              </Link>
            ) : null}
          </div>
        </div>

        {surfista.biografia ? (
          <p className="mt-5 border-t border-white/15 pt-4 text-sm leading-relaxed text-foam">
            {surfista.biografia}
          </p>
        ) : null}
      </header>

      {/* Campeonato declarados en perfil del surfista (catálogo compartido) */}
      <section aria-labelledby="titulo-trayectoria-surfista" className="space-y-4">
        <h2
          id="titulo-trayectoria-surfista"
          className="flex items-center gap-2 font-display text-xl font-bold uppercase text-ocean"
        >
          <Trophy className="size-5 text-sun-dark" aria-hidden="true" />
          <span>CAMPEONATOS REGISTRADOS EN SU TRAYECTORIA</span>
        </h2>

        {surfista.participacionesHistoricas.length === 0 ? (
          <div className="rounded-2xl border border-foam-dark bg-white p-6 text-sm text-slate-600">
            El atleta aún no ha añadido campeonatos previos en su ficha
            personal.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {surfista.participacionesHistoricas.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl border border-foam-dark bg-white p-4 shadow-xs uppercase"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="font-display text-base font-bold text-ocean">
                    {p.nombreCampeonato}
                  </p>
                  {p.resultado ? (
                    <span className="shrink-0 rounded-lg bg-sun px-2.5 py-0.5 text-xs font-bold text-ocean-deep">
                      {p.resultado}
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs font-medium text-slate-600">
                  {[
                    p.anio ? `AÑO ${p.anio}` : null,
                    p.lugar,
                    p.disciplina,
                    p.categoria,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "PARTICIPACIÓN VERIFICADA"}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Historial en eventos oficiales organizados en el sistema */}
      <section aria-labelledby="titulo-historial-surfista" className="space-y-4">
        <h2
          id="titulo-historial-surfista"
          className="font-display text-xl font-bold uppercase text-ocean"
        >
          PARTICIPACIONES EN EVENTOS OFICIALES DEL PORTAL
        </h2>

        {surfista.participaciones.length === 0 ? (
          <div className="rounded-2xl border border-foam-dark bg-white p-8 text-center text-sm text-slate-600">
            Este atleta aún no registra participaciones en campeonatos oficiales
            publicados.
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs">
            <div className="tabla-contenedor">
              <table className="tabla-responsive w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-foam-dark bg-ocean text-left text-xs font-bold text-white uppercase">
                    <th className="px-4 py-3.5">Campeonato</th>
                    <th className="px-4 py-3.5">Categoría</th>
                    <th className="px-4 py-3.5">Dorsal / Seed</th>
                    <th className="px-4 py-3.5">Estado</th>
                    <th className="px-4 py-3.5 text-right">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-foam-dark/70">
                  {surfista.participaciones.map((p) => (
                    <tr key={p.id} className="hover:bg-foam/40">
                      <td data-label="Campeonato" className="px-4 py-3.5">
                        <Link
                          href={`/${p.evento.slug || p.evento.id}`}
                          className="font-display font-bold uppercase text-ocean hover:underline"
                        >
                          {p.evento.nombre}
                        </Link>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                          <CalendarDays className="size-3.5" aria-hidden="true" />
                          <span>
                            {formatearFechaSinDesfase(p.evento.fechaInicio)}
                          </span>
                        </p>
                      </td>
                      <td data-label="Categoría" className="px-4 py-3.5 uppercase">
                        <span className="mr-1.5 rounded bg-foam px-1.5 py-0.5 font-mono text-[11px] font-bold text-ocean">
                          {p.categoria.disciplina.codigo}
                        </span>
                        <span className="font-medium text-ocean">
                          {p.categoria.nombre}
                        </span>
                      </td>
                      <td
                        data-label="Dorsal / Seed"
                        className="px-4 py-3.5 font-mono text-xs font-bold text-ocean"
                      >
                        {p.dorsal ? `#${p.dorsal}` : "--"}
                        {p.seed ? ` · SEED ${p.seed}` : ""}
                      </td>
                      <td data-label="Estado" className="px-4 py-3.5">
                        <BadgeEstado estado={p.evento.estado} tamano="sm" />
                      </td>
                      <td data-label="Detalle" className="px-4 py-3.5 text-right">
                        <Link
                          href={`/${p.evento.slug || p.evento.id}`}
                          className="inline-flex items-center gap-1 font-semibold uppercase text-ocean hover:text-ocean-light hover:underline"
                        >
                          <span>VER EVENTO</span>
                          <ArrowRight className="size-3.5" aria-hidden="true" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
