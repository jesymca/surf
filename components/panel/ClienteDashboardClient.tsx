"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  Building2,
  CalendarDays,
  CreditCard,
  ExternalLink,
  Plus,
  Sparkles,
  Users,
  Waves,
} from "lucide-react";
import { actualizarRifClienteAction } from "@/app/(panel)/panel/cliente/actions";
import { DialogoModal } from "@/components/ui/DialogoModal";
import { useToast } from "@/components/ui/ToastProvider";
import { useModalPagos } from "./PanelShell";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { formatearFechaCorta } from "./tipos";

export interface ClienteDashboardProps {
  cliente: {
    id: string;
    nombre: string;
    tipo: string;
    rif: string | null;
    temporadaPlan: string;
    estadoSuscripcion: string;
    suscripcionInicioAt: string | null;
    suscripcionFinAt: string | null;
  };
  puedeGestionarEventos: boolean;
  kpis: {
    eventosPropios: number;
    surfistas: number;
    clubes: number;
    equipo: number;
  };
  eventosPropios: Array<{
    id: string;
    nombre: string;
    slug: string;
    estado: string;
    fechaInicio: string;
    fechaFin: string;
    publico: boolean;
    playaNombre: string | null;
  }>;
  eventosPublicos: Array<{
    id: string;
    nombre: string;
    slug: string;
    estado: string;
    fechaInicio: string;
    fechaFin: string;
    organizacion: string | null;
  }>;
}

/**
 * Dashboard principal de la federación / organización cliente.
 * Mantiene acceso libre de consulta en `CONSULTA_GRATUITA` o `PENDIENTE_PAGO`
 * y ofrece acceso directo al Modal de Pagos por Temporada.
 */
