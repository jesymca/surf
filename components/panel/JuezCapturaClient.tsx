"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Calculator,
  CheckCircle2,
  Flag,
  Lock,
  Minus,
  Play,
  Plus,
  Save,
  Star,
  Trash2,
} from "lucide-react";
import {
  cerrarHeatJuezAction,
  eliminarOlaJuezAction,
  guardarOlaJuezAction,
  iniciarHeatJuezAction,
  recalcularTopNJuezAction,
} from "@/app/(panel)/panel/juez/heats/[heatId]/actions";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { useConfirmar } from "@/components/ui/ModalConfirmacion";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";
import { ESTILOS_LYCRA } from "./tipos";

export interface HeatJuezDTO {
  id: string;
  nombre: string;
  ronda: number;
  numero: number;
  estado: "PROGRAMADO" | "EN_CURSO" | "FINALIZADO" | "CANCELADO";
  duracionMin: number;
  horaInicio: string | null;
  horaFin: string | null;
  eventoId: string;
  eventoNombre: string;
  categoriaNombre: string;
  disciplinaCodigo: string;
  mejoresOlas: number;
  avanzanPorHeat: number;
  escalaMaxima: number;
  bloqueadoParaUsuario: boolean;
  conflictoPropioParticipante?: boolean;
  surfistas: Array<{
    heatSurfistaId: string;
    inscripcionId: string;
    nombreCompleto: string;
    dorsal: string | null;
    clubAbreviatura: string | null;
    color: "ROJO" | "AZUL" | "VERDE" | "AMARILLO" | "BLANCO" | "NEGRO";
    posicionSalida: number;
    lugarFinal: number | null;
    totalPuntaje: number | null;
    avanzo: boolean;
    olas: Array<{
      id: string;
      numero: number;
      puntaje: number;
      prioridad: boolean;
      interferencia: boolean;
      contabiliza: boolean;
      comentario: string | null;
    }>;
  }>;
}

const PRESETS_PUNTAJE = [2.0, 4.0, 5.0, 6.0, 7.0, 8.0, 9.0];

/**
 * Interfaz móvil en playa para jueces de surf:
 * - Botones táctiles ≥ 48px para operación con una mano
 * - Colores oficiales de lycra
 * - Stepper 0.25 y entrada directa 0.00–10.00
 * - Prioridad, interferencia, recálculo top-N y cierre con `useConfirmar()`
 */
