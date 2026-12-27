"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileDown,
  GitBranch,
  Globe,
  Medal,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Shuffle,
  Users,
} from "lucide-react";
import {
  asignarJuezHeatOrganizadorAction,
  asignarJuradosOrganizadorAction,
  cerrarYAvanzarHeatOrganizadorAction,
  consolidarPodioOrganizadorAction,
  generarCronogramaOrganizadorAction,
  generarSiguienteRondaOrganizadorAction,
  iniciarHeatOrganizadorAction,
  invalidarPdfsOrganizadorAction,
  publicarYActualizarEstadoEventoAction,
  reabrirHeatOrganizadorAction,
  sortearSeriesOrganizadorAction,
} from "@/app/(panel)/panel/organizador/eventos/[id]/actions";
import {
  SelectorJuradosEvento,
  type SeleccionJuradoItem,
} from "@/components/shared/SelectorJuradosEvento";
import type { JuradoSelectorDTO } from "@/lib/queries/jurados";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { DialogoModal } from "@/components/ui/DialogoModal";
import { useConfirmar } from "@/components/ui/ModalConfirmacion";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";
import { ESTILOS_LYCRA, formatearFechaCorta } from "./tipos";
import type { PodioCategoriaPublico } from "@/lib/queries/podio";
import type {
  getCronogramaEvento,
  getProgresionEvento,
  getSeriesEvento,
} from "@/lib/queries/progresion";

type CronogramaData = Awaited<ReturnType<typeof getCronogramaEvento>>;
type SeriesData = Awaited<ReturnType<typeof getSeriesEvento>>;
type ProgresionData = Awaited<ReturnType<typeof getProgresionEvento>>;

export interface OrganizadorEventoDTO {
  id: string;
  nombre: string;
  slug: string;
  estado: "BORRADOR" | "PROGRAMADO" | "EN_CURSO" | "FINALIZADO" | "CANCELADO";
  publico: boolean;
  fechaInicio: string;
  fechaFin: string;
  playaNombre: string | null;
  iframeLiveUrl: string | null;
  puedeOperar: boolean;
  fechas: Array<{ id: string; fecha: string; nombre: string | null }>;
  jueces: Array<{ id: string; nombre: string }>;
  juradosAsignadosEvento?: SeleccionJuradoItem[];
  categorias: Array<{
    eventoCategoriaId: string;
    categoriaId: string;
    codigo: string;
    nombre: string;
    estado: string;
    inscritos: Array<{
      inscripcionId: string;
      nombreCompleto: string;
      seed: number | null;
      dorsal: string | null;
      clubNombre: string | null;
    }>;
  }>;
  heats: Array<{
    id: string;
    eventoCategoriaId: string;
    categoriaCodigo: string;
    categoriaNombre: string;
    ronda: number;
    numero: number;
    nombre: string;
    fechaEventoId: string | null;
    horaInicio: string | null;
    horaFin: string | null;
    duracionMin: number | null;
    estado: "PROGRAMADO" | "EN_CURSO" | "FINALIZADO" | "CANCELADO";
    juezId: string | null;
    surfistas: Array<{
      heatSurfistaId: string;
      nombreCompleto: string;
      color: string;
      totalPuntaje: number | null;
      lugarFinal: number | null;
      avanzo: boolean;
    }>;
  }>;
  series: SeriesData;
  cronograma: CronogramaData;
  progresion: ProgresionData;
  podio: PodioCategoriaPublico[];
}

type PestanaOrg = "series" | "cronograma" | "heats" | "progresion" | "publicar";

/**
 * Consola de operación deportiva completa del Organizador:
 * Series, Cronograma por playa, Heats y Jueces, Cuadro de Progresión y Podio, Publicación y PDFs.
 */
