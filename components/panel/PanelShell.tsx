"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Award,
  Building2,
  CalendarDays,
  CreditCard,
  Eye,
  FileSearch,
  Globe,
  LayoutDashboard,
  LogOut,
  Settings,
  Shield,
  Sparkles,
  Trophy,
  UserCheck,
  UserCog,
  Users,
  Waves,
} from "lucide-react";
import { cerrarSesionPanelAction } from "@/app/(panel)/panel/actions";
import {
  NavigationDrawer,
  type EnlaceDrawer,
} from "@/components/shared/NavigationDrawer";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { cn } from "@/lib/utils";
import { ModalPagosTemporada } from "./ModalPagosTemporada";
import {
  ETIQUETAS_ROL,
  formatearFechaCorta,
  type ClientePanelDTO,
  type ConfiguracionPanelDTO,
  type TasaBcvDTO,
  type UsuarioPanelDTO,
} from "./tipos";

interface ContextoModalPagos {
  abrirModalPagos: (planPreferido?: "ANUAL" | "TRIANUAL") => void;
}

const ModalPagosContext = React.createContext<ContextoModalPagos | null>(null);

/**
 * Hook para abrir el Modal de Pagos por Temporada desde cualquier ruta del panel.
 */
export function useModalPagos(): ContextoModalPagos {
  const ctx = React.useContext(ModalPagosContext);
  if (!ctx) {
    throw new Error("useModalPagos debe utilizarse dentro de <PanelShell>.");
  }
  return ctx;
}

/** Propiedades principales del contenedor del panel privado SaaS. */
export interface PanelShellProps {
  usuario: UsuarioPanelDTO;
  cliente: ClientePanelDTO | null;
  configuracion: ConfiguracionPanelDTO;
  tasaBcvInicial: TasaBcvDTO | null;
  tienePerfilSurfista?: boolean;
  children: React.ReactNode;
}

