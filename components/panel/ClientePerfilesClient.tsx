"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Edit3, Plus, Trash2 } from "lucide-react";
import {
  eliminarPerfilClienteAction,
  guardarPerfilClienteAction,
} from "@/app/(panel)/panel/cliente/perfiles/actions";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { CampoContrasena } from "@/components/ui/CampoContrasena";
import { DialogoModal } from "@/components/ui/DialogoModal";
import { useConfirmar } from "@/components/ui/ModalConfirmacion";
import { useToast } from "@/components/ui/ToastProvider";
import type { RolUsuario } from "@/types/next-auth";
import { ETIQUETAS_ROL, formatearFechaHora } from "./tipos";

export interface PerfilEquipoDTO {
  id: string;
  nombre: string;
  email: string;
  username: string | null;
  rol: RolUsuario;
  telefono: string | null;
  activo: boolean;
  passwordDebeCambiar: boolean;
  ultimoLoginAt: string | null;
}

/**
 * Gestión de equipo de trabajo (Organizadores, Jueces y Lectores) del cliente.
 */
export function ClientePerfilesClient({
  clienteId,
  usuarioActualId,
  perfiles,
}: {
  clienteId: string;
  usuarioActualId: string;
  perfiles: PerfilEquipoDTO[];
}) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();

  const [modal, setModal] = React.useState<
    { modo: "CREAR" } | { modo: "EDITAR"; perfil: PerfilEquipoDTO } | null
  >(null);

  const [nombre, setNombre] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [rol, setRol] = React.useState<
    "ADMIN_CLIENTE" | "ORGANIZADOR" | "JUEZ" | "LECTOR"
  >("JUEZ");
  const [telefono, setTelefono] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [activo, setActivo] = React.useState(true);
  const [passwordDebeCambiar, setPasswordDebeCambiar] = React.useState(true);
  const [guardando, setGuardando] = React.useState(false);

  const abrirCrear = () => {
    setNombre("");
    setEmail("");
    setUsername("");
    setRol("JUEZ");
    setTelefono("");
    setPassword("");
    setActivo(true);
    setPasswordDebeCambiar(true);
    setModal({ modo: "CREAR" });
  };

  const abrirEditar = (p: PerfilEquipoDTO) => {
    setNombre(p.nombre);
    setEmail(p.email);
    setUsername(p.username ?? "");
    setRol(
      p.rol === "ADMIN_CLIENTE" ||
        p.rol === "ORGANIZADOR" ||
        p.rol === "JUEZ" ||
        p.rol === "LECTOR"
        ? p.rol
        : "LECTOR"
    );
    setTelefono(p.telefono ?? "");
    setPassword("");
    setActivo(p.activo);
    setPasswordDebeCambiar(p.passwordDebeCambiar);
    setModal({ modo: "EDITAR", perfil: p });
  };

  const manejarGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    setGuardando(true);
    try {
      const res = await guardarPerfilClienteAction({
        usuarioId: modal.modo === "EDITAR" ? modal.perfil.id : undefined,
        clienteId,
        datos: {
          nombre,
          email,
          username: username.trim() || null,
          rol,
          telefono: telefono.trim() || null,
          password: password.trim() || "",
          activo,
          passwordDebeCambiar,
        },
      });
      if (!res.ok) toast.error(res.error);
      else {
        toast.exito(res.mensaje ?? "Perfil guardado.");
        setModal(null);
        router.refresh();
      }
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-foam-dark bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ocean">
            Equipo técnico, organizadores y jueces ({perfiles.length})
          </h1>
          <p className="text-sm text-slate-600">
            Crea cuentas para organizadores de torneo, jueces en playa y
            lectores de consulta dentro de tu organización.
          </p>
        </div>

        <button
          type="button"
          onClick={abrirCrear}
          className="boton-tactil inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-ocean px-4 py-2 text-sm font-bold text-white hover:bg-ocean-deep"
        >
          <Plus className="size-4 text-sun" aria-hidden="true" />
          <span>Agregar miembro</span>
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="tabla-responsive w-full text-left text-sm">
            <thead>
              <tr className="border-b border-foam-dark bg-foam/50 text-xs font-bold text-slate-600 uppercase">
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Rol</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3">Último acceso</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-foam-dark/60">
              {perfiles.map((p) => (
                <tr key={p.id}>
                  <td data-label="Nombre" className="px-4 py-3">
                    <p className="font-bold text-ocean">{p.nombre}</p>
                    <p className="text-xs text-slate-500">
                      {p.email}
                      {p.username ? ` · @${p.username}` : ""}
                    </p>
                  </td>
                  <td data-label="Rol" className="px-4 py-3 text-xs font-semibold text-ocean">
                    {ETIQUETAS_ROL[p.rol]}
                  </td>
                  <td data-label="Estado" className="px-4 py-3">
                    <BadgeEstado
                      estado={p.activo ? "ACTIVO" : "SUSPENDIDO"}
                      etiqueta={p.activo ? "Activo" : "Suspendido"}
                      tamano="sm"
                    />
                  </td>
                  <td
                    data-label="Último acceso"
                    className="px-4 py-3 font-mono text-xs text-slate-600"
                  >
                    {formatearFechaHora(p.ultimoLoginAt)}
                  </td>
                  <td data-label="Acciones" className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => abrirEditar(p)}
                        className="rounded-lg border border-foam-dark px-2.5 py-1 text-xs font-semibold text-ocean hover:bg-foam"
                      >
                        <Edit3 className="inline size-3.5 mr-1" /> Editar
                      </button>
                      {p.id !== usuarioActualId ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirmar({
                              titulo: "Archivar miembro",
                              mensaje: `¿Confirmas archivar a "${p.nombre}"?`,
                              variante: "peligro",
                            });
                            if (!ok) return;
                            const res = await eliminarPerfilClienteAction(p.id);
                            if (!res.ok) toast.error(res.error);
                            else {
                              toast.exito(res.mensaje ?? "Archivado.");
                              router.refresh();
                            }
                          }}
                          className="rounded-lg border border-foam-dark px-2 py-1 text-xs text-coral hover:bg-coral/10"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <DialogoModal
        abierto={Boolean(modal)}
        alCerrar={() => setModal(null)}
        tamano="lg"
        titulo={
          modal?.modo === "EDITAR"
            ? `Editar perfil: ${modal.perfil.nombre}`
            : "Agregar miembro al equipo"
        }
      >
        <form onSubmit={manejarGuardar} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder="Nombre completo *"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            />
            <input
              type="email"
              required
              placeholder="Correo electrónico *"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Usuario corto (opcional)"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 font-mono text-sm"
            />
            <select
              value={rol}
              onChange={(e) => setRol(e.target.value as typeof rol)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            >
              <option value="JUEZ">Juez de Playa</option>
              <option value="ORGANIZADOR">Organizador Deportivo</option>
              <option value="LECTOR">Lector (Solo consulta)</option>
              <option value="ADMIN_CLIENTE">Administrador Federación</option>
            </select>
            <input
              type="text"
              placeholder="Teléfono (opcional)"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm sm:col-span-2"
            />
            <div className="sm:col-span-2">
              <CampoContrasena
                label={
                  modal?.modo === "EDITAR"
                    ? "Nueva contraseña (opcional)"
                    : "Contraseña inicial"
                }
                required={modal?.modo === "CREAR"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 8 caracteres"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-sm font-semibold text-ocean">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={activo}
                onChange={(e) => setActivo(e.target.checked)}
              />
              <span>Usuario activo</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={passwordDebeCambiar}
                onChange={(e) => setPasswordDebeCambiar(e.target.checked)}
              />
              <span>Solicitar cambio de clave al ingresar</span>
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModal(null)}
              className="rounded-xl border border-foam-dark px-4 py-2 text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="rounded-xl bg-ocean px-5 py-2 text-sm font-bold text-white"
            >
              {guardando ? "Guardando..." : "Guardar miembro"}
            </button>
          </div>
        </form>
      </DialogoModal>
    </div>
  );
}
