"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Edit3, Plus, Search, Trash2 } from "lucide-react";
import {
  eliminarClubClienteAction,
  guardarClubClienteAction,
} from "@/app/(panel)/panel/cliente/clubes/actions";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { DialogoModal } from "@/components/ui/DialogoModal";
import { useConfirmar } from "@/components/ui/ModalConfirmacion";
import { useToast } from "@/components/ui/ToastProvider";

export interface ClubClienteDTO {
  id: string;
  nombre: string;
  abreviatura: string | null;
  pais: string | null;
  logoUrl: string | null;
  activo: boolean;
  totalSurfistas: number;
}

/**
 * Gestión CRUD de clubes y delegaciones afiliadas a la organización cliente.
 */
export function ClienteClubesClient({
  clienteId,
  clubes,
}: {
  clienteId: string;
  clubes: ClubClienteDTO[];
}) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();

  const [busqueda, setBusqueda] = React.useState("");
  const [modal, setModal] = React.useState<
    { modo: "CREAR" } | { modo: "EDITAR"; club: ClubClienteDTO } | null
  >(null);

  const [nombre, setNombre] = React.useState("");
  const [abreviatura, setAbreviatura] = React.useState("");
  const [pais, setPais] = React.useState("VE");
  const [activo, setActivo] = React.useState(true);
  const [guardando, setGuardando] = React.useState(false);

  const abrirCrear = () => {
    setNombre("");
    setAbreviatura("");
    setPais("VE");
    setActivo(true);
    setModal({ modo: "CREAR" });
  };

  const abrirEditar = (c: ClubClienteDTO) => {
    setNombre(c.nombre);
    setAbreviatura(c.abreviatura ?? "");
    setPais(c.pais ?? "VE");
    setActivo(c.activo);
    setModal({ modo: "EDITAR", club: c });
  };

  const filtrados = React.useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return clubes.filter(
      (c) =>
        !q ||
        c.nombre.toLowerCase().includes(q) ||
        (c.abreviatura ?? "").toLowerCase().includes(q)
    );
  }, [clubes, busqueda]);

  const manejarGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal) return;
    setGuardando(true);
    try {
      const res = await guardarClubClienteAction({
        clubId: modal.modo === "EDITAR" ? modal.club.id : undefined,
        clienteId,
        datos: {
          nombre,
          abreviatura: abreviatura.trim() || null,
          pais,
          activo,
        },
      });
      if (!res.ok) toast.error(res.error);
      else {
        toast.exito(res.mensaje ?? "Guardado.");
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
            Clubes y delegaciones ({clubes.length})
          </h1>
          <p className="text-sm text-slate-600">
            Administra los clubes afiliados utilizados para agrupar surfistas y
            evitar colisiones en el sorteo de series.
          </p>
        </div>

        <button
          type="button"
          onClick={abrirCrear}
          className="boton-tactil inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-ocean px-4 py-2 text-sm font-bold text-white hover:bg-ocean-deep"
        >
          <Plus className="size-4 text-sun" aria-hidden="true" />
          <span>Nuevo club</span>
        </button>
      </div>

      <div className="relative rounded-2xl border border-foam-dark bg-white p-4">
        <Search
          className="pointer-events-none absolute left-7 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar club por nombre o abreviatura..."
          className="w-full rounded-lg border border-foam-dark py-2 pl-9 pr-3 text-sm text-ocean"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtrados.map((c) => (
          <div
            key={c.id}
            className="flex flex-col justify-between rounded-2xl border border-foam-dark bg-white p-4 shadow-xs"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="rounded-md bg-foam px-2 py-0.5 font-mono text-xs font-bold text-ocean">
                  {c.abreviatura || "IND"}
                </span>
                <BadgeEstado
                  estado={c.activo ? "ACTIVO" : "SUSPENDIDO"}
                  etiqueta={c.activo ? "Activo" : "Inactivo"}
                  tamano="sm"
                />
              </div>
              <h2 className="font-display text-lg font-bold text-ocean">
                {c.nombre}
              </h2>
              <p className="text-xs text-slate-600">
                {c.pais || "VE"} · {c.totalSurfistas} surfistas afiliados
              </p>
            </div>

            <div className="mt-4 flex justify-end gap-2 border-t border-foam-dark pt-3">
              <button
                type="button"
                onClick={() => abrirEditar(c)}
                className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-foam-dark px-3 py-1 text-xs font-semibold text-ocean hover:bg-foam"
              >
                <Edit3 className="size-3.5" /> Editar
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await confirmar({
                    titulo: "Archivar club",
                    mensaje: `¿Archivar "${c.nombre}"?`,
                    variante: "peligro",
                  });
                  if (!ok) return;
                  const res = await eliminarClubClienteAction(c.id);
                  if (!res.ok) toast.error(res.error);
                  else {
                    toast.exito(res.mensaje ?? "Club archivado.");
                    router.refresh();
                  }
                }}
                aria-label={`Archivar ${c.nombre}`}
                className="rounded-lg border border-foam-dark px-2.5 py-1 text-xs text-coral hover:bg-coral/10"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <DialogoModal
        abierto={Boolean(modal)}
        alCerrar={() => setModal(null)}
        titulo={modal?.modo === "EDITAR" ? "Editar club" : "Nuevo club"}
      >
        <form onSubmit={manejarGuardar} className="space-y-4">
          <input
            type="text"
            required
            placeholder="Nombre del club *"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Abreviatura (ej. CPG)"
              value={abreviatura}
              onChange={(e) => setAbreviatura(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 font-mono text-sm"
            />
            <input
              type="text"
              placeholder="País (VE)"
              value={pais}
              onChange={(e) => setPais(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold text-ocean">
            <input
              type="checkbox"
              checked={activo}
              onChange={(e) => setActivo(e.target.checked)}
            />
            <span>Club activo</span>
          </label>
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
              {guardando ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      </DialogoModal>
    </div>
  );
}
