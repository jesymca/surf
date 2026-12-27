"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArchiveRestore,
  Award,
  CalendarDays,
  Edit3,
  ExternalLink,
  MapPin,
  Plus,
  Search,
  Trash2,
  Trophy,
  Waves,
} from "lucide-react";
import {
  asociarCategoriaEventoGlobalAction,
  asignarSurfistaAHeatGlobalAction,
  eliminarCategoriaGlobalAction,
  eliminarClubDefinitivoGlobalAction,
  eliminarClubGlobalAction,
  eliminarEventoDefinitivoGlobalAction,
  eliminarHeatGlobalAction,
  eliminarORestaurarEventoGlobalAction,
  eliminarOlaSuperAdminAction,
  eliminarPlayaDefinitivoGlobalAction,
  eliminarPlayaGlobalAction,
  eliminarSurfistaDefinitivoGlobalAction,
  eliminarSurfistaGlobalAction,
  guardarCategoriaGlobalAction,
  guardarClubGlobalAction,
  guardarEventoGlobalAction,
  guardarHeatGlobalAction,
  guardarOlaSuperAdminAction,
  guardarPlayaGlobalAction,
  guardarSurfistaGlobalAction,
  inscribirSurfistaGlobalAction,
} from "@/app/(panel)/panel/super-admin/eventos/actions";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { DialogoModal } from "@/components/ui/DialogoModal";
import { useConfirmar } from "@/components/ui/ModalConfirmacion";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";
import {
  ESTILOS_LYCRA,
  formatearFechaCorta,
  parsearMontoDecimal,
} from "./tipos";

export interface SuperEventosDatosDTO {
  clientes: Array<{ id: string; nombre: string; esDemo: boolean }>;
  disciplinas: Array<{ id: string; codigo: string; nombre: string }>;
  jueces: Array<{ id: string; nombre: string; clienteId: string | null }>;
  playas: Array<{
    id: string;
    clienteId: string;
    nombre: string;
    pais: string;
    region: string | null;
    zonaHoraria: string;
  }>;
  categorias: Array<{
    id: string;
    clienteId: string;
    codigo: string;
    nombre: string;
    edadMin: number | null;
    edadMax: number | null;
    genero: "VARONES" | "DAMAS" | "MIXTO";
    disciplinaId: string;
    disciplinaCodigo: string;
  }>;
  clubes: Array<{
    id: string;
    clienteId: string;
    nombre: string;
    abreviatura: string | null;
    pais: string | null;
    activo: boolean;
  }>;
  surfistas: Array<{
    id: string;
    clienteId: string | null;
    nombre: string;
    apellido: string;
    genero: "VARONES" | "DAMAS" | "MIXTO";
    nacionalidad: string | null;
    clubId: string | null;
    ranking: number | null;
    documento: string | null;
    email: string | null;
    activo: boolean;
  }>;
  eventos: Array<{
    id: string;
    clienteId: string;
    clienteNombre: string;
    nombre: string;
    slug: string;
    descripcion: string | null;
    estado: "BORRADOR" | "PROGRAMADO" | "EN_CURSO" | "FINALIZADO" | "CANCELADO";
    fechaInicio: string;
    fechaFin: string;
    playaId: string | null;
    playaNombre: string | null;
    zonaHoraria: string;
    publico: boolean;
    soloDemo: boolean;
    formato: "ELIM_DIRECTA" | "DOUBLE_ELIM" | "ROUND_ROBIN";
    surfistasPorHeat: number;
    avanzanPorHeat: number;
    mejoresOlas: number;
    escalaMaxima: number;
    duracionHeatMin: number;
    iframeLiveUrl: string | null;
    deletedAt: string | null;
    categoriasHabilitadas: Array<{
      eventoCategoriaId: string;
      categoriaId: string;
      categoriaNombre: string;
      categoriaCodigo: string;
    }>;
  }>;
  heats: Array<{
    id: string;
    eventoId: string;
    eventoCategoriaId: string;
    categoriaNombre: string;
    ronda: number;
    numero: number;
    nombre: string;
    estado: "PROGRAMADO" | "EN_CURSO" | "FINALIZADO" | "CANCELADO";
    juezId: string | null;
    horaInicio: string | null;
    horaFin: string | null;
    duracionMin: number | null;
    publicado: boolean;
    surfistas: Array<{
      heatSurfistaId: string;
      inscripcionId: string;
      surfistaNombre: string;
      dorsal: string | null;
      color: "ROJO" | "AZUL" | "VERDE" | "AMARILLO" | "BLANCO" | "NEGRO";
      posicionSalida: number;
      totalPuntaje: number | null;
      lugarFinal: number | null;
      olas: Array<{
        id: string;
        numero: number;
        puntaje: number;
        prioridad: boolean;
        interferencia: boolean;
        contabiliza: boolean;
        comentario: string | null;
      }>;
    }>;
  }>;
  inscripciones: Array<{
    id: string;
    eventoId: string;
    categoriaId: string;
    surfistaId: string;
    surfistaNombre: string;
    dorsal: string | null;
    seed: number | null;
  }>;
}

type Pestana = "eventos" | "catalogos" | "surfistas" | "heats";

/**
 * Centro de mando CRUD global de SUPER_ADMIN sobre campeonatos, playas,
 * categorías, clubes, surfistas, inscripciones, heats y puntajes (incluso cerrados).
 */
