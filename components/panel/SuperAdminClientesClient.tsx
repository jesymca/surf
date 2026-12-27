"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  CalendarRange,
  Edit3,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import {
  crearClienteAdminAction,
  editarClienteAdminAction,
  editarVigenciaClienteAdminAction,
  eliminarDefinitivamenteClienteAdminAction,
  eliminarORestaurarClienteAdminAction,
} from "@/app/(panel)/panel/super-admin/clientes/actions";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { CampoContrasena } from "@/components/ui/CampoContrasena";
import { DialogoModal } from "@/components/ui/DialogoModal";
import { useConfirmar } from "@/components/ui/ModalConfirmacion";
import { useToast } from "@/components/ui/ToastProvider";
import {
  aFechaInputCaracas,
  fechaYmdAIsoCaracas,
  formatearFechaCorta,
  obtenerFechaHoyCaracas,
} from "./tipos";

export interface ClienteAdminDTO {
  id: string;
  nombre: string;
  slug: string;
  tipo: "FEDERACION" | "CLUB" | "ORGANIZADOR_INDEPENDIENTE";
  rif: string | null;
  pais: string;
  emailContacto: string;
  telefonoContacto: string | null;
  temporadaPlan: "GRATUITO" | "ANUAL" | "TRIANUAL";
  estadoSuscripcion:
    | "CONSULTA_GRATUITA"
    | "PENDIENTE_PAGO"
    | "ACTIVO"
    | "VENCIDO"
    | "SUSPENDIDO";
  esDemo: boolean;
  suscripcionInicioAt: string | null;
  suscripcionFinAt: string | null;
  activo: boolean;
  deletedAt: string | null;
  totalUsuarios: number;
  totalEventos: number;
}

/**
 * Consola CRUD completa de organizaciones clientes y sus vigencias para SUPER_ADMIN.
 */