export function OrganizadorEventoClient({
  evento,
  juradosDisponibles = [],
}: {
  evento: OrganizadorEventoDTO;
  juradosDisponibles?: JuradoSelectorDTO[];
}) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();

  const [pestana, setPestana] = React.useState<PestanaOrg>("series");
  const [procesando, setProcesando] = React.useState(false);

  // Sorteo de series
  const [ecSorteoId, setEcSorteoId] = React.useState(
    evento.categorias[0]?.eventoCategoriaId ?? ""
  );
  const [criterio, setCriterio] = React.useState<
    "SEED" | "ALEATORIO" | "MANUAL"
  >("SEED");
  const [separarClubes, setSepararClubes] = React.useState(true);

  const categoriaSorteoActual = React.useMemo(
    () =>
      evento.categorias.find((c) => c.eventoCategoriaId === ecSorteoId) ??
      null,
    [evento.categorias, ecSorteoId]
  );

  const [ordenesManuales, setOrdenesManuales] = React.useState<
    Record<string, string[]>
  >({});
  const ordenManualIds = React.useMemo(
    () =>
      ordenesManuales[ecSorteoId] ??
      categoriaSorteoActual?.inscritos.map((i) => i.inscripcionId) ??
      [],
    [ordenesManuales, ecSorteoId, categoriaSorteoActual]
  );

  // Cronograma
  const [fechaCronoId, setFechaCronoId] = React.useState(
    evento.fechas[0]?.id ?? ""
  );
  const [horaInicio, setHoraInicio] = React.useState("08:00");
  const [descansoMin, setDescansoMin] = React.useState("5");
  const [heatsSeleccionados, setHeatsSeleccionados] = React.useState<string[]>(
    () =>
      evento.heats
        .filter((h) => h.estado !== "CANCELADO")
        .map((h) => h.id)
  );

  // Reabrir heat modal
  const [modalReabrir, setModalReabrir] = React.useState<{
    heatId: string;
    nombre: string;
  } | null>(null);
  const [motivoReabrir, setMotivoReabrir] = React.useState("");

  // Publicación y panel de jurados
  const [pubPublico, setPubPublico] = React.useState(evento.publico);
  const [pubEstado, setPubEstado] = React.useState(evento.estado);
  const [pubIframe, setPubIframe] = React.useState(evento.iframeLiveUrl ?? "");
  const [juradosEvento, setJuradosEvento] = React.useState<SeleccionJuradoItem[]>(
    evento.juradosAsignadosEvento ?? []
  );

  const moverManual = (idx: number, dir: -1 | 1) => {
    const destino = idx + dir;
    if (destino < 0 || destino >= ordenManualIds.length) return;
    const copia = [...ordenManualIds];
    [copia[idx], copia[destino]] = [copia[destino], copia[idx]];
    setOrdenesManuales((prev) => ({ ...prev, [ecSorteoId]: copia }));
  };

  const manejarSortear = async () => {
    if (!ecSorteoId) return;
    const ok = await confirmar({
      titulo: "Sortear series de Primera Ronda",
      mensaje: `Se generarán las series y heats iniciales para "${
        categoriaSorteoActual?.nombre ?? ""
      }" con criterio ${criterio}.`,
      textoConfirmar: "Generar series",
      variante: "primario",
    });
    if (!ok) return;

    setProcesando(true);
    try {
      const res = await sortearSeriesOrganizadorAction({
        eventoCategoriaId: ecSorteoId,
        criterio,
        ordenManualIds: criterio === "MANUAL" ? ordenManualIds : undefined,
        separarClubes,
      });
      if (!res.ok) toast.error(res.error);
      else {
        toast.exito(res.mensaje ?? "Series sorteadas.");
        router.refresh();
      }
    } finally {
      setProcesando(false);
    }
  };

  const manejarGenerarCronograma = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fechaCronoId) {
      toast.error("Crea al menos una fecha oficial en el detalle del evento.");
      return;
    }
    setProcesando(true);
    try {
      const res = await generarCronogramaOrganizadorAction({
        eventoId: evento.id,
        fechaEventoId: fechaCronoId,
        heatIds: heatsSeleccionados,
        horaInicio,
        descansoEntreHeatsMin: Number(descansoMin) || 5,
      });
      if (!res.ok) toast.error(res.error);
      else {
        toast.exito(res.mensaje ?? "Cronograma actualizado.");
        router.refresh();
      }
    } finally {
      setProcesando(false);
    }
  };

  const manejarCerrarYAvanzar = async (heatId: string, nombre: string) => {
    const ok = await confirmar({
      titulo: "Cerrar heat y avanzar progresión",
      mensaje: `¿Cerrar "${nombre}"? Se consolidarán los totales, los clasificados avanzarán automáticamente a la siguiente ronda (o se consolidará el podio si es Final) y se purgarán los PDFs cacheados.`,
      textoConfirmar: "Cerrar y avanzar",
      variante: "aviso",
    });
    if (!ok) return;

    setProcesando(true);
    try {
      const res = await cerrarYAvanzarHeatOrganizadorAction(heatId);
      if (!res.ok) toast.error(res.error);
      else {
        toast.exito(res.mensaje ?? "Heat cerrado.");
        router.refresh();
      }
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabecera */}
      <div className="flex flex-col gap-4 rounded-2xl border border-ocean-light bg-ocean p-5 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/panel/organizador"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sun hover:underline"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Volver a mis eventos
          </Link>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <h1 className="font-display text-2xl font-bold">{evento.nombre}</h1>
            <BadgeEstado estado={evento.estado} />
          </div>
          <p className="text-xs text-foam-dark">
            {formatearFechaCorta(evento.fechaInicio)} —{" "}
            {formatearFechaCorta(evento.fechaFin)}
            {evento.playaNombre ? ` · ${evento.playaNombre}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!evento.puedeOperar || procesando}
            onClick={async () => {
              const res = await invalidarPdfsOrganizadorAction(evento.id);
              if (!res.ok) toast.error(res.error);
              else toast.exito(res.mensaje ?? "PDFs invalidados.");
            }}
            className="boton-tactil inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-foam-dark/35 bg-ocean-light/50 px-3.5 py-2 text-xs font-bold text-white hover:bg-ocean-light disabled:opacity-50"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            <span>Invalidar PDFs</span>
          </button>

          <Link
            href={`/${evento.slug}`}
            className="boton-tactil inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-sun/45 bg-ocean-deep/70 px-3.5 py-2 text-xs font-bold text-sun hover:bg-ocean-deep"
          >
            <Radio className="size-3.5" aria-hidden="true" />
            <span>Monitor /{evento.slug}</span>
          </Link>

          <Link
            href={`/jurado/${evento.slug}`}
            className="boton-tactil inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-foam-dark/35 bg-ocean-light/50 px-3.5 py-2 text-xs font-bold text-white hover:bg-ocean-light"
          >
            <ShieldCheck className="size-3.5 text-sun" aria-hidden="true" />
            <span>Portal Jurados</span>
          </Link>

          {evento.publico ? (
            <Link
              href={`/eventos/${evento.slug}`}
              className="boton-tactil inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sun px-3.5 py-2 text-xs font-bold text-ocean-deep"
            >
              <span>Ver público</span>
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>

      {/* Pestañas de operación */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-foam-dark bg-white p-2 sm:grid-cols-5">
        {(
          [
            { id: "series", etiqueta: "1. Series", icono: <Users className="size-4" /> },
            { id: "cronograma", etiqueta: "2. Cronograma", icono: <CalendarClock className="size-4" /> },
            { id: "heats", etiqueta: "3. Heats y Jueces", icono: <Activity className="size-4" /> },
            { id: "progresion", etiqueta: "4. Progresión / Podio", icono: <GitBranch className="size-4" /> },
            { id: "publicar", etiqueta: "5. Publicar y PDFs", icono: <Globe className="size-4" /> },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setPestana(t.id)}
            className={cn(
              "boton-tactil flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold",
              pestana === t.id
                ? "bg-ocean text-sun"
                : "text-ocean hover:bg-foam"
            )}
          >
            <span aria-hidden="true">{t.icono}</span>
            <span className="truncate">{t.etiqueta}</span>
          </button>
        ))}
      </div>

      {/* PESTAÑA 1: SERIES */}
      {pestana === "series" ? (
        <div className="space-y-6">
          <section className="rounded-2xl border border-foam-dark bg-white p-5 space-y-4">
            <h2 className="font-display text-lg font-bold text-ocean">
              Sorteo de series iniciales (Ronda 1)
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-bold text-ocean">
                  Categoría del campeonato
                </label>
                <select
                  value={ecSorteoId}
                  onChange={(e) => setEcSorteoId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                >
                  {evento.categorias.map((c) => (
                    <option key={c.eventoCategoriaId} value={c.eventoCategoriaId}>
                      {c.nombre} ({c.inscritos.length} inscritos)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-ocean">
                  Criterio de sembrado
                </label>
                <select
                  value={criterio}
                  onChange={(e) =>
                    setCriterio(e.target.value as typeof criterio)
                  }
                  className="mt-1 w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                >
                  <option value="SEED">Por Seed / Ranking (Serpentine)</option>
                  <option value="ALEATORIO">Aleatorio (Fisher-Yates)</option>
                  <option value="MANUAL">Orden Manual</option>
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="button"
                  disabled={!evento.puedeOperar || procesando || !ecSorteoId}
                  onClick={() => void manejarSortear()}
                  className="boton-tactil inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-sun px-4 py-2 text-sm font-bold text-ocean-deep hover:bg-sun-dark disabled:opacity-50"
                >
                  <Shuffle className="size-4" aria-hidden="true" />
                  <span>Sortear series</span>
                </button>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-ocean">
              <input
                type="checkbox"
                checked={separarClubes}
                onChange={(e) => setSepararClubes(e.target.checked)}
              />
              <span>
                Minimizar colisiones entre surfistas del mismo club en Ronda 1
              </span>
            </label>

            {criterio === "MANUAL" && categoriaSorteoActual ? (
              <div className="rounded-xl border border-foam-dark bg-foam/40 p-3 space-y-2">
                <p className="text-xs font-bold text-ocean">
                  Orden manual de inscritos (usa las flechas para ubicar):
                </p>
                {ordenManualIds.map((id, idx) => {
                  const insc = categoriaSorteoActual.inscritos.find(
                    (i) => i.inscripcionId === id
                  );
                  if (!insc) return null;
                  return (
                    <div
                      key={id}
                      className="flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-ocean">
                        #{idx + 1} · {insc.nombreCompleto} (
                        {insc.clubNombre || "Indep."})
                      </span>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => moverManual(idx, -1)}
                          className="rounded border border-foam-dark p-1 hover:bg-foam"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moverManual(idx, 1)}
                          className="rounded border border-foam-dark p-1 hover:bg-foam"
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : null}
          </section>

          {/* Series generadas */}
          {evento.series.map((cat) => (
            <section
              key={cat.eventoCategoriaId}
              className="rounded-2xl border border-foam-dark bg-white p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-ocean">
                  Series — {cat.categoriaNombre}
                </h3>
                <a
                  href={`/api/eventos/${evento.id}/pdfs/series?categoria=${encodeURIComponent(
                    cat.categoriaCodigo
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-foam-dark px-3 py-1.5 text-xs font-bold text-ocean hover:bg-foam"
                >
                  <FileDown className="size-3.5" aria-hidden="true" />
                  <span>PDF Series</span>
                </a>
              </div>

              {cat.series.length === 0 ? (
                <p className="text-xs text-slate-600">
                  Sin series sorteadas todavía.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {cat.series.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl border border-foam-dark bg-foam/40 p-3.5"
                    >
                      <p className="font-display text-sm font-bold text-ocean">
                        {s.nombre}
                      </p>
                      <ul className="mt-2 space-y-1">
                        {s.participantes.map((p) => (
                          <li
                            key={p.inscripcionId}
                            className="flex justify-between rounded bg-white px-2.5 py-1.5 text-xs"
                          >
                            <span className="font-semibold text-ocean">
                              {p.posicion}. {p.nombreListado}
                            </span>
                            <span className="font-mono text-slate-500">
                              {p.clubAbreviatura || "IND"}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      ) : null}

      {/* PESTAÑA 2: CRONOGRAMA */}
      {pestana === "cronograma" ? (
        <div className="space-y-6">
          <form
            onSubmit={manejarGenerarCronograma}
            className="rounded-2xl border border-foam-dark bg-white p-5 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-ocean">
              Programación automática por jornada
            </h2>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-bold text-ocean">
                  Fecha oficial
                </label>
                <select
                  value={fechaCronoId}
                  onChange={(e) => setFechaCronoId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
                >
                  {evento.fechas.map((f) => (
                    <option key={f.id} value={f.id}>
                      {formatearFechaCorta(f.fecha)}
                      {f.nombre ? ` (${f.nombre})` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-ocean">
                  Hora inicial (24h)
                </label>
                <input
                  type="time"
                  value={horaInicio}
                  onChange={(e) => setHoraInicio(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-foam-dark px-3 py-2 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-ocean">
                  Pausa entre heats (min)
                </label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={descansoMin}
                  onChange={(e) => setDescansoMin(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-foam-dark px-3 py-2 font-mono text-sm"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={!evento.puedeOperar || procesando}
                  className="boton-tactil min-h-[42px] w-full rounded-xl bg-ocean px-4 py-2 text-xs font-bold text-white hover:bg-ocean-deep disabled:opacity-50"
                >
                  Asignar horarios ({heatsSeleccionados.length})
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-ocean">
                Heats a incluir en esta jornada:
              </p>
              <div className="flex flex-wrap gap-2">
                {evento.heats.map((h) => {
                  const marcado = heatsSeleccionados.includes(h.id);
                  return (
                    <label
                      key={h.id}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs",
                        marcado
                          ? "border-ocean bg-foam font-bold text-ocean"
                          : "border-foam-dark bg-white text-slate-600"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={marcado}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setHeatsSeleccionados((prev) => [...prev, h.id]);
                          } else {
                            setHeatsSeleccionados((prev) =>
                              prev.filter((id) => id !== h.id)
                            );
                          }
                        }}
                      />
                      <span>
                        {h.nombre} ({h.categoriaCodigo})
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </form>

          {/* Vista del cronograma */}
          {evento.cronograma.fechas.map((f) => (
            <section
              key={f.id}
              className="rounded-2xl border border-foam-dark bg-white p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-ocean">
                  {formatearFechaCorta(f.fecha)}
                  {f.nombre ? ` — ${f.nombre}` : ""}
                </h3>
                <a
                  href={`/api/eventos/${evento.id}/pdfs/cronograma?fecha=${encodeURIComponent(
                    f.fecha
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-foam-dark px-3 py-1.5 text-xs font-bold text-ocean hover:bg-foam"
                >
                  <FileDown className="size-3.5" /> PDF Cronograma
                </a>
              </div>

              {f.heats.length === 0 ? (
                <p className="text-xs text-slate-600">
                  No hay heats asignados a esta fecha.
                </p>
              ) : (
                <div className="space-y-2">
                  {f.heats.map((h) => (
                    <div
                      key={h.heatId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-foam-dark bg-foam/35 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-ocean">
                          {h.horaInicio || "—"} – {h.horaFin || "—"}
                        </span>{" "}
                        · <span className="font-bold">{h.nombre}</span> (
                        {h.categoriaNombre})
                      </div>
                      <BadgeEstado estado={h.estado} tamano="sm" />
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      ) : null}

      {/* PESTAÑA 3: HEATS Y JUECES */}
      {pestana === "heats" ? (
        <div className="space-y-4">
          <div className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4">
            <SelectorJuradosEvento
              juradosIniciales={juradosDisponibles}
              seleccionados={juradosEvento}
              slugEvento={evento.slug}
              deshabilitado={!evento.puedeOperar}
              alCambiar={setJuradosEvento}
            />
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!evento.puedeOperar || procesando}
                onClick={async () => {
                  setProcesando(true);
                  try {
                    const res = await asignarJuradosOrganizadorAction({
                      eventoId: evento.id,
                      asignaciones: juradosEvento,
                    });
                    if (!res.ok) toast.error(res.error);
                    else {
                      toast.exito(res.mensaje ?? "Panel de jurados actualizado.");
                      router.refresh();
                    }
                  } finally {
                    setProcesando(false);
                  }
                }}
                className="boton-tactil inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-ocean px-4 py-2 text-xs font-bold text-white hover:bg-ocean-deep disabled:opacity-50"
              >
                <Save className="size-3.5" aria-hidden="true" />
                <span>Guardar jurados habilitados en este evento</span>
              </button>
            </div>
          </div>

          {evento.heats.length === 0 ? (
            <div className="rounded-2xl border border-foam-dark bg-white p-8 text-center text-sm text-slate-600">
              No hay heats generados todavía. Sortea las series primero en la
              pestaña 1.
            </div>
          ) : (
            evento.heats.map((h) => (
              <div
                key={h.id}
                className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4"
              >
                <div className="flex flex-col gap-3 border-b border-foam-dark pb-3 lg:flex-row lg:items-center lg:justify-between">
                  <div>
                    <span className="text-xs font-bold text-ocean-light uppercase">
                      {h.categoriaNombre} · Ronda {h.ronda} · Heat {h.numero}
                    </span>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-lg font-bold text-ocean">
                        {h.nombre}
                      </h3>
                      <BadgeEstado estado={h.estado} tamano="sm" />
                      {h.horaInicio ? (
                        <span className="font-mono text-xs text-slate-600">
                          {h.horaInicio}–{h.horaFin}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Asignar juez a ${h.nombre}`}
                      disabled={!evento.puedeOperar}
                      value={h.juezId ?? ""}
                      onChange={async (e) => {
                        const res = await asignarJuezHeatOrganizadorAction({
                          heatId: h.id,
                          juezId: e.target.value || null,
                        });
                        if (!res.ok) toast.error(res.error);
                        else {
                          toast.exito(res.mensaje ?? "Juez asignado.");
                          router.refresh();
                        }
                      }}
                      className="rounded-lg border border-foam-dark bg-white px-2.5 py-1.5 text-xs text-ocean"
                    >
                      <option value="">Sin juez asignado</option>
                      {evento.jueces.map((j) => (
                        <option key={j.id} value={j.id}>
                          Juez: {j.nombre}
                        </option>
                      ))}
                    </select>

                    {h.estado === "PROGRAMADO" ? (
                      <button
                        type="button"
                        disabled={!evento.puedeOperar || procesando}
                        onClick={async () => {
                          const res = await iniciarHeatOrganizadorAction(h.id);
                          if (!res.ok) toast.error(res.error);
                          else {
                            toast.exito(res.mensaje ?? "Heat iniciado.");
                            router.refresh();
                          }
                        }}
                        className="boton-tactil inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-coral px-3 py-1.5 text-xs font-bold text-white"
                      >
                        <Play className="size-3.5" aria-hidden="true" />
                        <span>Iniciar en vivo</span>
                      </button>
                    ) : null}

                    {h.estado === "EN_CURSO" || h.estado === "PROGRAMADO" ? (
                      <button
                        type="button"
                        disabled={!evento.puedeOperar || procesando}
                        onClick={() => void manejarCerrarYAvanzar(h.id, h.nombre)}
                        className="boton-tactil inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#15803d] px-3 py-1.5 text-xs font-bold text-white"
                      >
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        <span>Cerrar y avanzar</span>
                      </button>
                    ) : null}

                    {h.estado === "FINALIZADO" ? (
                      <button
                        type="button"
                        disabled={!evento.puedeOperar || procesando}
                        onClick={() => {
                          setMotivoReabrir("");
                          setModalReabrir({ heatId: h.id, nombre: h.nombre });
                        }}
                        className="boton-tactil inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-sun-dark bg-sand-light px-3 py-1.5 text-xs font-bold text-ocean"
                      >
                        <RotateCcw className="size-3.5" aria-hidden="true" />
                        <span>Reabrir</span>
                      </button>
                    ) : null}

                    <Link
                      href={`/panel/juez/heats/${h.id}`}
                      className="boton-tactil inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-ocean px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <span>Mesa juez</span>
                      <ExternalLink className="size-3" />
                    </Link>

                    <a
                      href={`/api/eventos/${evento.id}/pdfs/puntajes?categoria=${encodeURIComponent(
                        h.categoriaCodigo
                      )}&heat=${h.numero}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-foam-dark px-2.5 py-1.5 text-xs font-bold text-ocean hover:bg-foam"
                    >
                      <FileDown className="size-3.5" /> PDF
                    </a>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {h.surfistas.map((s) => {
                    const lycra = ESTILOS_LYCRA[s.color] ?? ESTILOS_LYCRA.ROJO;
                    return (
                      <div
                        key={s.heatSurfistaId}
                        className={cn(
                          "flex items-center justify-between rounded-xl border p-2.5 text-xs",
                          s.avanzo
                            ? "border-[#86efac] bg-[#dcfce7]/50"
                            : "border-foam-dark bg-foam/35"
                        )}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={cn(
                              "size-3 shrink-0 rounded-full border",
                              lycra.claseFondo
                            )}
                          />
                          <span className="truncate font-semibold text-ocean">
                            {s.nombreCompleto}
                          </span>
                        </div>
                        <span className="font-mono font-bold text-ocean">
                          {s.totalPuntaje?.toFixed(2) ?? "—"}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      ) : null}

      {/* PESTAÑA 4: PROGRESIÓN Y PODIO */}
      {pestana === "progresion" ? (
        <div className="space-y-6">
          {evento.progresion.map((cat) => {
            const podioCat = evento.podio.find(
              (p) => p.eventoCategoriaId === cat.eventoCategoriaId
            );
            return (
              <section
                key={cat.eventoCategoriaId}
                className="rounded-2xl border border-foam-dark bg-white p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-ocean">
                    Progresión y Podio — {cat.categoriaNombre}
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!evento.puedeOperar || procesando}
                      onClick={async () => {
                        const res = await generarSiguienteRondaOrganizadorAction({
                          eventoCategoriaId: cat.eventoCategoriaId,
                          rondaActual: cat.totalRondas,
                        });
                        if (!res.ok) toast.error(res.error);
                        else {
                          toast.exito(res.mensaje ?? "Ronda proyectada.");
                          router.refresh();
                        }
                      }}
                      className="rounded-lg border border-foam-dark bg-foam/50 px-3 py-1.5 text-xs font-bold text-ocean hover:bg-foam"
                    >
                      Proyectar siguiente ronda
                    </button>

                    <button
                      type="button"
                      disabled={!evento.puedeOperar || procesando}
                      onClick={async () => {
                        const res = await consolidarPodioOrganizadorAction(
                          cat.eventoCategoriaId
                        );
                        if (!res.ok) toast.error(res.error);
                        else {
                          toast.exito(res.mensaje ?? "Podio consolidado.");
                          router.refresh();
                        }
                      }}
                      className="rounded-lg bg-sun px-3 py-1.5 text-xs font-bold text-ocean-deep hover:bg-sun-dark"
                    >
                      Consolidar podio oficial
                    </button>

                    <a
                      href={`/api/eventos/${evento.id}/pdfs/progresion?categoria=${encodeURIComponent(
                        cat.categoriaCodigo
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-foam-dark px-3 py-1.5 text-xs font-bold text-ocean"
                    >
                      <FileDown className="size-3.5" /> PDF Cuadro
                    </a>
                  </div>
                </div>

                {/* Cuadro */}
                <div className="flex gap-4 overflow-x-auto pb-2">
                  {cat.rondas.map((r) => (
                    <div
                      key={r.ronda}
                      className="min-w-[240px] flex-1 space-y-2 rounded-xl border border-foam-dark bg-foam/40 p-3"
                    >
                      <p className="text-xs font-bold text-ocean-light uppercase">
                        {r.nombreRonda}
                      </p>
                      {r.nodos.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-lg border border-foam-dark bg-white p-2.5 text-xs space-y-1"
                        >
                          <div className="flex justify-between font-bold text-ocean">
                            <span>{n.heatNombre}</span>
                            <BadgeEstado estado={n.heatEstado} tamano="sm" />
                          </div>
                          {n.participantes.map((p) => (
                            <div
                              key={p.inscripcionId}
                              className="flex justify-between text-slate-700"
                            >
                              <span>{p.nombreCompleto}</span>
                              <span className="font-mono font-bold">
                                {p.totalPuntaje?.toFixed(2) ?? "—"}
                              </span>
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>

                {/* Podio actual */}
                {podioCat && podioCat.lugares.length > 0 ? (
                  <div className="grid grid-cols-1 gap-3 border-t border-foam-dark pt-3 sm:grid-cols-3">
                    {podioCat.lugares.map((l) => (
                      <div
                        key={l.inscripcionId}
                        className="flex items-center justify-between rounded-xl border border-sun/60 bg-sand-light p-3 text-xs"
                      >
                        <div>
                          <span className="font-bold text-ocean">
                            <Medal className="mr-1 inline size-3.5 text-sun-dark" />
                            {l.lugar}.º {l.nombreCompleto}
                          </span>
                          <p className="text-slate-600">
                            {l.clubNombre || "Independiente"}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-bold text-ocean">
                          {l.puntajeTotal?.toFixed(2) ?? "0.00"}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      ) : null}

      {/* PESTAÑA 5: PUBLICACIÓN Y PDFS */}
      {pestana === "publicar" ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setProcesando(true);
            try {
              const res = await publicarYActualizarEstadoEventoAction({
                eventoId: evento.id,
                publico: pubPublico,
                estado: pubEstado,
                iframeLiveUrl: pubIframe.trim() || null,
              });
              if (!res.ok) toast.error(res.error);
              else {
                toast.exito(res.mensaje ?? "Publicación actualizada.");
                router.refresh();
              }
            } finally {
              setProcesando(false);
            }
          }}
          className="rounded-2xl border border-foam-dark bg-white p-5 space-y-4"
        >
          <h2 className="font-display text-lg font-bold text-ocean">
            Publicación en el portal público y transmisión en vivo
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-ocean">
                Estado oficial del campeonato
              </label>
              <select
                value={pubEstado}
                onChange={(e) =>
                  setPubEstado(e.target.value as typeof pubEstado)
                }
                className="mt-1 w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              >
                <option value="BORRADOR">BORRADOR</option>
                <option value="PROGRAMADO">PROGRAMADO</option>
                <option value="EN_CURSO">EN_CURSO (En vivo)</option>
                <option value="FINALIZADO">FINALIZADO</option>
                <option value="CANCELADO">CANCELADO</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-ocean">
                URL Embed Live (YouTube / Vimeo)
              </label>
              <input
                type="url"
                value={pubIframe}
                onChange={(e) => setPubIframe(e.target.value)}
                placeholder="https://www.youtube.com/embed/..."
                className="mt-1 w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-foam-dark bg-foam/45 p-4 text-sm font-bold text-ocean">
            <input
              type="checkbox"
              checked={pubPublico}
              onChange={(e) => setPubPublico(e.target.checked)}
              className="size-4"
            />
            <span>
              Publicar campeonato en Puerto Surf (visible en listado público,
              podio SSE y descarga de PDFs)
            </span>
          </label>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={!evento.puedeOperar || procesando}
              className="boton-tactil min-h-[44px] rounded-xl bg-ocean px-5 py-2 text-sm font-bold text-white hover:bg-ocean-deep disabled:opacity-50"
            >
              {procesando ? "Aplicando..." : "Guardar publicación"}
            </button>
          </div>
        </form>
      ) : null}

      {/* Modal reabrir heat */}
      <DialogoModal
        abierto={Boolean(modalReabrir)}
        alCerrar={() => setModalReabrir(null)}
        titulo={
          modalReabrir
            ? `Reabrir heat: ${modalReabrir.nombre}`
            : "Reabrir heat"
        }
        descripcion="La reapertura quedará registrada en la bitácora de auditoría."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!modalReabrir) return;
            setProcesando(true);
            try {
              const res = await reabrirHeatOrganizadorAction(
                modalReabrir.heatId,
                motivoReabrir
              );
              if (!res.ok) toast.error(res.error);
              else {
                toast.exito(res.mensaje ?? "Heat reabierto.");
                setModalReabrir(null);
                router.refresh();
              }
            } finally {
              setProcesando(false);
            }
          }}
          className="space-y-4"
        >
          <textarea
            rows={3}
            required
            minLength={4}
            placeholder="Motivo de reapertura (ej. Corrección de ola 4 reportada por juez principal)"
            value={motivoReabrir}
            onChange={(e) => setMotivoReabrir(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalReabrir(null)}
              className="rounded-xl border border-foam-dark px-4 py-2 text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={procesando}
              className="rounded-xl bg-sun px-4 py-2 text-sm font-bold text-ocean-deep"
            >
              Confirmar reapertura
            </button>
          </div>
        </form>
      </DialogoModal>
    </div>
  );
}
