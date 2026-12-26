"use client";

import { CreditCard, Sparkles } from "lucide-react";
import { useModalPagos } from "./PanelShell";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { formatearBs, formatearUsd } from "@/lib/utils";
import {
  calcularResumenPreciosPanel,
  formatearFechaCorta,
  formatearFechaHora,
  type ConfiguracionPanelDTO,
  type TasaBcvDTO,
} from "./tipos";

export interface DeclaracionClienteDTO {
  id: string;
  planTemporada: "ANUAL" | "TRIANUAL";
  metodoPago: "PAGO_MOVIL" | "USDT_ERC20";
  montoUsd: number;
  tasaBcv: number | null;
  montoBs: number | null;
  referencia: string;
  bancoORedOrigen: string | null;
  fechaPagoReportada: string;
  estado: "PENDIENTE" | "APROBADO" | "RECHAZADO";
  fechaAprobacion: string | null;
  vigenciaDesde: string | null;
  vigenciaHasta: string | null;
  motivoRechazo: string | null;
  createdAt: string;
}

/**
 * Vista de facturación, tarifas dinámicas y reporte de pagos de la organización cliente.
 */
export function ClienteFacturacionClient({
  cliente,
  configuracion,
  tasaBcv,
  declaraciones,
}: {
  cliente: {
    id: string;
    nombre: string;
    temporadaPlan: string;
    estadoSuscripcion: string;
    suscripcionInicioAt: string | null;
    suscripcionFinAt: string | null;
    esDemo: boolean;
  };
  configuracion: ConfiguracionPanelDTO;
  tasaBcv: TasaBcvDTO | null;
  declaraciones: DeclaracionClienteDTO[];
}) {
  const { abrirModalPagos } = useModalPagos();
  const resumen = calcularResumenPreciosPanel({
    precioAnualUsd: configuracion.precioAnualUsd,
    mesesAnual: configuracion.mesesAnual,
    precio3AnosUsd: configuracion.precio3AnosUsd,
    meses3Anos: configuracion.meses3Anos,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-foam-dark bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ocean">
            Facturación y suscripción por temporada
          </h1>
          <p className="text-sm text-slate-600">
            Consulta tu vigencia actual, compara temporadas y reporta pagos en
            Pago Móvil (VE) o USDT (ERC-20).
          </p>
        </div>

        <button
          type="button"
          onClick={() => abrirModalPagos("TRIANUAL")}
          className="boton-tactil inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-sun px-5 py-2.5 text-sm font-bold text-ocean-deep shadow-xs hover:bg-sun-dark"
        >
          <CreditCard className="size-4" aria-hidden="true" />
          <span>Abrir modal de pagos</span>
        </button>
      </div>

      {/* Estado actual */}
      <section className="grid grid-cols-1 gap-4 rounded-2xl border border-foam-dark bg-white p-5 md:grid-cols-3">
        <div>
          <span className="text-xs font-bold text-slate-500 uppercase">
            Organización
          </span>
          <p className="mt-1 font-display text-lg font-bold text-ocean">
            {cliente.nombre}
          </p>
          <div className="mt-2">
            <BadgeEstado estado={cliente.estadoSuscripcion} />
          </div>
        </div>

        <div>
          <span className="text-xs font-bold text-slate-500 uppercase">
            Temporada actual
          </span>
          <p className="mt-1 font-display text-lg font-bold text-ocean">
            {cliente.temporadaPlan === "TRIANUAL"
              ? `Temporada ${resumen.meses3Anos} meses`
              : cliente.temporadaPlan === "ANUAL"
                ? `Temporada ${resumen.mesesAnual} meses`
                : "Consulta Gratuita"}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Inicio: {formatearFechaCorta(cliente.suscripcionInicioAt)}
          </p>
        </div>

        <div>
          <span className="text-xs font-bold text-slate-500 uppercase">
            Vigencia hasta
          </span>
          <p className="mt-1 font-mono text-lg font-bold text-ocean">
            {formatearFechaCorta(cliente.suscripcionFinAt)}
          </p>
          {tasaBcv ? (
            <p className="mt-1 font-mono text-xs text-slate-600">
              Tasa BCV: 1 USD = Bs. {tasaBcv.tasa}
            </p>
          ) : null}
        </div>
      </section>

      {/* Comparativa rápida de planes */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-2xl border border-foam-dark bg-white p-5">
          <div>
            <span className="inline-block rounded-full bg-foam px-2.5 py-0.5 text-xs font-bold text-ocean">
              {resumen.mesesAnual} meses
            </span>
            <h2 className="mt-2 font-display text-xl font-bold text-ocean">
              Temporada Anual
            </h2>
            <p className="mt-2 font-mono text-3xl font-bold text-ocean">
              {formatearUsd(resumen.precioAnualUsd)}
            </p>
            <p className="text-xs text-slate-600">
              aprox. {formatearUsd(resumen.mensualAnual)}/mes
              {tasaBcv
                ? ` · ${formatearBs(resumen.precioAnualUsd * tasaBcv.tasa)}`
                : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => abrirModalPagos("ANUAL")}
            className="boton-tactil mt-4 min-h-[42px] rounded-xl border border-ocean bg-white px-4 py-2 text-sm font-bold text-ocean hover:bg-foam"
          >
            Reportar pago Anual
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border-2 border-sun bg-sand-light p-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-block rounded-full bg-ocean px-2.5 py-0.5 text-xs font-bold text-sun">
                {resumen.meses3Anos} meses
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#dcfce7] px-2.5 py-0.5 text-xs font-bold text-[#166534]">
                <Sparkles className="size-3" aria-hidden="true" />
                Ahorras {resumen.porcentajeAhorro}%
              </span>
            </div>
            <h2 className="mt-2 font-display text-xl font-bold text-ocean">
              Temporada 3 Años
            </h2>
            <p className="mt-2 font-mono text-3xl font-bold text-ocean">
              {formatearUsd(resumen.precio3AnosUsd)}
            </p>
            <p className="text-xs text-slate-700">
              aprox. {formatearUsd(resumen.mensual3Anos)}/mes
              {tasaBcv
                ? ` · ${formatearBs(resumen.precio3AnosUsd * tasaBcv.tasa)}`
                : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => abrirModalPagos("TRIANUAL")}
            className="boton-tactil mt-4 min-h-[42px] rounded-xl bg-ocean px-4 py-2 text-sm font-bold text-sun hover:bg-ocean-deep"
          >
            Reportar pago 3 Años
          </button>
        </div>
      </div>

      {/* Historial de declaraciones */}
      <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4">
        <h2 className="font-display text-lg font-bold text-ocean">
          Historial de declaraciones de pago
        </h2>

        {declaraciones.length === 0 ? (
          <p className="text-sm text-slate-600">
            Aún no has reportado pagos desde esta organización.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabla-responsive w-full text-left text-sm">
              <thead>
                <tr className="border-b border-foam-dark text-xs font-bold text-slate-600 uppercase">
                  <th className="py-2 pr-3">Fecha reporte</th>
                  <th className="py-2 pr-3">Temporada</th>
                  <th className="py-2 pr-3">Método</th>
                  <th className="py-2 pr-3">Monto</th>
                  <th className="py-2 pr-3">Referencia</th>
                  <th className="py-2">Estado / Vigencia</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-foam-dark/60">
                {declaraciones.map((d) => (
                  <tr key={d.id}>
                    <td
                      data-label="Fecha"
                      className="py-3 pr-3 font-mono text-xs text-slate-600"
                    >
                      {formatearFechaHora(d.createdAt)}
                    </td>
                    <td data-label="Temporada" className="py-3 pr-3 font-semibold">
                      {d.planTemporada === "TRIANUAL"
                        ? "Temporada 3 Años"
                        : "Temporada Anual"}
                    </td>
                    <td data-label="Método" className="py-3 pr-3 text-xs">
                      {d.metodoPago === "PAGO_MOVIL"
                        ? "Pago Móvil (VE)"
                        : "USDT ERC-20"}
                    </td>
                    <td data-label="Monto" className="py-3 pr-3 font-mono text-xs">
                      <span className="font-bold text-ocean">
                        {formatearUsd(d.montoUsd)}
                      </span>
                      {d.montoBs ? ` · ${formatearBs(d.montoBs)}` : ""}
                    </td>
                    <td data-label="Referencia" className="py-3 pr-3 font-mono text-xs">
                      {d.referencia}
                    </td>
                    <td data-label="Estado" className="py-3">
                      <BadgeEstado estado={d.estado} tamano="sm" />
                      {d.vigenciaDesde && d.vigenciaHasta ? (
                        <p className="mt-1 font-mono text-[11px] text-slate-600">
                          {formatearFechaCorta(d.vigenciaDesde)} →{" "}
                          {formatearFechaCorta(d.vigenciaHasta)}
                        </p>
                      ) : null}
                      {d.motivoRechazo ? (
                        <p className="mt-1 text-xs text-coral">
                          {d.motivoRechazo}
                        </p>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