export function SuperAdminClientesClient({
  clientes,
}: {
  clientes: ClienteAdminDTO[];
}) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();

  const [busqueda, setBusqueda] = React.useState("");
  const [filtroEstado, setFiltroEstado] = React.useState("TODOS");
  const [mostrarArchivados, setMostrarArchivados] = React.useState(false);

  const [modalForm, setModalForm] = React.useState<
    | { modo: "CREAR" }
    | { modo: "EDITAR"; cliente: ClienteAdminDTO }
    | null
  >(null);
  const [modalVigencia, setModalVigencia] =
    React.useState<ClienteAdminDTO | null>(null);

  // Campos formulario crear/editar
  const [nombre, setNombre] = React.useState("");
  const [tipo, setTipo] = React.useState<
    "FEDERACION" | "CLUB" | "ORGANIZADOR_INDEPENDIENTE"
  >("FEDERACION");
  const [rif, setRif] = React.useState("");
  const [pais, setPais] = React.useState("VE");
  const [emailContacto, setEmailContacto] = React.useState("");
  const [telefonoContacto, setTelefonoContacto] = React.useState("");
  const [temporadaPlan, setTemporadaPlan] = React.useState<
    "GRATUITO" | "ANUAL" | "TRIANUAL"
  >("GRATUITO");
  const [estadoSuscripcion, setEstadoSuscripcion] = React.useState<
    "CONSULTA_GRATUITA" | "PENDIENTE_PAGO" | "ACTIVO" | "VENCIDO" | "SUSPENDIDO"
  >("CONSULTA_GRATUITA");
  const [activo, setActivo] = React.useState(true);
  const [motivo, setMotivo] = React.useState("");
  const [crearAdmin, setCrearAdmin] = React.useState(true);
  const [adminNombre, setAdminNombre] = React.useState("");
  const [adminEmail, setAdminEmail] = React.useState("");
  const [adminPassword, setAdminPassword] = React.useState("");
  const [adminDebeCambiar, setAdminDebeCambiar] = React.useState(true);

  // Campos vigencia
  const [vigEstado, setVigEstado] = React.useState<
    "CONSULTA_GRATUITA" | "PENDIENTE_PAGO" | "ACTIVO" | "VENCIDO" | "SUSPENDIDO"
  >("ACTIVO");
  const [vigTemporada, setVigTemporada] = React.useState<
    "GRATUITO" | "ANUAL" | "TRIANUAL"
  >("ANUAL");
  const [vigInicio, setVigInicio] = React.useState("");
  const [vigFin, setVigFin] = React.useState("");
  const [vigActivo, setVigActivo] = React.useState(true);
  const [vigMotivo, setVigMotivo] = React.useState("");

  const [guardando, setGuardando] = React.useState(false);

  const abrirCrear = () => {
    setNombre("");
    setTipo("FEDERACION");
    setRif("");
    setPais("VE");
    setEmailContacto("");
    setTelefonoContacto("");
    setTemporadaPlan("GRATUITO");
    setEstadoSuscripcion("CONSULTA_GRATUITA");
    setActivo(true);
    setMotivo("");
    setCrearAdmin(true);
    setAdminNombre("");
    setAdminEmail("");
    setAdminPassword("");
    setAdminDebeCambiar(true);
    setModalForm({ modo: "CREAR" });
  };

  const abrirEditar = (c: ClienteAdminDTO) => {
    setNombre(c.nombre);
    setTipo(c.tipo);
    setRif(c.rif ?? "");
    setPais(c.pais);
    setEmailContacto(c.emailContacto);
    setTelefonoContacto(c.telefonoContacto ?? "");
    setTemporadaPlan(c.temporadaPlan);
    setEstadoSuscripcion(c.estadoSuscripcion);
    setActivo(c.activo);
    setMotivo("");
    setModalForm({ modo: "EDITAR", cliente: c });
  };

  const abrirVigencia = (c: ClienteAdminDTO) => {
    setVigEstado(c.estadoSuscripcion);
    setVigTemporada(c.temporadaPlan);
    setVigInicio(
      aFechaInputCaracas(c.suscripcionInicioAt) || obtenerFechaHoyCaracas()
    );
    setVigFin(aFechaInputCaracas(c.suscripcionFinAt));
    setVigActivo(c.activo);
    setVigMotivo("");
    setModalVigencia(c);
  };

  const filtrados = React.useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return clientes.filter((c) => {
      if (!mostrarArchivados && c.deletedAt) return false;
      if (mostrarArchivados && !c.deletedAt) return false;
      if (filtroEstado !== "TODOS" && c.estadoSuscripcion !== filtroEstado) {
        return false;
      }
      if (!q) return true;
      return (
        c.nombre.toLowerCase().includes(q) ||
        c.emailContacto.toLowerCase().includes(q) ||
        (c.rif ?? "").toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q)
      );
    });
  }, [clientes, busqueda, filtroEstado, mostrarArchivados]);

  const manejarGuardarForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalForm) return;
    setGuardando(true);
    try {
      const payloadCliente = {
        nombre,
        tipo,
        rif: rif.trim().toUpperCase() || null,
        pais,
        emailContacto,
        telefonoContacto: telefonoContacto.trim() || null,
        temporadaPlan,
        estadoSuscripcion,
        activo,
        motivo: motivo.trim() || undefined,
      };

      const res =
        modalForm.modo === "CREAR"
          ? await crearClienteAdminAction({
              cliente: payloadCliente,
              adminInicial: crearAdmin
                ? {
                    nombre: adminNombre,
                    email: adminEmail,
                    password: adminPassword,
                    passwordDebeCambiar: adminDebeCambiar,
                  }
                : undefined,
            })
          : await editarClienteAdminAction(modalForm.cliente.id, {
              ...payloadCliente,
              suscripcionInicioAt: modalForm.cliente.suscripcionInicioAt,
              suscripcionFinAt: modalForm.cliente.suscripcionFinAt,
            });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Operación completada.");
      setModalForm(null);
      router.refresh();
    } finally {
      setGuardando(false);
    }
  };

  const manejarGuardarVigencia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalVigencia) return;
    if (vigInicio && vigFin && vigFin < vigInicio) {
      toast.error("La fecha de fin no puede ser anterior a la fecha de inicio.");
      return;
    }
    setGuardando(true);
    try {
      const inicioIso = vigInicio ? fechaYmdAIsoCaracas(vigInicio, false) : null;
      const finIso = vigFin ? fechaYmdAIsoCaracas(vigFin, true) : null;

      const res = await editarVigenciaClienteAdminAction(modalVigencia.id, {
        estadoSuscripcion: vigEstado,
        temporadaPlan: vigTemporada,
        suscripcionInicioAt: inicioIso,
        suscripcionFinAt: finIso,
        activo: vigActivo,
        motivo: vigMotivo.trim() || undefined,
      });

      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Vigencia actualizada.");
      setModalVigencia(null);
      router.refresh();
    } finally {
      setGuardando(false);
    }
  };

  const manejarArchivarORestaurar = async (
    c: ClienteAdminDTO,
    op: "ELIMINAR" | "RESTAURAR"
  ) => {
    const ok = await confirmar({
      titulo:
        op === "ELIMINAR"
          ? "Archivar organización cliente"
          : "Restaurar organización cliente",
      mensaje:
        op === "ELIMINAR"
          ? `¿Confirmas archivar a "${c.nombre}"? Sus usuarios no podrán operar hasta que sea restaurada.`
          : `¿Deseas restaurar y reactivar a "${c.nombre}"?`,
      textoConfirmar: op === "ELIMINAR" ? "Archivar" : "Restaurar",
      variante: op === "ELIMINAR" ? "peligro" : "primario",
    });
    if (!ok) return;

    const res = await eliminarORestaurarClienteAdminAction(c.id, op);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.exito(res.mensaje ?? "Listo.");
    router.refresh();
  };

  const manejarEliminarDefinitivo = async (c: ClienteAdminDTO) => {
    const ok = await confirmar({
      titulo: "Eliminar organización definitivamente",
      mensaje: `¿Confirmas eliminar permanentemente a "${c.nombre}"${c.rif ? ` (RIF ${c.rif})` : ""}? Se eliminarán sus campeonatos, usuarios vinculados y archivos asociados en R2. Esta acción queda registrada en auditoría y no se puede deshacer.`,
      textoConfirmar: "Eliminar definitivamente",
      variante: "peligro",
    });
    if (!ok) return;

    const res = await eliminarDefinitivamenteClienteAdminAction(c.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.exito(res.mensaje ?? "Organización eliminada.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-foam-dark bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ocean">
            Clientes y federaciones
          </h1>
          <p className="text-sm text-slate-600">
            Gestión integral de organizaciones, planes, fechas de vigencia y
            estados comerciales con trazabilidad completa en auditoría.
          </p>
        </div>

        <button
          type="button"
          onClick={abrirCrear}
          className="boton-tactil inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-ocean px-4 py-2 text-sm font-bold text-white hover:bg-ocean-deep"
        >
          <Plus className="size-4 text-sun" aria-hidden="true" />
          <span>Nuevo cliente</span>
        </button>
      </div>

      {/* Filtros */}
      <div className="flex flex-col gap-3 rounded-2xl border border-foam-dark bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, slug o correo..."
            className="w-full rounded-lg border border-foam-dark bg-white py-2 pl-9 pr-3 text-sm text-ocean focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
          />
        </div>

        <select
          aria-label="Filtrar por estado de suscripción"
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          className="rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
        >
          <option value="TODOS">Todos los estados</option>
          <option value="ACTIVO">Activos</option>
          <option value="CONSULTA_GRATUITA">Consulta gratuita</option>
          <option value="PENDIENTE_PAGO">Pendiente de pago</option>
          <option value="VENCIDO">Vencidos</option>
          <option value="SUSPENDIDO">Suspendidos</option>
        </select>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ocean">
          <input
            type="checkbox"
            checked={mostrarArchivados}
            onChange={(e) => setMostrarArchivados(e.target.checked)}
            className="size-4 rounded border-foam-dark"
          />
          <span>Ver archivados</span>
        </label>
      </div>

      {/* Tabla */}
      <div className="overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="tabla-responsive w-full text-left text-sm">
            <thead>
              <tr className="border-b border-foam-dark bg-foam/50 text-xs font-bold text-slate-600 uppercase">
                <th className="px-4 py-3">Organización</th>
                <th className="px-4 py-3">Tipo / País</th>
                <th className="px-4 py-3">Temporada / Vigencia</th>
                <th className="px-4 py-3">Uso</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-foam-dark/60">
              {filtrados.map((c) => (
                <tr key={c.id} className="hover:bg-foam/25">
                  <td data-label="Organización" className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-ocean">{c.nombre}</span>
                      {c.esDemo ? <BadgeEstado estado="DEMO" tamano="sm" /> : null}
                    </div>
                    <p className="text-xs text-slate-500">
                      {c.rif ? (
                        <span className="mr-1.5 inline-block rounded bg-foam px-1.5 py-0.5 font-mono font-bold text-ocean">
                          RIF {c.rif}
                        </span>
                      ) : null}
                      {c.emailContacto} ·{" "}
                      <span className="font-mono">{c.slug}</span>
                    </p>
                  </td>
                  <td data-label="Tipo / País" className="px-4 py-3.5 text-xs">
                    <p className="font-semibold text-ocean">{c.tipo}</p>
                    <p className="text-slate-500">{c.pais}</p>
                  </td>
                  <td data-label="Temporada / Vigencia" className="px-4 py-3.5">
                    <BadgeEstado estado={c.estadoSuscripcion} tamano="sm" />
                    <p className="mt-1 text-xs text-slate-600">
                      Plan:{" "}
                      <strong>
                        {c.temporadaPlan === "TRIANUAL"
                          ? "3 Años"
                          : c.temporadaPlan === "ANUAL"
                            ? "Anual"
                            : "Gratuito"}
                      </strong>
                      {c.suscripcionFinAt
                        ? c.suscripcionInicioAt
                          ? ` · ${formatearFechaCorta(c.suscripcionInicioAt)} → ${formatearFechaCorta(c.suscripcionFinAt)}`
                          : ` · Hasta ${formatearFechaCorta(c.suscripcionFinAt)}`
                        : ""}
                    </p>
                  </td>
                  <td data-label="Uso" className="px-4 py-3.5 font-mono text-xs">
                    <p>{c.totalEventos} eventos</p>
                    <p className="text-slate-500">{c.totalUsuarios} usuarios</p>
                  </td>
                  <td data-label="Acciones" className="px-4 py-3.5">
                    <div className="flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => abrirEditar(c)}
                        className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-foam-dark bg-white px-2.5 py-1 text-xs font-semibold text-ocean hover:bg-foam"
                      >
                        <Edit3 className="size-3.5" aria-hidden="true" />
                        <span>Editar</span>
                      </button>

                      {!c.esDemo && !c.deletedAt ? (
                        <button
                          type="button"
                          onClick={() => abrirVigencia(c)}
                          className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-sand-light px-2.5 py-1 text-xs font-bold text-ocean hover:bg-sun/35"
                        >
                          <CalendarRange
                            className="size-3.5"
                            aria-hidden="true"
                          />
                          <span>Vigencia</span>
                        </button>
                      ) : null}

                      {!c.esDemo ? (
                        c.deletedAt ? (
                          <button
                            type="button"
                            onClick={() =>
                              void manejarArchivarORestaurar(c, "RESTAURAR")
                            }
                            className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#15803d] px-2.5 py-1 text-xs font-bold text-white"
                          >
                            <ArchiveRestore
                              className="size-3.5"
                              aria-hidden="true"
                            />
                            <span>Restaurar</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              void manejarArchivarORestaurar(c, "ELIMINAR")
                            }
                            aria-label={`Archivar ${c.nombre}`}
                            className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-foam-dark bg-white px-2.5 py-1 text-xs font-semibold text-ocean hover:bg-foam"
                          >
                            <Archive className="size-3.5" aria-hidden="true" />
                            <span>Archivar</span>
                          </button>
                        )
                      ) : null}

                      <button
                        type="button"
                        onClick={() => void manejarEliminarDefinitivo(c)}
                        aria-label={`Eliminar ${c.nombre}`}
                        className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-coral/40 bg-coral/5 px-2.5 py-1 text-xs font-bold text-coral hover:bg-coral hover:text-white"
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

      {/* Modal Crear / Editar Cliente */}
      <DialogoModal
        abierto={Boolean(modalForm)}
        alCerrar={() => setModalForm(null)}
        tamano="lg"
        titulo={
          modalForm?.modo === "EDITAR"
            ? `Editar organización: ${modalForm.cliente.nombre}`
            : "Registrar nueva organización cliente"
        }
      >
        <form onSubmit={manejarGuardarForm} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="cli-nombre"
                className="block text-sm font-semibold text-ocean"
              >
                Nombre de la organización <span className="text-coral">*</span>
              </label>
              <input
                id="cli-nombre"
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3.5 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="cli-tipo"
                className="block text-sm font-semibold text-ocean"
              >
                Tipo
              </label>
              <select
                id="cli-tipo"
                value={tipo}
                onChange={(e) =>
                  setTipo(
                    e.target.value as
                      | "FEDERACION"
                      | "CLUB"
                      | "ORGANIZADOR_INDEPENDIENTE"
                  )
                }
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              >
                <option value="FEDERACION">Federación</option>
                <option value="CLUB">Club</option>
                <option value="ORGANIZADOR_INDEPENDIENTE">
                  Organizador Independiente
                </option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="cli-rif"
                className="block text-sm font-semibold text-ocean"
              >
                RIF / Identificación fiscal
              </label>
              <input
                id="cli-rif"
                type="text"
                value={rif}
                onChange={(e) => setRif(e.target.value.toUpperCase())}
                placeholder="J-12345678-9"
                className="w-full rounded-lg border border-foam-dark px-3.5 py-2 font-mono text-sm uppercase text-ocean"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="cli-pais"
                className="block text-sm font-semibold text-ocean"
              >
                País
              </label>
              <input
                id="cli-pais"
                type="text"
                required
                value={pais}
                onChange={(e) => setPais(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3.5 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="cli-email"
                className="block text-sm font-semibold text-ocean"
              >
                Correo de contacto <span className="text-coral">*</span>
              </label>
              <input
                id="cli-email"
                type="email"
                required
                value={emailContacto}
                onChange={(e) => setEmailContacto(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3.5 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="cli-tel"
                className="block text-sm font-semibold text-ocean"
              >
                Teléfono
              </label>
              <input
                id="cli-tel"
                type="text"
                value={telefonoContacto}
                onChange={(e) => setTelefonoContacto(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3.5 py-2 text-sm text-ocean"
              />
            </div>

            {modalForm?.modo === "CREAR" ? (
              <>
                <div className="space-y-1.5">
                  <label
                    htmlFor="cli-plan"
                    className="block text-sm font-semibold text-ocean"
                  >
                    Temporada inicial
                  </label>
                  <select
                    id="cli-plan"
                    value={temporadaPlan}
                    onChange={(e) =>
                      setTemporadaPlan(
                        e.target.value as "GRATUITO" | "ANUAL" | "TRIANUAL"
                      )
                    }
                    className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                  >
                    <option value="GRATUITO">Consulta gratuita</option>
                    <option value="ANUAL">Temporada Anual</option>
                    <option value="TRIANUAL">Temporada 3 Años</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="cli-estado"
                    className="block text-sm font-semibold text-ocean"
                  >
                    Estado de suscripción
                  </label>
                  <select
                    id="cli-estado"
                    value={estadoSuscripcion}
                    onChange={(e) =>
                      setEstadoSuscripcion(
                        e.target.value as typeof estadoSuscripcion
                      )
                    }
                    className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                  >
                    <option value="CONSULTA_GRATUITA">Consulta gratuita</option>
                    <option value="PENDIENTE_PAGO">Pendiente de pago</option>
                    <option value="ACTIVO">Activo</option>
                    <option value="VENCIDO">Vencido</option>
                    <option value="SUSPENDIDO">Suspendido</option>
                  </select>
                </div>
              </>
            ) : null}
          </div>

          {modalForm?.modo === "CREAR" ? (
            <div className="space-y-3 rounded-xl border border-foam-dark bg-foam/45 p-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-ocean">
                <input
                  type="checkbox"
                  checked={crearAdmin}
                  onChange={(e) => setCrearAdmin(e.target.checked)}
                  className="size-4 rounded"
                />
                <span>Crear usuario ADMIN_CLIENTE inicial</span>
              </label>

              {crearAdmin ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    placeholder="Nombre del administrador"
                    value={adminNombre}
                    onChange={(e) => setAdminNombre(e.target.value)}
                    className="rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
                  />
                  <input
                    type="email"
                    required
                    placeholder="Correo de acceso"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
                  />
                  <div className="sm:col-span-2">
                    <CampoContrasena
                      label="Contraseña temporal"
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="Mínimo 8 caracteres"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-700 sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={adminDebeCambiar}
                      onChange={(e) => setAdminDebeCambiar(e.target.checked)}
                    />
                    <span>Exigir cambio de contraseña en el primer inicio</span>
                  </label>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="space-y-1.5">
            <label
              htmlFor="cli-motivo"
              className="block text-sm font-semibold text-ocean"
            >
              Motivo (auditoría)
            </label>
            <input
              id="cli-motivo"
              type="text"
              placeholder="Motivo del alta o modificación..."
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-3.5 py-2 text-sm text-ocean"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalForm(null)}
              className="boton-tactil min-h-[40px] rounded-xl border border-foam-dark px-4 py-2 text-sm font-semibold text-ocean"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="boton-tactil min-h-[40px] rounded-xl bg-ocean px-5 py-2 text-sm font-bold text-white hover:bg-ocean-deep disabled:opacity-50"
            >
              {guardando ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      </DialogoModal>

      {/* Modal Vigencia */}
      <DialogoModal
        abierto={Boolean(modalVigencia)}
        alCerrar={() => setModalVigencia(null)}
        titulo={
          modalVigencia
            ? `Editar vigencia: ${modalVigencia.nombre}`
            : "Editar vigencia"
        }
      >
        <form onSubmit={manejarGuardarVigencia} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="vig-estado"
                className="block text-sm font-semibold text-ocean"
              >
                Estado de suscripción
              </label>
              <select
                id="vig-estado"
                value={vigEstado}
                onChange={(e) =>
                  setVigEstado(e.target.value as typeof vigEstado)
                }
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              >
                <option value="CONSULTA_GRATUITA">CONSULTA_GRATUITA</option>
                <option value="PENDIENTE_PAGO">PENDIENTE_PAGO</option>
                <option value="ACTIVO">ACTIVO</option>
                <option value="VENCIDO">VENCIDO</option>
                <option value="SUSPENDIDO">SUSPENDIDO</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="vig-plan"
                className="block text-sm font-semibold text-ocean"
              >
                Plan / Temporada
              </label>
              <select
                id="vig-plan"
                value={vigTemporada}
                onChange={(e) =>
                  setVigTemporada(e.target.value as typeof vigTemporada)
                }
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              >
                <option value="GRATUITO">GRATUITO</option>
                <option value="ANUAL">ANUAL</option>
                <option value="TRIANUAL">TRIANUAL</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="vig-inicio"
                className="block text-sm font-semibold text-ocean"
              >
                Inicio de vigencia
              </label>
              <input
                id="vig-inicio"
                type="date"
                value={vigInicio}
                onChange={(e) => setVigInicio(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="vig-fin"
                className="block text-sm font-semibold text-ocean"
              >
                Fin de vigencia
              </label>
              <input
                id="vig-fin"
                type="date"
                value={vigFin}
                onChange={(e) => setVigFin(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm font-semibold text-ocean">
            <input
              type="checkbox"
              checked={vigActivo}
              onChange={(e) => setVigActivo(e.target.checked)}
            />
            <span>Organización activa en la plataforma</span>
          </label>

          <div className="space-y-1.5">
            <label
              htmlFor="vig-motivo"
              className="block text-sm font-semibold text-ocean"
            >
              Motivo del ajuste (auditoría)
            </label>
            <input
              id="vig-motivo"
              type="text"
              placeholder="Ej. Extensión por cortesía / reactivación manual"
              value={vigMotivo}
              onChange={(e) => setVigMotivo(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalVigencia(null)}
              className="boton-tactil min-h-[40px] rounded-xl border border-foam-dark px-4 py-2 text-sm font-semibold text-ocean"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="boton-tactil min-h-[40px] rounded-xl bg-sun px-5 py-2 text-sm font-bold text-ocean-deep hover:bg-sun-dark disabled:opacity-50"
            >
              {guardando ? "Aplicando..." : "Guardar vigencia"}
            </button>
          </div>
        </form>
      </DialogoModal>
    </div>
  );
}
