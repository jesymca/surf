import Link from "next/link";
import { desc, eq, isNull, sql } from "drizzle-orm";
import {
  Activity,
  Award,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileSearch,
  Settings,
  ShieldCheck,
  Trophy,
  UserCog,
  Waves,
} from "lucide-react";
import { db } from "@/db/client";
import {
  auditoria,
  clientes,
  declaracionesPago,
  eventos,
  heats,
  solicitudesRolJuez,
  surfistas,
  usuarios,
} from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { ServicioConfiguracion } from "@/lib/services/ServicioConfiguracion";
import { ServicioTasaBcv } from "@/lib/services/ServicioTasaBcv";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { formatearUsd } from "@/lib/utils";
import { formatearFechaHora } from "@/components/panel/tipos";

export const dynamic = "force-dynamic";

/**
 * Panel principal del Super Administrador con métricas globales,
 * pagos pendientes de verificación, tasa BCV vigente y últimos eventos de auditoría.
 */
export default async function SuperAdminDashboardPage() {
  await requireRol("SUPER_ADMIN");

  const [
    config,
    tasaBcv,
    clientesLista,
    pagosLista,
    usuariosTotal,
    eventosTotal,
    surfistasTotal,
    heatsTotal,
    solicitudesJuezPendientes,
    ultimasAuditorias,
  ] = await Promise.all([
    ServicioConfiguracion.obtenerConfiguracion(),
    ServicioTasaBcv.obtenerTasaActual().catch(() => null),
    db
      .select()
      .from(clientes)
      .where(isNull(clientes.deletedAt))
      .orderBy(desc(clientes.createdAt)),
    db
      .select()
      .from(declaracionesPago)
      .orderBy(desc(declaracionesPago.createdAt)),
    db
      .select({ total: sql<number>`count(*)` })
      .from(usuarios)
      .where(isNull(usuarios.deletedAt)),
    db
      .select({ total: sql<number>`count(*)` })
      .from(eventos)
      .where(isNull(eventos.deletedAt)),
    db
      .select({ total: sql<number>`count(*)` })
      .from(surfistas)
      .where(isNull(surfistas.deletedAt)),
    db.select({ total: sql<number>`count(*)` }).from(heats),
    db
      .select({ total: sql<number>`count(*)` })
      .from(solicitudesRolJuez)
      .where(eq(solicitudesRolJuez.estado, "PENDIENTE")),
    db.select().from(auditoria).orderBy(desc(auditoria.createdAt)).limit(8),
  ]);
  const totalSolicitudesJuez = Number(solicitudesJuezPendientes[0]?.total ?? 0);

  const resumenPrecios = ServicioConfiguracion.calcularResumenPrecios(config);
  const clientesReales = clientesLista.filter((c) => !c.esDemo);
  const clientesActivos = clientesReales.filter(
    (c) => c.estadoSuscripcion === "ACTIVO"
  ).length;
  const clientesConsulta = clientesReales.filter(
    (c) => c.estadoSuscripcion === "CONSULTA_GRATUITA"
  ).length;

  const pagosPendientes = pagosLista.filter((p) => p.estado === "PENDIENTE");
  const pagosAprobados = pagosLista.filter((p) => p.estado === "APROBADO");
  const ingresosAprobadosUsd = pagosAprobados.reduce(
    (acc, p) => acc + Number(p.montoUsd || 0),
    0
  );

  const mapaClientes = new Map(clientesLista.map((c) => [c.id, c]));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-ocean-light bg-ocean p-6 text-white shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sun px-3 py-0.5 text-xs font-bold text-ocean-deep">
            Control Global SaaS
          </span>
          <h1 className="font-display text-2xl font-bold sm:text-3xl">
            Panel Maestro — {config.nombrePlataforma}
          </h1>
          <p className="text-sm text-foam-dark">
            Supervisión integral multi-federación, aprobación de temporadas,
            configuración comercial, administración total y bitácora de auditoría.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <Link
            href="/panel/super-admin/pagos"
            className="boton-tactil inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-sun px-4 py-2 text-sm font-bold text-ocean-deep hover:bg-sun-dark"
          >
            <CreditCard className="size-4" aria-hidden="true" />
            <span>
              Revisar pagos ({pagosPendientes.length})
            </span>
          </Link>
          <Link
            href="/panel/super-admin/configuracion"
            className="boton-tactil inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-foam-dark/35 bg-ocean-light/60 px-4 py-2 text-sm font-semibold text-white hover:bg-ocean-light"
          >
            <Settings className="size-4" aria-hidden="true" />
            <span>Configuración</span>
          </Link>
        </div>
      </div>

      {/* KPIs principales */}
      {totalSolicitudesJuez > 0 ? (
        <div className="flex flex-col gap-3 rounded-2xl border border-sun-dark/50 bg-sand-light p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm text-ocean">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-sun-dark" aria-hidden="true" />
            <p>
              Hay <strong>{totalSolicitudesJuez} solicitud(es) pendiente(s)</strong> de surfistas que piden habilitación como{" "}
              <strong>Juez Oficial</strong>.
            </p>
          </div>
          <Link
            href="/panel/super-admin/jurados"
            className="boton-tactil inline-flex min-h-[38px] shrink-0 items-center justify-center rounded-xl bg-ocean px-4 py-2 text-xs font-bold text-white hover:bg-ocean-deep"
          >
            Revisar en Jurados
          </Link>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <TarjetaKpi
          titulo="Federaciones / Clientes"
          valor={String(clientesReales.length)}
          subtitulo={`${clientesActivos} activas · ${clientesConsulta} consulta gratuita`}
          icono={<Building2 className="size-5 text-ocean" />}
        />
        <TarjetaKpi
          titulo="Pagos por verificar"
          valor={String(pagosPendientes.length)}
          subtitulo={`Ingresos aprobados: ${formatearUsd(ingresosAprobadosUsd)}`}
          icono={<Clock className="size-5 text-sun-dark" />}
          destacado={pagosPendientes.length > 0}
        />
        <TarjetaKpi
          titulo="Campeonatos / Heats"
          valor={`${Number(eventosTotal[0]?.total ?? 0)} / ${Number(heatsTotal[0]?.total ?? 0)}`}
          subtitulo={`${Number(surfistasTotal[0]?.total ?? 0)} surfistas · ${Number(usuariosTotal[0]?.total ?? 0)} usuarios`}
          icono={<Trophy className="size-5 text-ocean" />}
        />
        <TarjetaKpi
          titulo="Tasa BCV Vigente"
          valor={
            tasaBcv
              ? `Bs. ${tasaBcv.tasa.toLocaleString("es-VE", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 4,
                })}`
              : "No disponible"
          }
          subtitulo={
            tasaBcv
              ? `${tasaBcv.modo} · ${tasaBcv.fuente}`
              : "Configurar manualmente"
          }
          icono={<Activity className="size-5 text-[#15803d]" />}
        />
      </div>

      {/* Resumen tarifas + Accesos rápidos */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ocean">
              Tarifas vigentes
            </h2>
            <Link
              href="/panel/super-admin/configuracion"
              className="text-xs font-bold text-ocean-light hover:underline"
            >
              Editar precios
            </Link>
          </div>

          <div className="space-y-3">
            <div className="rounded-xl border border-foam-dark bg-foam/50 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-ocean uppercase">
                  Temporada Anual ({resumenPrecios.mesesAnual} meses)
                </span>
                <span className="font-mono text-lg font-bold text-ocean">
                  {formatearUsd(resumenPrecios.precioAnualUsd)}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Equivalente: {formatearUsd(resumenPrecios.mensualAnual)}/mes
              </p>
            </div>

            <div className="rounded-xl border border-sun/60 bg-sand-light p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-ocean uppercase">
                  Temporada 3 Años ({resumenPrecios.meses3Anos} meses)
                </span>
                <span className="font-mono text-lg font-bold text-ocean">
                  {formatearUsd(resumenPrecios.precio3AnosUsd)}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-700">
                Equiv. {formatearUsd(resumenPrecios.mensual3Anos)}/mes ·{" "}
                <strong className="text-[#166534]">
                  Ahorro {resumenPrecios.porcentajeAhorro}%
                </strong>
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs lg:col-span-2">
          <h2 className="font-display text-lg font-bold text-ocean">
            Módulos de administración total
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
            <AccesoDirecto
              href="/panel/super-admin/pagos"
              titulo="Pagos"
              descripcion="Aprobar o rechazar Pago Móvil / USDT y activar vigencias"
              icono={<CheckCircle2 className="size-5" />}
            />
            <AccesoDirecto
              href="/panel/super-admin/clientes"
              titulo="Clientes"
              descripcion="Crear, editar, suspender y ajustar vigencias"
              icono={<Building2 className="size-5" />}
            />
            <AccesoDirecto
              href="/panel/super-admin/perfiles"
              titulo="Usuarios"
              descripcion="Gestión completa de roles, claves y bloqueos"
              icono={<UserCog className="size-5" />}
            />
            <AccesoDirecto
              href="/panel/super-admin/jurados"
              titulo="Jurados y R2"
              descripcion="Fichas profesionales, documentos y fotos R2 de jueces"
              icono={<ShieldCheck className="size-5" />}
            />
            <AccesoDirecto
              href="/panel/super-admin/surfistas"
              titulo="Surfistas y Campeonatos"
              descripcion="Perfiles de atletas en mayúsculas y catálogo compartido"
              icono={<Award className="size-5" />}
            />
            <AccesoDirecto
              href="/panel/super-admin/eventos"
              titulo="Eventos y Competencias"
              descripcion="Eventos, playas, categorías, surfistas, heats y puntajes"
              icono={<Waves className="size-5" />}
            />
            <AccesoDirecto
              href="/panel/super-admin/auditoria"
              titulo="Auditoría"
              descripcion="Bitácora filtrable con visor Antes / Después"
              icono={<FileSearch className="size-5" />}
            />
            <AccesoDirecto
              href="/panel/super-admin/configuracion"
              titulo="Configuración"
              descripcion="Precios, cuentas VE/ERC-20, BCV AUTO/MANUAL y marca"
              icono={<Settings className="size-5" />}
            />
          </div>
        </section>
      </div>

      {/* Últimas declaraciones pendientes + Bitácora reciente */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ocean">
              Pagos pendientes recientes
            </h2>
            <Link
              href="/panel/super-admin/pagos"
              className="text-xs font-bold text-ocean-light hover:underline"
            >
              Ver todos
            </Link>
          </div>

          {pagosPendientes.length === 0 ? (
            <p className="rounded-xl border border-foam-dark bg-foam/45 p-4 text-sm text-slate-600">
              No hay declaraciones de pago pendientes de verificación en este
              momento.
            </p>
          ) : (
            <div className="space-y-2.5">
              {pagosPendientes.slice(0, 5).map((p) => {
                const cli = mapaClientes.get(p.clienteId);
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-foam-dark bg-foam/40 p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-ocean">
                        {cli?.nombre ?? p.clienteId}
                      </p>
                      <p className="text-xs text-slate-600">
                        {p.planTemporada === "TRIANUAL" ? "3 Años" : "Anual"} ·{" "}
                        {p.metodoPago === "PAGO_MOVIL"
                          ? "Pago Móvil"
                          : "USDT ERC-20"}{" "}
                        · Ref: <span className="font-mono">{p.referencia}</span>
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="block font-mono text-sm font-bold text-ocean">
                        {formatearUsd(p.montoUsd)}
                      </span>
                      <BadgeEstado estado={p.estado} tamano="sm" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ocean">
              Actividad reciente en auditoría
            </h2>
            <Link
              href="/panel/super-admin/auditoria"
              className="text-xs font-bold text-ocean-light hover:underline"
            >
              Abrir bitácora
            </Link>
          </div>

          <div className="space-y-2">
            {ultimasAuditorias.map((a) => (
              <div
                key={a.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-foam-dark bg-foam/35 px-3 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-bold text-ocean">
                    {a.accion}{" "}
                    <span className="font-normal text-slate-600">
                      ({a.entidad})
                    </span>
                  </p>
                  <p className="truncate text-slate-600">
                    {a.usuarioNombre || a.usuarioEmail || a.usuarioId} ·{" "}
                    {a.motivo || "Sin motivo especificado"}
                  </p>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-slate-500">
                  {formatearFechaHora(a.createdAt)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function TarjetaKpi({
  titulo,
  valor,
  subtitulo,
  icono,
  destacado = false,
}: {
  titulo: string;
  valor: string;
  subtitulo: string;
  icono: React.ReactNode;
  destacado?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border p-4 shadow-xs ${
        destacado
          ? "border-sun bg-sand-light"
          : "border-foam-dark bg-white"
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold tracking-wide text-slate-600 uppercase">
          {titulo}
        </span>
        <span aria-hidden="true">{icono}</span>
      </div>
      <p className="mt-2 font-mono text-2xl font-bold text-ocean">{valor}</p>
      <p className="mt-1 text-xs text-slate-600">{subtitulo}</p>
    </div>
  );
}

function AccesoDirecto({
  href,
  titulo,
  descripcion,
  icono,
}: {
  href: string;
  titulo: string;
  descripcion: string;
  icono: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="boton-tactil group flex flex-col justify-between rounded-xl border border-foam-dark bg-foam/40 p-3.5 hover:border-ocean hover:bg-foam"
    >
      <div className="flex items-center gap-2 text-ocean">
        <span className="text-ocean-light group-hover:text-ocean" aria-hidden="true">
          {icono}
        </span>
        <span className="font-display text-sm font-bold">{titulo}</span>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
        {descripcion}
      </p>
    </Link>
  );
}
