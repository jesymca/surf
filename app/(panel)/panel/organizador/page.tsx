import Link from "next/link";
import { and, desc, eq, isNull } from "drizzle-orm";
import {
  Activity,
  CalendarDays,
  ExternalLink,
  MapPin,
  Trophy,
} from "lucide-react";
import { db } from "@/db/client";
import { eventos } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { formatearFechaCorta } from "@/components/panel/tipos";

export const dynamic = "force-dynamic";

/**
 * Listado de campeonatos disponibles para operación deportiva por el Organizador.
 */
export default async function OrganizadorHomePage() {
  const user = await requireRol("ORGANIZADOR", "ADMIN_CLIENTE", "SUPER_ADMIN");

  const listaEventos = await db.query.eventos.findMany({
    where:
      user.rol === "SUPER_ADMIN"
        ? isNull(eventos.deletedAt)
        : and(
            eq(eventos.clienteId, user.clienteId ?? ""),
            isNull(eventos.deletedAt)
          ),
    with: {
      cliente: { columns: { nombre: true, estadoSuscripcion: true } },
      playa: { columns: { nombre: true } },
      eventosCategorias: {
        with: {
          heats: { columns: { id: true, estado: true } },
        },
      },
    },
    orderBy: [desc(eventos.fechaInicio)],
  });

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-ocean-light bg-ocean p-6 text-white shadow-sm">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sun px-3 py-0.5 text-xs font-bold text-ocean-deep">
          Mesa Técnica Deportiva
        </span>
        <h1 className="mt-2 font-display text-2xl font-bold sm:text-3xl">
          Operación de Campeonatos
        </h1>
        <p className="mt-1 text-sm text-foam-dark">
          Sortea series, programa el cronograma por playa, asigna jueces a cada
          heat, controla la progresión eliminatoria, consolida podios y publica
          resultados en vivo.
        </p>
      </div>

      {listaEventos.length === 0 ? (
        <div className="rounded-2xl border border-foam-dark bg-white p-8 text-center">
          <p className="font-display text-lg font-bold text-ocean">
            No tienes campeonatos asignados todavía
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Solicita al administrador de tu federación la creación de un nuevo
            campeonato para comenzar la operación.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {listaEventos.map((ev) => {
            const todosHeats = ev.eventosCategorias.flatMap((ec) => ec.heats);
            const enCurso = todosHeats.filter((h) => h.estado === "EN_CURSO").length;
            const finalizados = todosHeats.filter(
              (h) => h.estado === "FINALIZADO"
            ).length;

            return (
              <div
                key={ev.id}
                className="flex flex-col justify-between rounded-2xl border border-foam-dark bg-white p-5 shadow-xs"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ocean-light">
                      {ev.cliente?.nombre}
                    </span>
                    <BadgeEstado estado={ev.estado} tamano="sm" />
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
                    {ev.playa ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5" aria-hidden="true" />
                        {ev.playa.nombre}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-3 pt-1 font-mono text-xs text-slate-600">
                    <span>
                      <Trophy className="mr-1 inline size-3.5 text-sun-dark" />
                      {ev.eventosCategorias.length} categorías
                    </span>
                    <span>
                      {todosHeats.length} heats ({enCurso} en vivo · {finalizados}{" "}
                      cerrados)
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-foam-dark pt-3">
                  <Link
                    href={`/panel/organizador/eventos/${ev.id}`}
                    className="boton-tactil inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl bg-ocean px-4 py-2 text-xs font-bold text-white hover:bg-ocean-deep"
                  >
                    <Activity className="size-4 text-sun" aria-hidden="true" />
                    <span>Operar campeonato</span>
                  </Link>

                  {ev.publico ? (
                    <Link
                      href={`/eventos/${ev.slug}`}
                      className="boton-tactil inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-foam-dark px-3 py-2 text-xs font-bold text-ocean hover:bg-foam"
                    >
                      <span>Portal</span>
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </Link>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
