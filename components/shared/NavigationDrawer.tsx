"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, LogIn, Menu, UserPlus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { BadgeEstado } from "@/components/ui/BadgeEstado";

/** Elemento de navegación dentro del cajón móvil. */
export interface EnlaceDrawer {
  href: string;
  etiqueta: string;
  icono?: React.ReactNode;
}

/** Datos básicos del usuario autenticado para mostrar en el menú móvil. */
export interface UsuarioNavigationDrawer {
  nombre?: string | null;
  email?: string | null;
  rol?: string;
  esDemo?: boolean;
}

/** Propiedades del componente NavigationDrawer (Off-Canvas Slide-over). */
export interface NavigationDrawerProps {
  /** Identificador DOM limpio (sin caracteres especiales) para `aria-controls`. */
  id?: string;
  enlaces: EnlaceDrawer[];
  usuario?: UsuarioNavigationDrawer | null;
  lado?: "izquierda" | "derecha";
  claseBoton?: string;
}

/**
 * Implementación accesible del patrón Navigation Drawer / Off-Canvas Slide-over:
 * - Botón disparador `.hamburger-btn` ≥ 44x44 px con `aria-expanded` y `aria-controls`
 * - Fondo oscurecido `.drawer-backdrop` con cierre al clic
 * - Panel lateral `.navigation-drawer` renderizado en portal para evitar clipping sticky
 * - Focus-trap con `Tab`/`Shift+Tab`, tecla `Escape`, bloqueo de scroll y retorno de foco
 */