export function SuperAdminEventosClient({
  datos,
}: {
  datos: SuperEventosDatosDTO;
}) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();

  const [pestana, setPestana] = React.useState<Pestana>("eventos");
  const [busqueda, setBusqueda] = React.useState("");
  const [clienteFiltro, setClienteFiltro] = React.useState("TODOS");
  const [eventoHeatsId, setEventoHeatsId] = React.useState(
    datos.eventos[0]?.id ?? ""
  );
  const eventoHeatsActual = React.useMemo(
    () => datos.eventos.find((ev) => ev.id === eventoHeatsId) ?? null,
    [datos.eventos, eventoHeatsId]
  );

  // Modales CRUD
  const [modalEvento, setModalEvento] = React.useState<
    | { modo: "CREAR" }
    | { modo: "EDITAR"; ev: SuperEventosDatosDTO["eventos"][number] }
    | null
  >(null);
  const [modalPlaya, setModalPlaya] = React.useState(false);
  const [modalCat, setModalCat] = React.useState(false);
  const [modalClub, setModalClub] = React.useState(false);
  const [modalSurfista, setModalSurfista] = React.useState<
    | { modo: "CREAR" }
    | { modo: "EDITAR"; s: SuperEventosDatosDTO["surfistas"][number] }
    | null
  >(null);
  const [modalHeat, setModalHeat] = React.useState<
    | { modo: "CREAR" }
    | { modo: "EDITAR"; h: SuperEventosDatosDTO["heats"][number] }
    | null
  >(null);
  const [modalOla, setModalOla] = React.useState<{
    heatId: string;
    heatNombre: string;
    heatSurfistaId: string;
    surfistaNombre: string;
    ola?: SuperEventosDatosDTO["heats"][number]["surfistas"][number]["olas"][number];
    siguienteNumero: number;
  } | null>(null);

  // Estado formulario evento
  const [evClienteId, setEvClienteId] = React.useState(
    datos.clientes[0]?.id ?? ""
  );
  const [evNombre, setEvNombre] = React.useState("");
  const [evDesc, setEvDesc] = React.useState("");
  const [evEstado, setEvEstado] = React.useState<
    "BORRADOR" | "PROGRAMADO" | "EN_CURSO" | "FINALIZADO" | "CANCELADO"
  >("PROGRAMADO");
  const [evInicio, setEvInicio] = React.useState("2026-12-01");
  const [evFin, setEvFin] = React.useState("2026-12-03");
  const [evPlayaId, setEvPlayaId] = React.useState("");
  const [evPublico, setEvPublico] = React.useState(true);
  const [evSoloDemo, setEvSoloDemo] = React.useState(false);
  const [evFormato, setEvFormato] = React.useState<
    "ELIM_DIRECTA" | "DOUBLE_ELIM" | "ROUND_ROBIN"
  >("ELIM_DIRECTA");
  const [evPorHeat, setEvPorHeat] = React.useState("4");
  const [evAvanzan, setEvAvanzan] = React.useState("2");
  const [evOlas, setEvOlas] = React.useState("2");
  const [evEscala, setEvEscala] = React.useState("10");
  const [evDuracion, setEvDuracion] = React.useState("20");
  const [evIframe, setEvIframe] = React.useState("");
  const [evMotivo, setEvMotivo] = React.useState("");
  const [evAsocCatId, setEvAsocCatId] = React.useState("");

  // Estado catálogos rápidos
  const [plClienteId, setPlClienteId] = React.useState(
    datos.clientes[0]?.id ?? ""
  );
  const [plNombre, setPlNombre] = React.useState("");
  const [plRegion, setPlRegion] = React.useState("");

  const [catClienteId, setCatClienteId] = React.useState(
    datos.clientes[0]?.id ?? ""
  );
  const [catCodigo, setCatCodigo] = React.useState("");
  const [catNombre, setCatNombre] = React.useState("");
  const [catGenero, setCatGenero] = React.useState<"VARONES" | "DAMAS" | "MIXTO">("VARONES");
  const [catDiscId, setCatDiscId] = React.useState(
    datos.disciplinas[0]?.id ?? ""
  );

  const [clClienteId, setClClienteId] = React.useState(
    datos.clientes[0]?.id ?? ""
  );
  const [clNombre, setClNombre] = React.useState("");
  const [clAbrev, setClAbrev] = React.useState("");

  // Estado surfista
  const [suClienteId, setSuClienteId] = React.useState(
    datos.clientes[0]?.id ?? ""
  );
  const [suNombre, setSuNombre] = React.useState("");
  const [suApellido, setSuApellido] = React.useState("");
  const [suGenero, setSuGenero] = React.useState<"VARONES" | "DAMAS" | "MIXTO">("VARONES");
  const [suNac, setSuNac] = React.useState("VE");
  const [suClubId, setSuClubId] = React.useState("");
  const [suRanking, setSuRanking] = React.useState("");
  const [suMotivo, setSuMotivo] = React.useState("");

  // Estado inscripción rápida
  const [insEventoId, setInsEventoId] = React.useState(
    datos.eventos[0]?.id ?? ""
  );
  const [insCatId, setInsCatId] = React.useState("");
  const [insSurfistaId, setInsSurfistaId] = React.useState(
    datos.surfistas[0]?.id ?? ""
  );
  const [insSeed, setInsSeed] = React.useState("");
  const [insDorsal, setInsDorsal] = React.useState("");

  // Estado Heat
  const [htEvCatId, setHtEvCatId] = React.useState("");
  const [htRonda, setHtRonda] = React.useState("1");
  const [htNumero, setHtNumero] = React.useState("1");
  const [htNombre, setHtNombre] = React.useState("");
  const [htEstado, setHtEstado] = React.useState<
    "PROGRAMADO" | "EN_CURSO" | "FINALIZADO" | "CANCELADO"
  >("PROGRAMADO");
  const [htJuezId, setHtJuezId] = React.useState("");
  const [htInicio, setHtInicio] = React.useState("08:00");
  const [htFin, setHtFin] = React.useState("08:20");
  const [htMotivo, setHtMotivo] = React.useState("");

  // Estado Ola
  const [olaNumero, setOlaNumero] = React.useState("1");
  const [olaPuntaje, setOlaPuntaje] = React.useState("5.00");
  const [olaPrioridad, setOlaPrioridad] = React.useState(false);
  const [olaInterf, setOlaInterf] = React.useState(false);
  const [olaComentario, setOlaComentario] = React.useState("");
  const [olaMotivo, setOlaMotivo] = React.useState("");

  // Estado agregar surfista a heat
  const [addHsHeatId, setAddHsHeatId] = React.useState("");
  const [addHsInscId, setAddHsInscId] = React.useState("");
  const [addHsColor, setAddHsColor] = React.useState<
    "ROJO" | "AZUL" | "VERDE" | "AMARILLO" | "BLANCO" | "NEGRO"
  >("ROJO");
  const [addHsPos, setAddHsPos] = React.useState("1");

  const [guardando, setGuardando] = React.useState(false);

  const abrirCrearEvento = () => {
    setEvClienteId(datos.clientes[0]?.id ?? "");
    setEvNombre("");
    setEvDesc("");
    setEvEstado("PROGRAMADO");
    setEvInicio("2026-12-01");
    setEvFin("2026-12-03");
    setEvPlayaId("");
    setEvPublico(true);
    setEvSoloDemo(false);
    setEvFormato("ELIM_DIRECTA");
    setEvPorHeat("4");
    setEvAvanzan("2");
    setEvOlas("2");
    setEvEscala("10");
    setEvDuracion("20");
    setEvIframe("");
    setEvMotivo("");
    setModalEvento({ modo: "CREAR" });
  };

  const abrirEditarEvento = (ev: SuperEventosDatosDTO["eventos"][number]) => {
    setEvClienteId(ev.clienteId);
    setEvNombre(ev.nombre);
    setEvDesc(ev.descripcion ?? "");
    setEvEstado(ev.estado);
    setEvInicio(ev.fechaInicio);
    setEvFin(ev.fechaFin);
    setEvPlayaId(ev.playaId ?? "");
    setEvPublico(ev.publico);
    setEvSoloDemo(ev.soloDemo);
    setEvFormato(ev.formato);
    setEvPorHeat(String(ev.surfistasPorHeat));
    setEvAvanzan(String(ev.avanzanPorHeat));
    setEvOlas(String(ev.mejoresOlas));
    setEvEscala(String(ev.escalaMaxima));
    setEvDuracion(String(ev.duracionHeatMin));
    setEvIframe(ev.iframeLiveUrl ?? "");
    setEvMotivo("");
    setModalEvento({ modo: "EDITAR", ev });
  };

  const abrirCrearSurfista = () => {
    setSuClienteId(datos.clientes[0]?.id ?? "");
    setSuNombre("");
    setSuApellido("");
    setSuGenero("VARONES");
    setSuNac("VE");
    setSuClubId("");
    setSuRanking("");
    setSuMotivo("");
    setModalSurfista({ modo: "CREAR" });
  };

  const abrirEditarSurfista = (s: SuperEventosDatosDTO["surfistas"][number]) => {
    setSuClienteId(s.clienteId ?? "");
    setSuNombre(s.nombre);
    setSuApellido(s.apellido);
    setSuGenero(s.genero);
    setSuNac(s.nacionalidad ?? "VE");
    setSuClubId(s.clubId ?? "");
    setSuRanking(s.ranking ? String(s.ranking) : "");
    setSuMotivo("");
    setModalSurfista({ modo: "EDITAR", s });
  };

  const abrirModalOla = (params: {
    heatId: string;
    heatNombre: string;
    heatSurfistaId: string;
    surfistaNombre: string;
    ola?: SuperEventosDatosDTO["heats"][number]["surfistas"][number]["olas"][number];
    siguienteNumero: number;
  }) => {
    setOlaNumero(String(params.ola ? params.ola.numero : params.siguienteNumero));
    setOlaPuntaje(params.ola ? params.ola.puntaje.toFixed(2) : "5.00");
    setOlaPrioridad(params.ola ? params.ola.prioridad : false);
    setOlaInterf(params.ola ? params.ola.interferencia : false);
    setOlaComentario(params.ola?.comentario ?? "");
    setOlaMotivo("");
    setModalOla(params);
  };

  const eventosFiltrados = React.useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return datos.eventos.filter((e) => {
      if (clienteFiltro !== "TODOS" && e.clienteId !== clienteFiltro) {
        return false;
      }
      if (!q) return true;
      return (
        e.nombre.toLowerCase().includes(q) ||
        e.clienteNombre.toLowerCase().includes(q) ||
        (e.playaNombre ?? "").toLowerCase().includes(q)
      );
    });
  }, [datos.eventos, busqueda, clienteFiltro]);

  const heatsDelEventoSeleccionado = React.useMemo(
    () => datos.heats.filter((h) => h.eventoId === eventoHeatsId),
    [datos.heats, eventoHeatsId]
  );

  const eventoActivoParaHeats = React.useMemo(
    () => datos.eventos.find((e) => e.id === eventoHeatsId) ?? null,
    [datos.eventos, eventoHeatsId]
  );

  const manejarGuardarEvento = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalEvento) return;
    setGuardando(true);
    try {
      const res = await guardarEventoGlobalAction({
        eventoId:
          modalEvento.modo === "EDITAR" ? modalEvento.ev.id : undefined,
        clienteId: evClienteId,
        soloDemo: evSoloDemo,
        motivo: evMotivo.trim() || undefined,
        datos: {
          nombre: evNombre,
          descripcion: evDesc.trim() || null,
          estado: evEstado,
          fechaInicio: evInicio,
          fechaFin: evFin,
          playaId: evPlayaId || null,
          zonaHoraria: "America/Caracas",
          publico: evPublico,
          formato: evFormato,
          surfistasPorHeat: Number(evPorHeat),
          avanzanPorHeat: Number(evAvanzan),
          mejoresOlas: Number(evOlas),
          escalaMaxima: parsearMontoDecimal(evEscala),
          duracionHeatMin: Number(evDuracion),
          iframeLiveUrl: evIframe.trim() || null,
        },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Campeonato guardado.");
      setModalEvento(null);
      router.refresh();
    } finally {
      setGuardando(false);
    }
  };

  const manejarGuardarSurfista = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalSurfista) return;
    setGuardando(true);
    try {
      const res = await guardarSurfistaGlobalAction({
        surfistaId:
          modalSurfista.modo === "EDITAR" ? modalSurfista.s.id : undefined,
        clienteId: suClienteId || null,
        motivo: suMotivo.trim() || undefined,
        datos: {
          nombre: suNombre.toUpperCase(),
          apellido: suApellido.toUpperCase(),
          genero: suGenero,
          nacionalidad: suNac.toUpperCase(),
          clubId: suClubId || null,
          ranking: suRanking ? Number(suRanking) : null,
          activo: true,
        },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Surfista guardado.");
      setModalSurfista(null);
      router.refresh();
    } finally {
      setGuardando(false);
    }
  };

  const manejarGuardarHeat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalHeat) return;
    setGuardando(true);
    try {
      const res = await guardarHeatGlobalAction({
        heatId: modalHeat.modo === "EDITAR" ? modalHeat.h.id : undefined,
        datos: {
          eventoCategoriaId: htEvCatId,
          ronda: Number(htRonda),
          numero: Number(htNumero),
          nombre: htNombre,
          estado: htEstado,
          juezId: htJuezId || null,
          horaInicio: htInicio.trim() || null,
          horaFin: htFin.trim() || null,
          duracionMin:
            modalHeat.modo === "EDITAR"
              ? modalHeat.h.duracionMin ?? eventoHeatsActual?.duracionHeatMin ?? 20
              : eventoHeatsActual?.duracionHeatMin ?? 20,
          publicado: true,
          motivo: htMotivo.trim() || undefined,
        },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Heat guardado.");
      setModalHeat(null);
      router.refresh();
    } finally {
      setGuardando(false);
    }
  };

  const manejarGuardarOla = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalOla) return;
    setGuardando(true);
    try {
      const res = await guardarOlaSuperAdminAction({
        olaId: modalOla.ola?.id,
        heatId: modalOla.heatId,
        heatSurfistaId: modalOla.heatSurfistaId,
        numero: Number(olaNumero),
        puntaje: parsearMontoDecimal(olaPuntaje),
        prioridad: olaPrioridad,
        interferencia: olaInterf,
        comentario: olaComentario.trim() || null,
        motivo: olaMotivo.trim() || undefined,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Ola guardada.");
      setModalOla(null);
      router.refresh();
    } finally {
      setGuardando(false);
    }
  };

  const manejarEliminarOla = async (olaId: string, heatId: string) => {
    const ok = await confirmar({
      titulo: "Eliminar ola puntuada",
      mensaje:
        "Esta acción recalculará los mejores puntajes, posiciones y podio si el heat es una final, registrándose en auditoría.",
      textoConfirmar: "Eliminar ola",
      variante: "peligro",
    });
    if (!ok) return;

    const res = await eliminarOlaSuperAdminAction(olaId, heatId);
    if (!res.ok) {
      toast.error(res.error);
      return;
    }
    toast.exito(res.mensaje ?? "Ola eliminada.");
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-foam-dark bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ocean">
            Gestión Deportiva Global — Super Admin
          </h1>
          <p className="text-sm text-slate-600">
            Control absoluto sobre campeonatos, playas, categorías, clubes,
            surfistas, heats y puntajes (incluso en heats finalizados) con
            auditoría obligatoria.
          </p>
        </div>

        <button
          type="button"
          onClick={abrirCrearEvento}
          className="boton-tactil inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-ocean px-4 py-2 text-sm font-bold text-white hover:bg-ocean-deep"
        >
          <Plus className="size-4 text-sun" aria-hidden="true" />
          <span>Nuevo campeonato</span>
        </button>
      </div>

      {/* Pestañas */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-foam-dark bg-white p-2 sm:grid-cols-4">
        {(
          [
            { id: "eventos", etiqueta: `Campeonatos (${datos.eventos.length})`, icono: <Trophy className="size-4" /> },
            { id: "catalogos", etiqueta: "Playas, Categorías y Clubes", icono: <MapPin className="size-4" /> },
            { id: "surfistas", etiqueta: `Surfistas (${datos.surfistas.length})`, icono: <Waves className="size-4" /> },
            { id: "heats", etiqueta: `Heats y Puntajes (${datos.heats.length})`, icono: <Award className="size-4" /> },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setPestana(t.id)}
            className={cn(
              "boton-tactil flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold sm:text-sm",
              pestana === t.id
                ? "bg-ocean text-sun"
                : "text-ocean hover:bg-foam"
            )}
          >
            <span aria-hidden="true">{t.icono}</span>
            <span className="truncate">{t.etiqueta}</span>
          </button>
        ))}
      </div>

      {/* PESTAÑA 1: EVENTOS */}
      {pestana === "eventos" ? (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-foam-dark bg-white p-4 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar campeonato, organización o playa..."
                className="w-full rounded-lg border border-foam-dark py-2 pl-9 pr-3 text-sm text-ocean"
              />
            </div>
            <select
              value={clienteFiltro}
              onChange={(e) => setClienteFiltro(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
            >
              <option value="TODOS">Todas las organizaciones</option>
              {datos.clientes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {eventosFiltrados.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-col justify-between rounded-2xl border border-foam-dark bg-white p-4 shadow-xs"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ocean-light">
                      {ev.clienteNombre}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {ev.soloDemo ? (
                        <BadgeEstado estado="DEMO" tamano="sm" />
                      ) : null}
                      <BadgeEstado estado={ev.estado} tamano="sm" />
                    </div>
                  </div>
                  <h2 className="font-display text-lg font-bold text-ocean">
                    {ev.nombre}
                  </h2>
                  <p className="flex items-center gap-1.5 text-xs text-slate-600">
                    <CalendarDays className="size-3.5" aria-hidden="true" />
                    {formatearFechaCorta(ev.fechaInicio)} —{" "}
                    {formatearFechaCorta(ev.fechaFin)}
                    {ev.playaNombre ? ` · ${ev.playaNombre}` : ""}
                  </p>
                  <p className="text-xs text-slate-500">
                    {ev.categoriasHabilitadas.length} categorías ·{" "}
                    {ev.publico ? "Público" : "Privado/Borrador"}
                    {ev.deletedAt ? " · ARCHIVADO" : ""}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-foam-dark pt-3">
                  <button
                    type="button"
                    onClick={() => abrirEditarEvento(ev)}
                    className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-foam-dark px-2.5 py-1 text-xs font-semibold text-ocean hover:bg-foam"
                  >
                    <Edit3 className="size-3.5" aria-hidden="true" />
                    <span>Editar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEventoHeatsId(ev.id);
                      setPestana("heats");
                    }}
                    className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-sand-light px-2.5 py-1 text-xs font-bold text-ocean"
                  >
                    <Award className="size-3.5" aria-hidden="true" />
                    <span>Heats / Puntajes</span>
                  </button>

                  <Link
                    href={`/panel/organizador/eventos/${ev.id}`}
                    className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-ocean px-2.5 py-1 text-xs font-bold text-white"
                  >
                    <span>Operar</span>
                    <ExternalLink className="size-3" aria-hidden="true" />
                  </Link>

                  <button
                    type="button"
                    onClick={async () => {
                      const op = ev.deletedAt ? "RESTAURAR" : "ELIMINAR";
                      const ok = await confirmar({
                        titulo:
                          op === "ELIMINAR"
                            ? "Archivar campeonato"
                            : "Restaurar campeonato",
                        mensaje:
                          op === "ELIMINAR"
                            ? `¿Archivar "${ev.nombre}"?`
                            : `¿Restaurar "${ev.nombre}"?`,
                        variante: op === "ELIMINAR" ? "peligro" : "primario",
                      });
                      if (!ok) return;
                      const res = await eliminarORestaurarEventoGlobalAction(
                        ev.id,
                        op
                      );
                      if (!res.ok) toast.error(res.error);
                      else {
                        toast.exito(res.mensaje ?? "Listo.");
                        router.refresh();
                      }
                    }}
                    className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-300 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-50"
                  >
                    <ArchiveRestore className="size-3.5" aria-hidden="true" />
                    <span>{ev.deletedAt ? "Restaurar" : "Archivar"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmar({
                        titulo: "Eliminar campeonato definitivamente",
                        mensaje: `¿Confirmas eliminar permanentemente "${ev.nombre}"? Se borrarán sus heats, series, olas y flyer en R2. Esta acción no se puede deshacer.`,
                        textoConfirmar: "Eliminar definitivamente",
                        variante: "peligro",
                      });
                      if (!ok) return;
                      const res = await eliminarEventoDefinitivoGlobalAction(
                        ev.id
                      );
                      if (!res.ok) toast.error(res.error);
                      else {
                        toast.exito(
                          res.mensaje ?? "Campeonato eliminado definitivamente."
                        );
                        router.refresh();
                      }
                    }}
                    className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-coral/35 px-2.5 py-1 text-xs font-semibold text-coral hover:bg-coral/10"
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                    <span>Eliminar</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* PESTAÑA 2: PLAYAS, CATEGORÍAS Y CLUBES */}
      {pestana === "catalogos" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Playas */}
          <section className="rounded-2xl border border-foam-dark bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-ocean">
                Playas ({datos.playas.length})
              </h2>
              <button
                type="button"
                onClick={() => setModalPlaya(true)}
                className="boton-tactil inline-flex items-center gap-1 rounded-lg bg-ocean px-3 py-1.5 text-xs font-bold text-white"
              >
                <Plus className="size-3.5" /> Playa
              </button>
            </div>
            <ul className="space-y-2 max-h-[420px] overflow-y-auto">
              {datos.playas.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-foam-dark bg-foam/35 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-ocean">{p.nombre}</p>
                    <p className="text-slate-600">
                      {p.pais}
                      {p.region ? ` · ${p.region}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirmar({
                          titulo: "Archivar playa",
                          mensaje: `¿Archivar "${p.nombre}"?`,
                          variante: "peligro",
                        });
                        if (!ok) return;
                        const res = await eliminarPlayaGlobalAction(p.id);
                        if (!res.ok) toast.error(res.error);
                        else {
                          toast.exito(res.mensaje ?? "Playa archivada.");
                          router.refresh();
                        }
                      }}
                      title="Archivar playa"
                      className="rounded p-1.5 text-amber-700 hover:bg-amber-50"
                    >
                      <ArchiveRestore className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirmar({
                          titulo: "Eliminar playa definitivamente",
                          mensaje: `¿Eliminar permanentemente la playa "${p.nombre}"?`,
                          textoConfirmar: "Eliminar definitivamente",
                          variante: "peligro",
                        });
                        if (!ok) return;
                        const res = await eliminarPlayaDefinitivoGlobalAction(p.id);
                        if (!res.ok) toast.error(res.error);
                        else {
                          toast.exito(res.mensaje ?? "Playa eliminada.");
                          router.refresh();
                        }
                      }}
                      title="Eliminar playa definitivamente"
                      className="rounded p-1.5 text-coral hover:bg-coral/10"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {/* Categorías */}
          <section className="rounded-2xl border border-foam-dark bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-ocean">
                Categorías ({datos.categorias.length})
              </h2>
              <button
                type="button"
                onClick={() => setModalCat(true)}
                className="boton-tactil inline-flex items-center gap-1 rounded-lg bg-ocean px-3 py-1.5 text-xs font-bold text-white"
              >
                <Plus className="size-3.5" /> Categoría
              </button>
            </div>
            <ul className="space-y-2 max-h-[420px] overflow-y-auto">
              {datos.categorias.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-foam-dark bg-foam/35 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-ocean">{c.nombre}</p>
                    <p className="font-mono text-slate-600">
                      {c.codigo} · {c.disciplinaCodigo} · {c.genero}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirmar({
                        titulo: "Eliminar categoría",
                        mensaje: `¿Eliminar "${c.nombre}"?`,
                        variante: "peligro",
                      });
                      if (!ok) return;
                      const res = await eliminarCategoriaGlobalAction(c.id);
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
                </li>
              ))}
            </ul>
          </section>

          {/* Clubes */}
          <section className="rounded-2xl border border-foam-dark bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-ocean">
                Clubes ({datos.clubes.length})
              </h2>
              <button
                type="button"
                onClick={() => setModalClub(true)}
                className="boton-tactil inline-flex items-center gap-1 rounded-lg bg-ocean px-3 py-1.5 text-xs font-bold text-white"
              >
                <Plus className="size-3.5" /> Club
              </button>
            </div>
            <ul className="space-y-2 max-h-[420px] overflow-y-auto">
              {datos.clubes.map((cl) => (
                <li
                  key={cl.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-foam-dark bg-foam/35 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-ocean">{cl.nombre}</p>
                    <p className="font-mono text-slate-600">
                      {cl.abreviatura || "—"} · {cl.pais || "VE"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirmar({
                          titulo: "Archivar club",
                          mensaje: `¿Archivar "${cl.nombre}"?`,
                          variante: "peligro",
                        });
                        if (!ok) return;
                        const res = await eliminarClubGlobalAction(cl.id);
                        if (!res.ok) toast.error(res.error);
                        else {
                          toast.exito(res.mensaje ?? "Club archivado.");
                          router.refresh();
                        }
                      }}
                      title="Archivar club"
                      className="rounded p-1.5 text-amber-700 hover:bg-amber-50"
                    >
                      <ArchiveRestore className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirmar({
                          titulo: "Eliminar club definitivamente",
                          mensaje: `¿Eliminar permanentemente el club "${cl.nombre}"?`,
                          textoConfirmar: "Eliminar definitivamente",
                          variante: "peligro",
                        });
                        if (!ok) return;
                        const res = await eliminarClubDefinitivoGlobalAction(cl.id);
                        if (!res.ok) toast.error(res.error);
                        else {
                          toast.exito(res.mensaje ?? "Club eliminado.");
                          router.refresh();
                        }
                      }}
                      title="Eliminar club definitivamente"
                      className="rounded p-1.5 text-coral hover:bg-coral/10"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}

      {/* PESTAÑA 3: SURFISTAS E INSCRIPCIONES */}
      {pestana === "surfistas" ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foam-dark bg-white p-4">
            <h2 className="font-display text-lg font-bold text-ocean">
              Padrón global de surfistas ({datos.surfistas.length})
            </h2>
            <button
              type="button"
              onClick={abrirCrearSurfista}
              className="boton-tactil inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-ocean px-3.5 py-2 text-xs font-bold text-white"
            >
              <Plus className="size-4 text-sun" /> Nuevo surfista
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="tabla-responsive w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-foam-dark bg-foam/50 text-xs font-bold text-slate-600 uppercase">
                    <th className="px-4 py-3">Surfista</th>
                    <th className="px-4 py-3">Género / País</th>
                    <th className="px-4 py-3">Ranking</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-foam-dark/60">
                  {datos.surfistas.slice(0, 60).map((s) => (
                    <tr key={s.id}>
                      <td data-label="Surfista" className="px-4 py-3 font-bold text-ocean">
                        {s.apellido}, {s.nombre}
                      </td>
                      <td data-label="Género / País" className="px-4 py-3 text-xs text-slate-600">
                        {s.genero} · {s.nacionalidad || "VE"}
                      </td>
                      <td data-label="Ranking" className="px-4 py-3 font-mono text-xs">
                        {s.ranking ?? "—"}
                      </td>
                      <td data-label="Acciones" className="px-4 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => abrirEditarSurfista(s)}
                            className="rounded-lg border border-foam-dark px-2.5 py-1 text-xs font-semibold text-ocean"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await confirmar({
                                titulo: "Archivar surfista",
                                mensaje: `¿Archivar a "${s.nombre} ${s.apellido}"?`,
                                variante: "peligro",
                              });
                              if (!ok) return;
                              const res = await eliminarSurfistaGlobalAction(s.id);
                              if (!res.ok) toast.error(res.error);
                              else {
                                toast.exito(res.mensaje ?? "Archivado.");
                                router.refresh();
                              }
                            }}
                            title="Archivar surfista"
                            className="rounded-lg border border-amber-300 px-2 py-1 text-xs text-amber-800 hover:bg-amber-50"
                          >
                            <ArchiveRestore className="size-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await confirmar({
                                titulo: "Eliminar surfista definitivamente",
                                mensaje: `¿Eliminar permanentemente a "${s.nombre} ${s.apellido}"? Se borrarán sus inscripciones y foto R2.`,
                                textoConfirmar: "Eliminar definitivamente",
                                variante: "peligro",
                              });
                              if (!ok) return;
                              const res =
                                await eliminarSurfistaDefinitivoGlobalAction(s.id);
                              if (!res.ok) toast.error(res.error);
                              else {
                                toast.exito(res.mensaje ?? "Surfista eliminado.");
                                router.refresh();
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-coral/35 px-2.5 py-1 text-xs font-semibold text-coral hover:bg-coral/5"
                          >
                            <Trash2 className="size-3.5" />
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

          {/* Inscripción rápida a evento */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await inscribirSurfistaGlobalAction({
                eventoId: insEventoId,
                categoriaId: insCatId,
                surfistaId: insSurfistaId,
                seed: insSeed ? Number(insSeed) : null,
                dorsal: insDorsal.trim() || null,
              });
              if (!res.ok) toast.error(res.error);
              else {
                toast.exito(res.mensaje ?? "Inscrito.");
                router.refresh();
              }
            }}
            className="rounded-2xl border border-foam-dark bg-white p-5 space-y-4"
          >
            <h3 className="font-display text-base font-bold text-ocean">
              Inscripción directa a campeonato
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
              <select
                value={insEventoId}
                onChange={(e) => setInsEventoId(e.target.value)}
                className="rounded-lg border border-foam-dark px-3 py-2 text-xs text-ocean"
              >
                {datos.eventos.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.nombre}
                  </option>
                ))}
              </select>
              <select
                required
                value={insCatId}
                onChange={(e) => setInsCatId(e.target.value)}
                className="rounded-lg border border-foam-dark px-3 py-2 text-xs text-ocean"
              >
                <option value="">Selecciona categoría...</option>
                {datos.categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
              <select
                value={insSurfistaId}
                onChange={(e) => setInsSurfistaId(e.target.value)}
                className="rounded-lg border border-foam-dark px-3 py-2 text-xs text-ocean"
              >
                {datos.surfistas.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.apellido}, {s.nombre}
                  </option>
                ))}
              </select>
              <input
                type="number"
                placeholder="Seed"
                value={insSeed}
                onChange={(e) => setInsSeed(e.target.value)}
                className="rounded-lg border border-foam-dark px-3 py-2 text-xs text-ocean"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Dorsal"
                  value={insDorsal}
                  onChange={(e) => setInsDorsal(e.target.value)}
                  className="w-20 rounded-lg border border-foam-dark px-2 py-2 text-xs text-ocean"
                />
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-sun px-3 py-2 text-xs font-bold text-ocean-deep"
                >
                  Inscribir
                </button>
              </div>
            </div>
          </form>
        </div>
      ) : null}

      {/* PESTAÑA 4: HEATS Y OLAS / PUNTAJES (INCLUSO CERRADOS) */}
      {pestana === "heats" ? (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 rounded-2xl border border-foam-dark bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-3">
              <label
                htmlFor="sa-heats-evento"
                className="text-xs font-bold text-ocean uppercase"
              >
                Campeonato:
              </label>
              <select
                id="sa-heats-evento"
                value={eventoHeatsId}
                onChange={(e) => setEventoHeatsId(e.target.value)}
                className="min-w-[240px] flex-1 rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              >
                {datos.eventos.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.nombre} ({ev.clienteNombre})
                  </option>
                ))}
              </select>
            </div>

            {eventoActivoParaHeats &&
            eventoActivoParaHeats.categoriasHabilitadas.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setHtEvCatId(
                    eventoActivoParaHeats.categoriasHabilitadas[0]
                      .eventoCategoriaId
                  );
                  setHtRonda("1");
                  setHtNumero("1");
                  setHtNombre("Heat Extra");
                  setHtEstado("PROGRAMADO");
                  setHtJuezId("");
                  setHtMotivo("");
                  setModalHeat({ modo: "CREAR" });
                }}
                className="boton-tactil inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-ocean px-3.5 py-2 text-xs font-bold text-white"
              >
                <Plus className="size-4 text-sun" /> Crear heat
              </button>
            ) : null}
          </div>

          {eventoActivoParaHeats ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-foam-dark bg-white p-3 text-xs">
              <span className="font-bold text-ocean">
                Habilitar categoría en evento:
              </span>
              <select
                value={evAsocCatId}
                onChange={(e) => setEvAsocCatId(e.target.value)}
                className="rounded-lg border border-foam-dark px-2.5 py-1.5 text-ocean"
              >
                <option value="">Selecciona categoría...</option>
                {datos.categorias
                  .filter(
                    (c) => c.clienteId === eventoActivoParaHeats.clienteId
                  )
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
              </select>
              <button
                type="button"
                onClick={async () => {
                  if (!evAsocCatId) return;
                  const res = await asociarCategoriaEventoGlobalAction({
                    eventoId: eventoActivoParaHeats.id,
                    categoriaId: evAsocCatId,
                  });
                  if (!res.ok) toast.error(res.error);
                  else {
                    toast.exito(res.mensaje ?? "Habilitada.");
                    router.refresh();
                  }
                }}
                className="rounded-lg bg-sun px-3 py-1.5 font-bold text-ocean-deep"
              >
                Habilitar
              </button>
            </div>
          ) : null}

          {heatsDelEventoSeleccionado.length === 0 ? (
            <div className="rounded-2xl border border-foam-dark bg-white p-6 text-center text-sm text-slate-600">
              Este campeonato aún no tiene heats registrados.
            </div>
          ) : (
            <div className="space-y-4">
              {heatsDelEventoSeleccionado.map((h) => (
                <div
                  key={h.id}
                  className="rounded-2xl border border-foam-dark bg-white p-5 shadow-xs space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foam-dark pb-3">
                    <div>
                      <span className="text-xs font-bold text-ocean-light uppercase">
                        {h.categoriaNombre} · Ronda {h.ronda} · Heat {h.numero}
                      </span>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-lg font-bold text-ocean">
                          {h.nombre}
                        </h3>
                        <BadgeEstado estado={h.estado} tamano="sm" />
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setHtEvCatId(h.eventoCategoriaId);
                          setHtRonda(String(h.ronda));
                          setHtNumero(String(h.numero));
                          setHtNombre(h.nombre);
                          setHtEstado(h.estado);
                          setHtJuezId(h.juezId ?? "");
                          setHtInicio(h.horaInicio ?? "08:00");
                          setHtFin(h.horaFin ?? "08:20");
                          setHtMotivo("");
                          setModalHeat({ modo: "EDITAR", h });
                        }}
                        className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-foam-dark px-2.5 py-1 text-xs font-semibold text-ocean hover:bg-foam"
                      >
                        <Edit3 className="size-3.5" /> Editar heat
                      </button>

                      <Link
                        href={`/panel/juez/heats/${h.id}`}
                        className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-ocean px-2.5 py-1 text-xs font-bold text-white"
                      >
                        <span>Mesa Juez</span>
                        <ExternalLink className="size-3" />
                      </Link>

                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirmar({
                            titulo: "Eliminar heat",
                            mensaje: `¿Eliminar "${h.nombre}" y todas sus olas?`,
                            variante: "peligro",
                          });
                          if (!ok) return;
                          const res = await eliminarHeatGlobalAction(h.id);
                          if (!res.ok) toast.error(res.error);
                          else {
                            toast.exito(res.mensaje ?? "Heat eliminado.");
                            router.refresh();
                          }
                        }}
                        className="rounded-lg border border-foam-dark px-2.5 py-1 text-xs text-coral hover:bg-coral/10"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Surfistas y olas del heat (editable incluso FINALIZADO) */}
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {h.surfistas.map((s) => {
                      const lycra =
                        ESTILOS_LYCRA[s.color] ?? ESTILOS_LYCRA.ROJO;
                      return (
                        <div
                          key={s.heatSurfistaId}
                          className="rounded-xl border border-foam-dark bg-foam/35 p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={cn(
                                  "rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase",
                                  lycra.claseFondo,
                                  lycra.claseTexto
                                )}
                              >
                                {lycra.etiqueta}
                              </span>
                              <span className="truncate font-bold text-ocean">
                                {s.surfistaNombre}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono text-sm font-bold text-ocean">
                                {s.totalPuntaje?.toFixed(2) ?? "0.00"} pts
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  abrirModalOla({
                                    heatId: h.id,
                                    heatNombre: h.nombre,
                                    heatSurfistaId: s.heatSurfistaId,
                                    surfistaNombre: s.surfistaNombre,
                                    siguienteNumero:
                                      s.olas.reduce(
                                        (m, o) => Math.max(m, o.numero),
                                        0
                                      ) + 1,
                                  })
                                }
                                className="rounded-lg bg-sun px-2.5 py-1 text-xs font-bold text-ocean-deep hover:bg-sun-dark"
                              >
                                + Ola
                              </button>
                            </div>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {s.olas.map((o) => (
                              <div
                                key={o.id}
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-xs",
                                  o.contabiliza
                                    ? "border-sun-dark bg-sand-light font-bold text-ocean"
                                    : "border-foam-dark bg-white text-slate-600"
                                )}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    abrirModalOla({
                                      heatId: h.id,
                                      heatNombre: h.nombre,
                                      heatSurfistaId: s.heatSurfistaId,
                                      surfistaNombre: s.surfistaNombre,
                                      ola: o,
                                      siguienteNumero: o.numero,
                                    })
                                  }
                                  className="hover:underline"
                                >
                                  O{o.numero}: {o.puntaje.toFixed(2)}
                                  {o.interferencia ? " (INT)" : ""}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void manejarEliminarOla(o.id, h.id)
                                  }
                                  aria-label={`Eliminar ola ${o.numero}`}
                                  className="text-coral hover:text-red-700"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Agregar surfista manual a heat */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-foam-dark pt-3 text-xs">
                    <span className="font-semibold text-slate-600">
                      Agregar surfista al heat:
                    </span>
                    <select
                      value={addHsHeatId === h.id ? addHsInscId : ""}
                      onChange={(e) => {
                        setAddHsHeatId(h.id);
                        setAddHsInscId(e.target.value);
                      }}
                      className="rounded-lg border border-foam-dark px-2 py-1.5 text-ocean"
                    >
                      <option value="">Inscripción...</option>
                      {datos.inscripciones
                        .filter((i) => i.eventoId === h.eventoId)
                        .map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.surfistaNombre}
                          </option>
                        ))}
                    </select>
                    <select
                      value={addHsColor}
                      onChange={(e) =>
                        setAddHsColor(e.target.value as typeof addHsColor)
                      }
                      className="rounded-lg border border-foam-dark px-2 py-1.5 text-ocean"
                    >
                      <option value="ROJO">ROJO</option>
                      <option value="AZUL">AZUL</option>
                      <option value="VERDE">VERDE</option>
                      <option value="AMARILLO">AMARILLO</option>
                      <option value="BLANCO">BLANCO</option>
                      <option value="NEGRO">NEGRO</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      value={addHsPos}
                      onChange={(e) => setAddHsPos(e.target.value)}
                      className="w-16 rounded-lg border border-foam-dark px-2 py-1.5 text-ocean"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        if (addHsHeatId !== h.id || !addHsInscId) return;
                        const res = await asignarSurfistaAHeatGlobalAction({
                          heatId: h.id,
                          inscripcionId: addHsInscId,
                          color: addHsColor,
                          posicionSalida: Number(addHsPos) || 1,
                        });
                        if (!res.ok) toast.error(res.error);
                        else {
                          toast.exito(res.mensaje ?? "Agregado.");
                          router.refresh();
                        }
                      }}
                      className="rounded-lg bg-foam px-3 py-1.5 font-bold text-ocean hover:bg-foam-dark"
                    >
                      Asignar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Modal Crear / Editar Evento */}
      <DialogoModal
        abierto={Boolean(modalEvento)}
        alCerrar={() => setModalEvento(null)}
        tamano="lg"
        titulo={
          modalEvento?.modo === "EDITAR"
            ? `Editar campeonato: ${modalEvento.ev.nombre}`
            : "Crear campeonato global"
        }
      >
        <form onSubmit={manejarGuardarEvento} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-bold text-ocean">
                Organización propietaria
              </label>
              <select
                value={evClienteId}
                onChange={(e) => setEvClienteId(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              >
                {datos.clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-bold text-ocean">
                Nombre del campeonato *
              </label>
              <input
                type="text"
                required
                value={evNombre}
                onChange={(e) => setEvNombre(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">Estado</label>
              <select
                value={evEstado}
                onChange={(e) => setEvEstado(e.target.value as typeof evEstado)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              >
                <option value="BORRADOR">BORRADOR</option>
                <option value="PROGRAMADO">PROGRAMADO</option>
                <option value="EN_CURSO">EN_CURSO</option>
                <option value="FINALIZADO">FINALIZADO</option>
                <option value="CANCELADO">CANCELADO</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">Playa</label>
              <select
                value={evPlayaId}
                onChange={(e) => setEvPlayaId(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              >
                <option value="">Sin playa asignada</option>
                {datos.playas.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">Inicio</label>
              <input
                type="date"
                required
                value={evInicio}
                onChange={(e) => setEvInicio(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">Fin</label>
              <input
                type="date"
                required
                value={evFin}
                onChange={(e) => setEvFin(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                Surfistas por heat
              </label>
              <input
                type="number"
                min={2}
                max={6}
                value={evPorHeat}
                onChange={(e) => setEvPorHeat(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                Avanzan por heat
              </label>
              <input
                type="number"
                min={1}
                max={3}
                value={evAvanzan}
                onChange={(e) => setEvAvanzan(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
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
                value={evOlas}
                onChange={(e) => setEvOlas(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                Duración heat (min)
              </label>
              <input
                type="number"
                min={5}
                max={60}
                value={evDuracion}
                onChange={(e) => setEvDuracion(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs font-semibold text-ocean">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={evPublico}
                onChange={(e) => setEvPublico(e.target.checked)}
              />
              <span>Visible en portal público</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={evSoloDemo}
                onChange={(e) => setEvSoloDemo(e.target.checked)}
              />
              <span>Exclusivo para entorno DEMO</span>
            </label>
          </div>

          <input
            type="text"
            placeholder="Motivo del cambio (auditoría)"
            value={evMotivo}
            onChange={(e) => setEvMotivo(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalEvento(null)}
              className="rounded-xl border border-foam-dark px-4 py-2 text-sm font-semibold text-ocean"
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

      {/* Modales rápidos Playas / Categorías / Clubes / Surfistas / Heats / Olas */}
      <DialogoModal
        abierto={modalPlaya}
        alCerrar={() => setModalPlaya(false)}
        titulo="Nueva playa / sede"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await guardarPlayaGlobalAction({
              datos: {
                clienteId: plClienteId,
                nombre: plNombre,
                pais: "Venezuela",
                region: plRegion || null,
                zonaHoraria: "America/Caracas",
              },
            });
            if (!res.ok) toast.error(res.error);
            else {
              toast.exito(res.mensaje ?? "Playa creada.");
              setModalPlaya(false);
              setPlNombre("");
              router.refresh();
            }
          }}
          className="space-y-3"
        >
          <select
            value={plClienteId}
            onChange={(e) => setPlClienteId(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          >
            {datos.clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="Nombre de la playa"
            value={plNombre}
            onChange={(e) => setPlNombre(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Región / Estado"
            value={plRegion}
            onChange={(e) => setPlRegion(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalPlaya(false)}
              className="rounded-xl border border-foam-dark px-4 py-2 text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-ocean px-4 py-2 text-sm font-bold text-white"
            >
              Crear playa
            </button>
          </div>
        </form>
      </DialogoModal>

      <DialogoModal
        abierto={modalCat}
        alCerrar={() => setModalCat(false)}
        titulo="Nueva categoría deportiva"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await guardarCategoriaGlobalAction({
              datos: {
                clienteId: catClienteId,
                codigo: catCodigo,
                nombre: catNombre,
                genero: catGenero,
                disciplinaId: catDiscId,
              },
            });
            if (!res.ok) toast.error(res.error);
            else {
              toast.exito(res.mensaje ?? "Categoría creada.");
              setModalCat(false);
              setCatCodigo("");
              setCatNombre("");
              router.refresh();
            }
          }}
          className="space-y-3"
        >
          <select
            value={catClienteId}
            onChange={(e) => setCatClienteId(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          >
            {datos.clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="Código (ej. OPEN_TC_VARONES)"
            value={catCodigo}
            onChange={(e) => setCatCodigo(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 font-mono text-sm"
          />
          <input
            type="text"
            required
            placeholder="Nombre visible (ej. Open TC Varones)"
            value={catNombre}
            onChange={(e) => setCatNombre(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={catGenero}
              onChange={(e) =>
                setCatGenero(e.target.value as typeof catGenero)
              }
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            >
              <option value="VARONES">VARONES</option>
              <option value="DAMAS">DAMAS</option>
              <option value="MIXTO">MIXTO</option>
            </select>
            <select
              value={catDiscId}
              onChange={(e) => setCatDiscId(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            >
              {datos.disciplinas.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.codigo} — {d.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalCat(false)}
              className="rounded-xl border border-foam-dark px-4 py-2 text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-ocean px-4 py-2 text-sm font-bold text-white"
            >
              Crear categoría
            </button>
          </div>
        </form>
      </DialogoModal>

      <DialogoModal
        abierto={modalClub}
        alCerrar={() => setModalClub(false)}
        titulo="Nuevo club"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await guardarClubGlobalAction({
              datos: {
                clienteId: clClienteId,
                nombre: clNombre,
                abreviatura: clAbrev || null,
                pais: "VE",
                activo: true,
              },
            });
            if (!res.ok) toast.error(res.error);
            else {
              toast.exito(res.mensaje ?? "Club creado.");
              setModalClub(false);
              setClNombre("");
              setClAbrev("");
              router.refresh();
            }
          }}
          className="space-y-3"
        >
          <select
            value={clClienteId}
            onChange={(e) => setClClienteId(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          >
            {datos.clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="Nombre del club"
            value={clNombre}
            onChange={(e) => setClNombre(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="Abreviatura (ej. CLG)"
            value={clAbrev}
            onChange={(e) => setClAbrev(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 font-mono text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalClub(false)}
              className="rounded-xl border border-foam-dark px-4 py-2 text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-ocean px-4 py-2 text-sm font-bold text-white"
            >
              Crear club
            </button>
          </div>
        </form>
      </DialogoModal>

      {/* Modal Surfista */}
      <DialogoModal
        abierto={Boolean(modalSurfista)}
        alCerrar={() => setModalSurfista(null)}
        titulo={
          modalSurfista?.modo === "EDITAR"
            ? "Editar surfista"
            : "Registrar surfista"
        }
      >
        <form onSubmit={manejarGuardarSurfista} className="space-y-3">
          <select
            value={suClienteId}
            onChange={(e) => setSuClienteId(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          >
            <option value="">Independiente (sin organización)</option>
            {datos.clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Nombre"
              value={suNombre}
              onChange={(e) => setSuNombre(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Apellido"
              value={suApellido}
              onChange={(e) => setSuApellido(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            />
            <select
              value={suGenero}
              onChange={(e) => setSuGenero(e.target.value as typeof suGenero)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            >
              <option value="VARONES">VARONES</option>
              <option value="DAMAS">DAMAS</option>
              <option value="MIXTO">MIXTO</option>
            </select>
            <input
              type="number"
              placeholder="Ranking"
              value={suRanking}
              onChange={(e) => setSuRanking(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            />
          </div>
          <input
            type="text"
            placeholder="Motivo (auditoría)"
            value={suMotivo}
            onChange={(e) => setSuMotivo(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalSurfista(null)}
              className="rounded-xl border border-foam-dark px-4 py-2 text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="rounded-xl bg-ocean px-4 py-2 text-sm font-bold text-white"
            >
              Guardar
            </button>
          </div>
        </form>
      </DialogoModal>

      {/* Modal Heat */}
      <DialogoModal
        abierto={Boolean(modalHeat)}
        alCerrar={() => setModalHeat(null)}
        titulo={modalHeat?.modo === "EDITAR" ? "Editar heat" : "Crear heat"}
      >
        <form onSubmit={manejarGuardarHeat} className="space-y-3">
          {eventoActivoParaHeats ? (
            <select
              value={htEvCatId}
              onChange={(e) => setHtEvCatId(e.target.value)}
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
            >
              {eventoActivoParaHeats.categoriasHabilitadas.map((ec) => (
                <option key={ec.eventoCategoriaId} value={ec.eventoCategoriaId}>
                  {ec.categoriaNombre}
                </option>
              ))}
            </select>
          ) : null}
          <input
            type="text"
            required
            placeholder="Nombre del heat"
            value={htNombre}
            onChange={(e) => setHtNombre(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              min={1}
              value={htRonda}
              onChange={(e) => setHtRonda(e.target.value)}
              placeholder="Ronda"
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={1}
              value={htNumero}
              onChange={(e) => setHtNumero(e.target.value)}
              placeholder="Heat #"
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            />
            <select
              value={htEstado}
              onChange={(e) => setHtEstado(e.target.value as typeof htEstado)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            >
              <option value="PROGRAMADO">PROGRAMADO</option>
              <option value="EN_CURSO">EN_CURSO</option>
              <option value="FINALIZADO">FINALIZADO</option>
              <option value="CANCELADO">CANCELADO</option>
            </select>
          </div>
          <select
            value={htJuezId}
            onChange={(e) => setHtJuezId(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          >
            <option value="">Sin juez asignado</option>
            {datos.jueces.map((j) => (
              <option key={j.id} value={j.id}>
                {j.nombre}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Motivo del cambio (auditoría)"
            value={htMotivo}
            onChange={(e) => setHtMotivo(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalHeat(null)}
              className="rounded-xl border border-foam-dark px-4 py-2 text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="rounded-xl bg-ocean px-4 py-2 text-sm font-bold text-white"
            >
              Guardar heat
            </button>
          </div>
        </form>
      </DialogoModal>

      {/* Modal Ola (incluso heats cerrados) */}
      <DialogoModal
        abierto={Boolean(modalOla)}
        alCerrar={() => setModalOla(null)}
        titulo={
          modalOla
            ? `${modalOla.ola ? "Editar" : "Cargar"} ola — ${modalOla.surfistaNombre}`
            : "Puntaje de ola"
        }
        descripcion={modalOla ? `Heat: ${modalOla.heatNombre}` : undefined}
      >
        <form onSubmit={manejarGuardarOla} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                Número de ola
              </label>
              <input
                type="number"
                min={1}
                max={30}
                required
                value={olaNumero}
                onChange={(e) => setOlaNumero(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                Puntaje (0.00 - {(eventoHeatsActual?.escalaMaxima ?? 10).toFixed(2)})
              </label>
              <input
                type="number"
                min={0}
                max={eventoHeatsActual?.escalaMaxima ?? 10}
                step="0.01"
                required
                value={olaPuntaje}
                onChange={(e) => setOlaPuntaje(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs font-bold text-ocean">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={olaPrioridad}
                onChange={(e) => setOlaPrioridad(e.target.checked)}
              />
              <span>Con prioridad</span>
            </label>
            <label className="flex items-center gap-2 text-coral">
              <input
                type="checkbox"
                checked={olaInterf}
                onChange={(e) => setOlaInterf(e.target.checked)}
              />
              <span>Interferencia (penalización)</span>
            </label>
          </div>

          <input
            type="text"
            placeholder="Comentario técnico opcional"
            value={olaComentario}
            onChange={(e) => setOlaComentario(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          />

          <input
            type="text"
            placeholder="Motivo de la corrección (auditoría)"
            value={olaMotivo}
            onChange={(e) => setOlaMotivo(e.target.value)}
            className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOla(null)}
              className="rounded-xl border border-foam-dark px-4 py-2 text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="rounded-xl bg-sun px-4 py-2 text-sm font-bold text-ocean-deep"
            >
              {guardando ? "Recalculando..." : "Guardar ola y recalcular"}
            </button>
          </div>
        </form>
      </DialogoModal>
    </div>
  );
}