function obtenerEnlacesPorRol(
  rol: UsuarioPanelDTO["rol"],
  tienePerfilSurfista = false
): EnlaceDrawer[] {
  switch (rol) {
    case "SUPER_ADMIN":
      return [
        {
          href: "/panel/super-admin",
          etiqueta: "Resumen global",
          icono: <LayoutDashboard className="size-4" />,
        },
        {
          href: "/panel/super-admin/pagos",
          etiqueta: "Pagos y aprobaciones",
          icono: <CreditCard className="size-4" />,
        },
        {
          href: "/panel/super-admin/clientes",
          etiqueta: "Clientes y vigencias",
          icono: <Building2 className="size-4" />,
        },
        {
          href: "/panel/super-admin/perfiles",
          etiqueta: "Usuarios y roles",
          icono: <UserCog className="size-4" />,
        },
        {
          href: "/panel/super-admin/jurados",
          etiqueta: "Jurados y R2",
          icono: <Shield className="size-4" />,
        },
        {
          href: "/panel/super-admin/surfistas",
          etiqueta: "Surfistas y Campeonatos",
          icono: <Award className="size-4" />,
        },
        {
          href: "/panel/super-admin/eventos",
          etiqueta: "Campeonatos",
          icono: <Trophy className="size-4" />,
        },
        {
          href: "/panel/super-admin/auditoria",
          etiqueta: "Auditoría",
          icono: <FileSearch className="size-4" />,
        },
        {
          href: "/panel/super-admin/configuracion",
          etiqueta: "Configuración global",
          icono: <Settings className="size-4" />,
        },
        {
          href: "/panel/demo",
          etiqueta: "Entorno demo",
          icono: <Eye className="size-4" />,
        },
        {
          href: "/panel/perfil",
          etiqueta: "Mi perfil",
          icono: <UserCheck className="size-4" />,
        },
      ];
    case "ADMIN_CLIENTE":
      return [
        {
          href: "/panel/cliente",
          etiqueta: "Inicio federación",
          icono: <LayoutDashboard className="size-4" />,
        },
        {
          href: "/panel/cliente/eventos",
          etiqueta: "Campeonatos",
          icono: <CalendarDays className="size-4" />,
        },
        {
          href: "/panel/cliente/surfistas",
          etiqueta: "Surfistas",
          icono: <Waves className="size-4" />,
        },
        {
          href: "/panel/cliente/clubes",
          etiqueta: "Clubes",
          icono: <Award className="size-4" />,
        },
        {
          href: "/panel/cliente/perfiles",
          etiqueta: "Equipo y jueces",
          icono: <Users className="size-4" />,
        },
        {
          href: "/panel/cliente/facturacion",
          etiqueta: "Facturación y pagos",
          icono: <CreditCard className="size-4" />,
        },
        {
          href: "/panel/organizador",
          etiqueta: "Operación deportiva",
          icono: <Activity className="size-4" />,
        },
        {
          href: "/panel/juez",
          etiqueta: "Mesa de juez",
          icono: <Shield className="size-4" />,
        },
        {
          href: "/panel/perfil",
          etiqueta: "Mi perfil",
          icono: <UserCheck className="size-4" />,
        },
      ];
    case "ORGANIZADOR":
      return [
        {
          href: "/panel/organizador",
          etiqueta: "Mis campeonatos",
          icono: <Trophy className="size-4" />,
        },
        {
          href: "/panel/juez",
          etiqueta: "Mesa de juez",
          icono: <Activity className="size-4" />,
        },
        {
          href: "/panel/perfil",
          etiqueta: "Mi perfil",
          icono: <UserCheck className="size-4" />,
        },
      ];
    case "JUEZ":
      return [
        {
          href: "/panel/juez",
          etiqueta: "Mis eventos y heats",
          icono: <Activity className="size-4" />,
        },
        ...(tienePerfilSurfista
          ? [
              {
                href: "/panel/surfista",
                etiqueta: "Mi perfil de Surfista",
                icono: <Waves className="size-4" />,
              },
            ]
          : []),
        {
          href: "/panel/perfil",
          etiqueta: "Mi ficha profesional",
          icono: <UserCheck className="size-4" />,
        },
        {
          href: "/jurado",
          etiqueta: "Directorio de jurados",
          icono: <Shield className="size-4" />,
        },
      ];
    case "SURFISTA":
      return [
        {
          href: "/panel/surfista",
          etiqueta: "Mi perfil y campeonatos",
          icono: <Waves className="size-4" />,
        },
        {
          href: "/surfistas",
          etiqueta: "Lista de surfistas",
          icono: <Users className="size-4" />,
        },
      ];
    case "DEMO":
      return [
        {
          href: "/panel/demo",
          etiqueta: "Ejemplo Demo",
          icono: <Eye className="size-4" />,
        },
        {
          href: "/panel/perfil",
          etiqueta: "Mi perfil",
          icono: <UserCheck className="size-4" />,
        },
      ];
    default:
      return [
        {
          href: "/panel",
          etiqueta: "Consulta general",
          icono: <LayoutDashboard className="size-4" />,
        },
        {
          href: "/panel/perfil",
          etiqueta: "Mi perfil",
          icono: <UserCheck className="size-4" />,
        },
      ];
  }
}

/**
 * Contenedor visual del panel privado SaaS de SISTEMAS JH — Puerto Surf.
 * Incluye sidebar fijo en escritorio, NavigationDrawer accesible en móvil,
 * barra superior con estado de licencia, cierre de sesión y disparador global
 * del Modal de Pagos por Temporada.
 */
