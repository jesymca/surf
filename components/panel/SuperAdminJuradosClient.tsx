"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArchiveRestore,
  CalendarPlus,
  Camera,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Loader2,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  asignarEventoAJuradoAdminAction,
  crearJuradoAdminAction,
  editarJuradoAdminAction,
  eliminarDefinitivamenteJuradoAdminAction,
  eliminarORestaurarJuradoAdminAction,
  responderSolicitudJuezSuperAdminAction,
} from "@/app/(panel)/panel/super-admin/jurados/actions";
import { CampoDocumentoIdentidad } from "@/components/shared/CampoDocumentoIdentidad";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { CampoContrasena } from "@/components/ui/CampoContrasena";
import { DialogoModal } from "@/components/ui/DialogoModal";
import { useConfirmar } from "@/components/ui/ModalConfirmacion";
import { useToast } from "@/components/ui/ToastProvider";
import {
  descomponerDocumento,
  formatearDocumentoIdentidad,
  type TipoDocumentoIdentidad,
} from "@/lib/surf/documentos";

export interface JuradoAdminDTO {
  usuarioId: string;
  fichaId: string | null;
  nombreCompleto: string;
  tipoDocumento: "V" | "E" | "PASAPORTE";
  documento: string | null;
  email: string;
  authProvider: "credentials" | "google";
  cargo: string;
  especialidad: string | null;
  certificacion: string | null;
  experienciaAnos: number | null;
  pais: string;
  ciudad: string | null;
  biografia: string | null;
  telefono: string | null;
  fotoUrl: string | null;
  fotoKey: string | null;
  publico: boolean;
  disponible: boolean;
  activo: boolean;
  deletedAt: string | null;
  createdAt: string;
  eventosAsignados: Array<{
    eventoId: string;
    eventoNombre: string;
    eventoSlug: string;
    rolEnEvento: "HEAD_JUDGE" | "JUEZ_PANEL" | "JUEZ_PRIORIDAD" | "JUEZ";
  }>;
}

/**
 * Consola CRUD integral de Jurados y fotografías R2 para SUPER_ADMIN.
 */
export interface SolicitudAscensoJuezAdminDTO {
  id: string;
  usuarioId: string;
  nombreUsuario: string;
  emailUsuario: string;
  documentoSurfista: string | null;
  estado: "PENDIENTE" | "APROBADA" | "RECHAZADA";
  cargoDeseado: string;
  especialidad: string | null;
  certificacion: string | null;
  experienciaAnos: number | null;
  motivacion: string;
  respuestaAdmin: string | null;
  createdAt: string;
  revisadoAt: string | null;
}

