import Link from "next/link";
import {
  ArrowRight,
  Award,
  CalendarDays,
  CheckCircle2,
  Compass,
  FileDown,
  GitBranch,
  MapPin,
  Radio,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trophy,
  Users,
  Waves,
} from "lucide-react";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { ScrollReveal } from "@/components/shared/ScrollReveal";
import { formatearFechaSinDesfase } from "@/components/public/LycraChip";
import { listarEventosPublicos } from "@/lib/queries/eventos";
import { formatearBs, formatearUsd } from "@/lib/utils";
import { obtenerDatosComercialesPublicos } from "./_lib/tarifas";

export const dynamic = "force-dynamic";

const CAPACIDADES = [
  {
    titulo: "Podio en vivo",
    descripcion:
      "Transmisión Server-Sent Events cada 3 segundos con tabla ola a ola por color de lycra, medallero provisional en la final e iframe seguro en directo.",
    Icono: Radio,
    etiqueta: "Tiempo real",
    destacada: true,
  },
  {
    titulo: "Series",
    descripcion:
      "Sorteo serpentine por seed o aleatorio minimizando colisiones de clubes en primera ronda, con asignación automática de dorsales y lycras.",
    Icono: Users,
    etiqueta: "Primera ronda",
    destacada: false,
  },
  {
    titulo: "Progresión",
    descripcion:
      "Cuadro eliminatorio interactivo ronda a ronda desde Octavos hasta la Final, con avance automático de clasificados al cerrar cada heat.",
    Icono: GitBranch,
    etiqueta: "Cuadro oficial",
    destacada: false,
  },
  {
    titulo: "PDFs oficiales",
    descripcion:
      "Generación inmediata de Cronograma diario, Series, Cuadro de Progresión y Hojas de Puntajes por Heat en formato A4 listos para mesa técnica.",
    Icono: FileDown,
    etiqueta: "4 documentos",
    destacada: false,
  },
  {
    titulo: "Panel Juez en playa",
    descripcion:
      "Captura móvil diseñada para operar con una sola mano en la orilla: registro ágil de olas, mejores 2 olas válidas, prioridad e interferencias (*).",
    Icono: Smartphone,
    etiqueta: "Mobile-first",
    destacada: true,
  },
];

/**
 * Landing editorial pública de SISTEMAS JH — Puerto Surf.
 */