export function NavigationDrawer({
  id = "drawer-navegacion-movil",
  enlaces,
  usuario,
  lado = "izquierda",
  claseBoton,
}: NavigationDrawerProps) {
  const [abierto, setAbierto] = React.useState(false);
  const [rutaAlAbrir, setRutaAlAbrir] = React.useState<string | null>(null);
  const montado = React.useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const pathname = usePathname();
  const drawerVisible = abierto && rutaAlAbrir === pathname;

  const botonAbrirRef = React.useRef<HTMLButtonElement>(null);
  const botonCerrarRef = React.useRef<HTMLButtonElement>(null);
  const drawerRef = React.useRef<HTMLElement>(null);
  const estabaAbiertoRef = React.useRef(false);

  const cerrar = React.useCallback(() => {
    setAbierto(false);
  }, []);

  const alternar = React.useCallback(() => {
    setAbierto((prev) => {
      const siguiente = !(prev && rutaAlAbrir === pathname);
      if (siguiente) {
        setRutaAlAbrir(pathname);
      }
      return siguiente;
    });
  }, [pathname, rutaAlAbrir]);

  // Cierra el cajón si la pantalla supera el breakpoint desktop
  React.useEffect(() => {
    const manejarResize = () => {
      if (window.innerWidth >= 768) {
        setAbierto(false);
      }
    };
    window.addEventListener("resize", manejarResize);
    return () => window.removeEventListener("resize", manejarResize);
  }, []);

  // Gestiona scroll lock, focus-trap, Escape y retorno de foco
  React.useEffect(() => {
    if (drawerVisible) {
      estabaAbiertoRef.current = true;
      document.body.classList.add("drawer-abierto");

      const idFrame = window.requestAnimationFrame(() => {
        if (!drawerRef.current) return;
        const enfocables = obtenerEnfocables(drawerRef.current);
        (enfocables[0] ?? botonCerrarRef.current)?.focus();
      });

      const manejarTeclado = (evento: KeyboardEvent) => {
        if (evento.key === "Escape") {
          evento.preventDefault();
          cerrar();
          return;
        }

        if (evento.key !== "Tab" || !drawerRef.current) return;
        const enfocables = obtenerEnfocables(drawerRef.current);
        if (enfocables.length === 0) return;

        const primero = enfocables[0];
        const ultimo = enfocables[enfocables.length - 1];

        if (evento.shiftKey && document.activeElement === primero) {
          evento.preventDefault();
          ultimo.focus();
        } else if (!evento.shiftKey && document.activeElement === ultimo) {
          evento.preventDefault();
          primero.focus();
        }
      };

      document.addEventListener("keydown", manejarTeclado);
      return () => {
        window.cancelAnimationFrame(idFrame);
        document.removeEventListener("keydown", manejarTeclado);
        document.body.classList.remove("drawer-abierto");
      };
    }

    document.body.classList.remove("drawer-abierto");
    if (estabaAbiertoRef.current) {
      estabaAbiertoRef.current = false;
      botonAbrirRef.current?.focus();
    }
    return undefined;
  }, [drawerVisible, cerrar]);

  const contenidoPortal = montado
    ? createPortal(
        <>
          <div
            className={cn("drawer-backdrop", drawerVisible && "es-activo")}
            aria-hidden="true"
            onClick={cerrar}
          />

          <aside
            ref={drawerRef}
            id={id}
            role="dialog"
            aria-modal="true"
            aria-hidden={!drawerVisible}
            aria-label="Menú de navegación"
            className={cn(
              "navigation-drawer",
              lado === "derecha" && "navigation-drawer--derecha",
              drawerVisible && "es-activo"
            )}
          >
            <div className="flex items-center justify-between border-b border-ocean-light pb-4">
              <Link
                href="/"
                onClick={cerrar}
                className="flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/img/logo.svg"
                  alt="SISTEMAS JH — Puerto Surf"
                  width={36}
                  height={36}
                  className="size-9 rounded-lg"
                />
                <div className="leading-tight">
                  <span className="block font-display text-sm font-bold text-white">
                    SISTEMAS JH
                  </span>
                  <span className="block text-xs font-medium text-sun">
                    Puerto Surf
                  </span>
                </div>
              </Link>

              <button
                ref={botonCerrarRef}
                type="button"
                data-drawer-cerrar="true"
                onClick={cerrar}
                aria-label="Cerrar menú de navegación"
                className="boton-tactil inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-ocean-light bg-ocean-deep/60 text-foam hover:bg-ocean-light hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Navegación móvil" className="mt-5 flex-1 space-y-1.5">
              {enlaces.map((enlace) => {
                const activo =
                  enlace.href === "/"
                    ? pathname === "/"
                    : pathname?.startsWith(enlace.href);
                return (
                  <Link
                    key={enlace.href}
                    href={enlace.href}
                    onClick={cerrar}
                    aria-current={activo ? "page" : undefined}
                    className={cn(
                      "boton-tactil flex min-h-[44px] items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                      activo
                        ? "bg-ocean-light text-sun font-semibold"
                        : "text-foam hover:bg-ocean-light/65 hover:text-white"
                    )}
                  >
                    {enlace.icono ? (
                      <span className="shrink-0" aria-hidden="true">
                        {enlace.icono}
                      </span>
                    ) : null}
                    <span>{enlace.etiqueta}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="mt-6 space-y-3 border-t border-ocean-light pt-5">
              {usuario ? (
                <div className="space-y-3">
                  <div className="rounded-xl border border-ocean-light bg-ocean-deep/75 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-white">
                        {usuario.nombre || usuario.email || "Usuario activo"}
                      </p>
                      {usuario.esDemo ? (
                        <BadgeEstado estado="DEMO" tamano="sm" />
                      ) : null}
                    </div>
                    {usuario.email ? (
                      <p className="mt-0.5 truncate text-xs text-foam-dark">
                        {usuario.email}
                      </p>
                    ) : null}
                  </div>

                  <Link
                    href="/panel"
                    onClick={cerrar}
                    className="boton-tactil flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sun px-4 py-2.5 text-sm font-bold text-ocean-deep hover:bg-sun-dark"
                  >
                    <LayoutDashboard className="size-4" aria-hidden="true" />
                    <span>Ir al panel</span>
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  <Link
                    href="/login"
                    onClick={cerrar}
                    className="boton-tactil flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-foam-dark/40 bg-ocean-light/40 px-4 py-2.5 text-sm font-semibold text-white hover:bg-ocean-light"
                  >
                    <LogIn className="size-4" aria-hidden="true" />
                    <span>Iniciar sesión</span>
                  </Link>
                  <Link
                    href="/registro"
                    onClick={cerrar}
                    className="boton-tactil flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sun px-4 py-2.5 text-sm font-bold text-ocean-deep hover:bg-sun-dark"
                  >
                    <UserPlus className="size-4" aria-hidden="true" />
                    <span>Consulta gratuita</span>
                  </Link>
                </div>
              )}
            </div>
          </aside>
        </>,
        document.body
      )
    : null;

  return (
    <>
      <button
        ref={botonAbrirRef}
        type="button"
        data-drawer-abrir="true"
        aria-expanded={drawerVisible}
        aria-controls={id}
        aria-label={
          drawerVisible ? "Cerrar menú de navegación" : "Abrir menú de navegación"
        }
        onClick={alternar}
        className={cn("hamburger-btn", claseBoton)}
      >
        <Menu className="size-5" aria-hidden="true" />
      </button>

      {contenidoPortal}
    </>
  );
}

function obtenerEnfocables(contenedor: HTMLElement): HTMLElement[] {
  return Array.from(
    contenedor.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => el.offsetParent !== null || el === document.activeElement);
}
