import type { Metadata } from "next";
import Link from "next/link";
import {
  Award,
  CheckCircle2,
  Coins,
  CreditCard,
  ShieldCheck,
  Smartphone,
  Sparkles,
  XCircle,
} from "lucide-react";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { CopiarDatoBtn } from "@/components/public/CopiarDatoBtn";
import { formatearBs, formatearUsd } from "@/lib/utils";
import { obtenerDatosComercialesPublicos } from "../_lib/tarifas";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Planes y tarifas BCV",
  description:
    "Comparativa de Consulta Gratuita, Temporada Anual y Temporada 3 Años con tasa oficial BCV en tiempo real y métodos Pago Móvil y USDT ERC-20.",
};

const FILAS_COMPARATIVA = [
  {
    capacidad: "Podio en vivo (SSE), cronograma, series y progresión",
    consulta: true,
    anual: true,
    trianual: true,
  },
  {
    capacidad: "Descarga de los 4 documentos PDF oficiales",
    consulta: true,
    anual: true,
    trianual: true,
  },
  {
    capacidad: "Creación y publicación de campeonatos propios",
    consulta: false,
    anual: true,
    trianual: true,
  },
  {
    capacidad: "Sorteo de series y generación automática de progresión",
    consulta: false,
    anual: true,
    trianual: true,
  },
  {
    capacidad: "Panel Juez móvil en playa (captura de olas e interferencias)",
    consulta: false,
    anual: true,
    trianual: true,
  },
  {
    capacidad: "Bitácora de auditoría y gestión de clubes / atletas",
    consulta: false,
    anual: true,
    trianual: true,
  },
  {
    capacidad: "Tarifa protegida multianual con ahorro directo",
    consulta: false,
    anual: false,
    trianual: true,
  },
];

/**
 * Página pública de comparativa de planes, conversión en Bolívares vía BCV
 * y datos oficiales receptores para Pago Móvil y USDT ERC-20.
 */
