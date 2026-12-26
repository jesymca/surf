"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Banknote,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { declararPagoTemporadaAction } from "@/app/(panel)/panel/facturacion/actions";
import { DialogoModal } from "@/components/ui/DialogoModal";
import { useToast } from "@/components/ui/ToastProvider";
import { cn, formatearBs, formatearUsd } from "@/lib/utils";
import {
  calcularResumenPreciosPanel,
  formatearFechaHora,
  type ConfiguracionPanelDTO,
  type TasaBcvDTO,
} from "./tipos";

/** Propiedades del modal de activación de temporada y reporte de pago. */
export interface ModalPagosTemporadaProps {
  abierto: boolean;
  alCerrar: () => void;
  config: ConfiguracionPanelDTO;
  tasaBcvInicial?: TasaBcvDTO | null;
  planInicial?: "ANUAL" | "TRIANUAL";
  esDemo?: boolean;
  clienteId?: string;
  alCompletar?: () => void;
}

type CampoCopiado =
  | "banco"
  | "cedula"
  | "telefono"
  | "todo"
  | "usdt"
  | null;

/**
 * Modal de pagos por temporada de SISTEMAS JH — Puerto Surf.
 * Presenta selector dinámico Anual vs 3 Años, cálculo en Bolívares con tasa oficial BCV,
 * exactamente 2 tarjetas de pago lado a lado en escritorio (Pago Móvil VE / USDT ERC-20)
 * y formulario integrado para reportar la referencia de pago.
 */