export function JuezCapturaClient({ heat }: { heat: HeatJuezDTO }) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();

  const [surfistaActivoId, setSurfistaActivoId] = React.useState(
    heat.surfistas[0]?.heatSurfistaId ?? ""
  );

  const surfistaActivo = React.useMemo(
    () =>
      heat.surfistas.find((s) => s.heatSurfistaId === surfistaActivoId) ??
      heat.surfistas[0] ??
      null,
    [heat.surfistas, surfistaActivoId]
  );

  const siguienteNumeroSugerido = React.useMemo(() => {
    if (!surfistaActivo) return 1;
    return (
      surfistaActivo.olas.reduce((m, o) => Math.max(m, o.numero), 0) + 1
    );
  }, [surfistaActivo]);

  const [olaEditandoId, setOlaEditandoId] = React.useState<string | undefined>(
    undefined
  );
  const [numeroOla, setNumeroOla] = React.useState(siguienteNumeroSugerido);
  const [puntajeTexto, setPuntajeTexto] = React.useState("5.00");
  const [prioridad, setPrioridad] = React.useState(false);
  const [interferencia, setInterferencia] = React.useState(false);
  const [comentario, setComentario] = React.useState("");
  const [procesando, setProcesando] = React.useState(false);

  const seleccionarSurfista = (heatSurfistaId: string) => {
    setSurfistaActivoId(heatSurfistaId);
    const encontrado = heat.surfistas.find(
      (s) => s.heatSurfistaId === heatSurfistaId
    );
    const nextNum =
      (encontrado?.olas.reduce((m, o) => Math.max(m, o.numero), 0) ?? 0) + 1;
    setOlaEditandoId(undefined);
    setNumeroOla(nextNum);
    setPuntajeTexto("5.00");
    setPrioridad(false);
    setInterferencia(false);
    setComentario("");
  };

  const cargarOlaEnEditor = (
    heatSurfistaId: string,
    ola: HeatJuezDTO["surfistas"][number]["olas"][number]
  ) => {
    setSurfistaActivoId(heatSurfistaId);
    setOlaEditandoId(ola.id);
    setNumeroOla(ola.numero);
    setPuntajeTexto(ola.puntaje.toFixed(2));
    setPrioridad(ola.prioridad);
    setInterferencia(ola.interferencia);
    setComentario(ola.comentario ?? "");
  };

  const ajustarPuntaje = (delta: number) => {
    const actual = Number.parseFloat(puntajeTexto.replace(",", ".")) || 0;
    const siguiente = Math.min(
      heat.escalaMaxima,
      Math.max(0, Math.round((actual + delta) * 100) / 100)
    );
    setPuntajeTexto(siguiente.toFixed(2));
  };

  const manejarGuardarOla = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!surfistaActivo || heat.bloqueadoParaUsuario) return;

    const puntajeNum = Number.parseFloat(puntajeTexto.replace(",", "."));
    if (
      !Number.isFinite(puntajeNum) ||
      puntajeNum < 0 ||
      puntajeNum > heat.escalaMaxima
    ) {
      toast.error(
        `Ingresa un puntaje válido entre 0.00 y ${heat.escalaMaxima.toFixed(2)}.`
      );
      return;
    }

    setProcesando(true);
    try {
      const res = await guardarOlaJuezAction({
        heatId: heat.id,
        olaId: olaEditandoId,
        heatSurfistaId: surfistaActivo.heatSurfistaId,
        numero: numeroOla,
        puntaje: Math.round(puntajeNum * 100) / 100,
        prioridad,
        interferencia,
        comentario: comentario.trim() || null,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Ola guardada.");
      setOlaEditandoId(undefined);
      setNumeroOla(numeroOla + 1);
      setPrioridad(false);
      setInterferencia(false);
      setComentario("");
      router.refresh();
    } finally {
      setProcesando(false);
    }
  };

  const manejarEliminarOla = async (olaId: string, num: number) => {
    if (heat.bloqueadoParaUsuario) return;
    const ok = await confirmar({
      titulo: `Eliminar Ola ${num}`,
      mensaje:
        "Se eliminará la ola registrada y se recalcularán inmediatamente las mejores olas y el total del heat.",
      textoConfirmar: "Eliminar ola",
      variante: "peligro",
    });
    if (!ok) return;

    setProcesando(true);
    try {
      const res = await eliminarOlaJuezAction(heat.id, olaId);
      if (!res.ok) toast.error(res.error);
      else {
        toast.exito(res.mensaje ?? "Ola eliminada.");
        setOlaEditandoId(undefined);
        router.refresh();
      }
    } finally {
      setProcesando(false);
    }
  };

  const manejarRecalcular = async () => {
    setProcesando(true);
    try {
      const res = await recalcularTopNJuezAction(heat.id);
      if (!res.ok) toast.error(res.error);
      else {
        toast.exito(res.mensaje ?? "Top-N recalculado.");
        router.refresh();
      }
    } finally {
      setProcesando(false);
    }
  };

  const manejarCerrarHeat = async () => {
    const ok = await confirmar({
      titulo: "Cerrar heat y avanzar progresión",
      mensaje: `¿Cerrar "${heat.nombre}"? Se fijará la clasificación final, avanzarán los mejores ${heat.avanzanPorHeat} surfistas y no podrás modificarlo como juez sin reapertura del organizador.`,
      textoConfirmar: "Sí, cerrar heat",
      textoCancelar: "Seguir puntuando",
      variante: "aviso",
    });
    if (!ok) return;

    setProcesando(true);
    try {
      const res = await cerrarHeatJuezAction(heat.id);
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
    <div className="space-y-5 pb-24">
      {/* Cabecera sticky móvil */}
      <div className="rounded-2xl border border-ocean-light bg-ocean p-4 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/panel/juez"
            className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-semibold text-sun hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Mis heats</span>
          </Link>

          <div className="flex items-center gap-2">
            <BadgeEstado estado={heat.estado} />
            <span className="rounded-lg bg-white/10 px-2.5 py-1 font-mono text-xs">
              Top {heat.mejoresOlas} · Escala {heat.escalaMaxima.toFixed(1)}
            </span>
          </div>
        </div>

        <h1 className="mt-2 font-display text-xl font-bold sm:text-2xl">
          {heat.nombre}
        </h1>
        <p className="text-xs text-foam-dark">
          {heat.eventoNombre} · {heat.categoriaNombre} ({heat.disciplinaCodigo})
          {heat.horaInicio ? ` · ${heat.horaInicio}–${heat.horaFin}` : ""}
        </p>

        {heat.estado === "PROGRAMADO" && !heat.bloqueadoParaUsuario ? (
          <button
            type="button"
            disabled={procesando}
            onClick={async () => {
              setProcesando(true);
              try {
                const res = await iniciarHeatJuezAction(heat.id);
                if (!res.ok) toast.error(res.error);
                else {
                  toast.exito(res.mensaje ?? "Heat en vivo.");
                  router.refresh();
                }
              } finally {
                setProcesando(false);
              }
            }}
            className="boton-tactil mt-3 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-coral px-4 py-2 text-sm font-bold text-white sm:w-auto"
          >
            <Play className="size-4" aria-hidden="true" />
            <span>Iniciar Heat EN VIVO</span>
          </button>
        ) : null}
      </div>

      {heat.bloqueadoParaUsuario ? (
        <div
          className={cn(
            "flex items-start gap-3 rounded-2xl border p-4 text-sm",
            heat.conflictoPropioParticipante
              ? "border-coral/40 bg-coral/10 text-coral-dark"
              : "border-sun-dark/45 bg-sand-light text-ocean"
          )}
        >
          <Lock
            className={cn(
              "mt-0.5 size-5 shrink-0",
              heat.conflictoPropioParticipante ? "text-coral" : "text-sun-dark"
            )}
            aria-hidden="true"
          />
          <p>
            {heat.conflictoPropioParticipante ? (
              <>
                <strong>Compites como surfista en este heat.</strong> Por
                imparcialidad oficial no puedes ser tu propio juez ni puntuar,
                iniciar o cerrar este heat.
              </>
            ) : (
              <>
                Este heat se encuentra <strong>FINALIZADO</strong> y cerrado
                para jueces. Si requieres corregir una ola, solicita reapertura
                al organizador o administrador.
              </>
            )}
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Columna Surfistas y sus Olas */}
        <div className="space-y-3 lg:col-span-7">
          {heat.surfistas.map((s) => {
            const lycra = ESTILOS_LYCRA[s.color] ?? ESTILOS_LYCRA.ROJO;
            const seleccionado = s.heatSurfistaId === surfistaActivo?.heatSurfistaId;

            return (
              <div
                key={s.heatSurfistaId}
                className={cn(
                  "rounded-2xl border-2 bg-white p-4 transition-all shadow-xs",
                  seleccionado
                    ? "border-ocean ring-2 ring-sun"
                    : "border-foam-dark"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => seleccionarSurfista(s.heatSurfistaId)}
                    className="flex min-h-[48px] flex-1 items-center gap-3 text-left"
                  >
                    <span
                      className={cn(
                        "inline-flex min-w-[74px] items-center justify-center rounded-xl border px-2.5 py-2 text-xs font-bold uppercase",
                        lycra.claseFondo,
                        lycra.claseTexto
                      )}
                    >
                      {lycra.etiqueta}
                    </span>

                    <div className="min-w-0">
                      <p className="truncate font-display text-base font-bold text-ocean">
                        {s.nombreCompleto}
                      </p>
                      <p className="text-xs text-slate-600">
                        {s.clubAbreviatura || "IND"}
                        {s.dorsal ? ` · #${s.dorsal}` : ""}
                        {s.lugarFinal ? ` · ${s.lugarFinal}.º lugar` : ""}
                        {s.avanzo ? " · Clasifica" : ""}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase">
                        Total
                      </span>
                      <span className="font-mono text-2xl font-bold text-ocean">
                        {s.totalPuntaje?.toFixed(2) ?? "0.00"}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={heat.bloqueadoParaUsuario}
                      onClick={() => seleccionarSurfista(s.heatSurfistaId)}
                      className="boton-tactil inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1 rounded-xl bg-sun px-3 text-xs font-bold text-ocean-deep hover:bg-sun-dark disabled:opacity-50"
                    >
                      <Plus className="size-4" aria-hidden="true" />
                      <span>Ola</span>
                    </button>
                  </div>
                </div>

                {/* Olas registradas */}
                <div className="mt-3 flex flex-wrap gap-2">
                  {s.olas.length === 0 ? (
                    <span className="text-xs text-slate-500">
                      Sin olas puntuadas todavía.
                    </span>
                  ) : (
                    s.olas.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => cargarOlaEnEditor(s.heatSurfistaId, o)}
                        className={cn(
                          "boton-tactil inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-xs transition-colors",
                          o.interferencia
                            ? "border-coral bg-coral/10 font-bold text-coral"
                            : o.contabiliza
                              ? "border-sun-dark bg-sand-light font-bold text-ocean"
                              : "border-foam-dark bg-foam/50 text-slate-700"
                        )}
                      >
                        {o.contabiliza && !o.interferencia ? (
                          <Star
                            className="size-3.5 fill-sun text-sun-dark"
                            aria-hidden="true"
                          />
                        ) : null}
                        <span>
                          O{o.numero}: {o.puntaje.toFixed(2)}
                        </span>
                        {o.prioridad ? (
                          <span className="rounded bg-ocean px-1 text-[10px] font-bold text-sun">
                            P
                          </span>
                        ) : null}
                        {o.interferencia ? (
                          <span className="rounded bg-coral px-1 text-[10px] font-bold text-white">
                            INT
                          </span>
                        ) : null}
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Pad táctil móvil de captura */}
        <div className="lg:col-span-5">
          <form
            onSubmit={manejarGuardarOla}
            className="sticky top-20 rounded-2xl border border-ocean-light/30 bg-white p-4 shadow-sm space-y-4 sm:p-5"
          >
            {surfistaActivo ? (
              <div className="flex items-center justify-between gap-2 border-b border-foam-dark pb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={cn(
                      "rounded-lg border px-2.5 py-1 text-xs font-bold uppercase",
                      (
                        ESTILOS_LYCRA[surfistaActivo.color] ??
                        ESTILOS_LYCRA.ROJO
                      ).claseFondo,
                      (
                        ESTILOS_LYCRA[surfistaActivo.color] ??
                        ESTILOS_LYCRA.ROJO
                      ).claseTexto
                    )}
                  >
                    {
                      (
                        ESTILOS_LYCRA[surfistaActivo.color] ??
                        ESTILOS_LYCRA.ROJO
                      ).etiqueta
                    }
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-base font-bold text-ocean">
                      {surfistaActivo.nombreCompleto}
                    </p>
                    <p className="text-xs text-slate-500">
                      {olaEditandoId
                        ? `Editando Ola #${numeroOla}`
                        : `Nueva Ola #${numeroOla}`}
                    </p>
                  </div>
                </div>

                {olaEditandoId && !heat.bloqueadoParaUsuario ? (
                  <button
                    type="button"
                    onClick={() =>
                      void manejarEliminarOla(olaEditandoId, numeroOla)
                    }
                    aria-label="Eliminar ola seleccionada"
                    className="boton-tactil inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-coral/40 bg-coral/10 text-coral"
                  >
                    <Trash2 className="size-5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ) : null}

            {/* Número de ola */}
            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="juez-num-ola"
                className="text-sm font-bold text-ocean"
              >
                Número de ola
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={heat.bloqueadoParaUsuario || numeroOla <= 1}
                  onClick={() => setNumeroOla((n) => Math.max(1, n - 1))}
                  className="boton-tactil inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-foam-dark bg-foam/50 text-ocean disabled:opacity-45"
                >
                  <Minus className="size-5" aria-hidden="true" />
                </button>
                <input
                  id="juez-num-ola"
                  type="number"
                  min={1}
                  max={30}
                  disabled={heat.bloqueadoParaUsuario}
                  value={numeroOla}
                  onChange={(e) =>
                    setNumeroOla(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="h-[48px] w-16 rounded-xl border border-foam-dark text-center font-mono text-lg font-bold text-ocean"
                />
                <button
                  type="button"
                  disabled={heat.bloqueadoParaUsuario || numeroOla >= 30}
                  onClick={() => setNumeroOla((n) => Math.min(30, n + 1))}
                  className="boton-tactil inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl border border-foam-dark bg-foam/50 text-ocean disabled:opacity-45"
                >
                  <Plus className="size-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Puntaje stepper 0.25 + entrada directa */}
            <div className="space-y-2">
              <label
                htmlFor="juez-puntaje"
                className="block text-sm font-bold text-ocean"
              >
                Puntaje (0.00 – {heat.escalaMaxima.toFixed(2)})
              </label>

              <div className="grid grid-cols-5 gap-2">
                <button
                  type="button"
                  disabled={heat.bloqueadoParaUsuario}
                  onClick={() => ajustarPuntaje(-1)}
                  className="boton-tactil min-h-[52px] rounded-xl border border-foam-dark bg-foam/60 font-mono text-sm font-bold text-ocean hover:bg-foam"
                >
                  -1.0
                </button>
                <button
                  type="button"
                  disabled={heat.bloqueadoParaUsuario}
                  onClick={() => ajustarPuntaje(-0.25)}
                  className="boton-tactil min-h-[52px] rounded-xl border border-foam-dark bg-foam font-mono text-sm font-bold text-ocean hover:bg-foam-dark"
                >
                  -0.25
                </button>

                <input
                  id="juez-puntaje"
                  type="number"
                  inputMode="decimal"
                  step="0.25"
                  min={0}
                  max={heat.escalaMaxima}
                  disabled={heat.bloqueadoParaUsuario}
                  value={puntajeTexto}
                  onChange={(e) => setPuntajeTexto(e.target.value)}
                  className="min-h-[52px] rounded-xl border-2 border-ocean bg-white text-center font-mono text-xl font-bold text-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
                />

                <button
                  type="button"
                  disabled={heat.bloqueadoParaUsuario}
                  onClick={() => ajustarPuntaje(0.25)}
                  className="boton-tactil min-h-[52px] rounded-xl border border-foam-dark bg-foam font-mono text-sm font-bold text-ocean hover:bg-foam-dark"
                >
                  +0.25
                </button>
                <button
                  type="button"
                  disabled={heat.bloqueadoParaUsuario}
                  onClick={() => ajustarPuntaje(1)}
                  className="boton-tactil min-h-[52px] rounded-xl border border-foam-dark bg-foam/60 font-mono text-sm font-bold text-ocean hover:bg-foam"
                >
                  +1.0
                </button>
              </div>

              {/* Atajos rápidos */}
              <div className="grid grid-cols-7 gap-1.5 pt-1">
                {PRESETS_PUNTAJE.filter((v) => v <= heat.escalaMaxima).map(
                  (val) => (
                    <button
                      key={val}
                      type="button"
                      disabled={heat.bloqueadoParaUsuario}
                      onClick={() => setPuntajeTexto(val.toFixed(2))}
                      className="boton-tactil min-h-[44px] rounded-lg border border-foam-dark bg-white font-mono text-xs font-bold text-ocean hover:bg-sand-light"
                    >
                      {val.toFixed(0)}
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Prioridad e Interferencia */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={heat.bloqueadoParaUsuario}
                onClick={() => setPrioridad((p) => !p)}
                aria-pressed={prioridad}
                className={cn(
                  "boton-tactil flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 px-3 text-xs font-bold transition-colors",
                  prioridad
                    ? "border-ocean bg-ocean text-sun"
                    : "border-foam-dark bg-white text-ocean"
                )}
              >
                <Flag className="size-4" aria-hidden="true" />
                <span>Prioridad</span>
              </button>

              <button
                type="button"
                disabled={heat.bloqueadoParaUsuario}
                onClick={() => setInterferencia((v) => !v)}
                aria-pressed={interferencia}
                className={cn(
                  "boton-tactil flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 px-3 text-xs font-bold transition-colors",
                  interferencia
                    ? "border-coral bg-coral text-white"
                    : "border-foam-dark bg-white text-coral"
                )}
              >
                <AlertTriangle className="size-4" aria-hidden="true" />
                <span>Interferencia</span>
              </button>
            </div>

            <input
              type="text"
              disabled={heat.bloqueadoParaUsuario}
              placeholder="Nota técnica opcional..."
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-foam-dark px-3.5 py-2 text-sm text-ocean"
            />

            <button
              type="submit"
              disabled={heat.bloqueadoParaUsuario || procesando || !surfistaActivo}
              className="boton-tactil flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-sun px-5 py-3 text-base font-bold text-ocean-deep shadow-sm hover:bg-sun-dark disabled:opacity-50"
            >
              <Save className="size-5" aria-hidden="true" />
              <span>
                {procesando
                  ? "Guardando..."
                  : olaEditandoId
                    ? "Actualizar ola"
                    : "Guardar ola"}
              </span>
            </button>
          </form>
        </div>
      </div>

      {/* Barra inferior fija de recálculo y cierre de heat */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-foam-dark bg-white/95 p-3 backdrop-blur-md md:left-64 lg:left-72">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            disabled={heat.bloqueadoParaUsuario || procesando}
            onClick={() => void manejarRecalcular()}
            className="boton-tactil inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-ocean bg-white px-4 py-2 text-sm font-bold text-ocean hover:bg-foam disabled:opacity-50"
          >
            <Calculator className="size-4" aria-hidden="true" />
            <span>Recalcular Top-{heat.mejoresOlas}</span>
          </button>

          {heat.estado !== "FINALIZADO" ? (
            <button
              type="button"
              disabled={heat.bloqueadoParaUsuario || procesando}
              onClick={() => void manejarCerrarHeat()}
              className="boton-tactil inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#15803d] px-5 py-2 text-sm font-bold text-white shadow-sm hover:bg-[#166534] disabled:opacity-50"
            >
              <CheckCircle2 className="size-5" aria-hidden="true" />
              <span>Cerrar heat y avanzar</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
