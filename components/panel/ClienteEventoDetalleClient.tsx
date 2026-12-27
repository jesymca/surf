"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  CalendarDays,
  CreditCard,
  ExternalLink,
  Plus,
  Radio,
  Save,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import {
  agregarFechaEventoClienteAction,
  asignarJuradosEventoClienteAction,
  crearYAsociarCategoriaAction,
  editarEventoClienteAction,
  eliminarFechaEventoClienteAction,
  eliminarInscripcionClienteAction,
  habilitarCategoriaEventoClienteAction,
  inscribirSurfistaClienteAction,
  quitarCategoriaEventoClienteAction,
} from "@/app/(panel)/panel/cliente/eventos/actions";
import { BuscadorSurfistasGlobal } from "@/components/shared/BuscadorSurfistasGlobal";
import { GestorFlyerR2 } from "@/components/shared/GestorFlyerR2";
import {
  GestorTransmisionesLive,
  type TransmisionFormularioItem,
} from "@/components/shared/GestorTransmisionesLive";
import {
  SelectorJuradosEvento,
  type SeleccionJuradoItem,
} from "@/components/shared/SelectorJuradosEvento";
import type { JuradoSelectorDTO } from "@/lib/queries/jurados";
import { useModalPagos } from "./PanelShell";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { useConfirmar } from "@/components/ui/ModalConfirmacion";
import { useToast } from "@/components/ui/ToastProvider";
import { formatearFechaCorta } from "./tipos";

export interface EventoDetalleClienteDTO {
  id: string;
  clienteId: string;
  nombre: string;
  slug: string;
  descripcion: string | null;
  estado: "BORRADOR" | "PROGRAMADO" | "EN_CURSO" | "FINALIZADO" | "CANCELADO";
  fechaInicio: string;
  fechaFin: string;
  playaId: string | null;
  zonaHoraria: string;
  publico: boolean;
  formato: "ELIM_DIRECTA" | "DOUBLE_ELIM" | "ROUND_ROBIN";
  surfistasPorHeat: number;
  avanzanPorHeat: number;
  mejoresOlas: number;
  escalaMaxima: number;
  duracionHeatMin: number;
  iframeLiveUrl: string | null;
  flyerUrl: string | null;
  flyerKey: string | null;
  transmisiones: TransmisionFormularioItem[];
  juradosAsignados: SeleccionJuradoItem[];
  fechas: Array<{
    id: string;
    fecha: string;
    nombre: string | null;
    notas: string | null;
  }>;
  categoriasEvento: Array<{
    eventoCategoriaId: string;
    categoriaId: string;
    codigo: string;
    nombre: string;
    disciplinaCodigo: string;
    estado: string;
  }>;
  inscripciones: Array<{
    id: string;
    categoriaId: string;
    categoriaNombre: string;
    surfistaId: string;
    surfistaNombre: string;
    seed: number | null;
    dorsal: string | null;
    estado: string;
  }>;
}

/**
 * Vista de configuración integral de un campeonato: datos generales, fechas,
 * categorías habilitadas e inscripciones de surfistas.
 */
