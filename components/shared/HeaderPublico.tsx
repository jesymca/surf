"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  CreditCard,
  LayoutDashboard,
  Search,
  ShieldCheck,
  Waves,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import {
  NavigationDrawer,
  type EnlaceDrawer,
  type UsuarioNavigationDrawer,
} from "@/components/shared/NavigationDrawer";

/** Propiedades del encabezado público de Puerto Surf. */
export interface HeaderPublicoProps {
  /** Usuario autenticado opcional recibido desde un Server Component. */
  usuario?: UsuarioNavigationDrawer | null;
}

const ENLACES_PUBLICOS: EnlaceDrawer[] = [
  {
    href: "/eventos",
    etiqueta: "Eventos",
    icono: <CalendarDays className="size-4" />,
  },
  {
    href: "/surfistas",
    etiqueta: "Surfistas",
    icono: <Waves className="size-4" />,
  },
  {
    href: "/jurado",
    etiqueta: "Jurados",
    icono: <ShieldCheck className="size-4" />,
  },
  {
    href: "/planes",
    etiqueta: "Planes",
    icono: <CreditCard className="size-4" />,
  },
  {
    href: "/buscar",
    etiqueta: "Buscar",
    icono: <Search className="size-4" />,
  },
];

/**
 * Encabezado público sticky de SISTEMAS JH — Puerto Surf.
 * Aplica desenfoque sutil al superar 24px de scroll, destaca la ruta activa
 * y delega la navegación móvil al patrón NavigationDrawer accesible.
 */
export function HeaderPublico({ usuario = null }: HeaderPublicoProps) {
  const pathname = usePathname();
  const [conDesenfoque, setConDesenfoque] = React.useState(false);

  React.useEffect(() => {
    const actualizarScroll = () => {
      setConDesenfoque(window.scrollY > 24);
    };
    actualizarScroll();
    window.addEventListener("scroll", actualizarScroll, { passive: true });
    return () => window.removeEventListener("scroll", actualizarScroll);
  }, []);

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b text-white transition-[background-color,box-shadow,border-color] duration-200",
        conDesenfoque
          ? "border-ocean-light bg-ocean/92 shadow-lg backdrop-blur-md"
          : "border-ocean-light/60 bg-ocean"
      )}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="group flex min-w-0 items-center gap-3 rounded-lg py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/img/logo.svg"
            alt="SISTEMAS JH — Puerto Surf"
            width={40}
            height={40}
            className="size-10 shrink-0 rounded-xl transition-transform duration-150 group-hover:scale-105"
          />
          <div className="min-w-0 leading-tight">
            <span className="block truncate font-display text-base font-bold tracking-tight text-white">
              SISTEMAS JH
            </span>
            <span className="block truncate text-[11px] font-semibold tracking-wider text-sun uppercase">
              Puerto Surf
            </span>
          </div>
        </Link>

        <nav
          aria-label="Navegación principal"
          className="hidden items-center gap-1.5 md:flex lg:gap-2"
        >
          {ENLACES_PUBLICOS.map((enlace) => {
            const activo = pathname?.startsWith(enlace.href);
            return (
              <Link
                key={enlace.href}
                href={enlace.href}
                aria-current={activo ? "page" : undefined}
                className={cn(
                  "boton-tactil inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                  activo
                    ? "bg-ocean-light text-sun font-semibold"
                    : "text-foam hover:bg-ocean-light/65 hover:text-white"
                )}
              >
                {enlace.etiqueta}
              </Link>
            );
          })}

          <div className="ml-2 flex items-center gap-2.5 border-l border-ocean-light pl-4">
            {usuario ? (
              <>
                {usuario.esDemo ? (
                  <BadgeEstado estado="DEMO" tamano="sm" />
                ) : (
                  <span className="hidden max-w-[160px] truncate text-xs font-medium text-foam-dark lg:inline">
                    {usuario.nombre || usuario.email}
                  </span>
                )}
                <Link
                  href="/panel"
                  className="boton-tactil inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-sun px-4 py-2 text-sm font-bold text-ocean-deep shadow-sm hover:bg-sun-dark"
                >
                  <LayoutDashboard className="size-4" aria-hidden="true" />
                  <span>Ir al panel</span>
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className={cn(
                    "boton-tactil inline-flex min-h-[40px] items-center rounded-lg border border-foam-dark/35 px-3.5 py-2 text-sm font-semibold text-white hover:bg-ocean-light",
                    pathname === "/login" && "border-sun text-sun"
                  )}
                >
                  Iniciar sesión
                </Link>
                <Link
                  href="/registro"
                  className="boton-tactil inline-flex min-h-[40px] items-center rounded-lg bg-sun px-4 py-2 text-sm font-bold text-ocean-deep shadow-sm hover:bg-sun-dark"
                >
                  Comenzar gratis
                </Link>
              </>
            )}
          </div>
        </nav>

        <div className="flex items-center md:hidden">
          <NavigationDrawer enlaces={ENLACES_PUBLICOS} usuario={usuario} />
        </div>
      </div>
    </header>
  );
}
