"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArchiveRestore,
  Camera,
  Edit3,
  ExternalLink,
  Loader2,
  Plus,
  Search,
  Trash2,
  Trophy,
  Waves,
} from "lucide-react";
import {
  agregarParticipacionSuperAdminAction,
  archivarORestaurarSurfistaSuperAdminAction,
  eliminarDefinitivamenteSurfistaSuperAdminAction,
  eliminarParticipacionSuperAdminAction,
  gestionarCatalogoCampeonatoAction,
  guardarSurfistaSuperAdminAction,
} from "@/app/(panel)/panel/super-admin/surfistas/actions";
import { CampoDocumentoIdentidad } from "@/components/shared/CampoDocumentoIdentidad";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { DialogoModal } from "@/components/ui/DialogoModal";
import { useConfirmar } from "@/components/ui/ModalConfirmacion";
import { useToast } from "@/components/ui/ToastProvider";
import type { ParticipacionSurfistaDTO } from "@/lib/queries/surfistas";
import {
  descomponerDocumento,
  formatearDocumentoIdentidad,
  type TipoDocumentoIdentidad,
} from "@/lib/surf/documentos";
import { cn } from "@/lib/utils";

export interface SurfistaSuperAdminDTO {
  id: string;
  clienteId: string | null;
  organizacionNombre: string;
  nombre: string;
  apellido: string;
  fechaNacimiento: string | null;
  genero: "VARONES" | "DAMAS" | "MIXTO";
  tipoDocumento: "V" | "E" | "PASAPORTE";
  documento: string | null;
  nacionalidad: string | null;
  procedenciaPais: string | null;
  procedenciaEstado: string | null;
  procedenciaCiudad: string | null;
  postura: "REGULAR" | "GOOFY";
  disciplinaPrincipal: string | null;
  categoriaHabitual: string | null;
  fotoUrl: string | null;
  fotoKey: string | null;
  biografia: string | null;
  ranking: number | null;
  email: string | null;
  telefono: string | null;
  publico: boolean;
  activo: boolean;
  deletedAt: string | null;
  participaciones: ParticipacionSurfistaDTO[];
}

export interface CatalogoCampeonatoAdminDTO {
  id: string;
  nombre: string;
  anio: number | null;
  lugar: string | null;
  pais: string | null;
  totalAtletas: number;
}

/**
 * Consola integral de administración de Surfistas, documentos (V-/E-/Pasaporte),
 * fotos R2 y Catálogo Compartido de Campeonatos en MAYÚSCULAS para SUPER_ADMIN.
 */
