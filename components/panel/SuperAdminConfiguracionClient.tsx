"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  Coins,
  RefreshCw,
  Save,
  Settings,
  Sparkles,
} from "lucide-react";
import {
  actualizarConfiguracionGlobalAction,
  refrescarTasaBcvAdminAction,
} from "@/app/(panel)/panel/super-admin/configuracion/actions";
import { useToast } from "@/components/ui/ToastProvider";
import { cn, formatearBs, formatearUsd } from "@/lib/utils";
import {
  calcularResumenPreciosPanel,
  formatearFechaHora,
  type ConfiguracionPanelDTO,
  type TasaBcvDTO,
} from "./tipos";

/**
 * Consola de configuración global SaaS para SUPER_ADMIN.
 * Permite ajustar precios, duraciones, cuentas Pago Móvil / USDT ERC-20,
 * modo BCV (AUTO vs MANUAL), consulta gratuita y textos de marca con
 * cálculo en tiempo real del % de ahorro y equivalente mensual.
 */
export function SuperAdminConfiguracionClient({
  configInicial,
  tasaInicial,
}: {
  configInicial: ConfiguracionPanelDTO;
  tasaInicial: TasaBcvDTO | null;
}) {
  const router = useRouter();
  const toast = useToast();

  const [nombrePlataforma, setNombrePlataforma] = React.useState(
    configInicial.nombrePlataforma
  );
  const [subtituloMarca, setSubtituloMarca] = React.useState(
    configInicial.subtituloMarca
  );
  const [precioAnualUsd, setPrecioAnualUsd] = React.useState(
    String(configInicial.precioAnualUsd)
  );
  const [mesesAnual, setMesesAnual] = React.useState(
    String(configInicial.mesesAnual)
  );
  const [precio3AnosUsd, setPrecio3AnosUsd] = React.useState(
    String(configInicial.precio3AnosUsd)
  );
  const [meses3Anos, setMeses3Anos] = React.useState(
    String(configInicial.meses3Anos)
  );
  const [pagoMovilBanco, setPagoMovilBanco] = React.useState(
    configInicial.pagoMovilBanco
  );
  const [pagoMovilCedulaRif, setPagoMovilCedulaRif] = React.useState(
    configInicial.pagoMovilCedulaRif
  );
  const [pagoMovilTelefono, setPagoMovilTelefono] = React.useState(
    configInicial.pagoMovilTelefono
  );
  const [pagoMovilTitular, setPagoMovilTitular] = React.useState(
    configInicial.pagoMovilTitular
  );
  const [usdtRed, setUsdtRed] = React.useState(configInicial.usdtRed);
  const [usdtDireccion, setUsdtDireccion] = React.useState(
    configInicial.usdtDireccion
  );
  const [bcvModo, setBcvModo] = React.useState<"AUTO" | "MANUAL">(
    configInicial.bcvModo
  );
  const [bcvTasaManual, setBcvTasaManual] = React.useState(
    configInicial.bcvTasaManual ? String(configInicial.bcvTasaManual) : ""
  );
  const [consultaGratuitaActiva, setConsultaGratuitaActiva] = React.useState(
    configInicial.consultaGratuitaActiva
  );
  const [motivo, setMotivo] = React.useState("");

  const [tasaPreview, setTasaPreview] = React.useState<TasaBcvDTO | null>(
    tasaInicial
  );
  const [refrescandoBcv, setRefrescandoBcv] = React.useState(false);
  const [guardando, setGuardando] = React.useState(false);

  const resumen = React.useMemo(
    () =>
      calcularResumenPreciosPanel({
        precioAnualUsd: Number(precioAnualUsd) || 0,
        mesesAnual: Number(mesesAnual) || 12,
        precio3AnosUsd: Number(precio3AnosUsd) || 0,
        meses3Anos: Number(meses3Anos) || 36,
      }),
    [precioAnualUsd, mesesAnual, precio3AnosUsd, meses3Anos]
  );

  const tasaEfectivaPreview =
    bcvModo === "MANUAL" && Number(bcvTasaManual) > 0
      ? Number(bcvTasaManual)
      : tasaPreview?.tasa ?? configInicial.bcvUltimaTasa ?? null;

  const manejarRefrescarBcv = async () => {
    setRefrescandoBcv(true);
    try {
      const res = await refrescarTasaBcvAdminAction();
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (res.datos) {
        setTasaPreview(res.datos);
      }
      toast.exito(res.mensaje ?? "Tasa BCV actualizada.");
      router.refresh();
    } finally {
      setRefrescandoBcv(false);
    }
  };

  const manejarGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await actualizarConfiguracionGlobalAction({
        nombrePlataforma,
        subtituloMarca,
        precioAnualUsd: Number(precioAnualUsd),
        mesesAnual: Number(mesesAnual),
        precio3AnosUsd: Number(precio3AnosUsd),
        meses3Anos: Number(meses3Anos),
        pagoMovilBanco,
        pagoMovilCedulaRif,
        pagoMovilTelefono,
        pagoMovilTitular,
        usdtRed,
        usdtDireccion,
        bcvModo,
        bcvTasaManual:
          bcvModo === "MANUAL"
            ? Number(bcvTasaManual)
            : bcvTasaManual.trim()
              ? Number(bcvTasaManual)
              : null,
        consultaGratuitaActiva,
        motivo: motivo.trim() || undefined,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Configuración guardada.");
      setMotivo("");
      router.refresh();
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={manejarGuardar} className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-foam-dark bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ocean">
            Configuración global SaaS
          </h1>
          <p className="text-sm text-slate-600">
            Controla en tiempo real precios por temporada, cuentas receptoras,
            tasa oficial BCV y textos visibles en todo el portal y modal de
            pagos.
          </p>
        </div>

        <button
          type="submit"
          disabled={guardando}
          className="boton-tactil inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-ocean px-5 py-2.5 text-sm font-bold text-white hover:bg-ocean-deep disabled:opacity-55"
        >
          <Save className="size-4 text-sun" aria-hidden="true" />
          <span>{guardando ? "Guardando..." : "Guardar configuración"}</span>
        </button>
      </div>

      {/* Planes y cálculo dinámico */}
      <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-5">
        <div className="flex items-center gap-2">
          <Sparkles className="size-5 text-sun-dark" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-ocean">
            Tarifas por temporada y cálculo dinámico de ahorro
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <CampoNumero
            id="cfg-precio-anual"
            label="Precio Temporada Anual (USD)"
            step="0.01"
            value={precioAnualUsd}
            onChange={setPrecioAnualUsd}
          />
          <CampoNumero
            id="cfg-meses-anual"
            label="Duración Anual (meses)"
            step="1"
            value={mesesAnual}
            onChange={setMesesAnual}
          />
          <CampoNumero
            id="cfg-precio-3a"
            label="Precio Temporada 3 Años (USD)"
            step="0.01"
            value={precio3AnosUsd}
            onChange={setPrecio3AnosUsd}
          />
          <CampoNumero
            id="cfg-meses-3a"
            label="Duración Multianual (meses)"
            step="1"
            value={meses3Anos}
            onChange={setMeses3Anos}
          />
        </div>

        {/* Vista previa en tiempo real */}
        <div className="grid grid-cols-1 gap-4 rounded-2xl border border-sun/60 bg-sand-light p-4 md:grid-cols-3">
          <div>
            <span className="text-xs font-bold text-slate-600 uppercase">
              Equivalente Anual
            </span>
            <p className="mt-1 font-mono text-xl font-bold text-ocean">
              {formatearUsd(resumen.mensualAnual)}/mes
            </p>
            {tasaEfectivaPreview ? (
              <p className="font-mono text-xs text-slate-600">
                Total:{" "}
                {formatearBs(resumen.precioAnualUsd * tasaEfectivaPreview)}
              </p>
            ) : null}
          </div>

          <div>
            <span className="text-xs font-bold text-slate-600 uppercase">
              Equivalente 3 Años
            </span>
            <p className="mt-1 font-mono text-xl font-bold text-ocean">
              aprox. {formatearUsd(resumen.mensual3Anos)}/mes
            </p>
            {tasaEfectivaPreview ? (
              <p className="font-mono text-xs text-slate-600">
                Total:{" "}
                {formatearBs(resumen.precio3AnosUsd * tasaEfectivaPreview)}
              </p>
            ) : null}
          </div>

          <div>
            <span className="text-xs font-bold text-slate-600 uppercase">
              Ahorro calculado automáticamente
            </span>
            <p className="mt-1 font-mono text-xl font-bold text-[#166534]">
              {resumen.porcentajeAhorro}% ({formatearUsd(resumen.ahorroUsd)})
            </p>
            <p className="text-xs text-slate-600">
              Sobre {formatearUsd(resumen.costoSinDescuento3Anos)} sin
              descuento
            </p>
          </div>
        </div>
      </section>

      {/* Cuentas de cobro: Pago Móvil y USDT */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Banknote className="size-5 text-ocean" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-ocean">
              Opción 1 — Pago Móvil (Venezuela)
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <CampoTexto
              id="cfg-pm-banco"
              label="Banco / Código"
              value={pagoMovilBanco}
              onChange={setPagoMovilBanco}
            />
            <CampoTexto
              id="cfg-pm-ci"
              label="Cédula / RIF"
              value={pagoMovilCedulaRif}
              onChange={setPagoMovilCedulaRif}
            />
            <CampoTexto
              id="cfg-pm-tel"
              label="Teléfono"
              value={pagoMovilTelefono}
              onChange={setPagoMovilTelefono}
            />
            <CampoTexto
              id="cfg-pm-titular"
              label="Titular"
              value={pagoMovilTitular}
              onChange={setPagoMovilTitular}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Coins className="size-5 text-ocean" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-ocean">
              Opción 2 — USDT Internacional (ERC-20)
            </h2>
          </div>

          <div className="space-y-3">
            <CampoTexto
              id="cfg-usdt-red"
              label="Red oficial"
              value={usdtRed}
              onChange={setUsdtRed}
            />
            <div className="space-y-1.5">
              <label
                htmlFor="cfg-usdt-dir"
                className="block text-sm font-semibold text-ocean"
              >
                Dirección de billetera ERC-20
              </label>
              <input
                id="cfg-usdt-dir"
                type="text"
                required
                value={usdtDireccion}
                onChange={(e) => setUsdtDireccion(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 font-mono text-xs text-ocean focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Control BCV + Marca y Consulta Gratuita */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-ocean">
              Control de Tasa BCV
            </h2>
            <button
              type="button"
              disabled={refrescandoBcv}
              onClick={() => void manejarRefrescarBcv()}
              className="boton-tactil inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-foam-dark bg-foam/60 px-3 py-1.5 text-xs font-bold text-ocean hover:bg-foam"
            >
              <RefreshCw
                className={cn("size-3.5", refrescandoBcv && "animate-spin")}
                aria-hidden="true"
              />
              <span>Consultar BCV en vivo</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setBcvModo("AUTO")}
              className={cn(
                "rounded-xl border-2 p-3 text-left text-xs transition-all",
                bcvModo === "AUTO"
                  ? "border-ocean bg-foam/70 font-bold text-ocean"
                  : "border-foam-dark bg-white text-slate-600"
              )}
            >
              <span className="block text-sm font-bold">AUTO (Oficial)</span>
              Consulta automática en ve.dolarapi.com (caché 15 min)
            </button>
            <button
              type="button"
              onClick={() => setBcvModo("MANUAL")}
              className={cn(
                "rounded-xl border-2 p-3 text-left text-xs transition-all",
                bcvModo === "MANUAL"
                  ? "border-ocean bg-sand-light font-bold text-ocean"
                  : "border-foam-dark bg-white text-slate-600"
              )}
            >
              <span className="block text-sm font-bold">MANUAL (Fija)</span>
              Usa una tasa fija definida por Super Admin
            </button>
          </div>

          {bcvModo === "MANUAL" ? (
            <CampoNumero
              id="cfg-bcv-manual"
              label="Tasa BCV manual (Bs. por 1 USD)"
              step="0.0001"
              value={bcvTasaManual}
              onChange={setBcvTasaManual}
              required
            />
          ) : null}

          <div className="rounded-xl border border-foam-dark bg-foam/40 p-3 text-xs text-slate-700">
            <p>
              <strong>Última tasa registrada:</strong>{" "}
              <span className="font-mono font-bold text-ocean">
                {tasaPreview?.tasa ?? configInicial.bcvUltimaTasa ?? "—"} Bs/USD
              </span>
            </p>
            <p className="mt-0.5 text-slate-500">
              Actualizada:{" "}
              {formatearFechaHora(
                tasaPreview?.fechaActualizacion ??
                  configInicial.bcvUltimaActualizacion
              )}
            </p>
          </div>
        </section>

        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <Settings className="size-5 text-ocean" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-ocean">
              Marca y acceso en consulta gratuita
            </h2>
          </div>

          <CampoTexto
            id="cfg-nombre-plat"
            label="Nombre de la plataforma"
            value={nombrePlataforma}
            onChange={setNombrePlataforma}
          />
          <CampoTexto
            id="cfg-subtitulo"
            label="Subtítulo institucional"
            value={subtituloMarca}
            onChange={setSubtituloMarca}
          />

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-foam-dark bg-foam/45 p-3">
            <input
              type="checkbox"
              checked={consultaGratuitaActiva}
              onChange={(e) => setConsultaGratuitaActiva(e.target.checked)}
              className="mt-0.5 size-4 rounded border-foam-dark text-ocean focus:ring-sun"
            />
            <div className="text-xs">
              <span className="block font-bold text-ocean">
                Permitir registro gratuito en modalidad Consulta
              </span>
              <span className="text-slate-600">
                Las federaciones nuevas pueden explorar eventos, resultados y
                PDFs gratis antes de activar temporada paga.
              </span>
            </div>
          </label>

          <div className="space-y-1.5">
            <label
              htmlFor="cfg-motivo"
              className="block text-sm font-semibold text-ocean"
            >
              Motivo del cambio (bitácora de auditoría)
            </label>
            <input
              id="cfg-motivo"
              type="text"
              maxLength={300}
              placeholder="Ej. Ajuste de tarifa 2027 / actualización de cuenta receptora"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2 text-sm text-ocean focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
            />
          </div>
        </section>
      </div>
    </form>
  );
}

function CampoTexto({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-ocean">
        {label}
      </label>
      <input
        id={id}
        type="text"
        required
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2 text-sm text-ocean focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
      />
    </div>
  );
}

function CampoNumero({
  id,
  label,
  value,
  onChange,
  step = "1",
  required = true,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  step?: string;
  required?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold text-ocean">
        {label}
      </label>
      <input
        id={id}
        type="number"
        step={step}
        min="0.0001"
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2 font-mono text-sm text-ocean focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
      />
    </div>
  );
}
