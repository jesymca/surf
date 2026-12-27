import Link from "next/link";

/**
 * Pie de página público institucional de SISTEMAS JH — Puerto Surf.
 * Presenta la marca, enlaces de navegación clave y disciplinas de competición soportadas.
 */
export function FooterPublico() {
  return (
    <footer className="mt-auto border-t border-ocean-light bg-ocean text-foam">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="space-y-4 md:col-span-2">
            <Link
              href="/"
              className="inline-flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/img/logo.svg"
                alt="SISTEMAS JH — Puerto Surf"
                width={44}
                height={44}
                className="size-11 rounded-xl"
              />
              <div>
                <p className="font-display text-base font-bold text-white">
                  SISTEMAS JH de Emprendimiento José Herrera
                </p>
                <p className="text-xs font-semibold tracking-wider text-sun uppercase">
                  Portal Puerto Surf
                </p>
              </div>
            </Link>

            <p className="max-w-md text-sm leading-relaxed text-foam-dark">
              Plataforma integral para federaciones, clubes y organizadores de
              surf: podio en vivo, cronogramas, sorteo de series, cuadro de
              progresión, puntajes por heat y documentos PDF oficiales.
            </p>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-sm font-bold tracking-wider text-sun uppercase">
              Navegación
            </h2>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  href="/eventos"
                  className="text-foam-dark transition-colors hover:text-white"
                >
                  Campeonatos y eventos
                </Link>
              </li>
              <li>
                <Link
                  href="/surfistas"
                  className="text-foam-dark transition-colors hover:text-white"
                >
                  Directorio de surfistas
                </Link>
              </li>
              <li>
                <Link
                  href="/jurado"
                  className="text-foam-dark transition-colors hover:text-white"
                >
                  Directorio de jurados
                </Link>
              </li>
              <li>
                <Link
                  href="/planes"
                  className="text-foam-dark transition-colors hover:text-white"
                >
                  Planes de temporada
                </Link>
              </li>
              <li>
                <Link
                  href="/buscar"
                  className="text-foam-dark transition-colors hover:text-white"
                >
                  Buscador de surfistas y clubes
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  className="text-foam-dark transition-colors hover:text-white"
                >
                  Iniciar sesión
                </Link>
              </li>
              <li>
                <Link
                  href="/registro"
                  className="text-foam-dark transition-colors hover:text-white"
                >
                  Registro gratuito
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-sm font-bold tracking-wider text-sun uppercase">
              Disciplinas oficiales
            </h2>
            <ul className="space-y-2 text-sm text-foam-dark">
              <li>Tabla Corta (TC)</li>
              <li>Bodyboard (BB)</li>
              <li>Stand Up Paddle (SUP)</li>
              <li>Longboard (LONG)</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-ocean-light pt-6 text-xs text-foam-dark sm:flex-row sm:items-center">
          <p>© 2026 SISTEMAS JH — Puerto Surf. Todos los derechos reservados.</p>
          <p>SISTEMAS JH de Emprendimiento José Herrera</p>
        </div>
      </div>
    </footer>
  );
}
