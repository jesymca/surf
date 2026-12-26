"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  CalendarDays,
  CreditCard,
  Edit3,
  ExternalLink,
  MapPin,
  Plus,
  Trash2,
} from "lucide-react";
import { eliminarEventoClienteAction } from "@/app/(panel)/panel/cliente/eventos/actions";
import { useModalPagos } from "./PanelShell";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { useConfirmar } from "@/components/ui/ModalConfirmacion";
import { useToast } from "@/components/ui/ToastProvider";
import { formatearFechaCorta } from "./tipos";

export interface EventoClienteResumenDTO {
  id: string;
  nombre: string;
  slug: string;
  estado: string;
  fechaInicio: string;
  fechaFin: string;
  publico: boolean;
  playaNombre: string | null;
  categoriasCount: number;
}

/**
 * Listado de campeonatos de la organización cliente con soporte para consulta gratuita.
 */
export function ClienteEventosListClient({
  eventos,
  puedeGestionarEventos,
}: {
  eventos: EventoClienteResumenDTO[];
  puedeGestionarEventos: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();
  const { abrirModalPagos } = useModalPagos();

  const manejarArchivar = async (ev: EventoClienteResumenDTO) => {
    const ok = await confirmar({
      titulo: "Archivar campeonato",
      mensaje: `¿Confirmas archivar "${ev.nombre}"? Dejará de mostrarse en el portal público.`,
      textoConfirmar: "Archivar",
      variante: "peligro",
    });
    if (!ok) return;

    const res = await eliminarEventoClienteAction(ev.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.exito(res.mensaje ?? "Campeonato archivado.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-foam-dark bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ocean">
            Campeonatos de la organización
          </h1>
          <p className="text-sm text-slate-600">
            Administra fechas, sedes, categorías, inscripciones y publicación
            oficial en vivo.
          </p>
        </div>

        {puedeGestionarEventos ? (
          <Link
            href="/panel/cliente/eventos/nuevo"
            className="boton-tactil inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-ocean px-4 py-2 text-sm font-bold text-white hover:bg-ocean-deep"
          >
            <Plus className="size-4 text-sun" aria-hidden="true" />
            <span>Crear campeonato</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => abrirModalPagos("TRIANUAL")}
            className="boton-tactil inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-sun px-4 py-2 text-sm font-bold text-ocean-deep hover:bg-sun-dark"
          >
            <CreditCard className="size-4" aria-hidden="true" />
            <span>Activar temporada para crear</span>
          </button>
        )}
      </div>

      {eventos.length === 0 ? (
        <div className="rounded-2xl border border-foam-dark bg-white p-8 text-center space-y-3">
          <p className="font-display text-lg font-bold text-ocean">
            Aún no hay campeonatos registrados
          </p>
          <p className="text-sm text-slate-600">
            {puedeGestionarEventos
              ? "Crea tu primer campeonato para configurar categorías, inscribir surfistas y sortear series."
              : "Actualmente estás en modalidad Consulta Gratuita. Activa tu temporada Anual o 3 Años para organizar campeonatos propios."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {eventos.map((ev) => (
            <div
              key={ev.id}
              className="flex flex-col justify-between rounded-2xl border border-foam-dark bg-white p-5 shadow-xs"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <BadgeEstado estado={ev.estado} tamano="sm" />
                  <span className="text-xs font-semibold text-slate-500">
                    {ev.publico ? "Publicado en portal" : "Borrador privado"}
                  </span>
                </div>
                <h2 className="font-display text-xl font-bold text-ocean">
                  {ev.nombre}
                </h2>
                <div className="flex flex-wrap gap-3 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="size-3.5" aria-hidden="true" />
                    {formatearFechaCorta(ev.fechaInicio)} —{" "}
                    {formatearFechaCorta(ev.fechaFin)}
                  </span>
                  {ev.playaNombre ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" aria-hidden="true" />
                      {ev.playaNombre}
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-slate-500">
                  {ev.categoriasCount} categorías configuradas
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-foam-dark pt-3">
                <Link
                  href={`/panel/cliente/eventos/${ev.id}`}
                  className="boton-tactil inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-foam-dark bg-white px-3 py-1.5 text-xs font-bold text-ocean hover:bg-foam"
                >
                  <Edit3 className="size-3.5" aria-hidden="true" />
                  <span>Configurar</span>
                </Link>

                <Link
                  href={`/panel/organizador/eventos/${ev.id}`}
                  className="boton-tactil inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-ocean px-3 py-1.5 text-xs font-bold text-white hover:bg-ocean-deep"
                >
                  <Activity className="size-3.5 text-sun" aria-hidden="true" />
                  <span>Operación deportiva</span>
                </Link>

                {ev.publico ? (
                  <Link
                    href={`/eventos/${ev.slug}`}
                    className="boton-tactil inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-sand-light px-3 py-1.5 text-xs font-bold text-ocean"
                  >
                    <span>Público</span>
                    <ExternalLink className="size-3" aria-hidden="true" />
                  </Link>
                ) : null}

                {puedeGestionarEventos ? (
                  <button
                    type="button"
                    onClick={() => void manejarArchivar(ev)}
                    aria-label={`Archivar ${ev.nombre}`}
                    className="boton-tactil ml-auto inline-flex min-h-[36px] items-center rounded-lg border border-foam-dark px-2.5 py-1 text-xs text-coral hover:bg-coral/10"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
