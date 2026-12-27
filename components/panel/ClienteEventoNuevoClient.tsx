"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CreditCard,
  Plus,
  Save,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import {
  crearCategoriaCatalogoClienteAction,
  crearEventoClienteAction,
  crearPlayaClienteAction,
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
import { useToast } from "@/components/ui/ToastProvider";
import type { JuradoSelectorDTO } from "@/lib/queries/jurados";
import { generarSlug } from "@/lib/utils";
import { useModalPagos } from "./PanelShell";
import { obtenerFechaHoyCaracas } from "./tipos";

interface ParticipanteDraft {
  idTemp: string;
  surfistaId?: string;
  nombre?: string;
  apellido?: string;
  genero?: "VARONES" | "DAMAS" | "MIXTO";
  nombreVisible: string;
  categoriaId: string;
  dorsal: string;
  seed: string;
}

/**
 * Formulario integral de creación de un nuevo campeonato:
 * datos generales, lugar/playa, flyer en R2 con vista previa en tiempo real,
 * múltiples enlaces de transmisión (YouTube/Instagram/TikTok), categorías,
 * participantes iniciales y selección en vivo de jurados.
 */
export function ClienteEventoNuevoClient({
  clienteId,
  puedeGestionarEventos,
  playasIniciales,
  categoriasIniciales = [],
  disciplinas = [],
  surfistasIniciales = [],
  juradosIniciales = [],
}: {
  clienteId: string;
  puedeGestionarEventos: boolean;
  playasIniciales: Array<{ id: string; nombre: string }>;
  categoriasIniciales?: Array<{
    id: string;
    codigo: string;
    nombre: string;
    disciplinaCodigo: string;
  }>;
  disciplinas?: Array<{ id: string; codigo: string; nombre: string }>;
  surfistasIniciales?: Array<{ id: string; nombreCompleto: string }>;
  juradosIniciales?: JuradoSelectorDTO[];
}) {
  const router = useRouter();
  const toast = useToast();
  const { abrirModalPagos } = useModalPagos();

  const [playasLista, setPlayasLista] = React.useState(playasIniciales);
  const [categoriasLista, setCategoriasLista] =
    React.useState(categoriasIniciales);

  const [nombre, setNombre] = React.useState("");
  const [slugPersonalizado, setSlugPersonalizado] = React.useState("");
  const [descripcion, setDescripcion] = React.useState("");
  const [estado, setEstado] = React.useState<
    "BORRADOR" | "PROGRAMADO" | "EN_CURSO"
  >("PROGRAMADO");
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
  const [publico, setPublico] = React.useState(true);

  // Flyer R2 + múltiples links de transmisión
  const [flyerUrl, setFlyerUrl] = React.useState<string | null>(null);
  const [flyerKey, setFlyerKey] = React.useState<string | null>(null);
  const [transmisiones, setTransmisiones] = React.useState<
    TransmisionFormularioItem[]
  >([]);

  // Playa rápida
  const [nuevaPlayaNombre, setNuevaPlayaNombre] = React.useState("");
  const [nuevaPlayaRegion, setNuevaPlayaRegion] = React.useState("");
  const [creandoPlaya, setCreandoPlaya] = React.useState(false);

  // Categorías del evento
  const [catsSeleccionadas, setCatsSeleccionadas] = React.useState<string[]>(
    categoriasIniciales[0]?.id ? [categoriasIniciales[0].id] : []
  );
  const [newCatCodigo, setNewCatCodigo] = React.useState("");
  const [newCatNombre, setNewCatNombre] = React.useState("");
  const [newCatGenero, setNewCatGenero] = React.useState<
    "VARONES" | "DAMAS" | "MIXTO"
  >("VARONES");
  const [newCatDiscId, setNewCatDiscId] = React.useState(
    disciplinas[0]?.id ?? ""
  );
  const [creandoCat, setCreandoCat] = React.useState(false);

  // Participantes iniciales
  const [participantes, setParticipantes] = React.useState<ParticipanteDraft[]>(
    []
  );
  const [partSurfistaId, setPartSurfistaId] = React.useState(
    surfistasIniciales[0]?.id ?? ""
  );
  const [partNombre, setPartNombre] = React.useState("");
  const [partApellido, setPartApellido] = React.useState("");
  const [partGenero, setPartGenero] = React.useState<
    "VARONES" | "DAMAS" | "MIXTO"
  >("VARONES");
  const [partCatId, setPartCatId] = React.useState(
    categoriasIniciales[0]?.id ?? ""
  );
  const [partDorsal, setPartDorsal] = React.useState("");
  const [partSeed, setPartSeed] = React.useState("");

  // Jurados seleccionados en tiempo real
  const [juradosSeleccionados, setJuradosSeleccionados] = React.useState<
    SeleccionJuradoItem[]
  >([]);

  const [guardando, setGuardando] = React.useState(false);

  const slugPreview = React.useMemo(
    () =>
      generarSlug(slugPersonalizado || nombre) || "nombre-del-campeonato",
    [slugPersonalizado, nombre]
  );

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

  const manejarCrearCategoriaRapida = async () => {
    if (!newCatCodigo.trim() || !newCatNombre.trim() || !newCatDiscId) {
      toast.error("Indica código, nombre y disciplina para la nueva categoría.");
      return;
    }
    setCreandoCat(true);
    try {
      const res = await crearCategoriaCatalogoClienteAction({
        clienteId,
        datos: {
          codigo: newCatCodigo,
          nombre: newCatNombre,
          genero: newCatGenero,
          disciplinaId: newCatDiscId,
        },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      if (res.datos) {
        setCategoriasLista((prev) => [...prev, res.datos!]);
        setCatsSeleccionadas((prev) => [...prev, res.datos!.id]);
        if (!partCatId) setPartCatId(res.datos.id);
      }
      setNewCatCodigo("");
      setNewCatNombre("");
      toast.exito(res.mensaje ?? "Categoría creada.");
    } finally {
      setCreandoCat(false);
    }
  };

  const agregarParticipanteExistente = (surfista?: {
    id: string;
    nombreCompleto: string;
    documento?: string | null;
  }) => {
    const catObjetivo = partCatId || catsSeleccionadas[0] || "";
    const idObjetivo = surfista?.id ?? partSurfistaId;
    if (!idObjetivo || !catObjetivo) {
      toast.error("Selecciona un surfista y una categoría para inscribirlo.");
      return;
    }
    const found = surfista ?? surfistasIniciales.find((s) => s.id === idObjetivo);
    if (!found) return;
    setParticipantes((prev) => [
      ...prev,
      {
        idTemp: crypto.randomUUID(),
        surfistaId: found.id,
        nombreVisible: surfista?.documento
          ? `${found.nombreCompleto} (${surfista.documento})`
          : found.nombreCompleto,
        categoriaId: catObjetivo,
        dorsal: partDorsal.trim(),
        seed: partSeed.trim(),
      },
    ]);
    setPartDorsal("");
    setPartSeed("");
  };

  const agregarParticipanteNuevo = () => {
    const catObjetivo = partCatId || catsSeleccionadas[0] || "";
    if (!partNombre.trim() || !partApellido.trim() || !catObjetivo) {
      toast.error(
        "Ingresa nombre, apellido y selecciona una categoría para añadir al participante."
      );
      return;
    }
    setParticipantes((prev) => [
      ...prev,
      {
        idTemp: crypto.randomUUID(),
        nombre: partNombre.trim(),
        apellido: partApellido.trim(),
        genero: partGenero,
        nombreVisible: `${partApellido.trim()}, ${partNombre.trim()} (nuevo)`,
        categoriaId: catObjetivo,
        dorsal: partDorsal.trim(),
        seed: partSeed.trim(),
      },
    ]);
    setPartNombre("");
    setPartApellido("");
    setPartDorsal("");
    setPartSeed("");
  };

  const toggleCategoria = (catId: string) => {
    setCatsSeleccionadas((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const manejarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const transmisionesValidas = transmisiones
      .filter((t) => t.url.trim())
      .map((t) => ({
        plataforma: t.plataforma,
        titulo: t.titulo.trim() || null,
        url: t.url.trim(),
        activa: t.activa,
      }));

    setGuardando(true);
    try {
      const res = await crearEventoClienteAction({
        clienteId,
        datos: {
          nombre,
          slug: slugPersonalizado.trim() || undefined,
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
          flyerUrl: flyerUrl || null,
          flyerKey: flyerKey || null,
          iframeLiveUrl: transmisionesValidas[0]?.url ?? null,
          transmisiones: transmisionesValidas,
        },
        categoriaIds: catsSeleccionadas,
        participantesIniciales: participantes.map((p) => ({
          surfistaId: p.surfistaId,
          nombre: p.nombre,
          apellido: p.apellido,
          genero: p.genero,
          categoriaId: p.categoriaId,
          dorsal: p.dorsal || null,
          seed: p.seed ? Number(p.seed) : null,
        })),
        jurados: juradosSeleccionados,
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
            Crear nuevo campeonato en vivo
          </h1>
          <p className="text-xs text-slate-600">
            Al guardar se habilitarán automáticamente tu tablero público en{" "}
            <span className="font-mono font-bold text-ocean">
              /{slugPreview}
            </span>{" "}
            y la API de jueces en{" "}
            <span className="font-mono font-bold text-ocean">
              /jurado/{slugPreview}
            </span>
            .
          </p>
        </div>
      </div>

      <form
        onSubmit={(e) => void manejarSubmit(e)}
        className="space-y-6 rounded-2xl border border-foam-dark bg-white p-5 shadow-xs sm:p-6"
      >
        {/* 1. Identidad, sede y fechas */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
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
              placeholder="Ej. Copa Puerto Surf La Guaira 2027"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm text-ocean"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="ev-slug"
              className="block text-sm font-semibold text-ocean"
            >
              URL corta del evento en vivo (opcional)
            </label>
            <input
              id="ev-slug"
              type="text"
              placeholder={slugPreview}
              value={slugPersonalizado}
              onChange={(e) => setSlugPersonalizado(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 font-mono text-sm text-ocean"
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
              Playa / Lugar de la competencia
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
              <option value="EN_CURSO">En curso (EN VIVO)</option>
            </select>
          </div>
        </div>

        {/* Alta rápida de lugar / playa */}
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

        {/* 2. Flyer con vista previa en tiempo real y subida R2 */}
        <GestorFlyerR2
          flyerUrl={flyerUrl}
          flyerKey={flyerKey}
          scopeId={clienteId}
          alCambiar={(url, key) => {
            setFlyerUrl(url);
            setFlyerKey(key);
          }}
        />

        {/* 3. Links múltiples de transmisión (YouTube, Instagram, TikTok) */}
        <GestorTransmisionesLive
          transmisiones={transmisiones}
          alCambiar={setTransmisiones}
        />

        {/* 4. Categorías del campeonato */}
        <div className="space-y-3 rounded-2xl border border-foam-dark bg-foam/25 p-4">
          <div>
            <p className="text-sm font-bold text-ocean">
              Categorías en competencia ({catsSeleccionadas.length} activas)
            </p>
            <p className="text-xs text-slate-500">
              Marca las categorías que participarán o crea una nueva
              directamente.
            </p>
          </div>

          {categoriasLista.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {categoriasLista.map((c) => {
                const activa = catsSeleccionadas.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCategoria(c.id)}
                    aria-pressed={activa}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                      activa
                        ? "border-ocean bg-ocean text-white"
                        : "border-foam-dark bg-white text-ocean hover:bg-foam"
                    }`}
                  >
                    {c.nombre} ({c.disciplinaCodigo})
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-2 rounded-xl border border-foam-dark bg-white p-3 sm:grid-cols-5">
            <input
              type="text"
              placeholder="Código (OPEN-TC)"
              value={newCatCodigo}
              onChange={(e) => setNewCatCodigo(e.target.value)}
              className="rounded-lg border border-foam-dark px-2.5 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Nombre (Open Tabla Corta)"
              value={newCatNombre}
              onChange={(e) => setNewCatNombre(e.target.value)}
              className="rounded-lg border border-foam-dark px-2.5 py-2 text-xs sm:col-span-2"
            />
            <div className="flex gap-1.5">
              <select
                value={newCatGenero}
                onChange={(e) =>
                  setNewCatGenero(e.target.value as typeof newCatGenero)
                }
                className="w-1/2 rounded-lg border border-foam-dark px-2 py-2 text-xs"
              >
                <option value="VARONES">Varones</option>
                <option value="DAMAS">Damas</option>
                <option value="MIXTO">Mixto</option>
              </select>
              <select
                value={newCatDiscId}
                onChange={(e) => setNewCatDiscId(e.target.value)}
                className="w-1/2 rounded-lg border border-foam-dark px-2 py-2 text-xs"
              >
                {disciplinas.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.codigo}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              disabled={creandoCat}
              onClick={() => void manejarCrearCategoriaRapida()}
              className="rounded-lg bg-ocean px-3 py-2 text-xs font-bold text-white"
            >
              + Crear categoría
            </button>
          </div>
        </div>

        {/* 5. Participantes iniciales */}
        <div className="space-y-3 rounded-2xl border border-foam-dark bg-foam/25 p-4">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-ocean-light" aria-hidden="true" />
            <p className="text-sm font-bold text-ocean">
              Participantes inscritos inicialmente ({participantes.length})
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 rounded-xl border border-foam-dark bg-white p-3 sm:grid-cols-12">
            <select
              aria-label="Categoría del participante"
              value={partCatId || catsSeleccionadas[0] || ""}
              onChange={(e) => setPartCatId(e.target.value)}
              className="rounded-lg border border-foam-dark px-2.5 py-2 text-xs sm:col-span-3"
            >
              <option value="">Categoría...</option>
              {categoriasLista.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>

            <input
              type="text"
              placeholder="Dorsal (#)"
              value={partDorsal}
              onChange={(e) => setPartDorsal(e.target.value)}
              className="rounded-lg border border-foam-dark px-2.5 py-2 text-xs sm:col-span-2"
            />
            <input
              type="number"
              min={1}
              placeholder="Seed"
              value={partSeed}
              onChange={(e) => setPartSeed(e.target.value)}
              className="rounded-lg border border-foam-dark px-2.5 py-2 text-xs sm:col-span-2"
            />

            <div className="sm:col-span-12">
              <BuscadorSurfistasGlobal
                etiqueta="Seleccionar surfista registrado en tiempo real (todas las federaciones y atletas)"
                textoAccion="+ Inscribir al evento"
                alSeleccionar={(s) => agregarParticipanteExistente(s)}
              />
            </div>

            {surfistasIniciales.length > 0 ? (
              <div className="flex gap-2 sm:col-span-12">
                <select
                  aria-label="Surfista existente"
                  value={partSurfistaId}
                  onChange={(e) => setPartSurfistaId(e.target.value)}
                  className="flex-1 rounded-lg border border-foam-dark px-2.5 py-2 text-xs"
                >
                  {surfistasIniciales.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nombreCompleto}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => agregarParticipanteExistente()}
                  className="rounded-lg bg-sun px-3 py-2 text-xs font-bold text-ocean-deep"
                >
                  + Agregar de lista rápida
                </button>
              </div>
            ) : null}

            <div className="grid grid-cols-1 gap-2 border-t border-foam-dark/60 pt-2 sm:col-span-12 sm:grid-cols-4">
              <input
                type="text"
                placeholder="NOMBRE PARTICIPANTE NUEVO"
                value={partNombre}
                onChange={(e) => setPartNombre(e.target.value.toUpperCase())}
                className="rounded-lg border border-foam-dark px-2.5 py-2 text-xs uppercase"
              />
              <input
                type="text"
                placeholder="APELLIDO PARTICIPANTE NUEVO"
                value={partApellido}
                onChange={(e) => setPartApellido(e.target.value.toUpperCase())}
                className="rounded-lg border border-foam-dark px-2.5 py-2 text-xs uppercase"
              />
              <select
                value={partGenero}
                onChange={(e) =>
                  setPartGenero(e.target.value as typeof partGenero)
                }
                className="rounded-lg border border-foam-dark px-2.5 py-2 text-xs"
              >
                <option value="VARONES">Varones</option>
                <option value="DAMAS">Damas</option>
                <option value="MIXTO">Mixto</option>
              </select>
              <button
                type="button"
                onClick={agregarParticipanteNuevo}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-ocean bg-white px-3 py-2 text-xs font-bold text-ocean hover:bg-foam"
              >
                <UserPlus className="size-3.5" aria-hidden="true" />
                <span>Registrar y agregar</span>
              </button>
            </div>
          </div>

          {participantes.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {participantes.map((p) => {
                const catName =
                  categoriasLista.find((c) => c.id === p.categoriaId)?.nombre ??
                  "Categoría";
                return (
                  <span
                    key={p.idTemp}
                    className="inline-flex items-center gap-2 rounded-xl border border-foam-dark bg-white px-3 py-1.5 text-xs font-semibold text-ocean"
                  >
                    <span>
                      {p.nombreVisible} · {catName}
                      {p.dorsal ? ` (#${p.dorsal})` : ""}
                    </span>
                    <button
                      type="button"
                      aria-label={`Quitar participante ${p.nombreVisible}`}
                      onClick={() =>
                        setParticipantes((prev) =>
                          prev.filter((item) => item.idTemp !== p.idTemp)
                        )
                      }
                      className="text-coral"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </span>
                );
              })}
            </div>
          ) : null}
        </div>

        {/* 6. Selección en tiempo real de jurados del evento */}
        <SelectorJuradosEvento
          juradosIniciales={juradosIniciales}
          seleccionados={juradosSeleccionados}
          slugEvento={slugPreview}
          alCambiar={setJuradosSeleccionados}
        />

        {/* 7. Parámetros técnicos */}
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

        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-foam-dark bg-foam/40 px-4 py-3 text-sm font-semibold text-ocean">
          <input
            type="checkbox"
            checked={publico}
            onChange={(e) => setPublico(e.target.checked)}
            className="size-4"
          />
          <span>
            Publicar inmediatamente en el portal y habilitar vista en vivo
          </span>
        </label>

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
            <span>{guardando ? "Creando campeonato..." : "Crear campeonato"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