export default async function HomePage() {
  const [eventosPublicos, comerciales] = await Promise.all([
    listarEventosPublicos(),
    obtenerDatosComercialesPublicos(),
  ]);

  const { config, resumenPrecios, bcv } = comerciales;
  const tasaBcv = bcv?.tasa ?? null;
  const eventosDestacados = eventosPublicos.slice(0, 6);

  return (
    <div className="overflow-x-clip">
      {/* HERO EDITORIAL */}
      <section className="relative overflow-hidden bg-ocean text-white">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(circle at 82% 20%, rgba(245, 185, 66, 0.28), transparent 46%), radial-gradient(circle at 12% 85%, rgba(26, 58, 92, 0.9), transparent 55%)",
          }}
        />

        <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-sun/40 bg-ocean-deep/75 px-3.5 py-1.5 text-xs font-bold tracking-wider text-sun uppercase">
                <Waves className="size-4" aria-hidden="true" />
                <span>SISTEMAS JH · Portal Puerto Surf</span>
              </div>

              <h1 className="font-display text-3xl leading-[1.12] font-extrabold tracking-tight text-white sm:text-5xl lg:text-[3.25rem]">
                Gestiona cada heat, serie y podio de surf{" "}
                <span className="text-sun">en tiempo real</span>
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-foam-dark sm:text-lg">
                Plataforma multi-organización para federaciones, clubes y jueces
                en playa: cronogramas por jornada, sorteo de series, cuadro de
                progresión eliminatoria, puntajes por ola y PDFs oficiales en
                disciplinas <strong className="text-white">TC, BB, SUP y LONG</strong>.
              </p>

              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap">
                <Link
                  href="/registro"
                  className="boton-tactil inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-sun px-6 py-3 font-display text-sm font-bold text-ocean-deep shadow-lg hover:bg-sun-dark"
                >
                  <span>Consulta gratuita para federaciones</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>

                <Link
                  href="/eventos"
                  className="boton-tactil inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-foam-dark/45 bg-ocean-light/55 px-5 py-3 font-display text-sm font-semibold text-white hover:bg-ocean-light"
                >
                  <Compass className="size-4 text-sun" aria-hidden="true" />
                  <span>Ver campeonatos</span>
                </Link>

                <Link
                  href="/login?demo=1"
                  className="boton-tactil inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-sun/55 bg-ocean-deep/75 px-5 py-3 font-display text-sm font-semibold text-sun hover:bg-ocean-deep"
                >
                  <Sparkles className="size-4" aria-hidden="true" />
                  <span>Probar Demo</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-ocean-light bg-ocean-deep/85 p-5 shadow-2xl backdrop-blur-sm sm:p-6">
                <div className="flex items-center justify-between border-b border-ocean-light pb-4">
                  <div className="flex items-center gap-2.5">
                    <BadgeEstado estado="EN_CURSO" tamano="sm" />
                    <span className="font-mono text-xs font-semibold text-foam-dark">
                      Mesa técnica &amp; Playa
                    </span>
                  </div>
                  <span className="font-mono text-xs font-bold text-sun">
                    TC · BB · SUP · LONG
                  </span>
                </div>

                <div className="mt-5 space-y-3">
                  <div className="flex items-center justify-between rounded-xl border border-ocean-light/80 bg-ocean/75 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="size-3.5 rounded-sm bg-[#dc2626]" />
                      <div>
                        <p className="font-display text-sm font-bold text-white">
                          Lycra Roja · Dorsal #11
                        </p>
                        <p className="text-xs text-foam-dark">
                          Mejores 2 olas: 8.60 + 7.45
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-lg font-bold text-sun">
                      16.05
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-ocean-light/80 bg-ocean/50 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="size-3.5 rounded-sm bg-[#2563eb]" />
                      <div>
                        <p className="font-display text-sm font-bold text-white">
                          Lycra Azul · Dorsal #12
                        </p>
                        <p className="text-xs text-foam-dark">
                          Mejores 2 olas: 7.80 + 6.90
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-lg font-bold text-foam">
                      14.70
                    </span>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-2.5 border-t border-ocean-light pt-4 text-center">
                  <div className="rounded-lg bg-ocean/70 px-2 py-2.5">
                    <p className="font-mono text-base font-bold text-sun">3s</p>
                    <p className="text-[11px] text-foam-dark">Pulso SSE</p>
                  </div>
                  <div className="rounded-lg bg-ocean/70 px-2 py-2.5">
                    <p className="font-mono text-base font-bold text-sun">4</p>
                    <p className="text-[11px] text-foam-dark">PDFs A4</p>
                  </div>
                  <div className="rounded-lg bg-ocean/70 px-2 py-2.5">
                    <p className="font-mono text-base font-bold text-sun">
                      100%
                    </p>
                    <p className="text-[11px] text-foam-dark">Auditable</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* BLOQUE ASIMÉTRICO DE CAPACIDADES */}
      <section
        aria-labelledby="titulo-capacidades"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <ScrollReveal>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl space-y-2">
              <p className="font-display text-xs font-bold tracking-widest text-ocean-light uppercase">
                Arquitectura deportiva completa
              </p>
              <h2
                id="titulo-capacidades"
                className="font-display text-2xl font-bold tracking-tight text-ocean sm:text-3xl"
              >
                Todo el flujo del campeonato, desde el sorteo hasta el podio
              </h2>
            </div>
            <Link
              href="/buscar"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-ocean underline-offset-4 hover:text-ocean-light hover:underline"
            >
              <span>Explorar surfistas y clubes</span>
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-6">
          {CAPACIDADES.map((cap, idx) => {
            const Icono = cap.Icono;
            return (
              <ScrollReveal
                key={cap.titulo}
                indice={idx}
                className={
                  cap.destacada ? "md:col-span-3" : "md:col-span-2"
                }
              >
                <article
                  className={
                    cap.destacada
                      ? "flex h-full flex-col justify-between rounded-2xl border border-ocean-light/25 bg-ocean p-6 text-white shadow-md"
                      : "flex h-full flex-col justify-between rounded-2xl border border-foam-dark bg-white p-6 text-ocean shadow-xs"
                  }
                >
                  <div>
                    <div className="flex items-center justify-between gap-3">
                      <div
                        className={
                          cap.destacada
                            ? "inline-flex size-11 items-center justify-center rounded-xl bg-sun text-ocean-deep"
                            : "inline-flex size-11 items-center justify-center rounded-xl bg-sand text-ocean"
                        }
                      >
                        <Icono className="size-5" aria-hidden="true" />
                      </div>
                      <span
                        className={
                          cap.destacada
                            ? "rounded-full border border-sun/45 bg-ocean-deep/70 px-3 py-1 font-mono text-[11px] font-bold text-sun"
                            : "rounded-full bg-foam px-3 py-1 font-mono text-[11px] font-bold text-ocean"
                        }
                      >
                        {cap.etiqueta}
                      </span>
                    </div>

                    <h3
                      className={
                        cap.destacada
                          ? "mt-5 font-display text-xl font-bold text-white"
                          : "mt-5 font-display text-xl font-bold text-ocean"
                      }
                    >
                      {cap.titulo}
                    </h3>
                    <p
                      className={
                        cap.destacada
                          ? "mt-2 text-sm leading-relaxed text-foam-dark"
                          : "mt-2 text-sm leading-relaxed text-slate-600"
                      }
                    >
                      {cap.descripcion}
                    </p>
                  </div>
                </article>
              </ScrollReveal>
            );
          })}
        </div>
      </section>

      {/* CAMPEONATOS PÚBLICOS ACTIVOS */}
      <section
        aria-labelledby="titulo-campeonatos-activos"
        className="border-y border-foam-dark bg-white py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal>
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="space-y-2">
                <p className="font-display text-xs font-bold tracking-widest text-coral uppercase">
                  Temporada oficial
                </p>
                <h2
                  id="titulo-campeonatos-activos"
                  className="font-display text-2xl font-bold tracking-tight text-ocean sm:text-3xl"
                >
                  Campeonatos públicos en portada
                </h2>
              </div>
              <Link
                href="/eventos"
                className="boton-tactil inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-foam-dark bg-foam/70 px-4 py-2 text-sm font-semibold text-ocean hover:bg-foam"
              >
                <span>Ver todos los campeonatos</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </ScrollReveal>

          {eventosDestacados.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-foam-dark bg-foam/45 p-8 text-center">
              <Trophy
                className="mx-auto size-10 text-ocean-light"
                aria-hidden="true"
              />
              <p className="mt-3 font-display text-lg font-bold text-ocean">
                Próximamente nuevos campeonatos públicos
              </p>
              <p className="mt-1 text-sm text-slate-600">
                Mientras tanto puedes explorar la experiencia completa iniciando
                sesión en el modo Demo (usuario <code className="font-mono font-bold">demo</code>).
              </p>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {eventosDestacados.map((ev, idx) => {
                const codigosDisciplina = Array.from(
                  new Set(
                    ev.eventosCategorias.map(
                      (ec) => ec.categoria.disciplina.codigo
                    )
                  )
                );

                return (
                  <ScrollReveal key={ev.id} indice={idx}>
                    <article className="flex h-full flex-col justify-between rounded-2xl border border-foam-dark bg-foam/35 p-6 shadow-xs transition-shadow hover:shadow-md">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <BadgeEstado estado={ev.estado} tamano="sm" />
                          <span className="truncate text-xs font-semibold text-slate-500">
                            {ev.cliente?.nombre}
                          </span>
                        </div>

                        <h3 className="mt-4 font-display text-xl font-bold text-ocean">
                          <Link
                            href={`/eventos/${ev.slug || ev.id}`}
                            className="hover:text-ocean-light hover:underline"
                          >
                            {ev.nombre}
                          </Link>
                        </h3>

                        <div className="mt-4 space-y-2 text-xs text-slate-700">
                          {ev.playa ? (
                            <p className="flex items-center gap-2">
                              <MapPin
                                className="size-4 shrink-0 text-sun-dark"
                                aria-hidden="true"
                              />
                              <span>
                                {ev.playa.nombre}
                                {ev.playa.region
                                  ? ` · ${ev.playa.region}`
                                  : ""}
                              </span>
                            </p>
                          ) : null}

                          <p className="flex items-center gap-2">
                            <CalendarDays
                              className="size-4 shrink-0 text-ocean-light"
                              aria-hidden="true"
                            />
                            <span>
                              {formatearFechaSinDesfase(ev.fechaInicio)} —{" "}
                              {formatearFechaSinDesfase(ev.fechaFin)}
                            </span>
                          </p>
                        </div>

                        {codigosDisciplina.length > 0 ? (
                          <div className="mt-4 flex flex-wrap gap-1.5">
                            {codigosDisciplina.map((cod) => (
                              <span
                                key={cod}
                                className="rounded-md border border-foam-dark bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-ocean"
                              >
                                {cod}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>

                      <div className="mt-6 border-t border-foam-dark pt-4">
                        <Link
                          href={`/eventos/${ev.slug || ev.id}`}
                          className="boton-tactil inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-ocean px-4 py-2.5 text-sm font-bold text-white hover:bg-ocean-deep"
                        >
                          <span>Abrir podio y progresión</span>
                          <ArrowRight className="size-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </article>
                  </ScrollReveal>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* PLANES POR TEMPORADA DINÁMICOS CON TASA BCV */}
      <section
        aria-labelledby="titulo-planes-temporada"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <ScrollReveal>
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl space-y-2">
              <p className="font-display text-xs font-bold tracking-widest text-ocean-light uppercase">
                Licenciamiento por temporada
              </p>
              <h2
                id="titulo-planes-temporada"
                className="font-display text-2xl font-bold tracking-tight text-ocean sm:text-3xl"
              >
                Planes transparentes en USD y Bolívares BCV
              </h2>
              <p className="text-sm text-slate-600">
                Registra tu federación en consulta gratuita y activa una
                temporada Anual o de 3 Años mediante Pago Móvil o USDT ERC-20.
              </p>
            </div>

            {bcv ? (
              <div className="inline-flex items-center gap-2 rounded-xl border border-sun-dark/35 bg-sand-light px-4 py-2.5 text-xs text-ocean">
                <ShieldCheck
                  className="size-4 shrink-0 text-sun-dark"
                  aria-hidden="true"
                />
                <span>
                  Tasa BCV:{" "}
                  <strong className="font-mono font-bold">
                    {formatearBs(bcv.tasa)}
                  </strong>{" "}
                  / USD
                </span>
              </div>
            ) : null}
          </div>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Consulta Gratuita */}
          <ScrollReveal indice={0}>
            <article className="flex h-full flex-col justify-between rounded-2xl border border-foam-dark bg-white p-6 shadow-xs">
              <div>
                <BadgeEstado estado="CONSULTA_GRATUITA" tamano="sm" />
                <h3 className="mt-4 font-display text-xl font-bold text-ocean">
                  Consulta Gratuita
                </h3>
                <p className="mt-2 text-sm text-slate-600">
                  Ideal para federaciones y clubes que desean acceso al panel
                  para consultar campeonatos, cronogramas, series y PDFs.
                </p>

                <div className="mt-6">
                  <p className="font-mono text-3xl font-extrabold text-ocean">
                    $0.00
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Sin vencimiento para consultas · Solo lectura
                  </p>
                </div>

                <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-[#15803d]"
                      aria-hidden="true"
                    />
                    <span>Consulta de podio en vivo, series y progresión</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-[#15803d]"
                      aria-hidden="true"
                    />
                    <span>Descarga de los 4 PDFs oficiales</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-[#15803d]"
                      aria-hidden="true"
                    />
                    <span>Reporte de pago directo cuando decidas activar</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8">
                <Link
                  href="/registro"
                  className="boton-tactil inline-flex min-h-[46px] w-full items-center justify-center rounded-xl border border-ocean bg-white px-4 py-2.5 font-display text-sm font-bold text-ocean hover:bg-foam"
                >
                  {config.consultaGratuitaActiva
                    ? "Registrar federación gratis"
                    : "Ver detalle de planes"}
                </Link>
              </div>
            </article>
          </ScrollReveal>

          {/* Temporada Anual */}
          <ScrollReveal indice={1}>
            <article className="flex h-full flex-col justify-between rounded-2xl border border-foam-dark bg-white p-6 shadow-xs">
              <div>
                <BadgeEstado estado="ACTIVO" etiqueta="Temporada completa" tamano="sm" />
                <h3 className="mt-4 font-display text-xl font-bold text-ocean">
                  Temporada Anual
                </h3>
                <p className="mt-2 text-sm text-slate-600">
                  Gestión operativa completa durante{" "}
                  <strong className="text-ocean">
                    {resumenPrecios.mesesAnual} meses
                  </strong>{" "}
                  contados exactamente desde la aprobación del pago.
                </p>

                <div className="mt-6">
                  <p className="font-mono text-3xl font-extrabold text-ocean">
                    {formatearUsd(resumenPrecios.precioAnualUsd)}
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold text-ocean-light">
                    Equivalente a {formatearUsd(resumenPrecios.mensualAnual)} / mes
                  </p>
                  {tasaBcv ? (
                    <p className="mt-1 font-mono text-xs text-slate-600">
                      Ref. BCV:{" "}
                      {formatearBs(resumenPrecios.precioAnualUsd * tasaBcv)}
                    </p>
                  ) : null}
                </div>

                <ul className="mt-6 space-y-2.5 text-sm text-slate-700">
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-[#15803d]"
                      aria-hidden="true"
                    />
                    <span>
                      Creación y publicación ilimitada de campeonatos en tu
                      circuito
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-[#15803d]"
                      aria-hidden="true"
                    />
                    <span>
                      Sorteo de series, cronogramas, jueces en playa y podio SSE
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-[#15803d]"
                      aria-hidden="true"
                    />
                    <span>Bitácora auditable de puntajes y cambios</span>
                  </li>
                </ul>
              </div>

              <div className="mt-8">
                <Link
                  href="/planes"
                  className="boton-tactil inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-ocean px-4 py-2.5 font-display text-sm font-bold text-white hover:bg-ocean-deep"
                >
                  Ver métodos de pago
                </Link>
              </div>
            </article>
          </ScrollReveal>

          {/* Temporada 3 Años */}
          <ScrollReveal indice={2}>
            <article className="relative flex h-full flex-col justify-between rounded-2xl border-2 border-sun-dark bg-ocean p-6 text-white shadow-xl">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-sun px-3 py-1 font-display text-xs font-bold text-ocean-deep">
                    <Award className="size-3.5" aria-hidden="true" />
                    <span>Ahorras {resumenPrecios.porcentajeAhorro}%</span>
                  </span>
                  <span className="font-mono text-xs font-semibold text-sun">
                    {resumenPrecios.meses3Anos} meses continuos
                  </span>
                </div>

                <h3 className="mt-4 font-display text-xl font-bold text-white">
                  Temporada 3 Años
                </h3>
                <p className="mt-2 text-sm text-foam-dark">
                  Cobertura multianual recomendada para federaciones nacionales y
                  ligas con ahorro de{" "}
                  <strong className="text-sun">
                    {formatearUsd(resumenPrecios.ahorroUsd)}
                  </strong>
                  .
                </p>

                <div className="mt-6">
                  <p className="font-mono text-3xl font-extrabold text-sun">
                    {formatearUsd(resumenPrecios.precio3AnosUsd)}
                  </p>
                  <p className="mt-1 font-mono text-xs font-semibold text-foam">
                    Equivalente a {formatearUsd(resumenPrecios.mensual3Anos)} / mes
                  </p>
                  {tasaBcv ? (
                    <p className="mt-1 font-mono text-xs text-foam-dark">
                      Ref. BCV:{" "}
                      {formatearBs(resumenPrecios.precio3AnosUsd * tasaBcv)}
                    </p>
                  ) : null}
                </div>

                <ul className="mt-6 space-y-2.5 text-sm text-foam">
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-sun"
                      aria-hidden="true"
                    />
                    <span>
                      Todos los módulos operativos de eventos, jueces y PDFs
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-sun"
                      aria-hidden="true"
                    />
                    <span>
                      Tarifa congelada por {resumenPrecios.meses3Anos} meses desde
                      tu aprobación
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2
                      className="mt-0.5 size-4 shrink-0 text-sun"
                      aria-hidden="true"
                    />
                    <span>
                      Soporte multi-playa y perfiles ilimitados de jueces
                    </span>
                  </li>
                </ul>
              </div>

              <div className="mt-8">
                <Link
                  href="/planes"
                  className="boton-tactil inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-sun px-4 py-2.5 font-display text-sm font-bold text-ocean-deep hover:bg-sun-dark"
                >
                  Activar Temporada 3 Años
                </Link>
              </div>
            </article>
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
}
