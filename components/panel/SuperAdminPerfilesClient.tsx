"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArchiveRestore,
  Edit3,
  Plus,
  Search,
  Trash2,
  Unlock,
} from "lucide-react";
import {
  crearUsuarioGlobalAction,
  editarUsuarioGlobalAction,
  eliminarDefinitivamenteUsuarioAdminAction,
  gestionarEstadoUsuarioGlobalAction,
} from "@/app/(panel)/panel/super-admin/perfiles/actions";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { CampoContrasena } from "@/components/ui/CampoContrasena";
import { DialogoModal } from "@/components/ui/DialogoModal";
import { useConfirmar } from "@/components/ui/ModalConfirmacion";
import { useToast } from "@/components/ui/ToastProvider";
import type { RolUsuario } from "@/types/next-auth";
import { ETIQUETAS_ROL, formatearFechaHora } from "./tipos";

export interface UsuarioGlobalDTO {
  id: string;
  nombre: string;
  email: string;
  username: string | null;
  rol: RolUsuario;
  clienteId: string | null;
  clienteNombre: string | null;
  telefono: string | null;
  authProvider: "credentials" | "google";
  activo: boolean;
  passwordDebeCambiar: boolean;
  intentosFallidos: number;
  bloqueadoHasta: string | null;
  ultimoLoginAt: string | null;
  deletedAt: string | null;
}

export interface ClienteSelectorDTO {
  id: string;
  nombre: string;
}

/**
 * Consola global CRUD de usuarios y roles del sistema para SUPER_ADMIN.
 */