export function SuperAdminSurfistasClient({
  surfistas,
  clientes,
  catalogo,
}: {
  surfistas: SurfistaSuperAdminDTO[];
  clientes: Array<{ id: string; nombre: string }>;
  catalogo: CatalogoCampeonatoAdminDTO[];
}) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();

  const [tab, setTab] = React.useState<"SURFISTAS" | "CATALOGO">("SURFISTAS");
  const [busqueda, setBusqueda] = React.useState("");
  const [mostrarArchivados, setMostrarArchivados] = React.useState(false);

  // Modal surfista crear/editar
  const [modalForm, setModalForm] = React.useState<
    | { modo: "CREAR"; scopeIdTemp: string }
    | { modo: "EDITAR"; surfista: SurfistaSuperAdminDTO }
    | null
  >(null);

  const [clienteId, setClienteId] = React.useState("");
  const [nombre, setNombre] = React.useState("");
  const [apellido, setApellido] = React.useState("");
  const [fechaNacimiento, setFechaNacimiento] = React.useState("");
  const [genero, setGenero] = React.useState<"VARONES" | "DAMAS" | "MIXTO">(
    "VARONES"
  );
  const [tipoDocumento, setTipoDocumento] =
    React.useState<TipoDocumentoIdentidad>("V");
  const [numeroDocumento, setNumeroDocumento] = React.useState("");
  const [procedenciaPais, setProcedenciaPais] = React.useState("VENEZUELA");
  const [procedenciaEstado, setProcedenciaEstado] = React.useState("");
  const [procedenciaCiudad, setProcedenciaCiudad] = React.useState("");
  const [postura, setPostura] = React.useState<"REGULAR" | "GOOFY">(
    "REGULAR"
  );
  const [disciplinaPrincipal, setDisciplinaPrincipal] =
    React.useState("TABLA CORTA");
  const [categoriaHabitual, setCategoriaHabitual] = React.useState("");
  const [ranking, setRanking] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [telefono, setTelefono] = React.useState("");
  const [biografia, setBiografia] = React.useState("");
  const [fotoUrl, setFotoUrl] = React.useState<string | null>(null);
  const [fotoKey, setFotoKey] = React.useState<string | null>(null);
  const [previewLocal, setPreviewLocal] = React.useState<string | null>(null);
  const [subiendoFoto, setSubiendoFoto] = React.useState(false);
  const [publico, setPublico] = React.useState(true);
  const [activo, setActivo] = React.useState(true);
  const [motivo, setMotivo] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  // Modal trayectoria de campeonatos de un surfista
  const [modalTrayectoria, setModalTrayectoria] =
    React.useState<SurfistaSuperAdminDTO | null>(null);
  const [partNombreCamp, setPartNombreCamp] = React.useState("");
  const [partAnio, setPartAnio] = React.useState(String(new Date().getFullYear()));
  const [partLugar, setPartLugar] = React.useState("");
  const [partCat, setPartCat] = React.useState("");
  const [partDisc, setPartDisc] = React.useState("TABLA CORTA");
  const [partRes, setPartRes] = React.useState("");

  // Modal catálogo compartido
  const [modalCatalogo, setModalCatalogo] = React.useState<
    { modo: "CREAR" } | { modo: "EDITAR"; item: CatalogoCampeonatoAdminDTO } | null
  >(null);
  const [catNombre, setCatNombre] = React.useState("");
  const [catAnio, setCatAnio] = React.useState(String(new Date().getFullYear()));
  const [catLugar, setCatLugar] = React.useState("");
  const [catPais, setCatPais] = React.useState("VENEZUELA");

  React.useEffect(() => {
    return () => {
      if (previewLocal) URL.revokeObjectURL(previewLocal);
    };
  }, [previewLocal]);

  const filtrados = React.useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return surfistas.filter((s) => {
      if (!mostrarArchivados && s.deletedAt) return false;
      if (mostrarArchivados && !s.deletedAt) return false;
      if (!q) return true;
      const texto = [
        s.nombre,
        s.apellido,
        `${s.nombre} ${s.apellido}`,
        s.documento ?? "",
        s.procedenciaEstado ?? "",
        s.procedenciaCiudad ?? "",
        s.procedenciaPais ?? "",
        s.organizacionNombre,
        s.email ?? "",
        ...s.participaciones.map((p) => p.nombreCampeonato),
      ]
        .join(" ")
        .toLowerCase();
      return texto.includes(q);
    });
  }, [surfistas, busqueda, mostrarArchivados]);

  const catalogoFiltrado = React.useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return catalogo;
    return catalogo.filter((c) =>
      `${c.nombre} ${c.lugar ?? ""} ${c.anio ?? ""}`.toLowerCase().includes(q)
    );
  }, [catalogo, busqueda]);

  const abrirCrear = () => {
    setClienteId("");
    setNombre("");
    setApellido("");
    setFechaNacimiento("");
    setGenero("VARONES");
    setTipoDocumento("V");
    setNumeroDocumento("");
    setProcedenciaPais("VENEZUELA");
    setProcedenciaEstado("");
    setProcedenciaCiudad("");
    setPostura("REGULAR");
    setDisciplinaPrincipal("TABLA CORTA");
    setCategoriaHabitual("");
    setRanking("");
    setEmail("");
    setTelefono("");
    setBiografia("");
    setFotoUrl(null);
    setFotoKey(null);
    setPreviewLocal(null);
    setPublico(true);
    setActivo(true);
    setMotivo("");
    setModalForm({ modo: "CREAR", scopeIdTemp: crypto.randomUUID() });
  };

  const abrirEditar = (s: SurfistaSuperAdminDTO) => {
    const doc = descomponerDocumento(s.documento);
    setClienteId(s.clienteId ?? "");
    setNombre(s.nombre);
    setApellido(s.apellido);
    setFechaNacimiento(s.fechaNacimiento ?? "");
    setGenero(s.genero);
    setTipoDocumento(s.tipoDocumento ?? doc.tipo);
    setNumeroDocumento(doc.numero);
    setProcedenciaPais(s.procedenciaPais ?? "VENEZUELA");
    setProcedenciaEstado(s.procedenciaEstado ?? "");
    setProcedenciaCiudad(s.procedenciaCiudad ?? "");
    setPostura(s.postura ?? "REGULAR");
    setDisciplinaPrincipal(s.disciplinaPrincipal ?? "TABLA CORTA");
    setCategoriaHabitual(s.categoriaHabitual ?? "");
    setRanking(s.ranking !== null ? String(s.ranking) : "");
    setEmail(s.email ?? "");
    setTelefono(s.telefono ?? "");
    setBiografia(s.biografia ?? "");
    setFotoUrl(s.fotoUrl);
    setFotoKey(s.fotoKey);
    setPreviewLocal(null);
    setPublico(s.publico);
    setActivo(s.activo);
    setMotivo("");
    setModalForm({ modo: "EDITAR", surfista: s });
  };

  const manejarFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !modalForm) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Formato inválido. Usa JPG, PNG, WebP o AVIF.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("La imagen supera los 5 MB.");
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewLocal((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });

    setSubiendoFoto(true);
    try {
      const fd = new FormData();
      fd.append("archivo", file);
      fd.append("tipo", "surfista");
      fd.append(
        "scopeId",
        modalForm.modo === "CREAR"
          ? modalForm.scopeIdTemp
          : modalForm.surfista.id
      );

      const resp = await fetch("/api/upload/r2", { method: "POST", body: fd });
      const json = (await resp.json()) as {
        ok: boolean;
        url?: string;
        key?: string;
        error?: string;
      };
      if (!resp.ok || !json.ok || !json.url) {
        toast.error(json.error ?? "No se pudo subir la foto a R2.");
        return;
      }
      setFotoUrl(json.url);
      setFotoKey(json.key ?? null);
      toast.exito("Fotografía subida a R2 correctamente.");
    } finally {
      setSubiendoFoto(false);
    }
  };

  const manejarGuardarSurfista = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalForm) return;
    setGuardando(true);
    try {
      const res = await guardarSurfistaSuperAdminAction({
        surfistaId:
          modalForm.modo === "EDITAR" ? modalForm.surfista.id : undefined,
        clienteId: clienteId || null,
        motivo: motivo.trim() || undefined,
        datos: {
          nombre: nombre.toUpperCase(),
          apellido: apellido.toUpperCase(),
          fechaNacimiento: fechaNacimiento.trim() || null,
          genero,
          tipoDocumento,
          documento: formatearDocumentoIdentidad(tipoDocumento, numeroDocumento),
          nacionalidad: procedenciaPais.slice(0, 2).toUpperCase() || "VE",
          procedenciaPais: procedenciaPais.toUpperCase(),
          procedenciaEstado: procedenciaEstado.trim().toUpperCase() || null,
          procedenciaCiudad: procedenciaCiudad.trim().toUpperCase() || null,
          postura,
          disciplinaPrincipal: disciplinaPrincipal.toUpperCase(),
          categoriaHabitual: categoriaHabitual.trim().toUpperCase() || null,
          clubId: null,
          fotoUrl,
          fotoKey,
          biografia: biografia.trim() || null,
          ranking: ranking.trim() ? Number(ranking) : null,
          email: email.trim() || null,
          telefono: telefono.trim() || null,
          publico,
          activo,
        },
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Surfista guardado.");
      setModalForm(null);
      router.refresh();
    } finally {
      setGuardando(false);
    }
  };

  const trayectoriaActiva = modalTrayectoria
    ? surfistas.find((s) => s.id === modalTrayectoria.id) ?? modalTrayectoria
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-foam-dark bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold uppercase text-ocean">
            GESTIÓN GLOBAL DE SURFISTAS Y CAMPEONATOS
          </h1>
          <p className="text-sm text-slate-600">
            Administra atletas, cédulas (`V-`/`E-`/Pasaporte), procedencia, fotos
            R2 y el catálogo compartido de campeonatos en MAYÚSCULAS con
            auditoría obligatoria.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/surfistas"
            className="boton-tactil inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-foam-dark bg-foam/50 px-3.5 py-2 text-xs font-bold uppercase text-ocean hover:bg-foam"
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
            <span>VER DIRECTORIO /SURFISTAS</span>
          </Link>

          {tab === "SURFISTAS" ? (
            <button
              type="button"
              onClick={abrirCrear}
              className="boton-tactil inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-ocean px-4 py-2 text-xs font-bold uppercase text-white hover:bg-ocean-deep"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>NUEVO SURFISTA</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setCatNombre("");
                setCatAnio(String(new Date().getFullYear()));
                setCatLugar("");
                setCatPais("VENEZUELA");
                setModalCatalogo({ modo: "CREAR" });
              }}
              className="boton-tactil inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-ocean px-4 py-2 text-xs font-bold uppercase text-white hover:bg-ocean-deep"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>NUEVO CAMPEONATO EN CATÁLOGO</span>
            </button>
          )}
        </div>
      </div>

      {/* Pestañas + Buscador en tiempo real */}
      <div className="flex flex-col gap-3 rounded-2xl border border-foam-dark bg-white p-4">
        <div className="flex flex-wrap items-center gap-2 border-b border-foam-dark pb-3">
          <button
            type="button"
            onClick={() => setTab("SURFISTAS")}
            className={cn(
              "boton-tactil rounded-xl px-4 py-2 text-xs font-bold uppercase transition-colors",
              tab === "SURFISTAS"
                ? "bg-ocean text-white"
                : "bg-foam/60 text-ocean hover:bg-foam"
            )}
          >
            SURFISTAS ({surfistas.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("CATALOGO")}
            className={cn(
              "boton-tactil inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold uppercase transition-colors",
              tab === "CATALOGO"
                ? "bg-ocean text-white"
                : "bg-foam/60 text-ocean hover:bg-foam"
            )}
          >
            <Trophy className="size-3.5 text-sun" aria-hidden="true" />
            <span>CATÁLOGO DE CAMPEONATOS ({catalogo.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder={
                tab === "SURFISTAS"
                  ? "Buscar por nombre, apellido, V-/E-/pasaporte, procedencia o campeonato..."
                  : "Buscar campeonato compartido en tiempo real..."
              }
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full rounded-xl border border-foam-dark bg-white py-2 pr-3 pl-9 text-sm text-ocean"
            />
          </div>

          {tab === "SURFISTAS" ? (
            <label className="flex items-center gap-2 text-xs font-bold text-ocean">
              <input
                type="checkbox"
                checked={mostrarArchivados}
                onChange={(e) => setMostrarArchivados(e.target.checked)}
              />
              <span>Ver surfistas archivados</span>
            </label>
          ) : null}
        </div>
      </div>

      {tab === "SURFISTAS" ? (
        <div className="overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs">
          <div className="tabla-contenedor">
            <table className="tabla-responsive w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-foam-dark bg-ocean text-white uppercase">
                  <th className="px-4 py-3">Atleta</th>
                  <th className="px-4 py-3">Documento y Procedencia</th>
                  <th className="px-4 py-3">Campeonatos</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-foam-dark/70">
                {filtrados.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center text-sm text-slate-500"
                    >
                      No hay surfistas que coincidan con el filtro actual.
                    </td>
                  </tr>
                ) : (
                  filtrados.map((s) => (
                    <tr key={s.id} className="hover:bg-foam/35">
                      <td data-label="Atleta" className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          {s.fotoUrl ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={s.fotoUrl}
                              alt={`${s.nombre} ${s.apellido}`}
                              className="size-11 shrink-0 rounded-full border border-foam-dark object-cover"
                            />
                          ) : (
                            <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ocean text-xs font-bold text-sun">
                              {`${s.nombre.charAt(0)}${s.apellido.charAt(0)}`.toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0 uppercase">
                            <p className="font-bold text-ocean">
                              {s.nombre} {s.apellido}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {s.genero} · {s.postura} ·{" "}
                              {s.disciplinaPrincipal ?? "TABLA CORTA"}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {s.organizacionNombre}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td
                        data-label="Documento y Procedencia"
                        className="px-4 py-3.5 uppercase"
                      >
                        <p className="font-mono font-bold text-ocean">
                          {s.documento ?? "SIN DOCUMENTO"}
                        </p>
                        <p className="text-slate-600">
                          {[
                            s.procedenciaCiudad,
                            s.procedenciaEstado,
                            s.procedenciaPais,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "PROCEDENCIA SIN DEFINIR"}
                        </p>
                        {s.fechaNacimiento ? (
                          <p className="text-[11px] text-slate-500">
                            NAC.: {s.fechaNacimiento}
                          </p>
                        ) : null}
                      </td>

                      <td data-label="Campeonatos" className="px-4 py-3.5 uppercase">
                        <div className="flex flex-wrap gap-1">
                          {s.participaciones.slice(0, 3).map((p) => (
                            <span
                              key={p.id}
                              className="rounded-md bg-foam px-2 py-0.5 text-[10px] font-bold text-ocean"
                            >
                              {p.nombreCampeonato}
                            </span>
                          ))}
                          {s.participaciones.length === 0 ? (
                            <span className="text-slate-400">
                              Sin participaciones
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td data-label="Estado" className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          <BadgeEstado
                            estado={s.activo ? "ACTIVO" : "SUSPENDIDO"}
                            etiqueta={s.activo ? "ACTIVO" : "INACTIVO"}
                            tamano="sm"
                          />
                          {s.publico ? (
                            <span className="rounded-md bg-sand-light px-2 py-0.5 text-[10px] font-bold uppercase text-ocean">
                              PÚBLICO
                            </span>
                          ) : null}
                        </div>
                      </td>

                      <td data-label="Acciones" className="px-4 py-3.5">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => abrirEditar(s)}
                            className="inline-flex items-center gap-1 rounded-lg border border-foam-dark px-2.5 py-1.5 text-xs font-semibold text-ocean hover:bg-foam"
                          >
                            <Edit3 className="size-3.5" aria-hidden="true" />
                            <span>Editar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setModalTrayectoria(s);
                              setPartNombreCamp("");
                              setPartLugar("");
                              setPartCat("");
                              setPartRes("");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-ocean/25 bg-foam/50 px-2.5 py-1.5 text-xs font-semibold text-ocean hover:bg-foam"
                          >
                            <Trophy className="size-3.5" aria-hidden="true" />
                            <span>Campeonatos ({s.participaciones.length})</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const op = s.deletedAt ? "RESTAURAR" : "ARCHIVAR";
                              const ok = await confirmar({
                                titulo:
                                  op === "ARCHIVAR"
                                    ? "Archivar surfista"
                                    : "Restaurar surfista",
                                mensaje:
                                  op === "ARCHIVAR"
                                    ? `¿Archivar el perfil de ${s.nombre} ${s.apellido}?`
                                    : `¿Restaurar a ${s.nombre} ${s.apellido}?`,
                                textoConfirmar:
                                  op === "ARCHIVAR" ? "Archivar" : "Restaurar",
                                variante:
                                  op === "ARCHIVAR" ? "peligro" : "aviso",
                              });
                              if (!ok) return;
                              const res =
                                await archivarORestaurarSurfistaSuperAdminAction(
                                  s.id,
                                  op
                                );
                              if (!res.ok) toast.error(res.error);
                              else {
                                toast.exito(res.mensaje ?? "Actualizado.");
                                router.refresh();
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-50"
                          >
                            <ArchiveRestore className="size-3.5" />
                            <span>{s.deletedAt ? "Restaurar" : "Archivar"}</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await confirmar({
                                titulo: "Eliminar surfista definitivamente",
                                mensaje: `¿Confirmas eliminar permanentemente a ${s.nombre} ${s.apellido}? Se borrarán sus inscripciones, participaciones y fotografía en R2. Esta acción queda auditada.`,
                                textoConfirmar: "Eliminar definitivamente",
                                variante: "peligro",
                              });
                              if (!ok) return;
                              const res =
                                await eliminarDefinitivamenteSurfistaSuperAdminAction(
                                  s.id
                                );
                              if (!res.ok) toast.error(res.error);
                              else {
                                toast.exito(
                                  res.mensaje ?? "Surfista eliminado."
                                );
                                router.refresh();
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-coral/35 px-2.5 py-1.5 text-xs font-semibold text-coral hover:bg-coral/5"
                          >
                            <Trash2 className="size-3.5" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Pestaña de Catálogo Compartido de Campeonatos en MAYÚSCULAS */
        <div className="overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs">
          <div className="tabla-contenedor">
            <table className="tabla-responsive w-full border-collapse text-left text-xs uppercase">
              <thead>
                <tr className="border-b border-foam-dark bg-ocean text-white">
                  <th className="px-4 py-3">Nombre del Campeonato</th>
                  <th className="px-4 py-3">Año / Lugar</th>
                  <th className="px-4 py-3">Atletas vinculados</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-foam-dark/70">
                {catalogoFiltrado.map((c) => (
                  <tr key={c.id} className="hover:bg-foam/35">
                    <td data-label="Campeonato" className="px-4 py-3 font-bold text-ocean">
                      {c.nombre}
                    </td>
                    <td data-label="Año / Lugar" className="px-4 py-3 text-slate-600">
                      {[c.anio ? `AÑO ${c.anio}` : null, c.lugar, c.pais]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </td>
                    <td data-label="Atletas" className="px-4 py-3 font-mono font-bold text-ocean">
                      {c.totalAtletas}
                    </td>
                    <td data-label="Acciones" className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCatNombre(c.nombre);
                            setCatAnio(c.anio ? String(c.anio) : "");
                            setCatLugar(c.lugar ?? "");
                            setCatPais(c.pais ?? "VENEZUELA");
                            setModalCatalogo({ modo: "EDITAR", item: c });
                          }}
                          className="rounded-lg border border-foam-dark px-2.5 py-1 text-xs font-semibold text-ocean hover:bg-foam"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirmar({
                              titulo: "Eliminar campeonato del catálogo",
                              mensaje: `¿Eliminar "${c.nombre}" del catálogo compartido?`,
                              textoConfirmar: "Eliminar",
                              variante: "peligro",
                            });
                            if (!ok) return;
                            const res = await gestionarCatalogoCampeonatoAction({
                              catalogoId: c.id,
                              operacion: "ELIMINAR",
                            });
                            if (!res.ok) toast.error(res.error);
                            else {
                              toast.exito(res.mensaje ?? "Eliminado.");
                              router.refresh();
                            }
                          }}
                          className="rounded-lg border border-coral/35 px-2.5 py-1 text-xs font-semibold text-coral hover:bg-coral/5"
                        >
                          Eliminar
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

      {/* Modal Crear / Editar Surfista */}
      <DialogoModal
        abierto={Boolean(modalForm)}
        alCerrar={() => setModalForm(null)}
        tamano="xl"
        titulo={
          modalForm?.modo === "EDITAR"
            ? `Editar surfista — ${modalForm.surfista.nombre} ${modalForm.surfista.apellido}`
            : "Registrar nuevo surfista"
        }
      >
        <form onSubmit={(e) => void manejarGuardarSurfista(e)} className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-foam-dark bg-foam/30 p-4">
            {previewLocal || fotoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={previewLocal || fotoUrl || ""}
                alt="Vista previa de surfista"
                className="size-20 rounded-2xl border border-foam-dark object-cover"
              />
            ) : (
              <div className="flex size-20 items-center justify-center rounded-2xl bg-ocean text-lg font-bold text-sun">
                <Waves className="size-6" aria-hidden="true" />
              </div>
            )}
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase text-ocean">
                FOTOGRAFÍA OFICIAL (R2)
              </p>
              <button
                type="button"
                disabled={subiendoFoto}
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-ocean px-3 py-1.5 text-xs font-bold text-white"
              >
                {subiendoFoto ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Camera className="size-3.5" />
                )}
                <span>{subiendoFoto ? "Subiendo..." : "Adjuntar foto"}</span>
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="sr-only"
                onChange={(e) => void manejarFoto(e)}
              />
            </div>
          </div>

          <CampoDocumentoIdentidad
            idPrefijo="sa-surf-doc"
            tipo={tipoDocumento}
            numero={numeroDocumento}
            alCambiarTipo={setTipoDocumento}
            alCambiarNumero={setNumeroDocumento}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                NOMBRES *
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                APELLIDOS *
              </label>
              <input
                type="text"
                required
                value={apellido}
                onChange={(e) => setApellido(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                FECHA DE NACIMIENTO
              </label>
              <input
                type="date"
                value={fechaNacimiento}
                onChange={(e) => setFechaNacimiento(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                DIVISIÓN *
              </label>
              <select
                value={genero}
                onChange={(e) => setGenero(e.target.value as typeof genero)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
              >
                <option value="VARONES">VARONES</option>
                <option value="DAMAS">DAMAS</option>
                <option value="MIXTO">MIXTO</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                PAÍS PROCEDENCIA
              </label>
              <input
                type="text"
                value={procedenciaPais}
                onChange={(e) =>
                  setProcedenciaPais(e.target.value.toUpperCase())
                }
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                ESTADO PROCEDENCIA
              </label>
              <input
                type="text"
                value={procedenciaEstado}
                onChange={(e) =>
                  setProcedenciaEstado(e.target.value.toUpperCase())
                }
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                CIUDAD PROCEDENCIA
              </label>
              <input
                type="text"
                value={procedenciaCiudad}
                onChange={(e) =>
                  setProcedenciaCiudad(e.target.value.toUpperCase())
                }
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                POSTURA
              </label>
              <select
                value={postura}
                onChange={(e) =>
                  setPostura(e.target.value as "REGULAR" | "GOOFY")
                }
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
              >
                <option value="REGULAR">REGULAR</option>
                <option value="GOOFY">GOOFY</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                DISCIPLINA PRINCIPAL
              </label>
              <input
                type="text"
                value={disciplinaPrincipal}
                onChange={(e) =>
                  setDisciplinaPrincipal(e.target.value.toUpperCase())
                }
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                FEDERACIÓN / ORGANIZACIÓN
              </label>
              <select
                value={clienteId}
                onChange={(e) => setClienteId(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
              >
                <option value="">PERFIL INDEPENDIENTE (SIN FEDERACIÓN FIJA)</option>
                {clientes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                RANKING
              </label>
              <input
                type="number"
                value={ranking}
                onChange={(e) => setRanking(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                CORREO (PRIVADO)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-xs font-bold text-ocean">
              <input
                type="checkbox"
                checked={publico}
                onChange={(e) => setPublico(e.target.checked)}
              />
              <span>Visible en /surfistas</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-bold text-ocean">
              <input
                type="checkbox"
                checked={activo}
                onChange={(e) => setActivo(e.target.checked)}
              />
              <span>Cuenta activa</span>
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalForm(null)}
              className="rounded-xl border border-foam-dark px-4 py-2 text-xs font-bold text-ocean"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="rounded-xl bg-ocean px-5 py-2 text-xs font-bold uppercase text-white hover:bg-ocean-deep disabled:opacity-50"
            >
              {guardando ? "GUARDANDO..." : "GUARDAR SURFISTA"}
            </button>
          </div>
        </form>
      </DialogoModal>

      {/* Modal Participaciones de Campeonatos del Surfista */}
      <DialogoModal
        abierto={Boolean(trayectoriaActiva)}
        alCerrar={() => setModalTrayectoria(null)}
        tamano="lg"
        titulo={
          trayectoriaActiva
            ? `Campeonatos de ${trayectoriaActiva.nombre} ${trayectoriaActiva.apellido}`
            : "Campeonatos del surfista"
        }
      >
        {trayectoriaActiva ? (
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const res = await agregarParticipacionSuperAdminAction({
                  surfistaId: trayectoriaActiva.id,
                  datos: {
                    nombreCampeonato: partNombreCamp.toUpperCase(),
                    anio: partAnio ? Number(partAnio) : null,
                    lugar: partLugar.toUpperCase() || null,
                    categoria: partCat.toUpperCase() || null,
                    disciplina: partDisc.toUpperCase() || null,
                    resultado: partRes.toUpperCase() || null,
                  },
                });
                if (!res.ok) toast.error(res.error);
                else {
                  toast.exito(res.mensaje ?? "Campeonato vinculado.");
                  setPartNombreCamp("");
                  setPartLugar("");
                  setPartCat("");
                  setPartRes("");
                  router.refresh();
                }
              }}
              className="space-y-3 rounded-xl border border-foam-dark bg-foam/30 p-3.5"
            >
              <input
                type="text"
                required
                placeholder="NOMBRE DEL CAMPEONATO (EN MAYÚSCULAS)"
                value={partNombreCamp}
                onChange={(e) =>
                  setPartNombreCamp(e.target.value.toUpperCase())
                }
                className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 text-xs font-bold uppercase text-ocean"
              />
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <input
                  type="number"
                  placeholder="AÑO"
                  value={partAnio}
                  onChange={(e) => setPartAnio(e.target.value)}
                  className="rounded-lg border border-foam-dark bg-white px-2.5 py-2 text-xs"
                />
                <input
                  type="text"
                  placeholder="LUGAR"
                  value={partLugar}
                  onChange={(e) => setPartLugar(e.target.value.toUpperCase())}
                  className="rounded-lg border border-foam-dark bg-white px-2.5 py-2 text-xs uppercase"
                />
                <input
                  type="text"
                  placeholder="CATEGORÍA"
                  value={partCat}
                  onChange={(e) => setPartCat(e.target.value.toUpperCase())}
                  className="rounded-lg border border-foam-dark bg-white px-2.5 py-2 text-xs uppercase"
                />
                <input
                  type="text"
                  placeholder="DISCIPLINA"
                  value={partDisc}
                  onChange={(e) => setPartDisc(e.target.value.toUpperCase())}
                  className="rounded-lg border border-foam-dark bg-white px-2.5 py-2 text-xs uppercase"
                />
                <input
                  type="text"
                  placeholder="RESULTADO"
                  value={partRes}
                  onChange={(e) => setPartRes(e.target.value.toUpperCase())}
                  className="rounded-lg border border-foam-dark bg-white px-2.5 py-2 text-xs uppercase"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="rounded-xl bg-ocean px-4 py-2 text-xs font-bold uppercase text-white"
                >
                  + VINCULAR CAMPEONATO
                </button>
              </div>
            </form>

            <ul className="space-y-2">
              {trayectoriaActiva.participaciones.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-foam-dark bg-white px-3 py-2.5 text-xs uppercase"
                >
                  <div>
                    <p className="font-bold text-ocean">{p.nombreCampeonato}</p>
                    <p className="text-slate-500">
                      {[p.anio, p.lugar, p.categoria, p.resultado]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await eliminarParticipacionSuperAdminAction(
                        p.id
                      );
                      if (!res.ok) toast.error(res.error);
                      else {
                        toast.exito("Participación quitada.");
                        router.refresh();
                      }
                    }}
                    className="rounded p-1.5 text-coral hover:bg-coral/10"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </DialogoModal>

      {/* Modal Editar / Crear Entrada del Catálogo de Campeonatos */}
      <DialogoModal
        abierto={Boolean(modalCatalogo)}
        alCerrar={() => setModalCatalogo(null)}
        tamano="md"
        titulo={
          modalCatalogo?.modo === "EDITAR"
            ? "Editar campeonato del catálogo"
            : "Agregar campeonato al catálogo compartido"
        }
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!modalCatalogo) return;
            const res = await gestionarCatalogoCampeonatoAction({
              catalogoId:
                modalCatalogo.modo === "EDITAR"
                  ? modalCatalogo.item.id
                  : undefined,
              operacion: "GUARDAR",
              nombre: catNombre.toUpperCase(),
              anio: catAnio ? Number(catAnio) : null,
              lugar: catLugar.toUpperCase() || null,
              pais: catPais.toUpperCase() || "VENEZUELA",
            });
            if (!res.ok) toast.error(res.error);
            else {
              toast.exito(res.mensaje ?? "Catálogo actualizado.");
              setModalCatalogo(null);
              router.refresh();
            }
          }}
          className="space-y-4"
        >
          <div className="space-y-1">
            <label className="block text-xs font-bold uppercase text-ocean">
              NOMBRE DEL CAMPEONATO (EN MAYÚSCULAS) *
            </label>
            <input
              type="text"
              required
              value={catNombre}
              onChange={(e) => setCatNombre(e.target.value.toUpperCase())}
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="number"
              placeholder="AÑO"
              value={catAnio}
              onChange={(e) => setCatAnio(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="LUGAR"
              value={catLugar}
              onChange={(e) => setCatLugar(e.target.value.toUpperCase())}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
            />
            <input
              type="text"
              placeholder="PAÍS"
              value={catPais}
              onChange={(e) => setCatPais(e.target.value.toUpperCase())}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalCatalogo(null)}
              className="rounded-xl border border-foam-dark px-4 py-2 text-xs font-bold text-ocean"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-ocean px-5 py-2 text-xs font-bold uppercase text-white"
            >
              GUARDAR
            </button>
          </div>
        </form>
      </DialogoModal>
    </div>
  );
}