export function ModalPagosTemporada({
  abierto,
  alCerrar,
  config,
  tasaBcvInicial = null,
  planInicial = "TRIANUAL",
  esDemo = false,
  clienteId,
  alCompletar,
}: ModalPagosTemporadaProps) {
  const router = useRouter();
  const toast = useToast();

  const [planElegidoManual, setPlanElegidoManual] = React.useState<
    "ANUAL" | "TRIANUAL" | null
  >(null);
  const planSeleccionado = planElegidoManual ?? planInicial;
  const setPlanSeleccionado = React.useCallback(
    (plan: "ANUAL" | "TRIANUAL") => setPlanElegidoManual(plan),
    []
  );
  const [metodoPago, setMetodoPago] = React.useState<
    "PAGO_MOVIL" | "USDT_ERC20"
  >("PAGO_MOVIL");
  const [campoCopiado, setCampoCopiado] = React.useState<CampoCopiado>(null);

  const [tasaBcv, setTasaBcv] = React.useState<TasaBcvDTO | null>(() => {
    if (tasaBcvInicial) return tasaBcvInicial;
    if (
      config.bcvModo === "MANUAL" &&
      typeof config.bcvTasaManual === "number" &&
      config.bcvTasaManual > 0
    ) {
      return {
        tasa: config.bcvTasaManual,
        fuente: "Manual (Configuración Global)",
        modo: "MANUAL",
        fechaActualizacion: config.updatedAt,
      };
    }
    if (
      typeof config.bcvUltimaTasa === "number" &&
      config.bcvUltimaTasa > 0
    ) {
      return {
        tasa: config.bcvUltimaTasa,
        fuente: "Última tasa BCV registrada",
        modo: config.bcvModo,
        fechaActualizacion: config.bcvUltimaActualizacion ?? config.updatedAt,
      };
    }
    return null;
  });
  const [cargandoBcv, setCargandoBcv] = React.useState(false);

  const hoyIso = React.useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [referencia, setReferencia] = React.useState("");
  const [bancoORedOrigen, setBancoORedOrigen] = React.useState("");
  const [fechaPagoReportada, setFechaPagoReportada] = React.useState(hoyIso);
  const [notasUsuario, setNotasUsuario] = React.useState("");
  const [enviando, setEnviando] = React.useState(false);

  const consultarTasaBcv = React.useCallback(
    async (forzar = false) => {
      setCargandoBcv(true);
      try {
        const endpoint = forzar
          ? "/api/tasa-bcv?forzar=1"
          : "/api/tasa-bcv";
        const resp = await fetch(endpoint, { cache: "no-store" });
        if (!resp.ok) {
          throw new Error("No se pudo actualizar la tasa BCV desde el servidor.");
        }
        const json = (await resp.json()) as Record<string, unknown>;
        const payload = (json.data as Record<string, unknown> | undefined) ?? json;
        const tasaNum = Number(payload.tasa);
        if (Number.isFinite(tasaNum) && tasaNum > 0) {
          setTasaBcv({
            tasa: tasaNum,
            fuente: String(payload.fuente ?? "BCV Oficial"),
            modo: payload.modo === "MANUAL" ? "MANUAL" : "AUTO",
            fechaActualizacion: String(
              payload.fechaActualizacion ?? new Date().toISOString()
            ),
          });
          if (forzar) {
            toast.exito(
              `Tasa BCV actualizada: 1 USD = Bs. ${tasaNum.toLocaleString("es-VE", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 4,
              })}`
            );
          }
        }
      } catch {
        if (forzar) {
          toast.aviso(
            "No se pudo consultar en vivo /api/tasa-bcv; se mantiene la tasa de respaldo vigente."
          );
        }
      } finally {
        setCargandoBcv(false);
      }
    },
    [toast]
  );

  React.useEffect(() => {
    if (!abierto) return undefined;
    let cancelado = false;
    fetch("/api/tasa-bcv", { cache: "no-store" })
      .then((resp) => (resp.ok ? resp.json() : null))
      .then((json: Record<string, unknown> | null) => {
        if (cancelado || !json) return;
        const payload = (json.data as Record<string, unknown> | undefined) ?? json;
        const tasaNum = Number(payload.tasa);
        if (Number.isFinite(tasaNum) && tasaNum > 0) {
          setTasaBcv({
            tasa: tasaNum,
            fuente: String(payload.fuente ?? "BCV Oficial"),
            modo: payload.modo === "MANUAL" ? "MANUAL" : "AUTO",
            fechaActualizacion: String(
              payload.fechaActualizacion ?? new Date().toISOString()
            ),
          });
        }
      })
      .catch(() => {
        // Mantiene tasa inicial de respaldo sin interrumpir al usuario
      });
    return () => {
      cancelado = true;
    };
  }, [abierto]);

  const resumen = React.useMemo(
    () =>
      calcularResumenPreciosPanel({
        precioAnualUsd: config.precioAnualUsd,
        mesesAnual: config.mesesAnual,
        precio3AnosUsd: config.precio3AnosUsd,
        meses3Anos: config.meses3Anos,
      }),
    [config]
  );

  const montoUsdSeleccionado =
    planSeleccionado === "TRIANUAL"
      ? resumen.precio3AnosUsd
      : resumen.precioAnualUsd;
  const mesesSeleccionados =
    planSeleccionado === "TRIANUAL" ? resumen.meses3Anos : resumen.mesesAnual;
  const montoBsCalculado =
    tasaBcv && tasaBcv.tasa > 0
      ? Math.round(montoUsdSeleccionado * tasaBcv.tasa * 100) / 100
      : null;

  const textoCompactoPagoMovil = `${config.pagoMovilBanco} ${config.pagoMovilCedulaRif} ${config.pagoMovilTelefono}`;

  const copiarDato = async (
    valor: string,
    campo: CampoCopiado,
    etiqueta: string
  ) => {
    try {
      await navigator.clipboard.writeText(valor);
      setCampoCopiado(campo);
      toast.exito(`${etiqueta} copiado al portapapeles.`);
      window.setTimeout(() => {
        setCampoCopiado((prev) => (prev === campo ? null : prev));
      }, 2200);
    } catch {
      toast.error(
        "No se pudo copiar automáticamente. Selecciona el texto manualmente."
      );
    }
  };

  const manejarEnvio = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (esDemo) {
      toast.aviso(
        "El perfil DEMO es de solo lectura y no puede enviar declaraciones de pago."
      );
      return;
    }

    setEnviando(true);
    try {
      const resultado = await declararPagoTemporadaAction({
        planTemporada: planSeleccionado,
        metodoPago,
        referencia,
        bancoORedOrigen: bancoORedOrigen.trim() || null,
        fechaPagoReportada,
        notasUsuario: notasUsuario.trim() || null,
        clienteId,
      });

      if (!resultado.ok) {
        toast.error(resultado.error, "Error al reportar pago");
        return;
      }

      toast.exito(
        resultado.mensaje ??
          "Pago reportado correctamente. Un administrador activará tu temporada tras verificarlo.",
        "Declaración registrada"
      );
      setReferencia("");
      setBancoORedOrigen("");
      setNotasUsuario("");
      setPlanElegidoManual(null);
      router.refresh();
      alCompletar?.();
      alCerrar();
    } finally {
      setEnviando(false);
    }
  };

  const manejarCerrar = () => {
    setPlanElegidoManual(null);
    alCerrar();
  };

  return (
    <DialogoModal
      abierto={abierto}
      alCerrar={manejarCerrar}
      tamano="xl"
      titulo="Activar temporada · Reportar pago"
      descripcion="Elige tu temporada, realiza la transferencia en Pago Móvil (Venezuela) o USDT (ERC-20) y registra tu comprobante para activar la licencia desde la fecha exacta de aprobación."
    >
      <div className="space-y-6">
        {esDemo ? (
          <div className="flex items-start gap-3 rounded-xl border border-sun-dark/50 bg-sand-light p-3.5 text-sm text-ocean">
            <AlertTriangle
              className="mt-0.5 size-5 shrink-0 text-sun-dark"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">
                Modo Demostración (Solo Lectura)
              </p>
              <p className="text-xs text-slate-600">
                Puedes revisar las tarifas y métodos de pago oficiales, pero el
                envío de declaraciones está deshabilitado en la cuenta demo.
              </p>
            </div>
          </div>
        ) : null}

        {/* 1. Selector de Temporada */}
        <section aria-labelledby="titulo-selector-temporada" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3
              id="titulo-selector-temporada"
              className="font-display text-sm font-bold tracking-wide text-ocean uppercase"
            >
              1. Selecciona la duración de tu temporada
            </h3>
            <span className="text-xs font-medium text-slate-600">
              Vigencia continua desde la aprobación del pago
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {/* Temporada Anual */}
            <button
              type="button"
              onClick={() => setPlanSeleccionado("ANUAL")}
              aria-pressed={planSeleccionado === "ANUAL"}
              className={cn(
                "boton-tactil relative flex flex-col justify-between rounded-2xl border-2 p-4 text-left transition-all",
                planSeleccionado === "ANUAL"
                  ? "border-ocean bg-foam/70 shadow-md ring-2 ring-sun/60"
                  : "border-foam-dark bg-white hover:border-ocean-light/60"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-flex items-center rounded-full bg-ocean/10 px-2.5 py-0.5 text-[11px] font-bold text-ocean uppercase">
                    {resumen.mesesAnual} meses
                  </span>
                  <p className="mt-2 font-display text-lg font-bold text-ocean">
                    Temporada Anual
                  </p>
                </div>
                <span
                  className={cn(
                    "mt-1 flex size-5 items-center justify-center rounded-full border",
                    planSeleccionado === "ANUAL"
                      ? "border-ocean bg-ocean text-white"
                      : "border-foam-dark bg-white"
                  )}
                  aria-hidden="true"
                >
                  {planSeleccionado === "ANUAL" ? (
                    <Check className="size-3.5" />
                  ) : null}
                </span>
              </div>

              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-mono text-3xl font-bold text-ocean">
                  {formatearUsd(resumen.precioAnualUsd)}
                </span>
                <span className="text-xs font-medium text-slate-600">
                  aprox. {formatearUsd(resumen.mensualAnual)}/mes
                </span>
              </div>

              <p className="mt-2 text-xs text-slate-600">
                Gestión completa de campeonatos, series, progresión, podio en
                vivo y PDFs por 1 año.
              </p>
            </button>

            {/* Temporada 3 Años */}
            <button
              type="button"
              onClick={() => setPlanSeleccionado("TRIANUAL")}
              aria-pressed={planSeleccionado === "TRIANUAL"}
              className={cn(
                "boton-tactil relative flex flex-col justify-between rounded-2xl border-2 p-4 text-left transition-all",
                planSeleccionado === "TRIANUAL"
                  ? "border-ocean bg-sand-light/90 shadow-md ring-2 ring-sun"
                  : "border-sun/60 bg-sand-light/45 hover:border-ocean-light"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center rounded-full bg-ocean px-2.5 py-0.5 text-[11px] font-bold text-sun uppercase">
                    {resumen.meses3Anos} meses
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#dcfce7] px-2.5 py-0.5 text-[11px] font-bold text-[#166534]">
                    <Sparkles className="size-3" aria-hidden="true" />
                    Ahorras {resumen.porcentajeAhorro}%
                  </span>
                </div>
                <span
                  className={cn(
                    "mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border",
                    planSeleccionado === "TRIANUAL"
                      ? "border-ocean bg-ocean text-white"
                      : "border-foam-dark bg-white"
                  )}
                  aria-hidden="true"
                >
                  {planSeleccionado === "TRIANUAL" ? (
                    <Check className="size-3.5" />
                  ) : null}
                </span>
              </div>

              <p className="mt-2 font-display text-lg font-bold text-ocean">
                Temporada 3 Años
              </p>

              <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="font-mono text-3xl font-bold text-ocean">
                  {formatearUsd(resumen.precio3AnosUsd)}
                </span>
                <span className="text-xs font-semibold text-ocean-light">
                  aprox. {formatearUsd(resumen.mensual3Anos)}/mes
                </span>
              </div>

              <p className="mt-2 text-xs text-slate-700">
                Ahorro total de{" "}
                <strong className="font-mono text-[#166534]">
                  {formatearUsd(resumen.ahorroUsd)}
                </strong>{" "}
                frente a renovar 3 años por separado (
                {formatearUsd(resumen.costoSinDescuento3Anos)}).
              </p>
            </button>
          </div>
        </section>

        {/* Banner cálculo oficial BCV */}
        <div className="flex flex-col gap-3 rounded-2xl border border-foam-dark bg-foam/80 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold tracking-wide text-ocean-light uppercase">
                Total a pagar ({mesesSeleccionados} meses):
              </span>
              <span className="font-mono text-lg font-bold text-ocean">
                {formatearUsd(montoUsdSeleccionado)}
              </span>
            </div>

            {tasaBcv ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-700">
                <span className="font-mono font-semibold text-ocean">
                  1 USD = Bs.{" "}
                  {tasaBcv.tasa.toLocaleString("es-VE", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 4,
                  })}
                </span>
                <span>
                  ({tasaBcv.fuente} ·{" "}
                  {formatearFechaHora(tasaBcv.fechaActualizacion)})
                </span>
              </div>
            ) : (
              <p className="text-xs text-slate-600">
                Tasa BCV aún no disponible; puedes pagar en USDT o refrescar la
                tasa oficial.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {montoBsCalculado !== null ? (
              <div className="rounded-xl border border-ocean/15 bg-white px-3.5 py-2 text-right shadow-xs">
                <span className="block text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  Total exacto en Bolívares
                </span>
                <span className="font-mono text-base font-bold text-ocean">
                  {formatearBs(montoBsCalculado)}
                </span>
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => void consultarTasaBcv(true)}
              disabled={cargandoBcv}
              className="boton-tactil inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-foam-dark bg-white px-3 py-2 text-xs font-semibold text-ocean hover:bg-foam disabled:opacity-60"
            >
              <RefreshCw
                className={cn("size-3.5", cargandoBcv && "animate-spin")}
                aria-hidden="true"
              />
              <span>{cargandoBcv ? "Consultando..." : "Actualizar BCV"}</span>
            </button>
          </div>
        </div>

        {/* 2. Exactamente 2 tarjetas de pago lado a lado en escritorio */}
        <section aria-labelledby="titulo-metodos-pago" className="space-y-3">
          <h3
            id="titulo-metodos-pago"
            className="font-display text-sm font-bold tracking-wide text-ocean uppercase"
          >
            2. Realiza tu pago en una de las 2 cuentas oficiales
          </h3>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Tarjeta 1: Pago Móvil (solo Venezuela) */}
            <div
              className={cn(
                "flex flex-col justify-between rounded-2xl border-2 bg-white p-4 transition-all",
                metodoPago === "PAGO_MOVIL"
                  ? "border-ocean shadow-sm"
                  : "border-foam-dark"
              )}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ocean text-sun">
                      <Banknote className="size-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h4 className="font-display text-base font-bold text-ocean">
                        Opción 1 — Pago Móvil
                      </h4>
                      <p className="text-xs font-medium text-slate-600">
                        {config.pagoMovilTitular}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMetodoPago("PAGO_MOVIL")}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors",
                      metodoPago === "PAGO_MOVIL"
                        ? "bg-ocean text-sun"
                        : "bg-foam text-ocean hover:bg-foam-dark"
                    )}
                  >
                    {metodoPago === "PAGO_MOVIL" ? "Seleccionado" : "Usar este"}
                  </button>
                </div>

                <div className="space-y-2 rounded-xl border border-foam-dark bg-foam/45 p-3">
                  <FilaDatoCopiable
                    etiqueta="Banco / Código:"
                    valor={config.pagoMovilBanco}
                    copiado={campoCopiado === "banco"}
                    onCopiar={() =>
                      void copiarDato(
                        config.pagoMovilBanco,
                        "banco",
                        "Código de banco"
                      )
                    }
                  />
                  <FilaDatoCopiable
                    etiqueta="Cédula / RIF:"
                    valor={config.pagoMovilCedulaRif}
                    copiado={campoCopiado === "cedula"}
                    onCopiar={() =>
                      void copiarDato(
                        config.pagoMovilCedulaRif,
                        "cedula",
                        "Cédula / RIF"
                      )
                    }
                  />
                  <FilaDatoCopiable
                    etiqueta="Teléfono:"
                    valor={config.pagoMovilTelefono}
                    copiado={campoCopiado === "telefono"}
                    onCopiar={() =>
                      void copiarDato(
                        config.pagoMovilTelefono,
                        "telefono",
                        "Teléfono Pago Móvil"
                      )
                    }
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void copiarDato(
                        textoCompactoPagoMovil,
                        "todo",
                        "Datos compactos de Pago Móvil"
                      )
                    }
                    className="boton-tactil inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-ocean px-3 py-1.5 text-xs font-bold text-white hover:bg-ocean-deep"
                  >
                    {campoCopiado === "todo" ? (
                      <CheckCircle2
                        className="size-4 text-sun"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy className="size-4 text-sun" aria-hidden="true" />
                    )}
                    <span>
                      {campoCopiado === "todo"
                        ? "¡Todo copiado!"
                        : "Copiar todo"}
                    </span>
                  </button>
                  <span className="font-mono text-[11px] text-slate-500">
                    {textoCompactoPagoMovil}
                  </span>
                </div>
              </div>

              <div className="mt-3 rounded-lg border border-sun-dark/40 bg-sand-light px-3 py-2 text-xs font-semibold text-ocean">
                Solo para pagos dentro de Venezuela.
              </div>
            </div>

            {/* Tarjeta 2: USDT Internacional (ERC-20) */}
            <div
              className={cn(
                "flex flex-col justify-between rounded-2xl border-2 bg-white p-4 transition-all",
                metodoPago === "USDT_ERC20"
                  ? "border-ocean shadow-sm"
                  : "border-foam-dark"
              )}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-ocean-light text-sun">
                      <Coins className="size-5" aria-hidden="true" />
                    </div>
                    <div>
                      <h4 className="font-display text-base font-bold text-ocean">
                        Opción 2 — USDT Internacional
                      </h4>
                      <p className="text-xs font-medium text-slate-600">
                        Transferencia internacional estable
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMetodoPago("USDT_ERC20")}
                    className={cn(
                      "rounded-full px-2.5 py-1 text-[11px] font-bold transition-colors",
                      metodoPago === "USDT_ERC20"
                        ? "bg-ocean text-sun"
                        : "bg-foam text-ocean hover:bg-foam-dark"
                    )}
                  >
                    {metodoPago === "USDT_ERC20" ? "Seleccionado" : "Usar este"}
                  </button>
                </div>

                <div className="space-y-2.5 rounded-xl border border-foam-dark bg-foam/45 p-3">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-600">Red:</span>
                    <span className="rounded-md bg-ocean px-2 py-0.5 font-mono text-xs font-bold text-sun">
                      {config.usdtRed}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-600">
                        Dirección:
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void copiarDato(
                            config.usdtDireccion,
                            "usdt",
                            "Dirección USDT ERC-20"
                          )
                        }
                        className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-foam-dark bg-white px-2.5 py-1 text-xs font-semibold text-ocean hover:bg-foam"
                      >
                        {campoCopiado === "usdt" ? (
                          <Check
                            className="size-3.5 text-[#15803d]"
                            aria-hidden="true"
                          />
                        ) : (
                          <Copy className="size-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {campoCopiado === "usdt" ? "Copiado" : "Copiar"}
                        </span>
                      </button>
                    </div>
                    <p className="break-all rounded-lg border border-foam-dark bg-white px-2.5 py-2 font-mono text-xs font-semibold text-ocean">
                      {config.usdtDireccion}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-3 rounded-lg border border-coral/35 bg-coral/10 px-3 py-2 text-xs font-semibold text-ocean">
                Envía únicamente USDT por red ERC-20.
              </div>
            </div>
          </div>
        </section>

        {/* 3. Formulario integrado para declarar el pago */}
        <section
          aria-labelledby="titulo-declarar-pago"
          className="rounded-2xl border border-foam-dark bg-white p-4 sm:p-5"
        >
          <div className="mb-4 flex items-center gap-2">
            <ShieldCheck className="size-5 text-ocean" aria-hidden="true" />
            <h3
              id="titulo-declarar-pago"
              className="font-display text-base font-bold text-ocean"
            >
              3. Declara tu comprobante de pago
            </h3>
          </div>

          <form onSubmit={manejarEnvio} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="pago-metodo"
                  className="block text-sm font-semibold text-ocean"
                >
                  Método utilizado
                </label>
                <select
                  id="pago-metodo"
                  value={metodoPago}
                  disabled={esDemo || enviando}
                  onChange={(e) =>
                    setMetodoPago(
                      e.target.value === "USDT_ERC20"
                        ? "USDT_ERC20"
                        : "PAGO_MOVIL"
                    )
                  }
                  className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
                >
                  <option value="PAGO_MOVIL">
                    Pago Móvil (solo Venezuela) —{" "}
                    {montoBsCalculado !== null
                      ? formatearBs(montoBsCalculado)
                      : `${formatearUsd(montoUsdSeleccionado)} al BCV`}
                  </option>
                  <option value="USDT_ERC20">
                    USDT Internacional (ERC-20) —{" "}
                    {formatearUsd(montoUsdSeleccionado)}
                  </option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pago-fecha"
                  className="block text-sm font-semibold text-ocean"
                >
                  Fecha del pago <span className="text-coral">*</span>
                </label>
                <input
                  id="pago-fecha"
                  type="date"
                  required
                  disabled={esDemo || enviando}
                  value={fechaPagoReportada}
                  onChange={(e) => setFechaPagoReportada(e.target.value)}
                  className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pago-referencia"
                  className="block text-sm font-semibold text-ocean"
                >
                  {metodoPago === "PAGO_MOVIL"
                    ? "Número de referencia bancaria"
                    : "Hash / ID de transacción (TxHash)"}{" "}
                  <span className="text-coral">*</span>
                </label>
                <input
                  id="pago-referencia"
                  type="text"
                  required
                  minLength={4}
                  maxLength={140}
                  disabled={esDemo || enviando}
                  placeholder={
                    metodoPago === "PAGO_MOVIL"
                      ? "Ej. 00482915"
                      : "Ej. 0x9ab3...41f2"
                  }
                  value={referencia}
                  onChange={(e) => setReferencia(e.target.value)}
                  className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 font-mono text-sm text-ocean placeholder:font-sans placeholder:text-slate-400 focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pago-origen"
                  className="block text-sm font-semibold text-ocean"
                >
                  {metodoPago === "PAGO_MOVIL"
                    ? "Banco de origen (opcional)"
                    : "Exchange o billetera de origen (opcional)"}
                </label>
                <input
                  id="pago-origen"
                  type="text"
                  maxLength={80}
                  disabled={esDemo || enviando}
                  placeholder={
                    metodoPago === "PAGO_MOVIL"
                      ? "Ej. Banesco, Mercantil, BDV"
                      : "Ej. Binance, MetaMask, Coinbase"
                  }
                  value={bancoORedOrigen}
                  onChange={(e) => setBancoORedOrigen(e.target.value)}
                  className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean placeholder:text-slate-400 focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="pago-notas"
                className="block text-sm font-semibold text-ocean"
              >
                Notas adicionales para verificación (opcional)
              </label>
              <textarea
                id="pago-notas"
                rows={2}
                maxLength={500}
                disabled={esDemo || enviando}
                placeholder="Teléfono emisor, hora aproximada o detalle de factura..."
                value={notasUsuario}
                onChange={(e) => setNotasUsuario(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2 text-sm text-ocean placeholder:text-slate-400 focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
              />
            </div>

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={alCerrar}
                className="boton-tactil inline-flex min-h-[44px] items-center justify-center rounded-xl border border-foam-dark bg-white px-4 py-2 text-sm font-semibold text-ocean hover:bg-foam"
              >
                Cerrar
              </button>
              <button
                type="submit"
                disabled={esDemo || enviando}
                className="boton-tactil inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sun px-5 py-2 text-sm font-bold text-ocean-deep shadow-sm hover:bg-sun-dark disabled:cursor-not-allowed disabled:opacity-55"
              >
                <Send className="size-4" aria-hidden="true" />
                <span>
                  {enviando
                    ? "Enviando declaración..."
                    : "Enviar declaración de pago"}
                </span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </DialogoModal>
  );
}

function FilaDatoCopiable({
  etiqueta,
  valor,
  copiado,
  onCopiar,
}: {
  etiqueta: string;
  valor: string;
  copiado: boolean;
  onCopiar: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <div className="min-w-0">
        <span className="font-semibold text-slate-600">{etiqueta} </span>
        <span className="font-mono text-sm font-bold text-ocean">{valor}</span>
      </div>
      <button
        type="button"
        onClick={onCopiar}
        aria-label={`Copiar ${etiqueta}`}
        className="boton-tactil inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-foam-dark bg-white px-2.5 py-1 text-xs font-semibold text-ocean hover:bg-foam"
      >
        {copiado ? (
          <Check className="size-3.5 text-[#15803d]" aria-hidden="true" />
        ) : (
          <Copy className="size-3.5" aria-hidden="true" />
        )}
        <span>{copiado ? "Copiado" : "Copiar"}</span>
      </button>
    </div>
  );
}