export function SuperAdminJuradosClient({
  solicitudesAscenso = [],
  jurados,
  eventosDisponibles,
}: {
  solicitudesAscenso?: SolicitudAscensoJuezAdminDTO[];
  jurados: JuradoAdminDTO[];
  eventosDisponibles: Array<{
    id: string;
    nombre: string;
    slug: string;
    estado: string;
  }>;
}) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();

  const [modalRechazoSol, setModalRechazoSol] =
    React.useState<SolicitudAscensoJuezAdminDTO | null>(null);
  const [motivoRechazoSol, setMotivoRechazoSol] = React.useState("");
  const [procesandoSolId, setProcesandoSolId] = React.useState<string | null>(null);

  const manejarAprobarSolicitud = async (s: SolicitudAscensoJuezAdminDTO) => {
    const ok = await confirmar({
      titulo: "Aprobar ascenso a Juez Oficial",
      mensaje: `¿Habilitar a "${s.nombreUsuario}" (${s.emailUsuario}) como Juez Oficial en el cargo "${s.cargoDeseado}"? Mantendrá su ficha deportiva de Surfista y quedará bloqueado para juzgar sus propios heats.`,
      textoConfirmar: "Aprobar como Juez",
      variante: "primario",
    });
    if (!ok) return;

    setProcesandoSolId(s.id);
    try {
      const res = await responderSolicitudJuezSuperAdminAction({
        solicitudId: s.id,
        decision: "APROBAR",
      });
      if (!res.ok) toast.error(res.error);
      else {
        toast.exito(res.mensaje ?? "Solicitud aprobada.");
        router.refresh();
      }
    } finally {
      setProcesandoSolId(null);
    }
  };

  const manejarRechazarSolicitud = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalRechazoSol) return;
    setProcesandoSolId(modalRechazoSol.id);
    try {
      const res = await responderSolicitudJuezSuperAdminAction({
        solicitudId: modalRechazoSol.id,
        decision: "RECHAZAR",
        respuestaAdmin: motivoRechazoSol,
      });
      if (!res.ok) toast.error(res.error);
      else {
        toast.exito(res.mensaje ?? "Solicitud rechazada.");
        setModalRechazoSol(null);
        setMotivoRechazoSol("");
        router.refresh();
      }
    } finally {
      setProcesandoSolId(null);
    }
  };

  const [busqueda, setBusqueda] = React.useState("");
  const [mostrarArchivados, setMostrarArchivados] = React.useState(false);

  const [modalForm, setModalForm] = React.useState<
    { modo: "CREAR"; usuarioIdNuevo: string } | { modo: "EDITAR"; jurado: JuradoAdminDTO } | null
  >(null);
  const [modalEventos, setModalEventos] = React.useState<JuradoAdminDTO | null>(null);

  // Campos formulario
  const [nombreCompleto, setNombreCompleto] = React.useState("");
  const [tipoDocumento, setTipoDocumento] =
    React.useState<TipoDocumentoIdentidad>("V");
  const [numeroDocumento, setNumeroDocumento] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [cargo, setCargo] = React.useState("JUEZ DE PANEL");
  const [especialidad, setEspecialidad] = React.useState("");
  const [certificacion, setCertificacion] = React.useState("");
  const [experienciaAnos, setExperienciaAnos] = React.useState("");
  const [pais, setPais] = React.useState("VE");
  const [ciudad, setCiudad] = React.useState("");
  const [telefono, setTelefono] = React.useState("");
  const [biografia, setBiografia] = React.useState("");
  const [fotoUrl, setFotoUrl] = React.useState<string | null>(null);
  const [fotoKey, setFotoKey] = React.useState<string | null>(null);
  const [previewLocal, setPreviewLocal] = React.useState<string | null>(null);
  const [subiendoFoto, setSubiendoFoto] = React.useState(false);
  const [publico, setPublico] = React.useState(true);
  const [disponible, setDisponible] = React.useState(true);
  const [activo, setActivo] = React.useState(true);
  const [motivo, setMotivo] = React.useState("");
  const [guardando, setGuardando] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    return () => {
      if (previewLocal) URL.revokeObjectURL(previewLocal);
    };
  }, [previewLocal]);

  const filtrados = React.useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return jurados.filter((j) => {
      if (!mostrarArchivados && j.deletedAt) return false;
      if (mostrarArchivados && !j.deletedAt) return false;
      if (!q) return true;
      return (
        j.nombreCompleto.toLowerCase().includes(q) ||
        (j.documento ?? "").toLowerCase().includes(q) ||
        j.email.toLowerCase().includes(q) ||
        j.cargo.toLowerCase().includes(q) ||
        (j.certificacion ?? "").toLowerCase().includes(q)
      );
    });
  }, [jurados, busqueda, mostrarArchivados]);

  const abrirCrear = () => {
    setNombreCompleto("");
    setTipoDocumento("V");
    setNumeroDocumento("");
    setEmail("");
    setPassword("");
    setCargo("JUEZ DE PANEL");
    setEspecialidad("");
    setCertificacion("");
    setExperienciaAnos("");
    setPais("VE");
    setCiudad("");
    setTelefono("");
    setBiografia("");
    setFotoUrl(null);
    setFotoKey(null);
    setPreviewLocal(null);
    setPublico(true);
    setDisponible(true);
    setActivo(true);
    setMotivo("");
    setModalForm({ modo: "CREAR", usuarioIdNuevo: crypto.randomUUID() });
  };

  const abrirEditar = (j: JuradoAdminDTO) => {
    const doc = descomponerDocumento(j.documento);
    setNombreCompleto(j.nombreCompleto);
    setTipoDocumento(j.tipoDocumento ?? doc.tipo);
    setNumeroDocumento(doc.numero);
    setEmail(j.email);
    setPassword("");
    setCargo(j.cargo);
    setEspecialidad(j.especialidad ?? "");
    setCertificacion(j.certificacion ?? "");
    setExperienciaAnos(j.experienciaAnos !== null ? String(j.experienciaAnos) : "");
    setPais(j.pais);
    setCiudad(j.ciudad ?? "");
    setTelefono(j.telefono ?? "");
    setBiografia(j.biografia ?? "");
    setFotoUrl(j.fotoUrl);
    setFotoKey(j.fotoKey);
    setPreviewLocal(null);
    setPublico(j.publico);
    setDisponible(j.disponible);
    setActivo(j.activo);
    setMotivo("");
    setModalForm({ modo: "EDITAR", jurado: j });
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

    const preview = URL.createObjectURL(file);
    setPreviewLocal((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return preview;
    });

    setSubiendoFoto(true);
    try {
      const fd = new FormData();
      fd.append("archivo", file);
      fd.append("tipo", "jurado");
      fd.append(
        "scopeId",
        modalForm.modo === "CREAR"
          ? modalForm.usuarioIdNuevo
          : modalForm.jurado.usuarioId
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

  const manejarGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalForm) return;
    setGuardando(true);
    try {
      const payload = {
        nombreCompleto: nombreCompleto.toUpperCase(),
        tipoDocumento,
        documento: formatearDocumentoIdentidad(tipoDocumento, numeroDocumento),
        email,
        password,
        cargo: cargo.toUpperCase(),
        especialidad: especialidad.trim().toUpperCase() || null,
        certificacion: certificacion.trim().toUpperCase() || null,
        experienciaAnos: experienciaAnos.trim() ? Number(experienciaAnos) : null,
        pais: pais.toUpperCase(),
        ciudad: ciudad.trim().toUpperCase() || null,
        telefono: telefono.trim() || null,
        biografia: biografia.trim() || null,
        fotoUrl,
        fotoKey,
        publico,
        disponible,
        activo,
        motivo: motivo.trim() || undefined,
      };

      const res =
        modalForm.modo === "CREAR"
          ? await crearJuradoAdminAction({
              ...payload,
              usuarioIdReservado: modalForm.usuarioIdNuevo,
            })
          : await editarJuradoAdminAction(modalForm.jurado.usuarioId, payload);

      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      toast.exito(res.mensaje ?? "Jurado guardado.");
      setModalForm(null);
      router.refresh();
    } finally {
      setGuardando(false);
    }
  };

  const manejarArchivar = async (
    j: JuradoAdminDTO,
    op: "ELIMINAR" | "RESTAURAR"
  ) => {
    const ok = await confirmar({
      titulo: op === "ELIMINAR" ? "Archivar jurado" : "Restaurar jurado",
      mensaje:
        op === "ELIMINAR"
          ? `¿Archivar al jurado "${j.nombreCompleto}"? Dejará de mostrarse en /jurado y de acceder al panel.`
          : `¿Restaurar al jurado "${j.nombreCompleto}"?`,
      textoConfirmar: op === "ELIMINAR" ? "Archivar" : "Restaurar",
      variante: op === "ELIMINAR" ? "peligro" : "primario",
    });
    if (!ok) return;

    const res = await eliminarORestaurarJuradoAdminAction(j.usuarioId, op);
    if (!res.ok) toast.error(res.error);
    else {
      toast.exito(res.mensaje ?? "Estado actualizado.");
      router.refresh();
    }
  };

  const manejarEliminarDefinitivo = async (j: JuradoAdminDTO) => {
    const ok = await confirmar({
      titulo: "Eliminar jurado definitivamente",
      mensaje: `¿Confirmas eliminar permanentemente a "${j.nombreCompleto}"? Se borrará su cuenta, ficha pública y foto en R2. Esta acción queda auditada.`,
      textoConfirmar: "Eliminar definitivamente",
      variante: "peligro",
    });
    if (!ok) return;

    const res = await eliminarDefinitivamenteJuradoAdminAction(j.usuarioId);
    if (!res.ok) toast.error(res.error);
    else {
      toast.exito(res.mensaje ?? "Jurado eliminado definitivamente.");
      router.refresh();
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-foam-dark bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ocean">
            Gestión Global de Jurados y Fotos R2
          </h1>
          <p className="text-sm text-slate-600">
            Administra credenciales, cargos, certificaciones, fotografías en R2 y
            asignación a eventos con bitácora auditable antes/después.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/jurado"
            className="boton-tactil inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-foam-dark bg-foam/50 px-3.5 py-2 text-xs font-bold text-ocean hover:bg-foam"
          >
            <ExternalLink className="size-3.5" aria-hidden="true" />
            <span>Ver directorio /jurado</span>
          </Link>

          <button
            type="button"
            onClick={abrirCrear}
            className="boton-tactil inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-ocean px-4 py-2 text-sm font-bold text-white hover:bg-ocean-deep"
          >
            <Plus className="size-4 text-sun" aria-hidden="true" />
            <span>Nuevo jurado</span>
          </button>
        </div>
      </div>

      {solicitudesAscenso.length > 0 ? (
        <section className="space-y-3 rounded-2xl border border-sun-dark/40 bg-sand-light/60 p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ocean">
                <Clock className="size-5 text-sun-dark" aria-hidden="true" />
                <span>
                  Solicitudes de Surfistas para ser Juez Oficial (
                  {solicitudesAscenso.filter((s) => s.estado === "PENDIENTE").length}{" "}
                  pendientes)
                </span>
              </h2>
              <p className="text-xs text-slate-700">
                Únicamente el Super Administrador puede aprobar o rechazar el escalamiento de un Surfista a Juez Oficial.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {solicitudesAscenso.slice(0, 10).map((s) => (
              <div
                key={s.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-foam-dark bg-white p-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-ocean uppercase">
                      {s.nombreUsuario}
                    </p>
                    <BadgeEstado estado={s.estado} tamano="sm" />
                  </div>
                  <p className="font-mono text-xs text-slate-600">
                    {s.emailUsuario}
                    {s.documentoSurfista ? ` · ${s.documentoSurfista}` : ""}
                  </p>
                  <p className="text-xs font-semibold text-ocean-light">
                    Cargo solicitado: {s.cargoDeseado}
                    {s.certificacion ? ` · ${s.certificacion}` : ""}
                    {s.experienciaAnos !== null
                      ? ` · ${s.experienciaAnos} año(s)`
                      : ""}
                  </p>
                  <p className="text-xs text-slate-700">{s.motivacion}</p>
                  {s.respuestaAdmin ? (
                    <p className="text-[11px] font-medium text-slate-500">
                      Respuesta admin: {s.respuestaAdmin}
                    </p>
                  ) : null}
                </div>

                {s.estado === "PENDIENTE" ? (
                  <div className="flex flex-wrap justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={procesandoSolId === s.id}
                      onClick={() => void manejarAprobarSolicitud(s)}
                      className="boton-tactil inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#15803d] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#166534] disabled:opacity-50"
                    >
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                      <span>Aprobar como Juez</span>
                    </button>
                    <button
                      type="button"
                      disabled={procesandoSolId === s.id}
                      onClick={() => {
                        setModalRechazoSol(s);
                        setMotivoRechazoSol("");
                      }}
                      className="boton-tactil inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-coral px-3 py-1.5 text-xs font-bold text-white hover:bg-[#d12d35] disabled:opacity-50"
                    >
                      <XCircle className="size-3.5" aria-hidden="true" />
                      <span>Rechazar</span>
                    </button>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foam-dark bg-white p-4">
        <div className="relative flex-1 min-w-[240px]">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            placeholder="Buscar jurado por nombre, cédula V-/E-/pasaporte, correo, cargo..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full rounded-xl border border-foam-dark bg-white py-2 pr-3 pl-9 text-sm text-ocean"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-bold text-ocean">
          <input
            type="checkbox"
            checked={mostrarArchivados}
            onChange={(e) => setMostrarArchivados(e.target.checked)}
          />
          <span>Ver jurados archivados</span>
        </label>
      </div>

      <div className="overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="tabla-responsive w-full text-left text-sm">
            <thead>
              <tr className="border-b border-foam-dark bg-foam/50 text-xs font-bold text-slate-600 uppercase">
                <th className="px-4 py-3">Jurado</th>
                <th className="px-4 py-3">Cargo y Acreditación</th>
                <th className="px-4 py-3">Eventos asignados</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-foam-dark/60">
              {filtrados.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-sm text-slate-500"
                  >
                    No hay jurados registrados en esta vista.
                  </td>
                </tr>
              ) : (
                filtrados.map((j) => (
                  <tr key={j.usuarioId} className="hover:bg-foam/25">
                    <td data-label="Jurado" className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        {j.fotoUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={j.fotoUrl}
                            alt={j.nombreCompleto}
                            className="size-11 shrink-0 rounded-full border border-foam-dark object-cover"
                          />
                        ) : (
                          <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ocean text-xs font-bold text-sun">
                            {j.nombreCompleto.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-ocean">
                            {j.nombreCompleto}
                          </p>
                          <p className="font-mono text-xs text-slate-500">
                            {j.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td data-label="Cargo" className="px-4 py-3.5 text-xs">
                      <p className="font-bold uppercase text-ocean">{j.cargo}</p>
                      <p className="text-slate-500 uppercase">
                        {[j.documento, j.certificacion, j.pais, j.ciudad]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </td>

                    <td data-label="Eventos" className="px-4 py-3.5">
                      {j.eventosAsignados.length === 0 ? (
                        <span className="text-xs text-slate-400">
                          Sin eventos activos
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {j.eventosAsignados.map((ev) => (
                            <span
                              key={ev.eventoId}
                              className="rounded-md bg-foam px-2 py-0.5 text-[11px] font-semibold text-ocean"
                            >
                              {ev.eventoNombre}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>

                    <td data-label="Estado" className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <BadgeEstado
                          estado={j.activo ? "ACTIVO" : "SUSPENDIDO"}
                          etiqueta={j.activo ? "Activo" : "Inactivo"}
                          tamano="sm"
                        />
                        {j.publico ? (
                          <span className="rounded-md bg-sand-light px-2 py-0.5 text-[10px] font-bold text-ocean">
                            Público
                          </span>
                        ) : null}
                      </div>
                    </td>

                    <td data-label="Acciones" className="px-4 py-3.5">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => abrirEditar(j)}
                          className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-foam-dark bg-white px-2.5 py-1 text-xs font-semibold text-ocean hover:bg-foam"
                        >
                          <Edit3 className="size-3.5" aria-hidden="true" />
                          <span>Editar</span>
                        </button>
                        {!j.deletedAt ? (
                          <button
                            type="button"
                            onClick={() => setModalEventos(j)}
                            className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-sand-light px-2.5 py-1 text-xs font-bold text-ocean hover:bg-sun/35"
                          >
                            <CalendarPlus className="size-3.5" aria-hidden="true" />
                            <span>Eventos</span>
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() =>
                            void manejarArchivar(
                              j,
                              j.deletedAt ? "RESTAURAR" : "ELIMINAR"
                            )
                          }
                          className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-50"
                        >
                          <ArchiveRestore className="size-3.5" />
                          <span>{j.deletedAt ? "Restaurar" : "Archivar"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void manejarEliminarDefinitivo(j)}
                          aria-label={`Eliminar ${j.nombreCompleto}`}
                          className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-coral/35 bg-white px-2.5 py-1 text-xs font-semibold text-coral hover:bg-coral/5"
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

      {/* Modal Crear / Editar Jurado */}
      <DialogoModal
        abierto={Boolean(modalForm)}
        alCerrar={() => setModalForm(null)}
        tamano="lg"
        titulo={
          modalForm?.modo === "EDITAR"
            ? `Editar jurado: ${modalForm.jurado.nombreCompleto}`
            : "Registrar nuevo jurado"
        }
        descripcion="Todas las ediciones quedan auditadas con snapshot Antes/Después."
      >
        <form onSubmit={(e) => void manejarGuardar(e)} className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-foam-dark bg-foam/30 p-3">
            {previewLocal || fotoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={previewLocal || fotoUrl || ""}
                alt="Vista previa jurado"
                className="size-16 rounded-2xl border border-foam-dark object-cover"
              />
            ) : (
              <div className="flex size-16 items-center justify-center rounded-2xl bg-ocean text-base font-bold text-sun">
                <ShieldCheck className="size-6" aria-hidden="true" />
              </div>
            )}
            <div className="space-y-1">
              <p className="text-xs font-bold text-ocean">
                Fotografía del jurado (R2 · Vista previa en tiempo real)
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={subiendoFoto}
                  onClick={() => fileRef.current?.click()}
                  className="boton-tactil inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-ocean px-3 py-1 text-xs font-bold text-white"
                >
                  {subiendoFoto ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Camera className="size-3.5" />
                  )}
                  <span>{subiendoFoto ? "Subiendo..." : "Subir foto R2"}</span>
                </button>
                {fotoUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFotoUrl(null);
                      setFotoKey(null);
                      setPreviewLocal(null);
                    }}
                    className="rounded-lg border border-coral/40 px-2.5 py-1 text-xs font-semibold text-coral"
                  >
                    Quitar foto
                  </button>
                ) : null}
              </div>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif"
                className="sr-only"
                onChange={(e) => void manejarFoto(e)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <CampoDocumentoIdentidad
                idPrefijo="admin-juez-doc"
                tipo={tipoDocumento}
                numero={numeroDocumento}
                alCambiarTipo={setTipoDocumento}
                alCambiarNumero={setNumeroDocumento}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                Nombre completo *
              </label>
              <input
                type="text"
                required
                value={nombreCompleto}
                onChange={(e) => setNombreCompleto(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                Correo electrónico *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">Cargo *</label>
              <input
                type="text"
                required
                value={cargo}
                onChange={(e) => setCargo(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
              />
            </div>
            <CampoContrasena
              id="admin-jurado-pass"
              label={
                modalForm?.modo === "EDITAR"
                  ? "Nueva contraseña (opcional)"
                  : "Contraseña inicial *"
              }
              required={modalForm?.modo === "CREAR"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                Especialidad
              </label>
              <input
                type="text"
                value={especialidad}
                onChange={(e) => setEspecialidad(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                Certificación
              </label>
              <input
                type="text"
                value={certificacion}
                onChange={(e) => setCertificacion(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                Años experiencia
              </label>
              <input
                type="number"
                min={0}
                max={80}
                value={experienciaAnos}
                onChange={(e) => setExperienciaAnos(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">
                Teléfono
              </label>
              <input
                type="text"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">País</label>
              <input
                type="text"
                required
                value={pais}
                onChange={(e) => setPais(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-ocean">Ciudad</label>
              <input
                type="text"
                value={ciudad}
                onChange={(e) => setCiudad(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-bold text-ocean">
                Biografía
              </label>
              <textarea
                rows={2}
                value={biografia}
                onChange={(e) => setBiografia(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-bold text-ocean">
                Motivo auditable (opcional)
              </label>
              <input
                type="text"
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-4 text-xs font-bold text-ocean">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={publico}
                onChange={(e) => setPublico(e.target.checked)}
              />
              <span>Visible en /jurado</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={disponible}
                onChange={(e) => setDisponible(e.target.checked)}
              />
              <span>Disponible para eventos</span>
            </label>
            <label className="flex items-center gap-2">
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
              className="rounded-xl border border-foam-dark px-4 py-2 text-sm font-semibold text-ocean"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando || subiendoFoto}
              className="rounded-xl bg-ocean px-5 py-2 text-sm font-bold text-white hover:bg-ocean-deep disabled:opacity-50"
            >
              {guardando ? "Guardando..." : "Guardar jurado"}
            </button>
          </div>
        </form>
      </DialogoModal>

      {/* Modal asignar eventos al jurado */}
      <DialogoModal
        abierto={Boolean(modalEventos)}
        alCerrar={() => setModalEventos(null)}
        tamano="md"
        titulo={
          modalEventos
            ? `Eventos de ${modalEventos.nombreCompleto}`
            : "Eventos asignados"
        }
        descripcion="Activa o desactiva la participación del jurado en cualquier campeonato."
      >
        {modalEventos ? (
          <div className="space-y-2.5 max-h-80 overflow-y-auto">
            {eventosDisponibles.map((ev) => {
              const asignado = modalEventos.eventosAsignados.find(
                (a) => a.eventoId === ev.id
              );
              return (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-foam-dark p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-ocean">
                      {ev.nombre}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      /{ev.slug} · {ev.estado}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await asignarEventoAJuradoAdminAction({
                        usuarioId: modalEventos.usuarioId,
                        eventoId: ev.id,
                        incluir: !asignado,
                      });
                      if (!res.ok) toast.error(res.error);
                      else {
                        toast.exito(res.mensaje ?? "Asignación actualizada.");
                        setModalEventos((prev) =>
                          prev
                            ? {
                                ...prev,
                                eventosAsignados: asignado
                                  ? prev.eventosAsignados.filter(
                                      (a) => a.eventoId !== ev.id
                                    )
                                  : [
                                      ...prev.eventosAsignados,
                                      {
                                        eventoId: ev.id,
                                        eventoNombre: ev.nombre,
                                        eventoSlug: ev.slug,
                                        rolEnEvento: "JUEZ_PANEL",
                                      },
                                    ],
                              }
                            : null
                        );
                        router.refresh();
                      }
                    }}
                    className={`boton-tactil rounded-lg px-3 py-1.5 text-xs font-bold ${
                      asignado
                        ? "border border-coral/40 bg-coral/5 text-coral"
                        : "bg-ocean text-white"
                    }`}
                  >
                    {asignado ? "Retirar" : "Incluir"}
                  </button>
                </div>
              );
            })}
          </div>
        ) : null}
      </DialogoModal>

      {/* Modal Rechazar Solicitud de Ascenso */}
      <DialogoModal
        abierto={Boolean(modalRechazoSol)}
        alCerrar={() => setModalRechazoSol(null)}
        tamano="md"
        titulo="Rechazar solicitud para ser Juez Oficial"
        descripcion={
          modalRechazoSol
            ? `Indica el motivo del rechazo para ${modalRechazoSol.nombreUsuario}.`
            : undefined
        }
      >
        <form onSubmit={(e) => void manejarRechazarSolicitud(e)} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="motivo-rechazo-sol"
              className="block text-sm font-semibold text-ocean"
            >
              Motivo del rechazo *
            </label>
            <textarea
              id="motivo-rechazo-sol"
              rows={3}
              required
              minLength={4}
              value={motivoRechazoSol}
              onChange={(e) => setMotivoRechazoSol(e.target.value)}
              placeholder="Ej. Requiere completar taller de juzgamiento oficial previo..."
              className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalRechazoSol(null)}
              className="rounded-lg border border-foam-dark px-4 py-2 text-sm font-semibold text-ocean"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={Boolean(procesandoSolId)}
              className="rounded-lg bg-coral px-4 py-2 text-sm font-bold text-white hover:bg-[#d12d35] disabled:opacity-50"
            >
              Confirmar rechazo
            </button>
          </div>
        </form>
      </DialogoModal>
    </div>
  );
}