export function ClienteEventoDetalleClient({
  evento,
  puedeGestionarEventos,
  playas,
  categoriasCliente,
  disciplinas,
  surfistasCliente,
  juradosIniciales = [],
}: {
  evento: EventoDetalleClienteDTO;
  puedeGestionarEventos: boolean;
  playas: Array<{ id: string; nombre: string }>;
  categoriasCliente: Array<{
    id: string;
    codigo: string;
    nombre: string;
    disciplinaCodigo: string;
  }>;
  disciplinas: Array<{ id: string; codigo: string; nombre: string }>;
  surfistasCliente: Array<{ id: string; nombreCompleto: string }>;
  juradosIniciales?: JuradoSelectorDTO[];
}) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();
  const { abrirModalPagos } = useModalPagos();

  const [nombre, setNombre] = React.useState(evento.nombre);
  const [descripcion] = React.useState(evento.descripcion ?? "");
  const [estado, setEstado] = React.useState(evento.estado);
  const [fechaInicio, setFechaInicio] = React.useState(evento.fechaInicio);
  const [fechaFin, setFechaFin] = React.useState(evento.fechaFin);
  const [playaId, setPlayaId] = React.useState(evento.playaId ?? "");
  const [publico, setPublico] = React.useState(evento.publico);
  const [formato, setFormato] = React.useState(evento.formato);
  const [surfistasPorHeat, setSurfistasPorHeat] = React.useState(
    String(evento.surfistasPorHeat)
  );
  const [avanzanPorHeat, setAvanzanPorHeat] = React.useState(
    String(evento.avanzanPorHeat)
  );
  const [mejoresOlas, setMejoresOlas] = React.useState(
    String(evento.mejoresOlas)
  );
  const [escalaMaxima, setEscalaMaxima] = React.useState(
    String(evento.escalaMaxima)
  );
  const [duracionHeatMin, setDuracionHeatMin] = React.useState(
    String(evento.duracionHeatMin)
  );
  const [iframeLiveUrl] = React.useState(
    evento.iframeLiveUrl ?? ""
  );
  const [flyerUrl, setFlyerUrl] = React.useState<string | null>(evento.flyerUrl);
  const [flyerKey, setFlyerKey] = React.useState<string | null>(evento.flyerKey);
  const [transmisiones, setTransmisiones] = React.useState<
    TransmisionFormularioItem[]
  >(() =>
    evento.transmisiones.length > 0
      ? evento.transmisiones
      : evento.iframeLiveUrl
        ? [
            {
              plataforma: "YOUTUBE",
              titulo: "Señal principal",
              url: evento.iframeLiveUrl,
              activa: true,
            },
          ]
        : []
  );
  const [juradosAsignados, setJuradosAsignados] = React.useState<
    SeleccionJuradoItem[]
  >(evento.juradosAsignados);
  const [guardandoJurados, setGuardandoJurados] = React.useState(false);
  const [guardandoEvento, setGuardandoEvento] = React.useState(false);

  // Fechas
  const [nuevaFecha, setNuevaFecha] = React.useState(evento.fechaInicio);
  const [nuevaFechaNombre, setNuevaFechaNombre] = React.useState("");
  const [nuevaFechaNotas, setNuevaFechaNotas] = React.useState("");

  // Categoría existente o nueva
  const [catExistenteId, setCatExistenteId] = React.useState(
    categoriasCliente[0]?.id ?? ""
  );
  const [newCatCodigo, setNewCatCodigo] = React.useState("");
  const [newCatNombre, setNewCatNombre] = React.useState("");
  const [newCatGenero, setNewCatGenero] = React.useState<
    "VARONES" | "DAMAS" | "MIXTO"
  >("VARONES");
  const [newCatDiscId, setNewCatDiscId] = React.useState(
    disciplinas[0]?.id ?? ""
  );

  // Inscripción
  const [insCatId, setInsCatId] = React.useState(
    evento.categoriasEvento[0]?.categoriaId ?? ""
  );
  const [insSurfistaId, setInsSurfistaId] = React.useState(
    surfistasCliente[0]?.id ?? ""
  );
  const [insSeed, setInsSeed] = React.useState("");
  const [insDorsal, setInsDorsal] = React.useState("");

  const manejarGuardarEvento = async (e: React.FormEvent) => {
    e.preventDefault();
    const transmisionesValidas = transmisiones
      .filter((t) => t.url.trim())
      .map((t) => ({
        id: t.id,
        plataforma: t.plataforma,
        titulo: t.titulo.trim() || null,
        url: t.url.trim(),
        activa: t.activa,
      }));
    setGuardandoEvento(true);
    try {
      const res = await editarEventoClienteAction({
        eventoId: evento.id,
        datos: {
          nombre,
          descripcion: descripcion.trim() || null,
          estado,
          fechaInicio,
          fechaFin,
          playaId: playaId || null,
          zonaHoraria: evento.zonaHoraria,
          publico,
          formato,
          surfistasPorHeat: Number(surfistasPorHeat),
          avanzanPorHeat: Number(avanzanPorHeat),
          mejoresOlas: Number(mejoresOlas),
          escalaMaxima: Number(escalaMaxima),
          duracionHeatMin: Number(duracionHeatMin),
          flyerUrl: flyerUrl || null,
          flyerKey: flyerKey || null,
          iframeLiveUrl:
            transmisionesValidas[0]?.url || iframeLiveUrl.trim() || null,
          transmisiones: transmisionesValidas,
        },
      });
      if (!res.ok) toast.error(res.error);
      else {
        toast.exito(res.mensaje ?? "Guardado.");
        router.refresh();
      }
    } finally {
      setGuardandoEvento(false);
    }
  };

  const manejarGuardarJurados = async () => {
    setGuardandoJurados(true);
    try {
      const res = await asignarJuradosEventoClienteAction({
        eventoId: evento.id,
        asignaciones: juradosAsignados,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Panel de jurados guardado.");
      router.refresh();
    } finally {
      setGuardandoJurados(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-ocean-light bg-ocean p-5 text-white sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/panel/cliente/eventos"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-sun hover:underline"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Volver a mis campeonatos
          </Link>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <h1 className="font-display text-2xl font-bold">{evento.nombre}</h1>
            <BadgeEstado estado={evento.estado} />
          </div>
          <p className="text-xs text-foam-dark">
            {formatearFechaCorta(evento.fechaInicio)} —{" "}
            {formatearFechaCorta(evento.fechaFin)}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={`/panel/organizador/eventos/${evento.id}`}
            className="boton-tactil inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-sun px-4 py-2 text-sm font-bold text-ocean-deep hover:bg-sun-dark"
          >
            <Activity className="size-4" aria-hidden="true" />
            <span>Ir a Operación Deportiva</span>
          </Link>

          <Link
            href={`/${evento.slug}`}
            className="boton-tactil inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-sun/45 bg-ocean-deep/70 px-3.5 py-2 text-xs font-bold text-sun hover:bg-ocean-deep"
          >
            <Radio className="size-4" aria-hidden="true" />
            <span>Monitor /{evento.slug}</span>
          </Link>

          <Link
            href={`/jurado/${evento.slug}`}
            className="boton-tactil inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-foam-dark/35 bg-ocean-light/60 px-3.5 py-2 text-xs font-bold text-white hover:bg-ocean-light"
          >
            <ShieldCheck className="size-4 text-sun" aria-hidden="true" />
            <span>Portal Jurados</span>
          </Link>

          {evento.publico ? (
            <Link
              href={`/eventos/${evento.slug}`}
              className="boton-tactil inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-foam-dark/35 bg-ocean-light/60 px-4 py-2 text-sm font-semibold text-white"
            >
              <span>Ver público</span>
              <ExternalLink className="size-4" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
      </div>

      {!puedeGestionarEventos ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sun-dark/45 bg-sand-light p-4 text-sm text-ocean">
          <p>
            <strong>Modo consulta gratuita:</strong> para guardar cambios,
            habilitar categorías o inscribir surfistas debes activar una
            temporada.
          </p>
          <button
            type="button"
            onClick={() => abrirModalPagos("TRIANUAL")}
            className="boton-tactil inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-ocean px-3.5 py-2 text-xs font-bold text-sun"
          >
            <CreditCard className="size-4" /> Activar temporada
          </button>
        </div>
      ) : null}

      {/* Datos generales */}
      <form
        onSubmit={manejarGuardarEvento}
        className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-ocean">
            Configuración general y reglamento
          </h2>
          <button
            type="submit"
            disabled={!puedeGestionarEventos || guardandoEvento}
            className="boton-tactil inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-ocean px-4 py-2 text-xs font-bold text-white hover:bg-ocean-deep disabled:opacity-50"
          >
            <Save className="size-4 text-sun" />
            <span>{guardandoEvento ? "Guardando..." : "Guardar cambios"}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold text-ocean">Nombre</label>
            <input
              type="text"
              required
              disabled={!puedeGestionarEventos}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="mt-1 w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ocean">Estado</label>
            <select
              disabled={!puedeGestionarEventos}
              value={estado}
              onChange={(e) => setEstado(e.target.value as typeof estado)}
              className="mt-1 w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
            >
              <option value="BORRADOR">BORRADOR</option>
              <option value="PROGRAMADO">PROGRAMADO</option>
              <option value="EN_CURSO">EN_CURSO</option>
              <option value="FINALIZADO">FINALIZADO</option>
              <option value="CANCELADO">CANCELADO</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-ocean">Inicio</label>
            <input
              type="date"
              disabled={!puedeGestionarEventos}
              value={fechaInicio}
              onChange={(e) => setFechaInicio(e.target.value)}
              className="mt-1 w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ocean">Fin</label>
            <input
              type="date"
              disabled={!puedeGestionarEventos}
              value={fechaFin}
              onChange={(e) => setFechaFin(e.target.value)}
              className="mt-1 w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ocean">Playa</label>
            <select
              disabled={!puedeGestionarEventos}
              value={playaId}
              onChange={(e) => setPlayaId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
            >
              <option value="">Sin playa</option>
              {playas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
          <div>
            <label className="block text-xs font-bold text-ocean">Formato</label>
            <select
              disabled={!puedeGestionarEventos}
              value={formato}
              onChange={(e) => setFormato(e.target.value as typeof formato)}
              className="mt-1 w-full rounded-lg border border-foam-dark px-2 py-2 text-xs"
            >
              <option value="ELIM_DIRECTA">ELIM_DIRECTA</option>
              <option value="DOUBLE_ELIM">DOUBLE_ELIM</option>
              <option value="ROUND_ROBIN">ROUND_ROBIN</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-ocean">Surf/Heat</label>
            <input
              type="number"
              min={2}
              max={6}
              disabled={!puedeGestionarEventos}
              value={surfistasPorHeat}
              onChange={(e) => setSurfistasPorHeat(e.target.value)}
              className="mt-1 w-full rounded-lg border border-foam-dark px-2 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ocean">Avanzan</label>
            <input
              type="number"
              min={1}
              max={3}
              disabled={!puedeGestionarEventos}
              value={avanzanPorHeat}
              onChange={(e) => setAvanzanPorHeat(e.target.value)}
              className="mt-1 w-full rounded-lg border border-foam-dark px-2 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ocean">Mej. Olas</label>
            <input
              type="number"
              min={1}
              max={4}
              disabled={!puedeGestionarEventos}
              value={mejoresOlas}
              onChange={(e) => setMejoresOlas(e.target.value)}
              className="mt-1 w-full rounded-lg border border-foam-dark px-2 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ocean">Escala</label>
            <input
              type="number"
              min={1}
              max={100}
              step="0.5"
              disabled={!puedeGestionarEventos}
              value={escalaMaxima}
              onChange={(e) => setEscalaMaxima(e.target.value)}
              className="mt-1 w-full rounded-lg border border-foam-dark px-2 py-2 font-mono text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-ocean">Min/Heat</label>
            <input
              type="number"
              min={5}
              max={60}
              disabled={!puedeGestionarEventos}
              value={duracionHeatMin}
              onChange={(e) => setDuracionHeatMin(e.target.value)}
              className="mt-1 w-full rounded-lg border border-foam-dark px-2 py-2 font-mono text-xs"
            />
          </div>
        </div>

        <GestorFlyerR2
          flyerUrl={flyerUrl}
          flyerKey={flyerKey}
          scopeId={evento.clienteId}
          deshabilitado={!puedeGestionarEventos}
          alCambiar={(url, key) => {
            setFlyerUrl(url);
            setFlyerKey(key);
          }}
        />

        <GestorTransmisionesLive
          transmisiones={transmisiones}
          deshabilitado={!puedeGestionarEventos}
          alCambiar={setTransmisiones}
        />

        <label className="flex items-center gap-2 rounded-xl border border-foam-dark bg-foam/40 px-3 py-2.5 text-sm font-semibold text-ocean">
          <input
            type="checkbox"
            disabled={!puedeGestionarEventos}
            checked={publico}
            onChange={(e) => setPublico(e.target.checked)}
          />
          <span>Publicado en el portal público (`/{evento.slug}` y `/eventos`)</span>
        </label>
      </form>

      {/* Sección de Jurados del Evento en Tiempo Real */}
      <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4">
        <SelectorJuradosEvento
          juradosIniciales={juradosIniciales}
          seleccionados={juradosAsignados}
          slugEvento={evento.slug}
          deshabilitado={!puedeGestionarEventos}
          alCambiar={setJuradosAsignados}
        />
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!puedeGestionarEventos || guardandoJurados}
            onClick={() => void manejarGuardarJurados()}
            className="boton-tactil inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-ocean px-5 py-2 text-sm font-bold text-white hover:bg-ocean-deep disabled:opacity-55"
          >
            <Save className="size-4" aria-hidden="true" />
            <span>
              {guardandoJurados
                ? "Guardando jurados..."
                : "Guardar jurados del evento"}
            </span>
          </button>
        </div>
      </section>

      {/* Jornadas + Categorías */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Jornadas */}
        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2">
            <CalendarDays className="size-5 text-ocean" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-ocean">
              Días oficiales del cronograma ({evento.fechas.length})
            </h2>
          </div>

          <ul className="space-y-2">
            {evento.fechas.map((f) => (
              <li
                key={f.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-foam-dark bg-foam/40 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-bold text-ocean">
                    {formatearFechaCorta(f.fecha)}
                    {f.nombre ? ` · ${f.nombre}` : ""}
                  </p>
                  {f.notas ? (
                    <p className="text-slate-600">{f.notas}</p>
                  ) : null}
                </div>
                {puedeGestionarEventos ? (
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmar({
                        titulo: "Eliminar jornada",
                        mensaje: "¿Eliminar esta fecha del cronograma?",
                        variante: "peligro",
                      });
                      if (!ok) return;
                      const res = await eliminarFechaEventoClienteAction(f.id);
                      if (!res.ok) toast.error(res.error);
                      else {
                        toast.exito(res.mensaje ?? "Eliminada.");
                        router.refresh();
                      }
                    }}
                    className="rounded p-1.5 text-coral hover:bg-coral/10"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                ) : null}
              </li>
            ))}
          </ul>

          {puedeGestionarEventos ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await agregarFechaEventoClienteAction({
                  eventoId: evento.id,
                  fecha: nuevaFecha,
                  nombre: nuevaFechaNombre || null,
                  notas: nuevaFechaNotas || null,
                });
                if (!res.ok) toast.error(res.error);
                else {
                  toast.exito(res.mensaje ?? "Jornada agregada.");
                  setNuevaFechaNombre("");
                  setNuevaFechaNotas("");
                  router.refresh();
                }
              }}
              className="grid grid-cols-1 gap-2 border-t border-foam-dark pt-3 sm:grid-cols-3"
            >
              <input
                type="date"
                required
                value={nuevaFecha}
                onChange={(e) => setNuevaFecha(e.target.value)}
                className="rounded-lg border border-foam-dark px-2.5 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Nombre (ej. Día 1)"
                value={nuevaFechaNombre}
                onChange={(e) => setNuevaFechaNombre(e.target.value)}
                className="rounded-lg border border-foam-dark px-2.5 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-lg bg-ocean px-3 py-2 text-xs font-bold text-white"
              >
                + Agregar día
              </button>
            </form>
          ) : null}
        </section>

        {/* Categorías */}
        <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4">
          <h2 className="font-display text-lg font-bold text-ocean">
            Categorías habilitadas ({evento.categoriasEvento.length})
          </h2>

          <ul className="space-y-2">
            {evento.categoriasEvento.map((ec) => (
              <li
                key={ec.eventoCategoriaId}
                className="flex items-center justify-between gap-2 rounded-xl border border-foam-dark bg-foam/40 px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-bold text-ocean">{ec.nombre}</p>
                  <p className="font-mono text-slate-600">
                    {ec.codigo} · {ec.disciplinaCodigo}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <BadgeEstado estado={ec.estado} tamano="sm" />
                  {puedeGestionarEventos ? (
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirmar({
                          titulo: "Quitar categoría",
                          mensaje: `¿Retirar "${ec.nombre}" de este campeonato?`,
                          variante: "peligro",
                        });
                        if (!ok) return;
                        const res = await quitarCategoriaEventoClienteAction(
                          ec.eventoCategoriaId
                        );
                        if (!res.ok) toast.error(res.error);
                        else {
                          toast.exito(res.mensaje ?? "Retirada.");
                          router.refresh();
                        }
                      }}
                      className="rounded p-1 text-coral hover:bg-coral/10"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>

          {puedeGestionarEventos ? (
            <div className="space-y-3 border-t border-foam-dark pt-3">
              {categoriasCliente.length > 0 ? (
                <div className="flex gap-2">
                  <select
                    value={catExistenteId}
                    onChange={(e) => setCatExistenteId(e.target.value)}
                    className="flex-1 rounded-lg border border-foam-dark px-2.5 py-2 text-xs"
                  >
                    {categoriasCliente.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre} ({c.disciplinaCodigo})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!catExistenteId) return;
                      const res = await habilitarCategoriaEventoClienteAction({
                        eventoId: evento.id,
                        categoriaId: catExistenteId,
                      });
                      if (!res.ok) toast.error(res.error);
                      else {
                        toast.exito(res.mensaje ?? "Habilitada.");
                        router.refresh();
                      }
                    }}
                    className="rounded-lg bg-sun px-3 py-2 text-xs font-bold text-ocean-deep"
                  >
                    Habilitar
                  </button>
                </div>
              ) : null}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await crearYAsociarCategoriaAction({
                    clienteId: evento.clienteId,
                    eventoId: evento.id,
                    codigo: newCatCodigo,
                    nombre: newCatNombre,
                    genero: newCatGenero,
                    disciplinaId: newCatDiscId,
                  });
                  if (!res.ok) toast.error(res.error);
                  else {
                    toast.exito(res.mensaje ?? "Categoría creada.");
                    setNewCatCodigo("");
                    setNewCatNombre("");
                    router.refresh();
                  }
                }}
                className="grid grid-cols-2 gap-2"
              >
                <input
                  type="text"
                  required
                  placeholder="Código (OPEN_TC_VAR)"
                  value={newCatCodigo}
                  onChange={(e) => setNewCatCodigo(e.target.value)}
                  className="rounded-lg border border-foam-dark px-2.5 py-1.5 font-mono text-xs"
                />
                <input
                  type="text"
                  required
                  placeholder="Nombre (Open TC Varones)"
                  value={newCatNombre}
                  onChange={(e) => setNewCatNombre(e.target.value)}
                  className="rounded-lg border border-foam-dark px-2.5 py-1.5 text-xs"
                />
                <select
                  value={newCatGenero}
                  onChange={(e) =>
                    setNewCatGenero(e.target.value as typeof newCatGenero)
                  }
                  className="rounded-lg border border-foam-dark px-2.5 py-1.5 text-xs"
                >
                  <option value="VARONES">VARONES</option>
                  <option value="DAMAS">DAMAS</option>
                  <option value="MIXTO">MIXTO</option>
                </select>
                <div className="flex gap-1.5">
                  <select
                    value={newCatDiscId}
                    onChange={(e) => setNewCatDiscId(e.target.value)}
                    className="flex-1 rounded-lg border border-foam-dark px-2 py-1.5 text-xs"
                  >
                    {disciplinas.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.codigo}
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="rounded-lg bg-ocean px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>
              </form>
            </div>
          ) : null}
        </section>
      </div>

      {/* Inscripciones */}
      <section className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Users className="size-5 text-ocean" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-ocean">
            Surfistas inscritos ({evento.inscripciones.length})
          </h2>
        </div>

        {puedeGestionarEventos && evento.categoriasEvento.length > 0 ? (
          <div className="space-y-3">
            <BuscadorSurfistasGlobal
              surfistaSeleccionadoId={insSurfistaId}
              textoAccion="Elegir surfista"
              alSeleccionar={(s) => {
                setInsSurfistaId(s.id);
                toast.info(`Surfista seleccionado: ${s.nombreCompleto}`);
              }}
            />

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await inscribirSurfistaClienteAction({
                  eventoId: evento.id,
                  categoriaId: insCatId,
                  surfistaId: insSurfistaId,
                  seed: insSeed ? Number(insSeed) : null,
                  dorsal: insDorsal.trim() || null,
                });
                if (!res.ok) toast.error(res.error);
                else {
                  toast.exito(res.mensaje ?? "Inscrito.");
                  setInsSeed("");
                  setInsDorsal("");
                  router.refresh();
                }
              }}
              className="grid grid-cols-1 gap-2 rounded-xl border border-foam-dark bg-foam/45 p-3 sm:grid-cols-5"
            >
              <select
                required
                value={insCatId}
                onChange={(e) => setInsCatId(e.target.value)}
                className="rounded-lg border border-foam-dark bg-white px-2.5 py-2 text-xs"
              >
                {evento.categoriasEvento.map((ec) => (
                  <option key={ec.categoriaId} value={ec.categoriaId}>
                    {ec.nombre}
                  </option>
                ))}
              </select>
              <select
                required
                value={insSurfistaId}
                onChange={(e) => setInsSurfistaId(e.target.value)}
                className="rounded-lg border border-foam-dark bg-white px-2.5 py-2 text-xs sm:col-span-2"
              >
                {surfistasCliente.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nombreCompleto}
                  </option>
                ))}
                {!surfistasCliente.some((s) => s.id === insSurfistaId) &&
                insSurfistaId ? (
                  <option value={insSurfistaId}>
                    Surfista seleccionado de búsqueda global
                  </option>
                ) : null}
              </select>
              <div className="flex gap-2">
                <input
                  type="number"
                  placeholder="Seed"
                  value={insSeed}
                  onChange={(e) => setInsSeed(e.target.value)}
                  className="w-20 rounded-lg border border-foam-dark bg-white px-2 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="Dorsal"
                  value={insDorsal}
                  onChange={(e) => setInsDorsal(e.target.value)}
                  className="flex-1 rounded-lg border border-foam-dark bg-white px-2 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-sun px-3 py-2 text-xs font-bold text-ocean-deep hover:bg-sun-dark"
              >
                + Inscribir
              </button>
            </form>
          </div>
        ) : null}

        {evento.inscripciones.length === 0 ? (
          <p className="text-sm text-slate-600">
            No hay surfistas inscritos todavía.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tabla-responsive w-full text-left text-sm">
              <thead>
                <tr className="border-b border-foam-dark text-xs font-bold text-slate-600 uppercase">
                  <th className="py-2 pr-3">Surfista</th>
                  <th className="py-2 pr-3">Categoría</th>
                  <th className="py-2 pr-3">Seed / Dorsal</th>
                  <th className="py-2 pr-3">Estado</th>
                  <th className="py-2 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-foam-dark/60">
                {evento.inscripciones.map((i) => (
                  <tr key={i.id}>
                    <td data-label="Surfista" className="py-2.5 pr-3 font-bold text-ocean">
                      {i.surfistaNombre}
                    </td>
                    <td data-label="Categoría" className="py-2.5 pr-3 text-xs">
                      {i.categoriaNombre}
                    </td>
                    <td data-label="Seed / Dorsal" className="py-2.5 pr-3 font-mono text-xs">
                      Seed: {i.seed ?? "—"} · Dorsal: {i.dorsal ?? "—"}
                    </td>
                    <td data-label="Estado" className="py-2.5 pr-3">
                      <BadgeEstado estado={i.estado} tamano="sm" />
                    </td>
                    <td data-label="Acción" className="py-2.5 text-right">
                      {puedeGestionarEventos ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirmar({
                              titulo: "Retirar inscripción",
                              mensaje: `¿Eliminar inscripción de ${i.surfistaNombre}?`,
                              variante: "peligro",
                            });
                            if (!ok) return;
                            const res = await eliminarInscripcionClienteAction(i.id);
                            if (!res.ok) toast.error(res.error);
                            else {
                              toast.exito(res.mensaje ?? "Eliminada.");
                              router.refresh();
                            }
                          }}
                          className="rounded p-1.5 text-coral hover:bg-coral/10"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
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
