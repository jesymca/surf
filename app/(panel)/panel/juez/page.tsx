import Link from "next/link";
import { and, asc, desc, eq } from "drizzle-orm";
import { Activity, CalendarClock, ChevronRight, ExternalLink, Radio, ShieldCheck } from "lucide-react";
import { db } from "@/db/client";
import { eventoJurados, heats } from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { JuezAsignacionesListener } from "@/components/panel/JuezAsignacionesListener";
import { obtenerHeatsEnConflictoUsuario } from "@/lib/services/ServicioPuntuacionVivo";
import { formatearFechaCorta } from "@/components/panel/tipos";

export const dynamic = "force-dynamic";

/**
 * Listado de campeonatos y heats asignados al juez actual en tiempo real.
 */
export default async function JuezDashboardPage() {
  const user = await requireRol(
    "JUEZ",
    "ORGANIZADOR",
    "ADMIN_CLIENTE",
    "SUPER_ADMIN"
  );

  const [asignacionesEventos, listaHeats, heatsEnConflicto] = await Promise.all([
    db.query.eventoJurados.findMany({
      where: and(
        eq(eventoJurados.usuarioId, user.id),
        eq(eventoJurados.activo, true)
      ),
      with: {
        evento: {
          with: { playa: true },
        },
      },
    }),
    db.query.heats.findMany({
      with: {
        fechaEvento: true,
        juez: { columns: { id: true, nombre: true } },
        eventoCategoria: {
          with: {
            categoria: { with: { disciplina: true } },
            evento: {
              with: { playa: true, cliente: true },
            },
          },
        },
        surfistas: true,
      },
      orderBy: [desc(heats.updatedAt), asc(heats.ronda), asc(heats.numero)],
    }),
    obtenerHeatsEnConflictoUsuario(user.id),
  ]);

  const eventosAsignadosIds = new Set(
    asignacionesEventos
      .filter((a) => a.evento && !a.evento.deletedAt && !a.evento.soloDemo)
      .map((a) => a.eventoId)
  );

  const heatsFiltrados = listaHeats.filter((h) => {
    const ev = h.eventoCategoria.evento;
    if (ev.deletedAt || ev.soloDemo) return false;
    if (user.rol === "SUPER_ADMIN") return true;
    if (eventosAsignadosIds.has(ev.id)) return true;
    if (user.clienteId && ev.clienteId === user.clienteId) {
      return user.rol !== "JUEZ" || !h.juezId || h.juezId === user.id;
    }
    return false;
  });

  const enCurso = heatsFiltrados.filter((h) => h.estado === "EN_CURSO");
  const programados = heatsFiltrados.filter((h) => h.estado === "PROGRAMADO");
  const finalizados = heatsFiltrados.filter((h) => h.estado === "FINALIZADO");

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-ocean-light bg-ocean p-5 text-white shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sun px-3 py-0.5 text-xs font-bold text-ocean-deep">
            Modo Playa · Móvil Optimizado
          </span>
          <JuezAsignacionesListener />
        </div>
        <h1 className="mt-2 font-display text-2xl font-bold sm:text-3xl">
          Mesa de Juez — Captura de Olas
        </h1>
        <p className="mt-1 text-sm text-foam-dark">
          Selecciona un campeonato o heat para registrar puntajes, prioridad e
          interferencias en tiempo real.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/panel/perfil"
            className="boton-tactil inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-white/25"
          >
            <ShieldCheck className="size-4 text-sun" aria-hidden="true" />
            <span>Editar mi ficha y foto R2</span>
          </Link>
          <Link
            href="/jurado"
            className="boton-tactil inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-foam hover:bg-white/20"
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
            <span>Directorio público de jurados</span>
          </Link>
        </div>
      </div>

      {asignacionesEventos.filter((a) => a.evento && !a.evento.deletedAt && !a.evento.soloDemo).length > 0 ? (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-ocean">
            Campeonatos donde estás incluido como jurado
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {asignacionesEventos
              .filter((a) => a.evento && !a.evento.deletedAt && !a.evento.soloDemo)
              .map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-foam-dark bg-white p-4 shadow-xs"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <BadgeEstado estado={a.evento.estado} tamano="sm" />
                      <span className="rounded bg-sand-light px-2 py-0.5 text-[11px] font-bold text-ocean">
                        {a.rolEnEvento}
                      </span>
                    </div>
                    <p className="truncate font-display text-base font-bold text-ocean">
                      {a.evento.nombre}
                    </p>
                    <p className="text-xs text-slate-500">
                      {a.evento.playa?.nombre ?? "Playa por definir"} ·{" "}
                      {formatearFechaCorta(a.evento.fechaInicio)}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col gap-1.5">
                    <Link
                      href={`/jurado/${a.evento.slug}`}
                      className="boton-tactil inline-flex min-h-[36px] items-center justify-center gap-1 rounded-xl bg-ocean px-3 py-1.5 text-xs font-bold text-white hover:bg-ocean-deep"
                    >
                      <span>Portal Juez</span>
                      <ChevronRight className="size-3.5" aria-hidden="true" />
                    </Link>
                    <Link
                      href={`/${a.evento.slug}`}
                      className="boton-tactil inline-flex min-h-[32px] items-center justify-center gap-1 rounded-xl border border-foam-dark px-3 py-1 text-[11px] font-semibold text-ocean hover:bg-foam"
                    >
                      <span>Vista en vivo</span>
                    </Link>
                  </div>
                </div>
              ))}
          </div>
        </section>
      ) : null}

      {heatsFiltrados.length === 0 ? (
        <div className="rounded-2xl border border-foam-dark bg-white p-8 text-center">
          <p className="font-display text-lg font-bold text-ocean">
            No tienes heats asignados por el momento
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Cuando el creador de un campeonato te seleccione como jurado, esta
            pantalla se actualizará automáticamente en tiempo real.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {enCurso.length > 0 ? (
            <SeccionHeats
              titulo="Heats en vivo ahora"
              heats={enCurso}
              heatsEnConflicto={heatsEnConflicto}
              destacado
            />
          ) : null}

          {programados.length > 0 ? (
            <SeccionHeats
              titulo="Próximos heats programados"
              heats={programados}
              heatsEnConflicto={heatsEnConflicto}
            />
          ) : null}

          {finalizados.length > 0 ? (
            <SeccionHeats
              titulo="Heats finalizados recientes"
              heats={finalizados.slice(0, 12)}
              heatsEnConflicto={heatsEnConflicto}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}

function SeccionHeats({
  titulo,
  heats: lista,
  heatsEnConflicto,
  destacado = false,
}: {
  titulo: string;
  heats: Array<{
    id: string;
    nombre: string;
    ronda: number;
    numero: number;
    horaInicio: string | null;
    horaFin: string | null;
    estado: string;
    fechaEvento: { fecha: string } | null;
    juez: { nombre: string } | null;
    surfistas: Array<{ id: string }>;
    eventoCategoria: {
      categoria: { nombre: string; disciplina: { codigo: string } };
      evento: { nombre: string; playa: { nombre: string } | null };
    };
  }>;
  heatsEnConflicto: Set<string>;
  destacado?: boolean;
}) {
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ocean">
        {destacado ? (
          <Radio className="size-5 text-coral" aria-hidden="true" />
        ) : (
          <Activity className="size-5 text-ocean-light" aria-hidden="true" />
        )}
        <span>
          {titulo} ({lista.length})
        </span>
      </h2>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {lista.map((h) => {
          const enConflicto = heatsEnConflicto.has(h.id);
          return (
            <Link
              key={h.id}
              href={`/panel/juez/heats/${h.id}`}
              className={`boton-tactil flex min-h-[76px] items-center justify-between gap-3 rounded-2xl border p-4 shadow-xs transition-all hover:border-ocean ${
                enConflicto
                  ? "border-coral/40 bg-coral/5"
                  : destacado
                    ? "border-coral/50 bg-white ring-1 ring-coral/20"
                    : "border-foam-dark bg-white"
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <BadgeEstado estado={h.estado} tamano="sm" />
                  <span className="text-xs font-bold text-ocean-light">
                    {h.eventoCategoria.categoria.nombre} (
                    {h.eventoCategoria.categoria.disciplina.codigo})
                  </span>
                  {enConflicto ? (
                    <span className="rounded-full bg-coral/15 px-2 py-0.5 text-[10px] font-bold text-coral-dark">
                      Compites aquí · Inhabilitado como juez
                    </span>
                  ) : null}
                </div>
              <p className="truncate font-display text-base font-bold text-ocean">
                {h.nombre}
              </p>
              <p className="truncate text-xs text-slate-600">
                {h.eventoCategoria.evento.nombre}
                {h.eventoCategoria.evento.playa
                  ? ` · ${h.eventoCategoria.evento.playa.nombre}`
                  : ""}
              </p>
              <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <CalendarClock className="size-3" aria-hidden="true" />
                  {h.fechaEvento
                    ? formatearFechaCorta(h.fechaEvento.fecha)
                    : "Sin fecha"}{" "}
                  {h.horaInicio ? `· ${h.horaInicio}` : ""}
                </span>
                <span>{h.surfistas.length} surfistas</span>
              </div>
            </div>

            <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-ocean text-sun">
              <ChevronRight className="size-6" aria-hidden="true" />
            </div>
          </Link>
          );
        })}
      </div>
    </section>
  );
}
