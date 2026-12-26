"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FileSearch, GitCompare, Search } from "lucide-react";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { DialogoModal } from "@/components/ui/DialogoModal";
import { cn } from "@/lib/utils";
import { formatearFechaHora } from "./tipos";

export interface RegistroAuditoriaDTO {
  id: string;
  clienteId: string | null;
  usuarioId: string;
  usuarioNombre: string | null;
  usuarioEmail: string | null;
  usuarioRol: string | null;
  accion: string;
  entidad: string;
  entidadId: string | null;
  datosAntes: string | null;
  datosDespues: string | null;
  motivo: string | null;
  detalles: string | null;
  ip: string | null;
  createdAt: string;
}

function intentarParsearJson(texto: string | null): unknown {
  if (!texto) return null;
  try {
    return JSON.parse(texto);
  } catch {
    return texto;
  }
}

function calcularClavesCambiadas(antes: unknown, despues: unknown): Set<string> {
  const cambiadas = new Set<string>();
  if (
    antes &&
    despues &&
    typeof antes === "object" &&
    typeof despues === "object" &&
    !Array.isArray(antes) &&
    !Array.isArray(despues)
  ) {
    const objA = antes as Record<string, unknown>;
    const objB = despues as Record<string, unknown>;
    const todas = new Set([...Object.keys(objA), ...Object.keys(objB)]);
    for (const k of todas) {
      if (JSON.stringify(objA[k]) !== JSON.stringify(objB[k])) {
        cambiadas.add(k);
      }
    }
  }
  return cambiadas;
}

function formatearJsonPretty(valor: unknown): string {
  if (valor === null || valor === undefined) return "null (sin registro)";
  if (typeof valor === "string") return valor;
  try {
    return JSON.stringify(valor, null, 2);
  } catch {
    return String(valor);
  }
}

/**
 * Visor filtrable de bitácora de auditoría con inspector de diferencias Antes vs Después.
 */
