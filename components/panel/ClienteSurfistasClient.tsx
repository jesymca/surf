"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Download,
  Edit3,
  FileSpreadsheet,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import {
  eliminarSurfistaClienteAction,
  guardarSurfistaClienteAction,
  importarSurfistasCsvAction,
} from "@/app/(panel)/panel/cliente/surfistas/actions";
import { CampoDocumentoIdentidad } from "@/components/shared/CampoDocumentoIdentidad";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { DialogoModal } from "@/components/ui/DialogoModal";
import { useConfirmar } from "@/components/ui/ModalConfirmacion";
import { useToast } from "@/components/ui/ToastProvider";
import {
  descomponerDocumento,
  formatearDocumentoIdentidad,
  type TipoDocumentoIdentidad,
} from "@/lib/surf/documentos";

export interface SurfistaClienteDTO {
  id: string;
  nombre: string;
  apellido: string;
  fechaNacimiento: string | null;
  genero: "VARONES" | "DAMAS" | "MIXTO";
  tipoDocumento?: "V" | "E" | "PASAPORTE";
  nacionalidad: string | null;
  procedenciaPais?: string | null;
  procedenciaEstado?: string | null;
  procedenciaCiudad?: string | null;
  postura?: "REGULAR" | "GOOFY";
  disciplinaPrincipal?: string | null;
  clubId: string | null;
  clubNombre: string | null;
  ranking: number | null;
  email: string | null;
  telefono: string | null;
  documento: string | null;
  publico?: boolean;
  activo: boolean;
}

const PLANTILLA_CSV = `nombre,apellido,genero,nacionalidad,club,ranking,documento,email,telefono,fechaNacimiento
Mateo,Rivas,VARONES,VE,Club Parguito,1,V-30111222,mateo@ejemplo.com,04141112233,2008-05-12
Valeria,Suarez,DAMAS,VE,Choroni Surf,2,V-31222333,valeria@ejemplo.com,04125556677,2007-09-20`;

/**
 * Padrón de surfistas del cliente con CRUD completo e importación masiva CSV.
 */
