import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, ExternalLink, Eye, MapPin, UserCheck } from "lucide-react";
import { requireAuth } from "@/lib/permissions";
import {
  listarEventosCliente,
  listarEventosPublicos,
} from "@/lib/queries/eventos";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { formatearFechaCorta } from "@/components/panel/tipos";

export const dynamic = "force-dynamic";

/**
 * Enrutador inteligente de entrada al panel privado según el rol autenticado.
 * Para el rol `LECTOR` presenta una vista de consulta en solo lectura sin redirecciones circulares.
 */
export default async function PanelInicioPage() {
  const user = await requireAuth();

  switch (user.rol) {
    case "SUPER_ADMIN":
      redirect("/panel/super-admin");
    case "DEMO":
      redirect("/panel/demo");
    case "ADMIN_CLIENTE":
      redirect("/panel/cliente");
    case "ORGANIZADOR":
      redirect("/panel/organizador");
    case "JUEZ":
      redirect("/panel/juez");
    case "SURFISTA":
      redirect("/panel/surfista");
    default:
      break;
  }

  // Vista de consulta para rol LECTOR
  const [eventosPropios, eventosPublicos] = await Promise.all([
    user.clienteId ? listarEventosCliente(user.clienteId) : Promise.resolve([]),
    listarEventosPublicos(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-foam-dark bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-foam px-3 py-1 text-xs font-bold text-ocean">
            <Eye className="size-3.5" aria-hidden="true" />
            Acceso de Lectura y Consulta
          </span>
          <h1 className="font-display text-2xl font-bold text-ocean">
            Bienvenido, {user.name || user.email}
          </h1>
          <p className="text-sm text-slate-600">
            Tu cuenta tiene permisos de consulta sobre campeonatos, series,
            cuadros de progresión, puntajes y PDFs oficiales.
          </p>
        </div>
        <Link
          href="/panel/perfil"
          className="boton-tactil inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-foam-dark bg-foam/50 px-4 py-2 text-sm font-semibold text-ocean hover:bg-foam"
        >
          <UserCheck className="size-4" aria-hidden="true" />
          <span>Ver mi perfil</span>
        </Link>
      </div>

      {eventosPropios.length > 0 ? (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-bold text-ocean">
            Campeonatos de tu organización
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {eventosPropios.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col justify-between rounded-2xl border border-foam-dark bg-white p-4 shadow-xs"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-ocean">
                      {ev.nombre}
                    </h3>
                    <BadgeEstado estado={ev.estado} tamano="sm" />
                  </div>
                  <p className="flex items-center gap-1.5 text-xs text-slate-600">
                    <CalendarDays className="size-3.5" aria-hidden="true" />
                    <span>
                      {formatearFechaCorta(ev.fechaInicio)} —{" "}
                      {formatearFechaCorta(ev.fechaFin)}
                    </span>
                  </p>
                  {ev.playa ? (
                    <p className="flex items-center gap-1.5 text-xs text-slate-600">
                      <MapPin className="size-3.5" aria-hidden="true" />
                      <span>{ev.playa.nombre}</span>
                    </p>
                  ) : null}
                </div>

                {ev.publico ? (
                  <Link
                    href={`/eventos/${ev.slug}`}
                    className="boton-tactil mt-4 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-ocean px-3.5 py-2 text-xs font-bold text-white hover:bg-ocean-deep"
                  >
                    <span>Ver portal del evento</span>
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </Link>
                ) : (
                  <span className="mt-4 inline-flex min-h-[40px] items-center justify-center rounded-xl border border-foam-dark bg-foam/60 px-3 py-2 text-xs font-semibold text-slate-600">
                    En preparación (no publicado)
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold text-ocean">
          Campeonatos públicos en Puerto Surf
        </h2>
        {eventosPublicos.length === 0 ? (
          <div className="rounded-2xl border border-foam-dark bg-white p-6 text-center text-sm text-slate-600">
            No hay campeonatos públicos disponibles en este momento.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {eventosPublicos.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col justify-between rounded-2xl border border-foam-dark bg-white p-4 shadow-xs"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-ocean">
                      {ev.nombre}
                    </h3>
                    <BadgeEstado estado={ev.estado} tamano="sm" />
                  </div>
                  <p className="text-xs font-medium text-ocean-light">
                    {ev.cliente?.nombre}
                  </p>
                  <p className="flex items-center gap-1.5 text-xs text-slate-600">
                    <CalendarDays className="size-3.5" aria-hidden="true" />
                    <span>
                      {formatearFechaCorta(ev.fechaInicio)} —{" "}
                      {formatearFechaCorta(ev.fechaFin)}
                    </span>
                  </p>
                </div>
                <Link
                  href={`/eventos/${ev.slug}`}
                  className="boton-tactil mt-4 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-sun px-3.5 py-2 text-xs font-bold text-ocean-deep hover:bg-sun-dark"
                >
                  <span>Consultar resultados y PDFs</span>
                  <ExternalLink className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