export function PanelShell({
  usuario,
  cliente,
  configuracion,
  tasaBcvInicial,
  tienePerfilSurfista = false,
  children,
}: PanelShellProps) {
  const pathname = usePathname();
  const [modalPagosAbierto, setModalPagosAbierto] = React.useState(false);
  const [planPreferido, setPlanPreferido] = React.useState<
    "ANUAL" | "TRIANUAL"
  >("TRIANUAL");
  const [cerrandoSesion, startCerrarSesion] = React.useTransition();

  const abrirModalPagos = React.useCallback(
    (plan: "ANUAL" | "TRIANUAL" = "TRIANUAL") => {
      setPlanPreferido(plan);
      setModalPagosAbierto(true);
    },
    []
  );

  const enlaces = React.useMemo(
    () => obtenerEnlacesPorRol(usuario.rol, tienePerfilSurfista),
    [usuario.rol, tienePerfilSurfista]
  );

  const puedeReportarPago =
    usuario.rol === "ADMIN_CLIENTE" && !usuario.esDemo && Boolean(cliente);

  const esRutaActiva = (href: string) => {
    if (
      href === "/panel" ||
      href === "/panel/super-admin" ||
      href === "/panel/cliente" ||
      href === "/panel/organizador" ||
      href === "/panel/juez" ||
      href === "/panel/surfista" ||
      href === "/panel/demo"
    ) {
      return pathname === href;
    }
    return pathname === href || pathname?.startsWith(`${href}/`);
  };

  const manejarCerrarSesion = () => {
    startCerrarSesion(async () => {
      await cerrarSesionPanelAction();
    });
  };

  return (
    <ModalPagosContext.Provider value={{ abrirModalPagos }}>
      <div className="flex min-h-screen bg-foam text-ocean">
        {/* Sidebar fijo en escritorio */}
        <aside
          aria-label="Navegación lateral del panel"
          className="hidden md:fixed md:inset-y-0 md:left-0 md:flex md:w-64 lg:w-72 md:flex-col border-r border-ocean-light bg-ocean text-foam"
        >
          <div className="flex h-16 items-center gap-3 border-b border-ocean-light px-5">
            <Link
              href="/panel"
              className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/img/logo.svg"
                alt={configuracion.nombrePlataforma}
                width={38}
                height={38}
                className="size-9 shrink-0 rounded-lg"
              />
              <div className="min-w-0 leading-tight">
                <span className="block truncate font-display text-sm font-bold text-white">
                  {configuracion.nombrePlataforma}
                </span>
                <span className="block truncate text-[11px] font-semibold text-sun uppercase">
                  Puerto Surf · Panel
                </span>
              </div>
            </Link>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
            {enlaces.map((enlace) => {
              const activo = esRutaActiva(enlace.href);
              return (
                <Link
                  key={enlace.href}
                  href={enlace.href}
                  aria-current={activo ? "page" : undefined}
                  className={cn(
                    "boton-tactil flex min-h-[42px] items-center gap-3 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors",
                    activo
                      ? "bg-ocean-light text-sun font-semibold shadow-xs"
                      : "text-foam/90 hover:bg-ocean-light/60 hover:text-white"
                  )}
                >
                  <span className="shrink-0" aria-hidden="true">
                    {enlace.icono}
                  </span>
                  <span className="truncate">{enlace.etiqueta}</span>
                </Link>
              );
            })}
          </nav>

          <div className="space-y-3 border-t border-ocean-light p-4">
            {cliente ? (
              <div className="rounded-xl border border-ocean-light bg-ocean-deep/75 p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="line-clamp-2 text-xs font-bold text-white">
                    {cliente.nombre}
                  </p>
                  <BadgeEstado
                    estado={cliente.esDemo ? "DEMO" : cliente.estadoSuscripcion}
                    tamano="sm"
                  />
                </div>
                {cliente.suscripcionFinAt &&
                cliente.estadoSuscripcion === "ACTIVO" ? (
                  <p className="text-[11px] text-foam-dark">
                    Vigente hasta{" "}
                    <span className="font-mono text-white">
                      {formatearFechaCorta(cliente.suscripcionFinAt)}
                    </span>
                  </p>
                ) : null}

                {puedeReportarPago ? (
                  <button
                    type="button"
                    onClick={() => abrirModalPagos("TRIANUAL")}
                    className="boton-tactil flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-sun px-3 py-1.5 text-xs font-bold text-ocean-deep hover:bg-sun-dark"
                  >
                    <Sparkles className="size-3.5" aria-hidden="true" />
                    <span>
                      {cliente.estadoSuscripcion === "ACTIVO"
                        ? "Renovar / Ampliar"
                        : "Activar temporada"}
                    </span>
                  </button>
                ) : null}
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-2 text-xs">
              <Link
                href="/eventos"
                className="inline-flex items-center gap-1.5 font-medium text-foam-dark hover:text-sun"
              >
                <Globe className="size-3.5" aria-hidden="true" />
                <span>Portal público</span>
              </Link>
              <button
                type="button"
                onClick={manejarCerrarSesion}
                disabled={cerrandoSesion}
                className="boton-tactil inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold text-foam hover:bg-ocean-light hover:text-white disabled:opacity-50"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                <span>{cerrandoSesion ? "Saliendo..." : "Salir"}</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Columna principal */}
        <div className="flex min-w-0 flex-1 flex-col md:pl-64 lg:pl-72">
          {/* Topbar */}
          <header className="sticky top-0 z-30 border-b border-foam-dark bg-white/95 backdrop-blur-md">
            <div className="flex min-h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <div className="md:hidden">
                  <NavigationDrawer
                    id="drawer-panel-privado"
                    enlaces={[
                      ...enlaces,
                      {
                        href: "/eventos",
                        etiqueta: "Portal público",
                        icono: <Globe className="size-4" />,
                      },
                    ]}
                    usuario={{
                      nombre: usuario.nombre,
                      email: usuario.email,
                      rol: usuario.rol,
                      esDemo: usuario.esDemo,
                    }}
                    claseBoton="bg-ocean text-white border-ocean-light"
                  />
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-md bg-ocean px-2 py-0.5 font-display text-[11px] font-bold tracking-wide text-sun uppercase">
                      {ETIQUETAS_ROL[usuario.rol]}
                    </span>
                    {cliente ? (
                      <span className="hidden truncate text-sm font-semibold text-ocean sm:inline">
                        {cliente.nombre}
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-xs text-slate-600">
                    {usuario.nombre} · {usuario.email}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {cliente ? (
                  <div className="hidden sm:block">
                    <BadgeEstado
                      estado={cliente.esDemo ? "DEMO" : cliente.estadoSuscripcion}
                      tamano="sm"
                    />
                  </div>
                ) : null}

                {puedeReportarPago ? (
                  <button
                    type="button"
                    onClick={() => abrirModalPagos("TRIANUAL")}
                    className="boton-tactil inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sun px-3.5 py-2 text-xs font-bold text-ocean-deep shadow-xs hover:bg-sun-dark"
                  >
                    <CreditCard className="size-4" aria-hidden="true" />
                    <span className="hidden sm:inline">
                      {cliente?.estadoSuscripcion === "ACTIVO"
                        ? "Planes y pagos"
                        : "Activar temporada"}
                    </span>
                    <span className="sm:hidden">Pagar</span>
                  </button>
                ) : null}

                <button
                  type="button"
                  onClick={manejarCerrarSesion}
                  disabled={cerrandoSesion}
                  aria-label="Cerrar sesión"
                  className="boton-tactil inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-foam-dark bg-white px-3 py-2 text-xs font-semibold text-ocean hover:bg-foam disabled:opacity-50"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  <span className="hidden lg:inline">
                    {cerrandoSesion ? "Saliendo..." : "Cerrar sesión"}
                  </span>
                </button>
              </div>
            </div>

            {/* Banner Demo Solo Lectura */}
            {usuario.esDemo || usuario.rol === "DEMO" ? (
              <div className="border-t border-sun/40 bg-ocean-deep px-4 py-2 text-xs text-foam sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    <strong className="text-sun">
                      Modo Demostración (Solo Lectura):
                    </strong>{" "}
                    estás explorando el evento de ejemplo exclusivo. Todas las
                    acciones de creación, edición o eliminación están
                    bloqueadas.
                  </p>
                  <BadgeEstado estado="DEMO" tamano="sm" />
                </div>
              </div>
            ) : null}

            {/* Banner Consulta Gratuita / Pendiente / Vencido para federaciones */}
            {puedeReportarPago &&
            cliente &&
            cliente.estadoSuscripcion !== "ACTIVO" ? (
              <div className="border-t border-sun-dark/30 bg-sand-light px-4 py-2.5 text-xs text-ocean sm:px-6 lg:px-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="leading-relaxed">
                    <strong>
                      {cliente.estadoSuscripcion === "PENDIENTE_PAGO"
                        ? "Pago pendiente de verificación:"
                        : cliente.estadoSuscripcion === "VENCIDO"
                          ? "Tu temporada ha vencido:"
                          : "Modalidad Consulta Gratuita:"}
                    </strong>{" "}
                    puedes consultar eventos, resultados y PDFs sin costo. Para
                    crear o publicar tus propios campeonatos activa una
                    temporada Anual o de 3 Años.
                  </p>
                  <button
                    type="button"
                    onClick={() => abrirModalPagos("TRIANUAL")}
                    className="boton-tactil inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-ocean px-3 py-1.5 font-bold text-sun hover:bg-ocean-deep"
                  >
                    <CreditCard className="size-3.5" aria-hidden="true" />
                    <span>Reportar pago ahora</span>
                  </button>
                </div>
              </div>
            ) : null}
          </header>

          {/* Contenido principal */}
          <main
            id="contenido-principal"
            className="flex-1 px-4 py-6 sm:px-6 lg:px-8"
          >
            <div className="mx-auto max-w-7xl">{children}</div>
          </main>
        </div>
      </div>

      {/* Modal global de pagos */}
      <ModalPagosTemporada
        abierto={modalPagosAbierto}
        alCerrar={() => setModalPagosAbierto(false)}
        config={configuracion}
        tasaBcvInicial={tasaBcvInicial}
        planInicial={planPreferido}
        esDemo={usuario.esDemo || usuario.rol === "DEMO"}
        clienteId={cliente?.id}
      />
    </ModalPagosContext.Provider>
  );
}