export function SuperAdminAuditoriaClient({
  registros,
  total,
  filtrosIniciales,
  clientes,
}: {
  registros: RegistroAuditoriaDTO[];
  total: number;
  filtrosIniciales: {
    rol: string;
    entidad: string;
    clienteId: string;
    texto: string;
  };
  clientes: Array<{ id: string; nombre: string }>;
}) {
  const router = useRouter();
  const [rol, setRol] = React.useState(filtrosIniciales.rol);
  const [entidad, setEntidad] = React.useState(filtrosIniciales.entidad);
  const [clienteId, setClienteId] = React.useState(filtrosIniciales.clienteId);
  const [texto, setTexto] = React.useState(filtrosIniciales.texto);

  const [registroModal, setRegistroModal] =
    React.useState<RegistroAuditoriaDTO | null>(null);

  const aplicarFiltros = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (rol) params.set("rol", rol);
    if (entidad) params.set("entidad", entidad);
    if (clienteId) params.set("clienteId", clienteId);
    if (texto.trim()) params.set("texto", texto.trim());
    const qs = params.toString();
    router.push(
      qs ? `/panel/super-admin/auditoria?${qs}` : "/panel/super-admin/auditoria"
    );
  };

  const limpiarFiltros = () => {
    setRol("");
    setEntidad("");
    setClienteId("");
    setTexto("");
    router.push("/panel/super-admin/auditoria");
  };

  const antesObj = React.useMemo(
    () => (registroModal ? intentarParsearJson(registroModal.datosAntes) : null),
    [registroModal]
  );
  const despuesObj = React.useMemo(
    () =>
      registroModal ? intentarParsearJson(registroModal.datosDespues) : null,
    [registroModal]
  );
  const clavesCambiadas = React.useMemo(
    () => calcularClavesCambiadas(antesObj, despuesObj),
    [antesObj, despuesObj]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-foam-dark bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-bold text-ocean">
            Auditoría integral del sistema
          </h1>
          <p className="text-sm text-slate-600">
            Registro inmutable de mutaciones administrativas y deportivas con
            snapshots Antes / Después ({total} registros coincidentes).
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-foam px-3 py-2 font-mono text-xs font-bold text-ocean">
          <FileSearch className="size-4" aria-hidden="true" />
          Mostrando {registros.length} recientes
        </span>
      </div>

      {/* Filtros */}
      <form
        onSubmit={aplicarFiltros}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-foam-dark bg-white p-4 sm:grid-cols-2 lg:grid-cols-5"
      >
        <div className="relative lg:col-span-2">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Buscar usuario, acción, entidadId, motivo..."
            className="w-full rounded-lg border border-foam-dark bg-white py-2 pl-9 pr-3 text-sm text-ocean"
          />
        </div>

        <select
          aria-label="Filtrar por rol"
          value={rol}
          onChange={(e) => setRol(e.target.value)}
          className="rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
        >
          <option value="">Todos los roles</option>
          <option value="SUPER_ADMIN">SUPER_ADMIN</option>
          <option value="ADMIN_CLIENTE">ADMIN_CLIENTE</option>
          <option value="ORGANIZADOR">ORGANIZADOR</option>
          <option value="JUEZ">JUEZ</option>
          <option value="LECTOR">LECTOR</option>
          <option value="DEMO">DEMO</option>
        </select>

        <select
          aria-label="Filtrar por entidad"
          value={entidad}
          onChange={(e) => setEntidad(e.target.value)}
          className="rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
        >
          <option value="">Todas las entidades</option>
          <option value="configuracion_saas">configuracion_saas</option>
          <option value="declaraciones_pago">declaraciones_pago</option>
          <option value="clientes">clientes</option>
          <option value="usuarios">usuarios</option>
          <option value="eventos">eventos</option>
          <option value="playas">playas</option>
          <option value="categorias">categorias</option>
          <option value="clubes">clubes</option>
          <option value="surfistas">surfistas</option>
          <option value="inscripciones">inscripciones</option>
          <option value="heats">heats</option>
          <option value="olas">olas</option>
          <option value="auth">auth</option>
        </select>

        <div className="flex gap-2">
          <select
            aria-label="Filtrar por cliente"
            value={clienteId}
            onChange={(e) => setClienteId(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-foam-dark bg-white px-3 py-2 text-sm text-ocean"
          >
            <option value="">Todos los clientes</option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </div>

        <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-5">
          <button
            type="button"
            onClick={limpiarFiltros}
            className="boton-tactil min-h-[38px] rounded-xl border border-foam-dark px-3.5 py-1.5 text-xs font-semibold text-ocean hover:bg-foam"
          >
            Limpiar
          </button>
          <button
            type="submit"
            className="boton-tactil min-h-[38px] rounded-xl bg-ocean px-4 py-1.5 text-xs font-bold text-white hover:bg-ocean-deep"
          >
            Aplicar filtros
          </button>
        </div>
      </form>

      {/* Tabla */}
      <div className="overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="tabla-responsive w-full text-left text-sm">
            <thead>
              <tr className="border-b border-foam-dark bg-foam/50 text-xs font-bold text-slate-600 uppercase">
                <th className="px-4 py-3">Fecha</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Acción / Entidad</th>
                <th className="px-4 py-3">Motivo</th>
                <th className="px-4 py-3 text-right">Diff</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-foam-dark/60">
              {registros.map((r) => (
                <tr key={r.id} className="hover:bg-foam/25">
                  <td
                    data-label="Fecha"
                    className="px-4 py-3 font-mono text-xs text-slate-600 whitespace-nowrap"
                  >
                    {formatearFechaHora(r.createdAt)}
                  </td>
                  <td data-label="Actor" className="px-4 py-3">
                    <p className="text-xs font-bold text-ocean">
                      {r.usuarioNombre || r.usuarioEmail || r.usuarioId}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      {r.usuarioRol ? (
                        <BadgeEstado
                          estado={r.usuarioRol === "DEMO" ? "DEMO" : "PROGRAMADO"}
                          etiqueta={r.usuarioRol}
                          tamano="sm"
                        />
                      ) : null}
                      {r.ip ? (
                        <span className="font-mono text-[11px] text-slate-500">
                          {r.ip}
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td data-label="Acción / Entidad" className="px-4 py-3">
                    <p className="font-mono text-xs font-bold text-ocean">
                      {r.accion}
                    </p>
                    <p className="font-mono text-[11px] text-slate-600">
                      {r.entidad}
                      {r.entidadId ? ` #${r.entidadId.slice(0, 12)}` : ""}
                    </p>
                  </td>
                  <td
                    data-label="Motivo"
                    className="max-w-[260px] px-4 py-3 text-xs text-slate-700"
                  >
                    {r.motivo || "—"}
                  </td>
                  <td data-label="Diff" className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setRegistroModal(r)}
                      className="boton-tactil inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-foam-dark bg-white px-2.5 py-1 text-xs font-bold text-ocean hover:bg-foam"
                    >
                      <GitCompare className="size-3.5" aria-hidden="true" />
                      <span>Ver diff</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Diff Antes vs Después */}
      <DialogoModal
        abierto={Boolean(registroModal)}
        alCerrar={() => setRegistroModal(null)}
        tamano="xl"
        titulo={
          registroModal
            ? `Auditoría: ${registroModal.accion} (${registroModal.entidad})`
            : "Detalle de auditoría"
        }
        descripcion={
          registroModal
            ? `${registroModal.usuarioNombre || registroModal.usuarioEmail || registroModal.usuarioId} · ${formatearFechaHora(
                registroModal.createdAt
              )}`
            : undefined
        }
      >
        {registroModal ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-foam-dark bg-foam/50 p-3.5 text-xs sm:grid-cols-3">
              <div>
                <span className="font-bold text-slate-600 uppercase">
                  Entidad ID
                </span>
                <p className="mt-0.5 break-all font-mono font-semibold text-ocean">
                  {registroModal.entidadId ?? "—"}
                </p>
              </div>
              <div>
                <span className="font-bold text-slate-600 uppercase">
                  Motivo
                </span>
                <p className="mt-0.5 text-ocean">
                  {registroModal.motivo ?? "—"}
                </p>
              </div>
              <div>
                <span className="font-bold text-slate-600 uppercase">
                  IP Origen
                </span>
                <p className="mt-0.5 font-mono text-ocean">
                  {registroModal.ip ?? "No registrada"}
                </p>
              </div>
            </div>

            {clavesCambiadas.size > 0 ? (
              <div className="rounded-xl border border-sun-dark/40 bg-sand-light p-3 text-xs">
                <span className="font-bold text-ocean">
                  Campos modificados detectados ({clavesCambiadas.size}):{" "}
                </span>
                <span className="font-mono text-ocean">
                  {Array.from(clavesCambiadas).join(", ")}
                </span>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <h3 className="font-display text-xs font-bold tracking-wider text-coral uppercase">
                  Snapshot Antes
                </h3>
                <pre
                  className={cn(
                    "max-h-[360px] overflow-auto rounded-xl border border-coral/30 bg-slate-950 p-3.5 font-mono text-[11px] leading-relaxed text-slate-100"
                  )}
                >
                  {formatearJsonPretty(antesObj)}
                </pre>
              </div>

              <div className="space-y-1.5">
                <h3 className="font-display text-xs font-bold tracking-wider text-[#15803d] uppercase">
                  Snapshot Después
                </h3>
                <pre className="max-h-[360px] overflow-auto rounded-xl border border-[#86efac] bg-slate-950 p-3.5 font-mono text-[11px] leading-relaxed text-emerald-100">
                  {formatearJsonPretty(despuesObj)}
                </pre>
              </div>
            </div>

            {registroModal.detalles ? (
              <div className="space-y-1.5">
                <h3 className="font-display text-xs font-bold tracking-wider text-ocean uppercase">
                  Detalles adicionales
                </h3>
                <pre className="max-h-[160px] overflow-auto rounded-xl border border-foam-dark bg-foam/60 p-3 font-mono text-xs text-ocean">
                  {formatearJsonPretty(
                    intentarParsearJson(registroModal.detalles)
                  )}
                </pre>
              </div>
            ) : null}
          </div>
        ) : null}
      </DialogoModal>
    </div>
  );
}
