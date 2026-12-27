"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CreditCard, Plus, Save } from "lucide-react";
import {
  crearEventoClienteAction,
  crearPlayaClienteAction,
} from "@/app/(panel)/panel/cliente/eventos/actions";
import { useModalPagos } from "./PanelShell";
import { useToast } from "@/components/ui/ToastProvider";
import { obtenerFechaHoyCaracas } from "./tipos";

/**
 * Formulario de creación de un nuevo campeonato para el cliente autenticado.
 */
export function ClienteEventoNuevoClient({
  clienteId,
  puedeGestionarEventos,
  playasIniciales,
}: {
  clienteId: string;
  puedeGestionarEventos: boolean;
  playasIniciales: Array<{ id: string; nombre: string }>;
}) {
  const router = useRouter();
  const toast = useToast();
  const { abrirModalPagos } = useModalPagos();

  const [playasLista, setPlayasLista] = React.useState(playasIniciales);
  const [nombre, setNombre] = React.useState("");
  const [descripcion, setDescripcion] = React.useState("");
  const [estado, setEstado] = React.useState<
    "BORRADOR" | "PROGRAMADO" | "EN_CURSO"
  >("BORRADOR");
  const [fechaInicio, setFechaInicio] = React.useState(() =>
    obtenerFechaHoyCaracas()
  );
  const [fechaFin, setFechaFin] = React.useState(() =>
    obtenerFechaHoyCaracas()
  );
  const [playaId, setPlayaId] = React.useState(playasIniciales[0]?.id ?? "");
  const [formato, setFormato] = React.useState<
    "ELIM_DIRECTA" | "DOUBLE_ELIM" | "ROUND_ROBIN"
  >("ELIM_DIRECTA");
  const [surfistasPorHeat, setSurfistasPorHeat] = React.useState("4");
  const [avanzanPorHeat, setAvanzanPorHeat] = React.useState("2");
  const [mejoresOlas, setMejoresOlas] = React.useState("2");
  const [escalaMaxima, setEscalaMaxima] = React.useState("10");
  const [duracionHeatMin, setDuracionHeatMin] = React.useState("20");
  const [iframeLiveUrl, setIframeLiveUrl] = React.useState("");
  const [publico, setPublico] = React.useState(false);

  const [nuevaPlayaNombre, setNuevaPlayaNombre] = React.useState("");
  const [nuevaPlayaRegion, setNuevaPlayaRegion] = React.useState("");
  const [creandoPlaya, setCreandoPlaya] = React.useState(false);
  const [guardando, setGuardando] = React.useState(false);

  if (!puedeGestionarEventos) {
    return (
      <div className="space-y-4 rounded-2xl border border-sun-dark/45 bg-white p-6 shadow-xs">
        <h1 className="font-display text-2xl font-bold text-ocean">
          Activa tu temporada para crear campeonatos
        </h1>
        <p className="text-sm text-slate-600">
          Tu organización se encuentra actualmente en modalidad de consulta
          gratuita o licencia vencida. Reporta tu pago de Temporada Anual o 3
          Años para crear, sortear y publicar campeonatos oficiales.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => abrirModalPagos("TRIANUAL")}
            className="boton-tactil inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sun px-5 py-2.5 text-sm font-bold text-ocean-deep hover:bg-sun-dark"
          >
            <CreditCard className="size-4" aria-hidden="true" />
            <span>Activar temporada ahora</span>
          </button>
          <Link
            href="/panel/cliente/eventos"
            className="boton-tactil inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-foam-dark px-4 py-2 text-sm font-semibold text-ocean"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Volver</span>
          </Link>
        </div>
      </div>
    );
  }

  const manejarCrearPlayaRapida = async () => {
    if (!nuevaPlayaNombre.trim()) return;
    setCreandoPlaya(true);
    try {
      const res = await crearPlayaClienteAction({
        clienteId,
        nombre: nuevaPlayaNombre,
        region: nuevaPlayaRegion.trim() || null,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (res.datos) {
        setPlayasLista((prev) => [...prev, res.datos!]);
        setPlayaId(res.datos.id);
      }
      setNuevaPlayaNombre("");
      setNuevaPlayaRegion("");
      toast.exito(res.mensaje ?? "Playa creada.");
    } finally {
      setCreandoPlaya(false);
    }
  };

  const manejarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await crearEventoClienteAction({
        clienteId,
        datos: {
          nombre,
          descripcion: descripcion.trim() || null,
          estado,
          fechaInicio,
          fechaFin,
          playaId: playaId || null,
          zonaHoraria: "America/Caracas",
          publico,
          formato,
          surfistasPorHeat: Number(surfistasPorHeat),
          avanzanPorHeat: Number(avanzanPorHeat),
          mejoresOlas: Number(mejoresOlas),
          escalaMaxima: Number(escalaMaxima),
          duracionHeatMin: Number(duracionHeatMin),
          iframeLiveUrl: iframeLiveUrl.trim() || null,
        },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Campeonato creado.");
      router.push(`/panel/cliente/eventos/${res.datos?.id ?? ""}`);
      router.refresh();
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/panel/cliente/eventos"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-ocean-light hover:underline"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Volver a campeonatos
          </Link>
          <h1 className="mt-1 font-display text-2xl font-bold text-ocean">
            Crear nuevo campeonato
          </h1>
        </div>
      </div>

      <form
        onSubmit={manejarSubmit}
        className="space-y-6 rounded-2xl border border-foam-dark bg-white p-6 shadow-xs"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="ev-nombre"
              className="block text-sm font-semibold text-ocean"
            >
              Nombre del campeonato <span className="text-coral">*</span>
            </label>
            <input
              id="ev-nombre"
              type="text"
              required
              minLength={3}
              placeholder="Ej. Válida Nacional Circuito Margarita 2026"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm text-ocean"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="ev-desc"
              className="block text-sm font-semibold text-ocean"
            >
              Descripción
            </label>
            <textarea
              id="ev-desc"
              rows={2}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-3.5 py-2 text-sm text-ocean"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ev-inicio"
              className="block text-sm font-semibold text-ocean"
            >
              Fecha de inicio <span className="text-coral">*</span>
            </label>
            <input
              id="ev-inicio"
              type="date"
              required
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-3.5 py-2 text-sm text-ocean"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ev-fin"
              className="block text-sm font-semibold text-ocean"
            >
              Fecha de cierre <span className="text-coral">*</span>
            </label>
            <input
              id="ev-fin"
              type="date"
              required
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-3.5 py-2 text-sm text-ocean"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ev-playa"
              className="block text-sm font-semibold text-ocean"
            >
              Playa / Sede
            </label>
            <select
              id="ev-playa"
              value={playaId}
              onChange={(e) => setPlayaId(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-3 py-2.5 text-sm text-ocean"
            >
              <option value="">Seleccionar después...</option>
              {playasLista.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ev-estado"
              className="block text-sm font-semibold text-ocean"
            >
              Estado inicial
            </label>
            <select
              id="ev-estado"
              value={estado}
              onChange={(e) => setEstado(e.target.value as typeof estado)}
              className="w-full rounded-lg border border-foam-dark px-3 py-2.5 text-sm text-ocean"
            >
              <option value="BORRADOR">Borrador</option>
              <option value="PROGRAMADO">Programado</option>
              <option value="EN_CURSO">En curso</option>
            </select>
          </div>
        </div>

        {/* Alta rápida de playa */}
        <div className="rounded-xl border border-foam-dark bg-foam/45 p-4 space-y-2.5">
          <p className="text-xs font-bold text-ocean uppercase">
            ¿La playa aún no existe? Regístrala aquí mismo
          </p>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="Nombre (ej. Playa Los Caracas)"
              value={nuevaPlayaNombre}
              onChange={(e) => setNuevaPlayaNombre(e.target.value)}
              className="min-w-[180px] flex-1 rounded-lg border border-foam-dark bg-white px-3 py-2 text-xs text-ocean"
            />
            <input
              type="text"
              placeholder="Región / Estado"
              value={nuevaPlayaRegion}
              onChange={(e) => setNuevaPlayaRegion(e.target.value)}
              className="min-w-[140px] rounded-lg border border-foam-dark bg-white px-3 py-2 text-xs text-ocean"
            />
            <button
              type="button"
              disabled={creandoPlaya}
              onClick={() => void manejarCrearPlayaRapida()}
              className="boton-tactil inline-flex items-center gap-1 rounded-lg bg-ocean px-3 py-2 text-xs font-bold text-white"
            >
              <Plus className="size-3.5 text-sun" /> Agregar playa
            </button>
          </div>
        </div>

        {/* Parámetros técnicos */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">Formato</label>
            <select
              value={formato}
              onChange={(e) => setFormato(e.target.value as typeof formato)}
              className="w-full rounded-lg border border-foam-dark px-2.5 py-2 text-xs text-ocean"
            >
              <option value="ELIM_DIRECTA">Elim. Directa</option>
              <option value="DOUBLE_ELIM">Doble Elim.</option>
              <option value="ROUND_ROBIN">Round Robin</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">
              Surfistas/Heat
            </label>
            <input
              type="number"
              min={2}
              max={6}
              value={surfistasPorHeat}
              onChange={(e) => setSurfistasPorHeat(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-2.5 py-2 font-mono text-sm text-ocean"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">
              Avanzan/Heat
            </label>
            <input
              type="number"
              min={1}
              max={3}
              value={avanzanPorHeat}
              onChange={(e) => setAvanzanPorHeat(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-2.5 py-2 font-mono text-sm text-ocean"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">
              Mejores olas
            </label>
            <input
              type="number"
              min={1}
              max={4}
              value={mejoresOlas}
              onChange={(e) => setMejoresOlas(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-2.5 py-2 font-mono text-sm text-ocean"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">
              Escala máx.
            </label>
            <input
              type="number"
              min={1}
              max={100}
              step="0.5"
              value={escalaMaxima}
              onChange={(e) => setEscalaMaxima(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-2.5 py-2 font-mono text-sm text-ocean"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-bold text-ocean">
              Minutos/Heat
            </label>
            <input
              type="number"
              min={5}
              max={60}
              value={duracionHeatMin}
              onChange={(e) => setDuracionHeatMin(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-2.5 py-2 font-mono text-sm text-ocean"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="ev-iframe"
              className="block text-sm font-semibold text-ocean"
            >
              URL de transmisión en vivo (YouTube / Vimeo, opcional)
            </label>
            <input
              id="ev-iframe"
              type="url"
              placeholder="https://www.youtube.com/embed/..."
              value={iframeLiveUrl}
              onChange={(e) => setIframeLiveUrl(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-3.5 py-2 text-sm text-ocean"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-3 self-end rounded-xl border border-foam-dark bg-foam/40 px-4 py-3 text-sm font-semibold text-ocean">
            <input
              type="checkbox"
              checked={publico}
              onChange={(e) => setPublico(e.target.checked)}
              className="size-4"
            />
            <span>Publicar inmediatamente en el portal público</span>
          </label>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Link
            href="/panel/cliente/eventos"
            className="boton-tactil inline-flex min-h-[44px] items-center rounded-xl border border-foam-dark px-4 py-2 text-sm font-semibold text-ocean"
          >
            Cancelar
          </Link>
          <button
            type="submit"
            disabled={guardando}
            className="boton-tactil inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-sun px-5 py-2.5 text-sm font-bold text-ocean-deep hover:bg-sun-dark disabled:opacity-55"
          >
            <Save className="size-4" aria-hidden="true" />
            <span>{guardando ? "Creando..." : "Crear campeonato"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
