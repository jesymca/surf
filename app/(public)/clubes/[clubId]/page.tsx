import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Award,
  Building2,
  ChevronRight,
  Flag,
  Users,
} from "lucide-react";
import { getClubPublico } from "@/lib/queries/buscador";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ clubId: string }>;
}): Promise<Metadata> {
  const { clubId } = await params;
  const club = await getClubPublico(clubId);

  if (!club) {
    return {
      title: "Club no encontrado",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: club.nombre,
    description: `Perfil público del club ${club.nombre} y atletas afiliados en SISTEMAS JH — Puerto Surf.`,
  };
}

/**
 * Perfil público de un club o delegación junto con su nómina de atletas activos.
 */
export default async function ClubPublicoPage({
  params,
}: {
  params: Promise<{ clubId: string }>;
}) {
  const { clubId } = await params;
  const club = await getClubPublico(clubId);

  if (!club) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      <nav
        aria-label="Ruta de navegación"
        className="flex items-center gap-1.5 text-xs font-medium text-slate-600"
      >
        <Link href="/" className="hover:text-ocean hover:underline">
          Inicio
        </Link>
        <ChevronRight className="size-3.5" aria-hidden="true" />
        <Link href="/buscar" className="hover:text-ocean hover:underline">
          Clubes
        </Link>
        <ChevronRight className="size-3.5" aria-hidden="true" />
        <span className="truncate font-semibold text-ocean">{club.nombre}</span>
      </nav>

      <header className="rounded-2xl bg-ocean p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl border-2 border-sun bg-ocean-deep font-display text-lg font-extrabold text-sun">
              {club.abreviatura || <Building2 className="size-7" aria-hidden="true" />}
            </div>

            <div className="space-y-1">
              <p className="font-mono text-xs font-bold tracking-wider text-sun uppercase">
                Club afiliado · {club.organizacion.nombre}
              </p>
              <h1 className="font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {club.nombre}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 text-xs">
            {club.pais ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-ocean-light bg-ocean-deep/70 px-3.5 py-2">
                <Flag className="size-4 text-sun" aria-hidden="true" />
                <span>País: {club.pais}</span>
              </div>
            ) : null}
            <div className="inline-flex items-center gap-2 rounded-xl border border-ocean-light bg-ocean-deep/70 px-3.5 py-2 font-mono">
              <Users className="size-4 text-sun" aria-hidden="true" />
              <span>{club.surfistas.length} surfistas activos</span>
            </div>
          </div>
        </div>
      </header>

      <section aria-labelledby="titulo-atletas-club" className="space-y-4">
        <h2
          id="titulo-atletas-club"
          className="font-display text-xl font-bold text-ocean"
        >
          Surfistas afiliados
        </h2>

        {club.surfistas.length === 0 ? (
          <div className="rounded-2xl border border-foam-dark bg-white p-8 text-center text-sm text-slate-600">
            Este club no tiene atletas activos registrados en este momento.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {club.surfistas.map((atleta) => (
              <Link
                key={atleta.id}
                href={`/surfistas/${atleta.id}`}
                className="boton-tactil group flex items-center justify-between gap-3 rounded-2xl border border-foam-dark bg-white p-5 shadow-xs transition-all hover:border-ocean hover:shadow-md"
              >
                <div className="min-w-0 space-y-1">
                  <p className="truncate font-display text-base font-bold text-ocean group-hover:text-ocean-light">
                    {atleta.nombreCompleto}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <span className="rounded bg-foam px-2 py-0.5 font-mono font-semibold text-ocean">
                      {atleta.genero}
                    </span>
                    {atleta.nacionalidad ? (
                      <span>{atleta.nacionalidad}</span>
                    ) : null}
                    {atleta.ranking ? (
                      <span className="inline-flex items-center gap-1 font-mono font-bold text-sun-dark">
                        <Award className="size-3.5" aria-hidden="true" />#
                        {atleta.ranking}
                      </span>
                    ) : null}
                  </div>
                </div>

                <ArrowRight
                  className="size-4 shrink-0 text-ocean-light transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