export default async function PlanesPage() {
  const { config, resumenPrecios, bcv } =
    await obtenerDatosComercialesPublicos();
  const tasaBcv = bcv?.tasa ?? null;

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
      {/* Cabecera */}
      <header className="rounded-2xl bg-ocean p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="space-y-2">
            <p className="font-mono text-xs font-bold tracking-wider text-sun uppercase">
              Tarifas vigentes · SISTEMAS JH
            </p>
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Planes por temporada y pagos oficiales
            </h1>
            <p className="max-w-2xl text-sm text-foam-dark sm:text-base">
              Inicia gratis en modalidad de consulta y activa tu temporada Anual
              o de 3 Años cuando tu federación o club publique campeonatos. La
              vigencia inicia exactamente desde la fecha de aprobación del pago.
            </p>
          </div>

          <div className="rounded-xl border border-sun/45 bg-ocean-deep/80 px-4 py-3 text-xs">
            <div className="flex items-center gap-2 font-semibold text-sun">
              <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
              <span>Tasa Oficial BCV</span>
            </div>
            {bcv ? (
              <div className="mt-1 space-y-0.5">
                <p className="font-mono text-lg font-bold text-white">
                  {formatearBs(bcv.tasa)} / USD
                </p>
                <p className="text-[11px] text-foam-dark">
                  {bcv.fuente} · Modo {bcv.modo}
                </p>
              </div>
            ) : (
              <p className="mt-1 text-foam-dark">
                Consulta en línea temporalmente no disponible.
              </p>
            )}
          </div>
        </div>
      </header>

      {/* Tarjetas de planes */}
      <section aria-label="Tarjetas de planes" className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Consulta gratuita */}
        <article className="flex flex-col justify-between rounded-2xl border border-foam-dark bg-white p-6 shadow-xs">
          <div>
            <BadgeEstado estado="CONSULTA_GRATUITA" tamano="sm" />
            <h2 className="mt-4 font-display text-2xl font-bold text-ocean">
              Consulta Gratuita
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Acceso sin costo para federaciones y clubes que consultan eventos
              públicos y descargan PDFs oficiales desde el panel.
            </p>
            <p className="mt-6 font-mono text-3xl font-extrabold text-ocean">
              $0.00
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Modalidad de entrada inmediata (solo lectura operativa)
            </p>
          </div>

          <div className="mt-8">
            <Link
              href="/registro"
              className="boton-tactil inline-flex min-h-[46px] w-full items-center justify-center rounded-xl border border-ocean bg-white px-4 py-2.5 font-display text-sm font-bold text-ocean hover:bg-foam"
            >
              {config.consultaGratuitaActiva
                ? "Crear cuenta gratuita"
                : "Iniciar sesión"}
            </Link>
          </div>
        </article>

        {/* Temporada Anual */}
        <article className="flex flex-col justify-between rounded-2xl border border-foam-dark bg-white p-6 shadow-xs">
          <div>
            <BadgeEstado
              estado="ACTIVO"
              etiqueta={`${resumenPrecios.mesesAnual} meses`}
              tamano="sm"
            />
            <h2 className="mt-4 font-display text-2xl font-bold text-ocean">
              Temporada Anual
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Operación completa durante {resumenPrecios.mesesAnual} meses para
              organizar válidos nacionales, sorteos y captura de olas en vivo.
            </p>

            <div className="mt-6 space-y-1">
              <p className="font-mono text-3xl font-extrabold text-ocean">
                {formatearUsd(resumenPrecios.precioAnualUsd)}
              </p>
              <p className="font-mono text-xs font-semibold text-ocean-light">
                {formatearUsd(resumenPrecios.mensualAnual)} / mes equivalente
              </p>
              {tasaBcv ? (
                <p className="font-mono text-sm font-bold text-[#15803d]">
                  {formatearBs(resumenPrecios.precioAnualUsd * tasaBcv)}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-8">
            <Link
              href="/registro"
              className="boton-tactil inline-flex min-h-[46px] w-full items-center justify-center rounded-xl bg-ocean px-4 py-2.5 font-display text-sm font-bold text-white hover:bg-ocean-deep"
            >
              Solicitar Temporada Anual
            </Link>
          </div>
        </article>

        {/* Temporada 3 Años */}
        <article className="flex flex-col justify-between rounded-2xl border-2 border-sun-dark bg-ocean p-6 text-white shadow-xl">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sun px-3 py-1 font-display text-xs font-bold text-ocean-deep">
                <Award className="size-3.5" aria-hidden="true" />
                <span>Ahorras {resumenPrecios.porcentajeAhorro}%</span>
              </span>
              <span className="font-mono text-xs font-bold text-sun">
                {resumenPrecios.meses3Anos} meses
              </span>
            </div>

            <h2 className="mt-4 font-display text-2xl font-bold text-white">
              Temporada 3 Años
            </h2>
            <p className="mt-2 text-sm text-foam-dark">
              Cobertura multianual de {resumenPrecios.meses3Anos} meses con
              ahorro directo de{" "}
              <strong className="text-sun">
                {formatearUsd(resumenPrecios.ahorroUsd)}
              </strong>{" "}
              frente al pago anual consecutivo.
            </p>

            <div className="mt-6 space-y-1">
              <p className="font-mono text-3xl font-extrabold text-sun">
                {formatearUsd(resumenPrecios.precio3AnosUsd)}
              </p>
              <p className="font-mono text-xs font-semibold text-foam">
                {formatearUsd(resumenPrecios.mensual3Anos)} / mes equivalente
              </p>
              {tasaBcv ? (
                <p className="font-mono text-sm font-bold text-sun">
                  {formatearBs(resumenPrecios.precio3AnosUsd * tasaBcv)}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-8">
            <Link
              href="/registro"
              className="boton-tactil inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-sun px-4 py-2.5 font-display text-sm font-bold text-ocean-deep hover:bg-sun-dark"
            >
              <Sparkles className="size-4" aria-hidden="true" />
              <span>Activar Temporada 3 Años</span>
            </Link>
          </div>
        </article>
      </section>

      {/* Tabla comparativa */}
      <section aria-labelledby="titulo-comparativa" className="space-y-4">
        <h2
          id="titulo-comparativa"
          className="font-display text-2xl font-bold text-ocean"
        >
          Comparativa detallada de capacidades
        </h2>

        <div className="overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs">
          <div className="tabla-contenedor">
            <table className="tabla-responsive w-full border-collapse text-sm">
              <thead>
                <tr className="border-b-2 border-foam-dark bg-ocean text-left text-xs font-bold text-white uppercase">
                  <th className="px-4 py-4">Capacidad</th>
                  <th className="px-4 py-4 text-center">Consulta Gratuita</th>
                  <th className="px-4 py-4 text-center">Temporada Anual</th>
                  <th className="px-4 py-4 text-center text-sun">
                    Temporada 3 Años
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-foam-dark/70">
                {FILAS_COMPARATIVA.map((fila) => (
                  <tr key={fila.capacidad} className="hover:bg-foam/35">
                    <td
                      data-label="Capacidad"
                      className="px-4 py-3.5 font-medium text-ocean"
                    >
                      {fila.capacidad}
                    </td>
                    <td
                      data-label="Consulta Gratuita"
                      className="px-4 py-3.5 text-center"
                    >
                      {fila.consulta ? (
                        <CheckCircle2
                          className="mx-auto size-5 text-[#15803d]"
                          aria-label="Incluido"
                        />
                      ) : (
                        <XCircle
                          className="mx-auto size-5 text-slate-300"
                          aria-label="No incluido"
                        />
                      )}
                    </td>
                    <td
                      data-label="Temporada Anual"
                      className="px-4 py-3.5 text-center"
                    >
                      {fila.anual ? (
                        <CheckCircle2
                          className="mx-auto size-5 text-[#15803d]"
                          aria-label="Incluido"
                        />
                      ) : (
                        <XCircle
                          className="mx-auto size-5 text-slate-300"
                          aria-label="No incluido"
                        />
                      )}
                    </td>
                    <td
                      data-label="Temporada 3 Años"
                      className="px-4 py-3.5 text-center"
                    >
                      {fila.trianual ? (
                        <CheckCircle2
                          className="mx-auto size-5 text-[#15803d]"
                          aria-label="Incluido"
                        />
                      ) : (
                        <XCircle
                          className="mx-auto size-5 text-slate-300"
                          aria-label="No incluido"
                        />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Datos oficiales para Pago Móvil y USDT ERC-20 */}
      <section aria-labelledby="titulo-metodos-pago" className="space-y-5">
        <div className="space-y-1">
          <h2
            id="titulo-metodos-pago"
            className="font-display text-2xl font-bold text-ocean"
          >
            Canales de pago verificados
          </h2>
          <p className="text-sm text-slate-600">
            Una vez registrado, podrás reportar tu referencia o hash desde el
            panel privado para activar tu licencia al instante tras la
            validación.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Pago Móvil */}
          <article className="rounded-2xl border border-foam-dark bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-3 border-b border-foam-dark pb-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-ocean text-sun">
                  <Smartphone className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-ocean">
                    Pago Móvil (Venezuela)
                  </h3>
                  <p className="text-xs text-slate-600">
                    Calculado a la tasa oficial BCV vigente
                  </p>
                </div>
              </div>
              <CreditCard className="size-5 text-ocean-light" aria-hidden="true" />
            </div>

            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-foam/55 px-3.5 py-2.5">
                <dt className="font-medium text-slate-600">Banco</dt>
                <dd className="flex items-center gap-2 font-mono font-bold text-ocean">
                  <span>{config.pagoMovilBanco}</span>
                  <CopiarDatoBtn valor={config.pagoMovilBanco} etiqueta="Banco" />
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-foam/55 px-3.5 py-2.5">
                <dt className="font-medium text-slate-600">Cédula / RIF</dt>
                <dd className="flex items-center gap-2 font-mono font-bold text-ocean">
                  <span>{config.pagoMovilCedulaRif}</span>
                  <CopiarDatoBtn
                    valor={config.pagoMovilCedulaRif}
                    etiqueta="Cédula/RIF"
                  />
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-foam/55 px-3.5 py-2.5">
                <dt className="font-medium text-slate-600">Teléfono</dt>
                <dd className="flex items-center gap-2 font-mono font-bold text-ocean">
                  <span>{config.pagoMovilTelefono}</span>
                  <CopiarDatoBtn
                    valor={config.pagoMovilTelefono}
                    etiqueta="Teléfono Pago Móvil"
                  />
                </dd>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-foam/55 px-3.5 py-2.5">
                <dt className="font-medium text-slate-600">Titular</dt>
                <dd className="font-semibold text-ocean">
                  {config.pagoMovilTitular}
                </dd>
              </div>
            </dl>

            {tasaBcv ? (
              <div className="mt-4 grid grid-cols-1 gap-2.5 rounded-xl border border-sun-dark/35 bg-sand-light p-3.5 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-slate-600">Monto Anual en Bs:</span>
                  <p className="font-mono text-sm font-bold text-ocean">
                    {formatearBs(resumenPrecios.precioAnualUsd * tasaBcv)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-600">Monto 3 Años en Bs:</span>
                  <p className="font-mono text-sm font-bold text-ocean">
                    {formatearBs(resumenPrecios.precio3AnosUsd * tasaBcv)}
                  </p>
                </div>
              </div>
            ) : null}
          </article>

          {/* USDT ERC-20 */}
          <article className="rounded-2xl border border-foam-dark bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between gap-3 border-b border-foam-dark pb-4">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl bg-sun text-ocean-deep">
                  <Coins className="size-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold text-ocean">
                    USDT ({config.usdtRed})
                  </h3>
                  <p className="text-xs text-slate-600">
                    Transferencia directa en dólares digitales
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-foam/55 px-3.5 py-2.5">
                <span className="font-medium text-slate-600">Red confirmada</span>
                <span className="font-mono font-bold text-ocean">
                  {config.usdtRed}
                </span>
              </div>

              <div className="space-y-2 rounded-xl bg-foam/55 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-600">
                    Dirección de billetera
                  </span>
                  <CopiarDatoBtn
                    valor={config.usdtDireccion}
                    etiqueta="Dirección USDT ERC-20"
                  />
                </div>
                <p className="break-all font-mono text-xs font-bold text-ocean">
                  {config.usdtDireccion}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-foam-dark bg-sand-light p-3.5 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-slate-600">Temporada Anual:</span>
                  <p className="font-mono text-sm font-bold text-ocean">
                    {formatearUsd(resumenPrecios.precioAnualUsd)} USDT
                  </p>
                </div>
                <div>
                  <span className="text-slate-600">Temporada 3 Años:</span>
                  <p className="font-mono text-sm font-bold text-ocean">
                    {formatearUsd(resumenPrecios.precio3AnosUsd)} USDT
                  </p>
                </div>
              </div>
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