export function ClienteSurfistasClient({
  clienteId,
  surfistas,
  clubes,
}: {
  clienteId: string;
  surfistas: SurfistaClienteDTO[];
  clubes: Array<{ id: string; nombre: string }>;
}) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();

  const [busqueda, setBusqueda] = React.useState("");
  const [filtroGenero, setFiltroGenero] = React.useState("TODOS");
  const [modalForm, setModalForm] = React.useState<
    | { modo: "CREAR" }
    | { modo: "EDITAR"; surfista: SurfistaClienteDTO }
    | null
  >(null);
  const [modalCsv, setModalCsv] = React.useState(false);

  const [nombre, setNombre] = React.useState("");
  const [apellido, setApellido] = React.useState("");
  const [fechaNacimiento, setFechaNacimiento] = React.useState("");
  const [genero, setGenero] = React.useState<"VARONES" | "DAMAS" | "MIXTO">("VARONES");
  const [nacionalidad, setNacionalidad] = React.useState("VE");
  const [procedenciaPais, setProcedenciaPais] = React.useState("VENEZUELA");
  const [procedenciaEstado, setProcedenciaEstado] = React.useState("");
  const [procedenciaCiudad, setProcedenciaCiudad] = React.useState("");
  const [postura, setPostura] = React.useState<"REGULAR" | "GOOFY">("REGULAR");
  const [disciplinaPrincipal, setDisciplinaPrincipal] = React.useState("TABLA CORTA");
  const [clubId, setClubId] = React.useState("");
  const [ranking, setRanking] = React.useState("");
  const [tipoDocumento, setTipoDocumento] =
    React.useState<TipoDocumentoIdentidad>("V");
  const [documento, setDocumento] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [telefono, setTelefono] = React.useState("");
  const [activo, setActivo] = React.useState(true);
  const [guardando, setGuardando] = React.useState(false);

  const [csvTexto, setCsvTexto] = React.useState("");
  const [erroresCsv, setErroresCsv] = React.useState<string[]>([]);
  const [importando, setImportando] = React.useState(false);

  const abrirCrear = () => {
    setNombre("");
    setApellido("");
    setFechaNacimiento("");
    setGenero("VARONES");
    setNacionalidad("VE");
    setProcedenciaPais("VENEZUELA");
    setProcedenciaEstado("");
    setProcedenciaCiudad("");
    setPostura("REGULAR");
    setDisciplinaPrincipal("TABLA CORTA");
    setClubId("");
    setRanking("");
    setTipoDocumento("V");
    setDocumento("");
    setEmail("");
    setTelefono("");
    setActivo(true);
    setModalForm({ modo: "CREAR" });
  };

  const abrirEditar = (s: SurfistaClienteDTO) => {
    const doc = descomponerDocumento(s.documento);
    setNombre(s.nombre.toUpperCase());
    setApellido(s.apellido.toUpperCase());
    setFechaNacimiento(s.fechaNacimiento ?? "");
    setGenero(s.genero);
    setNacionalidad((s.nacionalidad ?? "VE").toUpperCase());
    setProcedenciaPais((s.procedenciaPais ?? "VENEZUELA").toUpperCase());
    setProcedenciaEstado((s.procedenciaEstado ?? "").toUpperCase());
    setProcedenciaCiudad((s.procedenciaCiudad ?? "").toUpperCase());
    setPostura(s.postura ?? "REGULAR");
    setDisciplinaPrincipal((s.disciplinaPrincipal ?? "TABLA CORTA").toUpperCase());
    setClubId(s.clubId ?? "");
    setRanking(s.ranking ? String(s.ranking) : "");
    setTipoDocumento(s.tipoDocumento ?? doc.tipo);
    setDocumento(doc.numero);
    setEmail(s.email ?? "");
    setTelefono(s.telefono ?? "");
    setActivo(s.activo);
    setModalForm({ modo: "EDITAR", surfista: s });
  };

  const filtrados = React.useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return surfistas.filter((s) => {
      if (filtroGenero !== "TODOS" && s.genero !== filtroGenero) return false;
      if (!q) return true;
      return (
        `${s.nombre} ${s.apellido}`.toLowerCase().includes(q) ||
        (s.clubNombre ?? "").toLowerCase().includes(q) ||
        (s.documento ?? "").toLowerCase().includes(q) ||
        (s.procedenciaEstado ?? "").toLowerCase().includes(q) ||
        (s.procedenciaCiudad ?? "").toLowerCase().includes(q)
      );
    });
  }, [surfistas, busqueda, filtroGenero]);

  const manejarGuardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalForm) return;
    setGuardando(true);
    try {
      const res = await guardarSurfistaClienteAction({
        surfistaId:
          modalForm.modo === "EDITAR" ? modalForm.surfista.id : undefined,
        clienteId,
        datos: {
          nombre: nombre.toUpperCase(),
          apellido: apellido.toUpperCase(),
          fechaNacimiento: fechaNacimiento.trim() || null,
          genero,
          tipoDocumento,
          documento: formatearDocumentoIdentidad(tipoDocumento, documento),
          nacionalidad: nacionalidad.toUpperCase(),
          procedenciaPais: procedenciaPais.toUpperCase(),
          procedenciaEstado: procedenciaEstado.trim().toUpperCase() || null,
          procedenciaCiudad: procedenciaCiudad.trim().toUpperCase() || null,
          postura,
          disciplinaPrincipal: disciplinaPrincipal.toUpperCase(),
          clubId: clubId || null,
          ranking: ranking ? Number(ranking) : null,
          email: email.trim() || null,
          telefono: telefono.trim() || null,
          publico: true,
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

  const manejarArchivoCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const archivo = e.target.files?.[0];
    if (!archivo) return;
    const texto = await archivo.text();
    setCsvTexto(texto);
  };

  const descargarPlantilla = () => {
    const blob = new Blob([PLANTILLA_CSV], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "plantilla_surfistas_puertosurf.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const manejarImportarCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportando(true);
    setErroresCsv([]);
    try {
      const res = await importarSurfistasCsvAction({ clienteId, csvTexto });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      const errs = res.datos?.errores ?? [];
      setErroresCsv(errs);
      toast.exito(res.mensaje ?? "Importación completada.");
      router.refresh();
      if (errs.length === 0) {
        setModalCsv(false);
        setCsvTexto("");
      }
    } finally {
      setImportando(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-2xl border border-foam-dark bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold text-ocean">
            Surfistas registrados ({surfistas.length})
          </h1>
          <p className="text-sm text-slate-600">
            Administra el padrón oficial de atletas de tu federación e importa
            listados masivos en CSV.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setErroresCsv([]);
              setModalCsv(true);
            }}
            className="boton-tactil inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-foam-dark bg-foam/50 px-4 py-2 text-sm font-bold text-ocean hover:bg-foam"
          >
            <Upload className="size-4" aria-hidden="true" />
            <span>Importar CSV</span>
          </button>

          <button
            type="button"
            onClick={abrirCrear}
            className="boton-tactil inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-ocean px-4 py-2 text-sm font-bold text-white hover:bg-ocean-deep"
          >
            <Plus className="size-4 text-sun" aria-hidden="true" />
            <span>Nuevo surfista</span>
          </button>
        </div>
      </div>

      {/* Buscador */}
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
            placeholder="Buscar por nombre, apellido, club o documento..."
            className="w-full rounded-lg border border-foam-dark py-2 pl-9 pr-3 text-sm text-ocean"
          />
        </div>

        <select
          value={filtroGenero}
          onChange={(e) => setFiltroGenero(e.target.value)}
          className="rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
        >
          <option value="TODOS">Todos los géneros</option>
          <option value="VARONES">Varones</option>
          <option value="DAMAS">Damas</option>
          <option value="MIXTO">Mixto</option>
        </select>
      </div>

      {/* Tabla */}
      <div className="overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="tabla-responsive w-full text-left text-sm">
            <thead>
              <tr className="border-b border-foam-dark bg-foam/50 text-xs font-bold text-slate-600 uppercase">
                <th className="px-4 py-3">Surfista</th>
                <th className="px-4 py-3">Club / País</th>
                <th className="px-4 py-3">Género / Ranking</th>
                <th className="px-4 py-3">Estado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-foam-dark/60">
              {filtrados.map((s) => (
                <tr key={s.id} className="hover:bg-foam/25">
                  <td data-label="Surfista" className="px-4 py-3">
                    <p className="font-bold text-ocean">
                      {s.apellido}, {s.nombre}
                    </p>
                    {s.documento ? (
                      <p className="font-mono text-xs text-slate-500">
                        Doc: {s.documento}
                      </p>
                    ) : null}
                  </td>
                  <td data-label="Club / País" className="px-4 py-3 text-xs">
                    <p className="font-semibold text-ocean">
                      {s.clubNombre || "Independiente"}
                    </p>
                    <p className="text-slate-500">{s.nacionalidad || "VE"}</p>
                  </td>
                  <td data-label="Género / Ranking" className="px-4 py-3 text-xs">
                    <p className="font-semibold">{s.genero}</p>
                    <p className="font-mono text-slate-500">
                      Ranking: {s.ranking ?? "—"}
                    </p>
                  </td>
                  <td data-label="Estado" className="px-4 py-3">
                    <BadgeEstado
                      estado={s.activo ? "ACTIVO" : "SUSPENDIDO"}
                      etiqueta={s.activo ? "Activo" : "Inactivo"}
                      tamano="sm"
                    />
                  </td>
                  <td data-label="Acciones" className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => abrirEditar(s)}
                        className="boton-tactil inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-foam-dark px-2.5 py-1 text-xs font-semibold text-ocean hover:bg-foam"
                      >
                        <Edit3 className="size-3.5" /> Editar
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
                          const res = await eliminarSurfistaClienteAction(s.id);
                          if (!res.ok) toast.error(res.error);
                          else {
                            toast.exito(res.mensaje ?? "Archivado.");
                            router.refresh();
                          }
                        }}
                        aria-label={`Eliminar ${s.nombre}`}
                        className="rounded-lg border border-foam-dark px-2.5 py-1 text-xs text-coral hover:bg-coral/10"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Surfista */}
      <DialogoModal
        abierto={Boolean(modalForm)}
        alCerrar={() => setModalForm(null)}
        tamano="lg"
        titulo={
          modalForm?.modo === "EDITAR"
            ? `Editar surfista: ${modalForm.surfista.nombre}`
            : "Registrar surfista"
        }
      >
        <form onSubmit={manejarGuardar} className="space-y-4">
          <CampoDocumentoIdentidad
            idPrefijo="cli-surf-doc"
            tipo={tipoDocumento}
            numero={documento}
            alCambiarTipo={setTipoDocumento}
            alCambiarNumero={setDocumento}
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder="NOMBRE *"
              value={nombre}
              onChange={(e) => setNombre(e.target.value.toUpperCase())}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
            />
            <input
              type="text"
              required
              placeholder="APELLIDO *"
              value={apellido}
              onChange={(e) => setApellido(e.target.value.toUpperCase())}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
            />
            <select
              value={genero}
              onChange={(e) => setGenero(e.target.value as typeof genero)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            >
              <option value="VARONES">VARONES</option>
              <option value="DAMAS">DAMAS</option>
              <option value="MIXTO">MIXTO</option>
            </select>
            <select
              value={clubId}
              onChange={(e) => setClubId(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            >
              <option value="">INDEPENDIENTE (SIN CLUB)</option>
              {clubes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={fechaNacimiento}
              onChange={(e) => setFechaNacimiento(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="PAÍS PROCEDENCIA"
              value={procedenciaPais}
              onChange={(e) => setProcedenciaPais(e.target.value.toUpperCase())}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
            />
            <input
              type="text"
              placeholder="ESTADO / REGIÓN"
              value={procedenciaEstado}
              onChange={(e) => setProcedenciaEstado(e.target.value.toUpperCase())}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
            />
            <input
              type="text"
              placeholder="CIUDAD / PLAYA"
              value={procedenciaCiudad}
              onChange={(e) => setProcedenciaCiudad(e.target.value.toUpperCase())}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
            />
            <select
              value={postura}
              onChange={(e) => setPostura(e.target.value as "REGULAR" | "GOOFY")}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            >
              <option value="REGULAR">POSTURA REGULAR</option>
              <option value="GOOFY">POSTURA GOOFY</option>
            </select>
            <input
              type="text"
              placeholder="DISCIPLINA PRINCIPAL"
              value={disciplinaPrincipal}
              onChange={(e) => setDisciplinaPrincipal(e.target.value.toUpperCase())}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase"
            />
            <input
              type="number"
              placeholder="RANKING NACIONAL"
              value={ranking}
              onChange={(e) => setRanking(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            />
            <input
              type="email"
              placeholder="Correo (privado)"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Teléfono (privado)"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              className="rounded-lg border border-foam-dark px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-sm font-semibold text-ocean">
            <input
              type="checkbox"
              checked={activo}
              onChange={(e) => setActivo(e.target.checked)}
            />
            <span>Surfista habilitado para competir</span>
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalForm(null)}
              className="rounded-xl border border-foam-dark px-4 py-2 text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="rounded-xl bg-ocean px-5 py-2 text-sm font-bold text-white"
            >
              {guardando ? "Guardando..." : "Guardar surfista"}
            </button>
          </div>
        </form>
      </DialogoModal>

      {/* Modal Importar CSV */}
      <DialogoModal
        abierto={modalCsv}
        alCerrar={() => setModalCsv(false)}
        tamano="lg"
        titulo="Importar surfistas desde archivo CSV"
        descripcion="Los clubes nuevos incluidos en la columna 'club' se crearán automáticamente."
      >
        <form onSubmit={manejarImportarCsv} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-foam-dark bg-foam/45 p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-ocean">
              <FileSpreadsheet className="size-4" aria-hidden="true" />
              <span>Descarga una plantilla de ejemplo lista para editar:</span>
            </div>
            <button
              type="button"
              onClick={descargarPlantilla}
              className="boton-tactil inline-flex items-center gap-1.5 rounded-lg border border-foam-dark bg-white px-3 py-1.5 text-xs font-bold text-ocean hover:bg-foam"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>Descargar plantilla CSV</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-ocean">
              Seleccionar archivo .csv
            </label>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void manejarArchivoCsv(e)}
              className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-ocean file:px-3 file:py-2 file:text-xs file:font-bold file:text-white"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-ocean">
              O pega aquí el contenido CSV
            </label>
            <textarea
              rows={6}
              required
              value={csvTexto}
              onChange={(e) => setCsvTexto(e.target.value)}
              placeholder={PLANTILLA_CSV}
              className="w-full rounded-lg border border-foam-dark bg-white p-3 font-mono text-xs text-ocean"
            />
          </div>

          {erroresCsv.length > 0 ? (
            <div className="max-h-36 overflow-y-auto rounded-xl border border-coral/40 bg-coral/10 p-3 text-xs text-coral">
              <p className="font-bold">Filas omitidas por validación:</p>
              <ul className="mt-1 list-disc pl-4 space-y-0.5">
                {erroresCsv.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalCsv(false)}
              className="rounded-xl border border-foam-dark px-4 py-2 text-sm"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={importando}
              className="rounded-xl bg-sun px-5 py-2 text-sm font-bold text-ocean-deep hover:bg-sun-dark disabled:opacity-50"
            >
              {importando ? "Importando..." : "Procesar importación"}
            </button>
          </div>
        </form>
      </DialogoModal>
    </div>
  );
}