export function SuperAdminPerfilesClient({
  usuarios,
  clientes,
}: {
  usuarios: UsuarioGlobalDTO[];
  clientes: ClienteSelectorDTO[];
}) {
  const router = useRouter();
  const toast = useToast();
  const [ahoraMs] = React.useState(() => Date.now());
  const confirmar = useConfirmar();

  const [busqueda, setBusqueda] = React.useState("");
  const [filtroRol, setFiltroRol] = React.useState("TODOS");
  const [mostrarArchivados, setMostrarArchivados] = React.useState(false);

  const [modal, setModal] = React.useState<
    | { modo: "CREAR" }
    | { modo: "EDITAR"; usuario: UsuarioGlobalDTO }
    | null
  >(null);

  const [nombre, setNombre] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [rol, setRol] = React.useState<
    "SUPER_ADMIN" | "ADMIN_CLIENTE" | "ORGANIZADOR" | "JUEZ" | "SURFISTA" | "LECTOR"
  >("ADMIN_CLIENTE");
  const [clienteId, setClienteId] = React.useState(clientes[0]?.id ?? "");
  const [telefono, setTelefono] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [activo, setActivo] = React.useState(true);
  const [passwordDebeCambiar, setPasswordDebeCambiar] = React.useState(false);
  const [motivo, setMotivo] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);

  const abrirCrear = () => {
    setNombre("");
    setEmail("");
    setUsername("");
    setRol("ADMIN_CLIENTE");
    setClienteId(clientes[0]?.id ?? "");
    setTelefono("");
    setPassword("");
    setActivo(true);
    setPasswordDebeCambiar(true);
    setMotivo("");
    setModal({ modo: "CREAR" });
  };

  const abrirEditar = (u: UsuarioGlobalDTO) => {
    setNombre(u.nombre);
    setEmail(u.email);
    setUsername(u.username ?? "");
    setRol(u.rol === "DEMO" ? "LECTOR" : u.rol);
    setClienteId(
      u.clienteId ??
        (u.rol === "SURFISTA" || u.rol === "JUEZ" ? "" : clientes[0]?.id ?? "")
    );
    setTelefono(u.telefono ?? "");
    setPassword("");
    setActivo(u.activo);
    setPasswordDebeCambiar(u.passwordDebeCambiar);
    setMotivo("");
    setModal({ modo: "EDITAR", usuario: u });
  };

  const filtrados = React.useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return usuarios.filter((u) => {
      if (!mostrarArchivados && u.deletedAt) return false;
      if (mostrarArchivados && !u.deletedAt) return false;
      if (filtroRol !== "TODOS" && u.rol !== filtroRol) return false;
      if (!q) return true;
      return (
        u.nombre.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.username ?? "").toLowerCase().includes(q) ||
        (u.clienteNombre ?? "").toLowerCase().includes(q)
      );
    });
  }, [usuarios, busqueda, filtroRol, mostrarArchivados]);

  const manejarGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    setGuardando(true);
    try {
      const payload = {
        nombre,
        email,
        username: username.trim() || null,
        rol,
        clienteId: rol === "SUPER_ADMIN" ? null : clienteId || null,
        telefono: telefono.trim() || null,
        password: password.trim() || "",
        activo,
        passwordDebeCambiar,
        motivo: motivo.trim() || undefined,
      };

      const res =
        modal.modo === "CREAR"
          ? await crearUsuarioGlobalAction(payload)
          : await editarUsuarioGlobalAction(modal.usuario.id, payload);

      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Usuario guardado.");
      setModal(null);
      router.refresh();
    } finally {
      setGuardando(false);
    }
  };

  const manejarAccionEstado = async (
    u: UsuarioGlobalDTO,
    op: "DESBLOQUEAR" | "ELIMINAR" | "RESTAURAR"
  ) => {
    if (op === "ELIMINAR") {
      const ok = await confirmar({
        titulo: "Archivar usuario",
        mensaje: `¿Confirmas archivar a "${u.nombre}" (${u.email})? Su sesión activa será revocada.`,
        textoConfirmar: "Archivar usuario",
        variante: "peligro",
      });
      if (!ok) return;
    }

    const res = await gestionarEstadoUsuarioGlobalAction(u.id, op);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.exito(res.mensaje ?? "Acción aplicada.");
    router.refresh();
  };

  const manejarEliminarDefinitivo = async (u: UsuarioGlobalDTO) => {
    const ok = await confirmar({
      titulo: "Eliminar usuario definitivamente",
      mensaje: `¿Confirmas eliminar permanentemente a "${u.nombre}" (${u.email})? Se eliminarán sus credenciales, ficha vinculada y fotos en R2. Esta acción queda auditada y no se puede deshacer.`,
      textoConfirmar: "Eliminar definitivamente",
      variante: "peligro",
    });
    if (!ok) return;

    const res = await eliminarDefinitivamenteUsuarioAdminAction(u.id);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.exito(res.mensaje ?? "Usuario eliminado definitivamente.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-foam-dark bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ocean">
            Usuarios y perfiles globales
          </h1>
          <p className="text-sm text-slate-600">
            Administra todos los usuarios del sistema, sus roles, organizaciones
            y accesos auditados.
          </p>
        </div>

        <button
          type="button"
          onClick={abrirCrear}
          className="boton-tactil inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-ocean px-4 py-2 text-sm font-bold text-white hover:bg-ocean-deep"
        >
          <Plus className="size-4 text-sun" aria-hidden="true" />
          <span>Nuevo usuario</span>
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
            placeholder="Buscar por nombre, correo, username o cliente..."
            className="w-full rounded-lg border border-foam-dark bg-white py-2 pl-9 pr-3 text-sm text-ocean focus-visible:border-ocean focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sun"
          />
        </div>

        <select
          aria-label="Filtrar por rol"
          value={filtroRol}
          onChange={(e) => setFiltroRol(e.target.value)}
          className="rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
        >
          <option value="TODOS">Todos los roles</option>
          <option value="SUPER_ADMIN">Super Admin</option>
          <option value="ADMIN_CLIENTE">Admin Cliente</option>
          <option value="ORGANIZADOR">Organizador</option>
          <option value="JUEZ">Juez</option>
          <option value="SURFISTA">Surfista</option>
          <option value="LECTOR">Lector</option>
          <option value="DEMO">Demo</option>
        </select>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ocean">
          <input
            type="checkbox"
            checked={mostrarArchivados}
            onChange={(e) => setMostrarArchivados(e.target.checked)}
            className="size-4 rounded"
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
                <th className="px-4 py-3">Usuario</th>
                <th className="px-4 py-3">Rol / Organización</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Último acceso</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-foam-dark/60">
              {filtrados.map((u) => {
                const bloqueado =
                  Boolean(u.bloqueadoHasta) &&
                  new Date(u.bloqueadoHasta!).getTime() > ahoraMs;
                return (
                  <tr key={u.id} className="hover:bg-foam/25">
                    <td data-label="Usuario" className="px-4 py-3.5">
                      <p className="font-bold text-ocean">{u.nombre}</p>
                      <p className="text-xs text-slate-500">
                        {u.email}
                        {u.username ? ` · @${u.username}` : ""}
                      </p>
                    </td>
                    <td data-label="Rol / Organización" className="px-4 py-3.5">
                      <p className="text-xs font-bold text-ocean">
                        {ETIQUETAS_ROL[u.rol]}
                      </p>
                      <p className="text-xs text-slate-600">
                        {u.clienteNombre ?? "Acceso Global"}
                      </p>
                    </td>
                    <td data-label="Estado" className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1">
                        <BadgeEstado
                          estado={
                            u.rol === "DEMO"
                              ? "DEMO"
                              : u.activo
                                ? "ACTIVO"
                                : "SUSPENDIDO"
                          }
                          etiqueta={u.activo ? "Activo" : "Inactivo"}
                          tamano="sm"
                        />
                        {bloqueado ? (
                          <BadgeEstado
                            estado="RECHAZADO"
                            etiqueta="Bloqueado"
                            tamano="sm"
                          />
                        ) : null}
                      </div>
                    </td>
                    <td
                      data-label="Último acceso"
                      className="px-4 py-3.5 font-mono text-xs text-slate-600"
                    >
                      {formatearFechaHora(u.ultimoLoginAt)}
                    </td>
                    <td data-label="Acciones" className="px-4 py-3.5">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => abrirEditar(u)}
                          className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-foam-dark bg-white px-2.5 py-1 text-xs font-semibold text-ocean hover:bg-foam"
                        >
                          <Edit3 className="size-3.5" aria-hidden="true" />
                          <span>Editar</span>
                        </button>

                        {bloqueado || u.intentosFallidos > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              void manejarAccionEstado(u, "DESBLOQUEAR")
                            }
                            className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-sand-light px-2.5 py-1 text-xs font-bold text-ocean"
                          >
                            <Unlock className="size-3.5" aria-hidden="true" />
                            <span>Desbloquear</span>
                          </button>
                        ) : null}

                        {u.rol !== "DEMO" ? (
                          u.deletedAt ? (
                            <button
                              type="button"
                              onClick={() =>
                                void manejarAccionEstado(u, "RESTAURAR")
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
                                void manejarAccionEstado(u, "ELIMINAR")
                              }
                              aria-label={`Archivar ${u.nombre}`}
                              className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-foam-dark bg-white px-2.5 py-1 text-xs font-semibold text-amber-700 hover:bg-amber-50"
                            >
                              <ArchiveRestore
                                className="size-3.5"
                                aria-hidden="true"
                              />
                              <span>Archivar</span>
                            </button>
                          )
                        ) : null}

                        <button
                          type="button"
                          onClick={() => void manejarEliminarDefinitivo(u)}
                          aria-label={`Eliminar ${u.nombre}`}
                          className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-coral/35 bg-white px-2.5 py-1 text-xs font-semibold text-coral hover:bg-coral/10"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                          <span>Eliminar</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Crear / Editar Usuario */}
      <DialogoModal
        abierto={Boolean(modal)}
        alCerrar={() => setModal(null)}
        tamano="lg"
        titulo={
          modal?.modo === "EDITAR"
            ? `Editar usuario: ${modal.usuario.nombre}`
            : "Crear nuevo usuario"
        }
      >
        <form onSubmit={manejarGuardar} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="usr-nombre"
                className="block text-sm font-semibold text-ocean"
              >
                Nombre completo <span className="text-coral">*</span>
              </label>
              <input
                id="usr-nombre"
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3.5 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="usr-email"
                className="block text-sm font-semibold text-ocean"
              >
                Correo electrónico <span className="text-coral">*</span>
              </label>
              <input
                id="usr-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3.5 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="usr-username"
                className="block text-sm font-semibold text-ocean"
              >
                Username (opcional)
              </label>
              <input
                id="usr-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3.5 py-2 font-mono text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="usr-tel"
                className="block text-sm font-semibold text-ocean"
              >
                Teléfono
              </label>
              <input
                id="usr-tel"
                type="text"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3.5 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="usr-rol"
                className="block text-sm font-semibold text-ocean"
              >
                Rol del usuario
              </label>
              <select
                id="usr-rol"
                disabled={modal?.modo === "EDITAR" && modal.usuario.rol === "DEMO"}
                value={rol}
                onChange={(e) => setRol(e.target.value as typeof rol)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              >
                <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                <option value="ADMIN_CLIENTE">ADMIN_CLIENTE</option>
                <option value="ORGANIZADOR">ORGANIZADOR</option>
                <option value="JUEZ">JUEZ</option>
                <option value="SURFISTA">SURFISTA</option>
                <option value="LECTOR">LECTOR</option>
              </select>
            </div>

            {rol !== "SUPER_ADMIN" ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="usr-cliente"
                  className="block text-sm font-semibold text-ocean"
                >
                  Organización cliente
                </label>
                <select
                  id="usr-cliente"
                  required={rol !== "SURFISTA" && rol !== "JUEZ"}
                  value={clienteId}
                  onChange={(e) => setClienteId(e.target.value)}
                  className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                >
                  {rol === "SURFISTA" || rol === "JUEZ" ? (
                    <option value="">Independiente (sin organización)</option>
                  ) : null}
                  {clientes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="sm:col-span-2">
              <CampoContrasena
                label={
                  modal?.modo === "EDITAR"
                    ? "Nueva contraseña (dejar vacío para mantener la actual)"
                    : "Contraseña inicial"
                }
                required={modal?.modo === "CREAR"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-sm text-ocean">
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={activo}
                onChange={(e) => setActivo(e.target.checked)}
              />
              <span>Cuenta activa</span>
            </label>
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={passwordDebeCambiar}
                onChange={(e) => setPasswordDebeCambiar(e.target.checked)}
              />
              <span>Exigir cambio de clave al ingresar</span>
            </label>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="usr-motivo"
              className="block text-sm font-semibold text-ocean"
            >
              Motivo (auditoría)
            </label>
            <input
              id="usr-motivo"
              type="text"
              placeholder="Ej. Alta de juez oficial / reasignación de rol"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-3.5 py-2 text-sm text-ocean"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModal(null)}
              className="boton-tactil min-h-[40px] rounded-xl border border-foam-dark px-4 py-2 text-sm font-semibold text-ocean"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="boton-tactil min-h-[40px] rounded-xl bg-ocean px-5 py-2 text-sm font-bold text-white hover:bg-ocean-deep disabled:opacity-50"
            >
              {guardando ? "Guardando..." : "Guardar usuario"}
            </button>
          </div>
        </form>
      </DialogoModal>
    </div>
  );
}