export function ClienteDashboardClient({
  cliente,
  puedeGestionarEventos,
  kpis,
  eventosPropios,
  eventosPublicos,
}: ClienteDashboardProps) {
  const router = useRouter();
  const toast = useToast();
  const { abrirModalPagos } = useModalPagos();
  const [modalRif, setModalRif] = React.useState(false);
  const [rifInput, setRifInput] = React.useState(cliente.rif ?? "");
  const [guardandoRif, setGuardandoRif] = React.useState(false);

  const manejarGuardarRif = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardandoRif(true);
    try {
      const res = await actualizarRifClienteAction({
        clienteId: cliente.id,
        rif: rifInput,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "RIF actualizado.");
      setModalRif(false);
      router.refresh();
    } finally {
      setGuardandoRif(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabecera de estado y licencia */}
      <div className="flex flex-col gap-4 rounded-2xl border border-ocean-light bg-ocean p-6 text-white shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <BadgeEstado estado={cliente.estadoSuscripcion} />
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-semibold text-foam">
              Plan:{" "}
              {cliente.temporadaPlan === "TRIANUAL"
                ? "Temporada 3 Años"
                : cliente.temporadaPlan === "ANUAL"
                  ? "Temporada Anual"
                  : "Consulta Gratuita"}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-xs font-semibold text-foam">
              <Building2 className="size-3.5" aria-hidden="true" />
              RIF: {cliente.rif || "SIN REGISTRAR"}
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">
            {cliente.nombre}
          </h1>
          <p className="text-sm text-foam-dark">
            {puedeGestionarEventos
              ? `Licencia activa${
                  cliente.suscripcionFinAt
                    ? ` hasta el ${formatearFechaCorta(cliente.suscripcionFinAt)}`
                    : ""
                }. Gestión completa de campeonatos habilitada.`
              : "Modalidad Consulta Gratuita: explora resultados, podio en vivo y PDFs públicos sin costo. Activa una temporada para crear y publicar campeonatos propios."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {puedeGestionarEventos ? (
            <Link
              href="/panel/cliente/eventos/nuevo"
              className="boton-tactil inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sun px-4 py-2 text-sm font-bold text-ocean-deep hover:bg-sun-dark"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Nuevo campeonato</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => abrirModalPagos("TRIANUAL")}
              className="boton-tactil inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sun px-4 py-2 text-sm font-bold text-ocean-deep hover:bg-sun-dark"
            >
              <Sparkles className="size-4" aria-hidden="true" />
              <span>Activar temporada</span>
            </button>
          )}

          <Link
            href="/panel/cliente/facturacion"
            className="boton-tactil inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-foam-dark/35 bg-ocean-light/60 px-4 py-2 text-sm font-semibold text-white hover:bg-ocean-light"
          >
            <CreditCard className="size-4" aria-hidden="true" />
            <span>Facturación</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              setRifInput(cliente.rif ?? "");
              setModalRif(true);
            }}
            className="boton-tactil inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-foam-dark/35 bg-ocean-light/40 px-4 py-2 text-sm font-semibold text-white hover:bg-ocean-light"
          >
            <Building2 className="size-4" aria-hidden="true" />
            <span>{cliente.rif ? "Editar RIF" : "Registrar RIF"}</span>
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard
          href="/panel/cliente/eventos"
          titulo="Campeonatos"
          valor={kpis.eventosPropios}
          icono={<CalendarDays className="size-5 text-ocean" />}
        />
        <KpiCard
          href="/panel/cliente/surfistas"
          titulo="Surfistas"
          valor={kpis.surfistas}
          icono={<Waves className="size-5 text-ocean" />}
        />
        <KpiCard
          href="/panel/cliente/clubes"
          titulo="Clubes"
          valor={kpis.clubes}
          icono={<Award className="size-5 text-ocean" />}
        />
        <KpiCard
          href="/panel/cliente/perfiles"
          titulo="Equipo / Jueces"
          valor={kpis.equipo}
          icono={<Users className="size-5 text-ocean" />}
        />
      </div>

      {/* Campeonatos propios + Consulta pública */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ocean">
              Mis campeonatos
            </h2>
            <Link
              href="/panel/cliente/eventos"
              className="text-xs font-bold text-ocean-light hover:underline"
            >
              Ver todos
            </Link>
          </div>

          {eventosPropios.length === 0 ? (
            <div className="rounded-xl border border-foam-dark bg-foam/45 p-5 text-center space-y-3">
              <p className="text-sm text-slate-700">
                Tu organización aún no tiene campeonatos creados.
              </p>
              {puedeGestionarEventos ? (
                <Link
                  href="/panel/cliente/eventos/nuevo"
                  className="boton-tactil inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-ocean px-4 py-2 text-xs font-bold text-white"
                >
                  <Plus className="size-4 text-sun" /> Crear primer campeonato
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => abrirModalPagos("TRIANUAL")}
                  className="boton-tactil inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-sun px-4 py-2 text-xs font-bold text-ocean-deep"
                >
                  <CreditCard className="size-4" /> Activar licencia para crear
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {eventosPropios.slice(0, 5).map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-foam-dark bg-foam/35 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-ocean">{ev.nombre}</p>
                    <p className="text-xs text-slate-600">
                      {formatearFechaCorta(ev.fechaInicio)} —{" "}
                      {formatearFechaCorta(ev.fechaFin)}
                      {ev.playaNombre ? ` · ${ev.playaNombre}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <BadgeEstado estado={ev.estado} tamano="sm" />
                    <Link
                      href={`/panel/cliente/eventos/${ev.id}`}
                      className="rounded-lg border border-foam-dark bg-white px-2.5 py-1 text-xs font-bold text-ocean hover:bg-foam"
                    >
                      Gestionar
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ocean">
              Eventos públicos disponibles (Consulta gratuita)
            </h2>
            <Link
              href="/eventos"
              className="text-xs font-bold text-ocean-light hover:underline"
            >
              Portal público
            </Link>
          </div>

          {eventosPublicos.length === 0 ? (
            <p className="text-sm text-slate-600">
              No hay eventos públicos publicados en este momento.
            </p>
          ) : (
            <div className="space-y-2.5">
              {eventosPublicos.slice(0, 5).map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-foam-dark bg-foam/35 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ocean">
                      {ev.nombre}
                    </p>
                    <p className="text-xs text-slate-600">
                      {ev.organizacion} · {formatearFechaCorta(ev.fechaInicio)}
                    </p>
                  </div>
                  <Link
                    href={`/eventos/${ev.slug}`}
                    className="boton-tactil inline-flex shrink-0 items-center gap-1 rounded-lg bg-ocean px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <span>Consultar</span>
                    <ExternalLink className="size-3" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <DialogoModal
        abierto={modalRif}
        alCerrar={() => setModalRif(false)}
        titulo="RIF de la organización"
        descripcion="Mantén actualizado el Registro de Información Fiscal de tu federación o club."
        tamano="md"
      >
        <form onSubmit={manejarGuardarRif} className="space-y-4">
          <div className="space-y-1">
            <label
              htmlFor="cliente-rif-input"
              className="block text-xs font-bold text-ocean"
            >
              Número de RIF *
            </label>
            <input
              id="cliente-rif-input"
              type="text"
              required
              value={rifInput}
              onChange={(e) => setRifInput(e.target.value.toUpperCase())}
              placeholder="Ej. J-12345678-9"
              className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm font-mono uppercase text-ocean"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalRif(false)}
              className="rounded-lg border border-foam-dark px-4 py-2 text-sm font-semibold text-ocean"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardandoRif}
              className="rounded-lg bg-ocean px-5 py-2 text-sm font-bold text-white hover:bg-ocean-light disabled:opacity-60"
            >
              {guardandoRif ? "Guardando..." : "Guardar RIF"}
            </button>
          </div>
        </form>
      </DialogoModal>
    </div>
  );
}

function KpiCard({
  href,
  titulo,
  valor,
  icono,
}: {
  href: string;
  titulo: string;
  valor: number;
  icono: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="boton-tactil rounded-2xl border border-foam-dark bg-white p-4 shadow-xs hover:border-ocean"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold tracking-wide text-slate-600 uppercase">
          {titulo}
        </span>
        <span aria-hidden="true">{icono}</span>
      </div>
      <p className="mt-2 font-mono text-2xl font-bold text-ocean">{valor}</p>
    </Link>
  );
}
