import Link from "next/link";
import { Compass, Home, Search, Waves } from "lucide-react";

/**
 * Página 404 personalizada con la estética Océano Marino de Puerto Surf.
 */
export default function NotFound() {
  return (
    <main
      id="contenido-principal"
      className="flex min-h-screen flex-1 items-center justify-center bg-foam px-4 py-16 sm:px-6"
    >
      <section className="w-full max-w-xl overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xl">
        <div className="relative bg-ocean px-6 py-8 text-white sm:px-8">
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-sun/40 bg-ocean-deep/70 px-3 py-1 font-mono text-xs font-bold tracking-wider text-sun uppercase">
              <Waves className="size-3.5" aria-hidden="true" />
              Error 404
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/img/logo.svg"
              alt="SISTEMAS JH — Puerto Surf"
              width={40}
              height={40}
              className="size-10 rounded-xl"
            />
          </div>

          <h1 className="mt-5 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Ola no encontrada
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-foam-dark sm:text-base">
            La página, campeonato o perfil de surfista que buscas no existe o ya
            no se encuentra disponible públicamente.
          </p>
        </div>

        <div className="space-y-6 px-6 py-7 sm:px-8">
          <div className="rounded-xl border border-sun-dark/25 bg-sand-light p-4 text-sm text-ocean">
            <p className="font-semibold">¿Qué puedes hacer ahora?</p>
            <p className="mt-1 text-slate-700">
              Regresa al portal principal, explora los campeonatos activos o usa
              el buscador para localizar un surfista, club o evento.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/"
              className="boton-tactil inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-sun px-5 py-2.5 text-sm font-bold text-ocean-deep shadow-sm hover:bg-sun-dark"
            >
              <Home className="size-4" aria-hidden="true" />
              <span>Volver al inicio</span>
            </Link>

            <Link
              href="/eventos"
              className="boton-tactil inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-ocean-light/35 bg-white px-5 py-2.5 text-sm font-semibold text-ocean hover:bg-foam"
            >
              <Compass className="size-4" aria-hidden="true" />
              <span>Ver eventos</span>
            </Link>

            <Link
              href="/buscar"
              className="boton-tactil inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-foam-dark bg-foam px-4 py-2.5 text-sm font-semibold text-ocean hover:bg-foam-dark/40"
            >
              <Search className="size-4" aria-hidden="true" />
              <span>Buscar</span>
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
