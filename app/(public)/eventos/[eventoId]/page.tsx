import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CalendarDays,
  ChevronRight,
  Info,
  MapPin,
  Radio,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { EventoDetalleTabs } from "@/components/public/EventoDetalleTabs";
import { formatearFechaSinDesfase } from "@/components/public/LycraChip";
import { ReproductorTransmisionesVivo } from "@/components/public/ReproductorTransmisionesVivo";
import {
  getEventoPublico,
  obtenerUsuarioSesionSeguro,
} from "@/lib/queries/eventos";
import { getHeatEnVivo, getPodioActual } from "@/lib/queries/podio";
import {
  getCronogramaEvento,
  getProgresionEvento,
  getPuntajesEvento,
  getSeriesEvento,
} from "@/lib/queries/progresion";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ eventoId: string }>;
}): Promise<Metadata> {
  const { eventoId } = await params;
  const evento = await getEventoPublico(eventoId);

  if (!evento) {
    return {
      title: "Campeonato no disponible",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: evento.nombre,
    description:
      evento.descripcion ||
      `Podio en vivo, cronograma, series, cuadro de progresión y puntajes por heat de ${evento.nombre}.`,
    robots: evento.soloDemo ? { index: false, follow: false } : undefined,
  };
}

/**
 * Vista completa de un campeonato de surf con sus 5 pestañas públicas
 * (`Podio`, `Cronograma`, `Series`, `Progresión`, `Puntajes`).
 */
export default async function EventoDetallePage({
  params,
  searchParams,
}: {
  params: Promise<{ eventoId: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const [{ eventoId }, { tab }, user] = await Promise.all([
    params,
    searchParams,
    obtenerUsuarioSesionSeguro(),
  ]);

  const evento = await getEventoPublico(eventoId);
  if (!evento) {
    notFound();
  }

  const [
    podioInicial,
    heatEnVivoInicial,
    cronograma,
    seriesPorCategoria,
    progresionPorCategoria,
    puntajesPorCategoria,
  ] = await Promise.all([
    getPodioActual(evento.id),
    getHeatEnVivo(evento.id),
    getCronogramaEvento(evento.id),
    getSeriesEvento(evento.id),
    getProgresionEvento(evento.id),
    getPuntajesEvento(evento.id),
  ]);

  const disciplinas = Array.from(
    new Set(
      evento.eventosCategorias.map((ec) => ec.categoria.disciplina.codigo)
    )
  );

  const mostrarAvisoDemo =
    evento.soloDemo && (user?.rol === "DEMO" || user?.rol === "SUPER_ADMIN");

  return (
    <div className="mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label="Ruta de navegación" className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-600">
        <Link href="/" className="hover:text-ocean hover:underline">
          Inicio
        </Link>
        <ChevronRight className="size-3.5" aria-hidden="true" />
        <Link href="/eventos" className="hover:text-ocean hover:underline">
          Eventos
        </Link>
        <ChevronRight className="size-3.5" aria-hidden="true" />
        <span className="truncate font-semibold text-ocean">
          {evento.nombre}
        </span>
      </nav>

      {/* Aviso obligatorio para evento exclusivo Demo */}
      {mostrarAvisoDemo ? (
        <div
          role="status"
          className="flex flex-col justify-between gap-3 rounded-2xl border border-sun-dark/45 bg-sand-light px-5 py-4 text-sm text-ocean sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <Info
              className="mt-0.5 size-5 shrink-0 text-sun-dark"
              aria-hidden="true"
            />
            <div>
              <p className="font-display font-bold text-ocean">
                Ejemplo exclusivo del modo Demo (solo lectura)
              </p>
              <p className="text-xs text-slate-700">
                Este campeonato de demostración únicamente es visible dentro de
                tu sesión Demo y nunca aparece en las rutas ni búsquedas
                públicas.
              </p>
            </div>
          </div>

          <Link
            href="/panel/demo"
            className="boton-tactil inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-xl bg-ocean px-4 py-2 text-xs font-bold text-white hover:bg-ocean-deep"
          >
            Volver al panel Demo
          </Link>
        </div>
      ) : null}

      {/* Cabecera del campeonato */}
      <header className="overflow-hidden rounded-2xl bg-ocean p-6 text-white shadow-lg sm:p-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          <div className={evento.flyerUrl ? "lg:col-span-8" : "lg:col-span-12"}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <BadgeEstado estado={evento.estado} />
                {evento.soloDemo ? <BadgeEstado estado="DEMO" /> : null}
                {disciplinas.map((cod) => (
                  <span
                    key={cod}
                    className="rounded-md border border-sun/40 bg-ocean-deep/75 px-2.5 py-0.5 font-mono text-xs font-bold text-sun"
                  >
                    {cod}
                  </span>
                ))}
              </div>

              {evento.cliente?.nombre ? (
                <span className="text-xs font-semibold tracking-wide text-foam-dark uppercase">
                  {evento.cliente.nombre}
                </span>
              ) : null}
            </div>

            <h1 className="mt-4 font-display text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              {evento.nombre}
            </h1>

            {evento.descripcion ? (
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-foam-dark sm:text-base">
                {evento.descripcion}
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap gap-3 text-xs text-foam">
              {evento.playa ? (
                <div className="inline-flex items-center gap-2 rounded-xl border border-ocean-light bg-ocean-deep/65 px-3.5 py-2">
                  <MapPin className="size-4 text-sun" aria-hidden="true" />
                  <span>
                    {evento.playa.nombre}
                    {evento.playa.region ? ` · ${evento.playa.region}` : ""}
                  </span>
                </div>
              ) : null}

              <div className="inline-flex items-center gap-2 rounded-xl border border-ocean-light bg-ocean-deep/65 px-3.5 py-2">
                <CalendarDays className="size-4 text-sun" aria-hidden="true" />
                <span>
                  {formatearFechaSinDesfase(evento.fechaInicio)} —{" "}
                  {formatearFechaSinDesfase(evento.fechaFin)}
                </span>
              </div>

              <div className="inline-flex items-center gap-2 rounded-xl border border-ocean-light bg-ocean-deep/65 px-3.5 py-2 font-mono">
                <SlidersHorizontal className="size-4 text-sun" aria-hidden="true" />
                <span>
                  {evento.surfistasPorHeat} surfistas/heat · Avanzan{" "}
                  {evento.avanzanPorHeat} · Mejores {evento.mejoresOlas} olas ·{" "}
                  {evento.duracionHeatMin} min
                </span>
              </div>
            </div>

            {!evento.soloDemo ? (
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Link
                  href={`/${evento.slug}`}
                  className="boton-tactil inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-sun px-4 py-2 text-xs font-bold text-ocean-deep hover:bg-sun-dark"
                >
                  <Radio className="size-4" aria-hidden="true" />
                  <span>Abrir Vista Monitor en Vivo (/{evento.slug})</span>
                </Link>
                <Link
                  href={`/jurado/${evento.slug}`}
                  className="boton-tactil inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20"
                >
                  <ShieldCheck className="size-4 text-sun" aria-hidden="true" />
                  <span>Portal de Jurados</span>
                </Link>
              </div>
            ) : null}
          </div>

          {evento.flyerUrl ? (
            <div className="lg:col-span-4">
              <div className="overflow-hidden rounded-2xl border border-white/20 bg-white/5 shadow-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={evento.flyerUrl}
                  alt={`Flyer oficial ${evento.nombre}`}
                  className="max-h-64 w-full object-cover"
                />
              </div>
            </div>
          ) : null}
        </div>
      </header>

      {(evento.transmisiones?.length ?? 0) > 0 || evento.iframeLiveUrl ? (
        <ReproductorTransmisionesVivo
          transmisiones={
            evento.transmisiones?.length
              ? evento.transmisiones
              : evento.iframeLiveUrl
                ? [
                    {
                      id: `legacy-${evento.id}`,
                      plataforma: "OTRA",
                      titulo: "Transmisión oficial",
                      url: evento.iframeLiveUrl,
                      orden: 1,
                      activa: true,
                    },
                  ]
                : []
          }
          nombreEvento={evento.nombre}
        />
      ) : null}

      {/* 5 pestañas interactivas */}
      <EventoDetalleTabs
        eventoId={evento.id}
        estadoEvento={evento.estado}
        fechaInicio={evento.fechaInicio}
        tabInicial={tab}
        podioInicial={podioInicial}
        heatEnVivoInicial={heatEnVivoInicial}
        cronograma={cronograma}
        seriesPorCategoria={seriesPorCategoria}
        progresionPorCategoria={progresionPorCategoria}
        puntajesPorCategoria={puntajesPorCategoria}
        esSoloDemo={evento.soloDemo}
      />
    </div>
  );
}
