"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  aprobarDeclaracionAdminAction,
  crearDeclaracionAdminAction,
  editarDeclaracionAdminAction,
  eliminarDeclaracionAdminAction,
  rechazarDeclaracionAdminAction,
} from "@/app/(panel)/panel/super-admin/pagos/actions";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { DialogoModal } from "@/components/ui/DialogoModal";
import { useConfirmar } from "@/components/ui/ModalConfirmacion";
import { useToast } from "@/components/ui/ToastProvider";
import { formatearBs, formatearUsd } from "@/lib/utils";
import {
  formatearFechaCorta,
  formatearFechaHora,
  obtenerFechaHoyCaracas,
} from "./tipos";

export interface DeclaracionPagoAdminDTO {
  id: string;
  clienteId: string;
  clienteNombre: string;
  usuarioId: string;
  planTemporada: "ANUAL" | "TRIANUAL";
  metodoPago: "PAGO_MOVIL" | "USDT_ERC20";
  montoUsd: number;
  tasaBcv: number | null;
  montoBs: number | null;
  referencia: string;
  bancoORedOrigen: string | null;
  fechaPagoReportada: string;
  notasUsuario: string | null;
  estado: "PENDIENTE" | "APROBADO" | "RECHAZADO";
  fechaAprobacion: string | null;
  vigenciaDesde: string | null;
  vigenciaHasta: string | null;
  motivoRechazo: string | null;
  createdAt: string;
}

export interface ClienteBasicoDTO {
  id: string;
  nombre: string;
  esDemo: boolean;
}

/**
 * Consola de administración y aprobación de pagos por temporada de SUPER_ADMIN.
 */
export function SuperAdminPagosClient({
  declaraciones,
  clientes,
}: {
  declaraciones: DeclaracionPagoAdminDTO[];
  clientes: ClienteBasicoDTO[];
}) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();

  const [filtroEstado, setFiltroEstado] = React.useState<string>("TODOS");
  const [filtroMetodo, setFiltroMetodo] = React.useState<string>("TODOS");
  const [busqueda, setBusqueda] = React.useState("");
  const [procesandoId, setProcesandoId] = React.useState<string | null>(null);

  const [modalRechazo, setModalRechazo] = React.useState<DeclaracionPagoAdminDTO | null>(null);
  const [motivoRechazo, setMotivoRechazo] = React.useState("");

  const [modalEditar, setModalEditar] = React.useState<DeclaracionPagoAdminDTO | null>(null);
  const [editPlan, setEditPlan] = React.useState<"ANUAL" | "TRIANUAL">("ANUAL");
  const [editMetodo, setEditMetodo] = React.useState<"PAGO_MOVIL" | "USDT_ERC20">("PAGO_MOVIL");
  const [editReferencia, setEditReferencia] = React.useState("");
  const [editOrigen, setEditOrigen] = React.useState("");
  const [editFecha, setEditFecha] = React.useState("");
  const [editUsd, setEditUsd] = React.useState("");
  const [editTasa, setEditTasa] = React.useState("");
  const [editBs, setEditBs] = React.useState("");
  const [editNotas, setEditNotas] = React.useState("");
  const [guardandoEdicion, setGuardandoEdicion] = React.useState(false);

  const abrirEditarPago = (d: DeclaracionPagoAdminDTO) => {
    setEditPlan(d.planTemporada);
    setEditMetodo(d.metodoPago);
    setEditReferencia(d.referencia);
    setEditOrigen(d.bancoORedOrigen ?? "");
    setEditFecha(d.fechaPagoReportada.slice(0, 10));
    setEditUsd(String(d.montoUsd));
    setEditTasa(d.tasaBcv !== null ? String(d.tasaBcv) : "");
    setEditBs(d.montoBs !== null ? String(d.montoBs) : "");
    setEditNotas(d.notasUsuario ?? "");
    setModalEditar(d);
  };

  const manejarGuardarEdicion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalEditar) return;
    setGuardandoEdicion(true);
    try {
      const res = await editarDeclaracionAdminAction(modalEditar.id, {
        planTemporada: editPlan,
        metodoPago: editMetodo,
        referencia: editReferencia,
        bancoORedOrigen: editOrigen.trim() || null,
        fechaPagoReportada: editFecha,
        montoUsd: Number(editUsd),
        tasaBcv: editTasa.trim() ? Number(editTasa) : null,
        montoBs: editBs.trim() ? Number(editBs) : null,
        notasUsuario: editNotas.trim() || null,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Declaración actualizada.");
      setModalEditar(null);
      router.refresh();
    } finally {
      setGuardandoEdicion(false);
    }
  };

  const [modalNuevo, setModalNuevo] = React.useState(false);
  const clientesOperables = React.useMemo(
    () => clientes.filter((c) => !c.esDemo),
    [clientes]
  );
  const [nuevoClienteId, setNuevoClienteId] = React.useState(
    clientesOperables[0]?.id ?? ""
  );
  const [nuevoPlan, setNuevoPlan] = React.useState<"ANUAL" | "TRIANUAL">("TRIANUAL");
  const [nuevoMetodo, setNuevoMetodo] = React.useState<"PAGO_MOVIL" | "USDT_ERC20">("PAGO_MOVIL");
  const [nuevaReferencia, setNuevaReferencia] = React.useState("");
  const [nuevoOrigen, setNuevoOrigen] = React.useState("");
  const [nuevaFecha, setNuevaFecha] = React.useState(() =>
    obtenerFechaHoyCaracas()
  );
  const [nuevasNotas, setNuevasNotas] = React.useState("");
  const [creando, setCreando] = React.useState(false);

  const filtradas = React.useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return declaraciones.filter((d) => {
      if (filtroEstado !== "TODOS" && d.estado !== filtroEstado) return false;
      if (filtroMetodo !== "TODOS" && d.metodoPago !== filtroMetodo) return false;
      if (!q) return true;
      return (
        d.clienteNombre.toLowerCase().includes(q) ||
        d.referencia.toLowerCase().includes(q) ||
        (d.bancoORedOrigen ?? "").toLowerCase().includes(q)
      );
    });
  }, [declaraciones, filtroEstado, filtroMetodo, busqueda]);

  const manejarAprobar = async (item: DeclaracionPagoAdminDTO) => {
    const ok = await confirmar({
      titulo: "Aprobar pago y activar temporada",
      mensaje: `¿Confirmas la aprobación del pago ${item.referencia} (${formatearUsd(
        item.montoUsd
      )}) para "${item.clienteNombre}"? La vigencia de ${
        item.planTemporada === "TRIANUAL" ? "3 años" : "1 año"
      } comenzará desde este instante exacto.`,
      textoConfirmar: "Aprobar y activar",
      variante: "primario",
    });
    if (!ok) return;

    setProcesandoId(item.id);
    try {
      const res = await aprobarDeclaracionAdminAction(item.id);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Pago aprobado.");
      router.refresh();
    } finally {
      setProcesandoId(null);
    }
  };

  const manejarRechazar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalRechazo) return;
    setProcesandoId(modalRechazo.id);
    try {
      const res = await rechazarDeclaracionAdminAction(
        modalRechazo.id,
        motivoRechazo
      );
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Pago rechazado.");
      setModalRechazo(null);
      setMotivoRechazo("");
      router.refresh();
    } finally {
      setProcesandoId(null);
    }
  };

  const manejarEliminar = async (item: DeclaracionPagoAdminDTO) => {
    const ok = await confirmar({
      titulo: "Eliminar declaración de pago",
      mensaje: `Se eliminará permanentemente la declaración ${item.referencia} de "${item.clienteNombre}", quedando respaldo en auditoría.`,
      textoConfirmar: "Eliminar registro",
      variante: "peligro",
    });
    if (!ok) return;

    setProcesandoId(item.id);
    try {
      const res = await eliminarDeclaracionAdminAction(
        item.id,
        `Eliminación manual desde consola de pagos (${item.referencia})`
      );
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Registro eliminado.");
      router.refresh();
    } finally {
      setProcesandoId(null);
    }
  };

  const manejarCrear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevoClienteId) {
      toast.error("Selecciona un cliente válido.");
      return;
    }
    setCreando(true);
    try {
      const res = await crearDeclaracionAdminAction({
        clienteId: nuevoClienteId,
        planTemporada: nuevoPlan,
        metodoPago: nuevoMetodo,
        referencia: nuevaReferencia,
        bancoORedOrigen: nuevoOrigen.trim() || null,
        fechaPagoReportada: nuevaFecha,
        notasUsuario: nuevasNotas.trim() || null,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Declaración creada.");
      setModalNuevo(false);
      setNuevaReferencia("");
      setNuevoOrigen("");
      setNuevasNotas("");
      router.refresh();
    } finally {
      setCreando(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-foam-dark bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ocean">
            Pagos y activación de temporadas
          </h1>
          <p className="text-sm text-slate-600">
            Verifica referencias de Pago Móvil (BCV) o hashes USDT (ERC-20). Al
            aprobar, la vigencia inicia exactamente desde la fecha de aprobación.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setModalNuevo(true)}
          className="boton-tactil inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-ocean px-4 py-2 text-sm font-bold text-white hover:bg-ocean-deep"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>Registrar pago manual</span>
        </button>
      </div>

      {/* Filtros */}
      <div className="grid grid-cols-1 gap-3 rounded-2xl border border-foam-dark bg-white p-4 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por federación, referencia o banco..."
            className="w-full rounded-lg border border-foam-dark bg-white py-2 pl-9 pr-3 text-sm text-ocean focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
          />
        </div>

        <select
          aria-label="Filtrar por estado"
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          className="rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
        >
          <option value="TODOS">Todos los estados</option>
          <option value="PENDIENTE">Pendientes</option>
          <option value="APROBADO">Aprobados</option>
          <option value="RECHAZADO">Rechazados</option>
        </select>

        <select
          aria-label="Filtrar por método"
          value={filtroMetodo}
          onChange={(e) => setFiltroMetodo(e.target.value)}
          className="rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
        >
          <option value="TODOS">Todos los métodos</option>
          <option value="PAGO_MOVIL">Pago Móvil (VE)</option>
          <option value="USDT_ERC20">USDT (ERC-20)</option>
        </select>
      </div>

      {/* Listado */}
      {filtradas.length === 0 ? (
        <div className="rounded-2xl border border-foam-dark bg-white p-8 text-center text-sm text-slate-600">
          No hay declaraciones de pago que coincidan con los filtros actuales.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="tabla-responsive w-full text-left text-sm">
              <thead>
                <tr className="border-b border-foam-dark bg-foam/50 text-xs font-bold text-slate-600 uppercase">
                  <th className="px-4 py-3">Organización</th>
                  <th className="px-4 py-3">Temporada / Método</th>
                  <th className="px-4 py-3">Montos</th>
                  <th className="px-4 py-3">Referencia</th>
                  <th className="px-4 py-3">Estado / Vigencia</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-foam-dark/60">
                {filtradas.map((d) => (
                  <tr key={d.id} className="hover:bg-foam/25">
                    <td data-label="Organización" className="px-4 py-3.5">
                      <p className="font-bold text-ocean">{d.clienteNombre}</p>
                      <p className="text-xs text-slate-500">
                        Reportado: {formatearFechaCorta(d.fechaPagoReportada)} ·{" "}
                        {formatearFechaHora(d.createdAt)}
                      </p>
                    </td>
                    <td data-label="Temporada / Método" className="px-4 py-3.5">
                      <p className="font-semibold text-ocean">
                        {d.planTemporada === "TRIANUAL"
                          ? "Temporada 3 Años"
                          : "Temporada Anual"}
                      </p>
                      <p className="text-xs text-slate-600">
                        {d.metodoPago === "PAGO_MOVIL"
                          ? "Pago Móvil (VE)"
                          : "USDT ERC-20"}
                        {d.bancoORedOrigen ? ` · ${d.bancoORedOrigen}` : ""}
                      </p>
                    </td>
                    <td data-label="Montos" className="px-4 py-3.5 font-mono">
                      <p className="font-bold text-ocean">
                        {formatearUsd(d.montoUsd)}
                      </p>
                      {d.montoBs ? (
                        <p className="text-xs text-slate-600">
                          {formatearBs(d.montoBs)}
                          {d.tasaBcv ? ` (BCV ${d.tasaBcv})` : ""}
                        </p>
                      ) : null}
                    </td>
                    <td data-label="Referencia" className="px-4 py-3.5">
                      <p className="max-w-[200px] break-all font-mono text-xs font-semibold text-ocean">
                        {d.referencia}
                      </p>
                      {d.notasUsuario ? (
                        <p className="mt-1 max-w-[220px] text-xs text-slate-600">
                          {d.notasUsuario}
                        </p>
                      ) : null}
                    </td>
                    <td data-label="Estado / Vigencia" className="px-4 py-3.5">
                      <BadgeEstado estado={d.estado} tamano="sm" />
                      {d.estado === "APROBADO" &&
                      d.vigenciaDesde &&
                      d.vigenciaHasta ? (
                        <p className="mt-1 font-mono text-[11px] text-slate-600">
                          {formatearFechaCorta(d.vigenciaDesde)} →{" "}
                          {formatearFechaCorta(d.vigenciaHasta)}
                        </p>
                      ) : null}
                      {d.estado === "RECHAZADO" && d.motivoRechazo ? (
                        <p className="mt-1 max-w-[200px] text-xs text-coral">
                          Motivo: {d.motivoRechazo}
                        </p>
                      ) : null}
                    </td>
                    <td data-label="Acciones" className="px-4 py-3.5">
                      <div className="flex flex-wrap justify-end gap-2">
                        {d.estado === "PENDIENTE" ? (
                          <>
                            <button
                              type="button"
                              disabled={procesandoId === d.id}
                              onClick={() => void manejarAprobar(d)}
                              className="boton-tactil inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#15803d] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#166534] disabled:opacity-50"
                            >
                              <CheckCircle2
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              <span>Aprobar</span>
                            </button>
                            <button
                              type="button"
                              disabled={procesandoId === d.id}
                              onClick={() => {
                                setModalRechazo(d);
                                setMotivoRechazo("");
                              }}
                              className="boton-tactil inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-coral px-3 py-1.5 text-xs font-bold text-white hover:bg-[#d12d35] disabled:opacity-50"
                            >
                              <XCircle
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              <span>Rechazar</span>
                            </button>
                          </>
                        ) : null}

                        <button
                          type="button"
                          disabled={procesandoId === d.id}
                          onClick={() => abrirEditarPago(d)}
                          aria-label={`Editar declaración ${d.referencia}`}
                          className="boton-tactil inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-foam-dark bg-white px-2.5 py-1.5 text-xs font-semibold text-ocean hover:bg-foam disabled:opacity-50"
                        >
                          <Edit3 className="size-3.5" aria-hidden="true" />
                          <span>Editar</span>
                        </button>

                        <button
                          type="button"
                          disabled={procesandoId === d.id}
                          onClick={() => void manejarEliminar(d)}
                          aria-label={`Eliminar declaración ${d.referencia}`}
                          className="boton-tactil inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-coral/35 bg-white px-2.5 py-1.5 text-xs font-semibold text-coral hover:bg-coral/10 disabled:opacity-50"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                          <span>Eliminar</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal motivo de rechazo */}
      <DialogoModal
        abierto={Boolean(modalRechazo)}
        alCerrar={() => setModalRechazo(null)}
        titulo="Rechazar declaración de pago"
        descripcion={
          modalRechazo
            ? `Indica el motivo del rechazo para ${modalRechazo.clienteNombre} (Ref. ${modalRechazo.referencia}).`
            : undefined
        }
      >
        <form onSubmit={manejarRechazar} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="motivo-rechazo-input"
              className="block text-sm font-semibold text-ocean"
            >
              Motivo del rechazo <span className="text-coral">*</span>
            </label>
            <textarea
              id="motivo-rechazo-input"
              rows={3}
              required
              minLength={3}
              maxLength={300}
              placeholder="Ej. Referencia no localizada en estado de cuenta / monto incompleto..."
              value={motivoRechazo}
              onChange={(e) => setMotivoRechazo(e.target.value)}
              className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2 text-sm text-ocean focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalRechazo(null)}
              className="boton-tactil min-h-[40px] rounded-xl border border-foam-dark px-4 py-2 text-sm font-semibold text-ocean"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={Boolean(procesandoId)}
              className="boton-tactil min-h-[40px] rounded-xl bg-coral px-4 py-2 text-sm font-bold text-white hover:bg-[#d12d35] disabled:opacity-50"
            >
              Confirmar rechazo
            </button>
          </div>
        </form>
      </DialogoModal>

      {/* Modal nueva declaración manual */}
      <DialogoModal
        abierto={modalNuevo}
        alCerrar={() => setModalNuevo(false)}
        titulo="Registrar pago en nombre de un cliente"
        tamano="lg"
      >
        <form onSubmit={manejarCrear} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="nuevo-pago-cliente"
                className="block text-sm font-semibold text-ocean"
              >
                Organización cliente
              </label>
              <select
                id="nuevo-pago-cliente"
                required
                value={nuevoClienteId}
                onChange={(e) => setNuevoClienteId(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2.5 text-sm text-ocean"
              >
                {clientesOperables.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="nuevo-pago-plan"
                className="block text-sm font-semibold text-ocean"
              >
                Temporada
              </label>
              <select
                id="nuevo-pago-plan"
                value={nuevoPlan}
                onChange={(e) =>
                  setNuevoPlan(
                    e.target.value === "ANUAL" ? "ANUAL" : "TRIANUAL"
                  )
                }
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2.5 text-sm text-ocean"
              >
                <option value="ANUAL">Temporada Anual</option>
                <option value="TRIANUAL">Temporada 3 Años</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="nuevo-pago-metodo"
                className="block text-sm font-semibold text-ocean"
              >
                Método de pago
              </label>
              <select
                id="nuevo-pago-metodo"
                value={nuevoMetodo}
                onChange={(e) =>
                  setNuevoMetodo(
                    e.target.value === "USDT_ERC20"
                      ? "USDT_ERC20"
                      : "PAGO_MOVIL"
                  )
                }
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2.5 text-sm text-ocean"
              >
                <option value="PAGO_MOVIL">Pago Móvil (VE)</option>
                <option value="USDT_ERC20">USDT (ERC-20)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="nuevo-pago-ref"
                className="block text-sm font-semibold text-ocean"
              >
                Referencia / Hash <span className="text-coral">*</span>
              </label>
              <input
                id="nuevo-pago-ref"
                type="text"
                required
                minLength={4}
                value={nuevaReferencia}
                onChange={(e) => setNuevaReferencia(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm font-mono text-ocean"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="nuevo-pago-fecha"
                className="block text-sm font-semibold text-ocean"
              >
                Fecha del pago
              </label>
              <input
                id="nuevo-pago-fecha"
                type="date"
                required
                value={nuevaFecha}
                onChange={(e) => setNuevaFecha(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="nuevo-pago-origen"
                className="block text-sm font-semibold text-ocean"
              >
                Banco o red de origen
              </label>
              <input
                id="nuevo-pago-origen"
                type="text"
                value={nuevoOrigen}
                onChange={(e) => setNuevoOrigen(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="nuevo-pago-notas"
                className="block text-sm font-semibold text-ocean"
              >
                Notas
              </label>
              <textarea
                id="nuevo-pago-notas"
                rows={2}
                value={nuevasNotas}
                onChange={(e) => setNuevasNotas(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalNuevo(false)}
              className="boton-tactil min-h-[40px] rounded-xl border border-foam-dark px-4 py-2 text-sm font-semibold text-ocean"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={creando}
              className="boton-tactil min-h-[40px] rounded-xl bg-sun px-5 py-2 text-sm font-bold text-ocean-deep hover:bg-sun-dark disabled:opacity-50"
            >
              {creando ? "Guardando..." : "Registrar declaración"}
            </button>
          </div>
        </form>
      </DialogoModal>

      {/* Modal Editar Declaración */}
      <DialogoModal
        abierto={Boolean(modalEditar)}
        alCerrar={() => setModalEditar(null)}
        tamano="lg"
        titulo={
          modalEditar
            ? `Editar declaración ${modalEditar.referencia}`
            : "Editar declaración"
        }
        descripcion="Los cambios quedan registrados con snapshot Antes/Después en la bitácora."
      >
        <form onSubmit={manejarGuardarEdicion} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="edit-pago-plan"
                className="block text-sm font-semibold text-ocean"
              >
                Plan
              </label>
              <select
                id="edit-pago-plan"
                value={editPlan}
                onChange={(e) =>
                  setEditPlan(e.target.value as "ANUAL" | "TRIANUAL")
                }
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
              >
                <option value="ANUAL">Temporada Anual</option>
                <option value="TRIANUAL">Temporada 3 Años</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-pago-metodo"
                className="block text-sm font-semibold text-ocean"
              >
                Método de pago
              </label>
              <select
                id="edit-pago-metodo"
                value={editMetodo}
                onChange={(e) =>
                  setEditMetodo(e.target.value as "PAGO_MOVIL" | "USDT_ERC20")
                }
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
              >
                <option value="PAGO_MOVIL">Pago Móvil (VE)</option>
                <option value="USDT_ERC20">USDT (ERC-20)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-pago-ref"
                className="block text-sm font-semibold text-ocean"
              >
                Referencia / TX hash *
              </label>
              <input
                id="edit-pago-ref"
                type="text"
                required
                value={editReferencia}
                onChange={(e) => setEditReferencia(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 font-mono text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-pago-fecha"
                className="block text-sm font-semibold text-ocean"
              >
                Fecha del pago *
              </label>
              <input
                id="edit-pago-fecha"
                type="date"
                required
                value={editFecha}
                onChange={(e) => setEditFecha(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-pago-usd"
                className="block text-sm font-semibold text-ocean"
              >
                Monto USD *
              </label>
              <input
                id="edit-pago-usd"
                type="number"
                step="0.01"
                required
                value={editUsd}
                onChange={(e) => setEditUsd(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 font-mono text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-pago-tasa"
                className="block text-sm font-semibold text-ocean"
              >
                Tasa BCV (opcional)
              </label>
              <input
                id="edit-pago-tasa"
                type="number"
                step="0.01"
                value={editTasa}
                onChange={(e) => setEditTasa(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 font-mono text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-pago-bs"
                className="block text-sm font-semibold text-ocean"
              >
                Monto Bs (opcional)
              </label>
              <input
                id="edit-pago-bs"
                type="number"
                step="0.01"
                value={editBs}
                onChange={(e) => setEditBs(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 font-mono text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="edit-pago-origen"
                className="block text-sm font-semibold text-ocean"
              >
                Banco o red de origen
              </label>
              <input
                id="edit-pago-origen"
                type="text"
                value={editOrigen}
                onChange={(e) => setEditOrigen(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="edit-pago-notas"
                className="block text-sm font-semibold text-ocean"
              >
                Notas
              </label>
              <textarea
                id="edit-pago-notas"
                rows={2}
                value={editNotas}
                onChange={(e) => setEditNotas(e.target.value)}
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalEditar(null)}
              className="boton-tactil min-h-[40px] rounded-xl border border-foam-dark px-4 py-2 text-sm font-semibold text-ocean"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardandoEdicion}
              className="boton-tactil min-h-[40px] rounded-xl bg-ocean px-5 py-2 text-sm font-bold text-white hover:bg-ocean-light disabled:opacity-50"
            >
              {guardandoEdicion ? "Guardando..." : "Guardar cambios"}
            </button>
          </div>
        </form>
      </DialogoModal>
    </div>
  );
}
