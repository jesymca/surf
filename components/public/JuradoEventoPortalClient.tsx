"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Flag,
  Loader2,
  MapPin,
  Play,
  Radio,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Waves,
} from "lucide-react";
import {
  continuarConGoogleComoJuezAction,
  iniciarSesionAction,
} from "@/app/(auth)/login/actions";
import { BotonGoogleOAuth } from "@/app/(auth)/_components/BotonGoogleOAuth";
import { BadgeEstado } from "@/components/ui/BadgeEstado";
import { CampoContrasena } from "@/components/ui/CampoContrasena";
import { useConfirmar } from "@/components/ui/ModalConfirmacion";
import { useToast } from "@/components/ui/ToastProvider";
import { CampoDocumentoIdentidad } from "@/components/shared/CampoDocumentoIdentidad";
import {
  FormularioFichaJurado,
  type FichaJuradoEditableDTO,
} from "@/components/shared/FormularioFichaJurado";
import {
  formatearDocumentoIdentidad,
  type TipoDocumentoIdentidad,
} from "@/lib/surf/documentos";
import { cn } from "@/lib/utils";
import { LycraChip, formatearFechaSinDesfase } from "./LycraChip";

export interface HeatJuradoPortalDTO {
  id: string;
  nombre: string;
  ronda: number;
  numero: number;
  estado: "PROGRAMADO" | "EN_CURSO" | "FINALIZADO" | "CANCELADO";
  duracionMin: number;
  horaInicio: string | null;
  horaFin: string | null;
  categoriaNombre: string;
  disciplinaCodigo: string;
  enConflictoPropiaParticipacion: boolean;
  surfistas: Array<{
    heatSurfistaId: string;
    inscripcionId: string;
    nombreCompleto: string;
    dorsal: string | null;
    clubAbreviatura: string | null;
    color: string;
    posicionSalida: number;
    lugarFinal: number | null;
    totalPuntaje: number | null;
    avanzo: boolean;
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
}

export interface ContextoJuradoEventoDTO {
  evento: {
    id: string;
    slug: string;
    nombre: string;
    estado: string;
    fechaInicio: string;
    fechaFin: string;
    flyerUrl: string | null;
    escalaMaxima: number;
    mejoresOlas: number;
    avanzanPorHeat: number;
    liveVersion: number;
    playaNombre: string | null;
    organizacionNombre: string;
  };
  perfilJurado: (FichaJuradoEditableDTO & { id: string }) | null;
  asignacion: {
    id: string;
    rolEnEvento: string;
    createdAt: string;
  } | null;
  autorizadoParaPuntuar: boolean;
  heats: HeatJuradoPortalDTO[];
}

const PRESETS_OLA = [1.0, 2.5, 4.0, 5.5, 6.5, 7.5, 8.5, 9.0, 9.5, 10.0];

/**
 * Portal interactivo de jurados para un campeonato (`/jurado/[eventoSlug]`):
 * - Si no está autenticado: login de juez, botón Google OAuth para jueces y registro completo con foto R2.
 * - Si está autenticado: escucha SSE en tiempo real para detectar inclusión en el evento,
 *   permite personalizar la ficha profesional y ejecutar la captura de puntajes conectada a la API en vivo.
 */
export function JuradoEventoPortalClient({
  contextoInicial,
  usuarioActual,
  googleHabilitado,
}: {
  contextoInicial: ContextoJuradoEventoDTO;
  usuarioActual: {
    id: string;
    nombre: string;
    email: string;
    rol: string;
    esDemo: boolean;
  } | null;
  googleHabilitado: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const confirmar = useConfirmar();

  const [contexto, setContexto] =
    React.useState<ContextoJuradoEventoDTO>(contextoInicial);
  const [conectadoSse, setConectadoSse] = React.useState(false);

  // Estado auth visitante
  const [tabAuth, setTabAuth] = React.useState<"LOGIN" | "REGISTRO">("LOGIN");
  const [loginIdentificador, setLoginIdentificador] = React.useState("");
  const [loginPassword, setLoginPassword] = React.useState("");
  const [iniciandoSesion, setIniciandoSesion] = React.useState(false);

  // Estado registro juez
  const [regNombre, setRegNombre] = React.useState("");
  const [regTipoDoc, setRegTipoDoc] =
    React.useState<TipoDocumentoIdentidad>("V");
  const [regNumDoc, setRegNumDoc] = React.useState("");
  const [regCargo, setRegCargo] = React.useState("JUEZ DE PANEL");
  const [regEspecialidad, setRegEspecialidad] = React.useState("");
  const [regCertificacion, setRegCertificacion] = React.useState("");
  const [regExperiencia, setRegExperiencia] = React.useState("");
  const [regPais, setRegPais] = React.useState("VE");
  const [regCiudad, setRegCiudad] = React.useState("");
  const [regTelefono, setRegTelefono] = React.useState("");
  const [regBio, setRegBio] = React.useState("");
  const [regEmail, setRegEmail] = React.useState("");
  const [regPassword, setRegPassword] = React.useState("");
  const [regFoto, setRegFoto] = React.useState<File | null>(null);
  const [regPreview, setRegPreview] = React.useState<string | null>(null);
  const [registrando, setRegistrando] = React.useState(false);
  const regFileRef = React.useRef<HTMLInputElement>(null);

  // Edición de ficha propia
  const [editandoFicha, setEditandoFicha] = React.useState(false);

  // Consola de puntuación en vivo
  const [heatSelId, setHeatSelId] = React.useState<string>(
    contextoInicial.heats.find((h) => h.estado === "EN_CURSO")?.id ??
      contextoInicial.heats[0]?.id ??
      ""
  );
  const [surfistaSelId, setSurfistaSelId] = React.useState<string>("");
  const [olaNumeroEditada, setOlaNumeroEditada] = React.useState<{
    surfistaId: string;
    baseOlas: number;
    valor: string;
  } | null>(null);
  const [olaPuntaje, setOlaPuntaje] = React.useState("7.50");
  const [olaPrioridad, setOlaPrioridad] = React.useState(false);
  const [olaInterf, setOlaInterf] = React.useState(false);
  const [olaComentario, setOlaComentario] = React.useState("");
  const [enviandoPuntaje, setEnviandoPuntaje] = React.useState(false);
  const autorizadoRef = React.useRef(contextoInicial.autorizadoParaPuntuar);

  React.useEffect(() => {
    return () => {
      if (regPreview) URL.revokeObjectURL(regPreview);
    };
  }, [regPreview]);

  // Suscripción SSE en tiempo real para detectar inclusión en el evento y actualización de heats/olas
  React.useEffect(() => {
    if (!usuarioActual) return undefined;
    const es = new EventSource(
      `/api/eventos/${encodeURIComponent(contextoInicial.evento.id)}/jurado/stream`
    );
    es.onopen = () => setConectadoSse(true);
    es.onmessage = (ev) => {
      try {
        const payload = JSON.parse(ev.data) as Partial<ContextoJuradoEventoDTO> & {
          type?: string;
        };
        if (!payload.evento) return;

        const estaAutorizado = Boolean(payload.autorizadoParaPuntuar);
        if (!autorizadoRef.current && estaAutorizado) {
          toast.exito(
            "¡Has sido incluido como jurado oficial de este evento! Consola habilitada."
          );
        }
        autorizadoRef.current = estaAutorizado;

        setContexto((prev) => ({
          evento: payload.evento ?? prev.evento,
          perfilJurado:
            payload.perfilJurado !== undefined
              ? payload.perfilJurado
              : prev.perfilJurado,
          asignacion:
            payload.asignacion !== undefined
              ? payload.asignacion
              : prev.asignacion,
          autorizadoParaPuntuar: estaAutorizado,
          heats: payload.heats ?? prev.heats,
        }));
      } catch {
        // Ignorar mensaje malformado
      }
    };
    es.onerror = () => setConectadoSse(false);
    return () => es.close();
  }, [usuarioActual, contextoInicial.evento.id, toast]);

  const heatActivo = React.useMemo(() => {
    return (
      contexto.heats.find((h) => h.id === heatSelId) ??
      contexto.heats.find((h) => h.estado === "EN_CURSO") ??
      contexto.heats[0] ??
      null
    );
  }, [contexto.heats, heatSelId]);

  const surfistaActivo = React.useMemo(() => {
    if (!heatActivo) return null;
    return (
      heatActivo.surfistas.find((s) => s.heatSurfistaId === surfistaSelId) ??
      heatActivo.surfistas[0] ??
      null
    );
  }, [heatActivo, surfistaSelId]);

  const olaNumero = React.useMemo(() => {
    if (!surfistaActivo) return "1";
    if (
      olaNumeroEditada &&
      olaNumeroEditada.surfistaId === surfistaActivo.heatSurfistaId &&
      olaNumeroEditada.baseOlas === surfistaActivo.olas.length
    ) {
      return olaNumeroEditada.valor;
    }
    return String(Math.min(30, surfistaActivo.olas.length + 1));
  }, [olaNumeroEditada, surfistaActivo]);

  const refrescarContextoPostLogin = async () => {
    try {
      const rCtx = await fetch(
        `/api/eventos/${encodeURIComponent(contexto.evento.id)}/jurado`,
        { cache: "no-store" }
      );
      if (rCtx.ok) {
        const dCtx = (await rCtx.json()) as {
          ok: boolean;
          data?: ContextoJuradoEventoDTO;
        };
        if (dCtx.ok && dCtx.data) {
          autorizadoRef.current = Boolean(dCtx.data.autorizadoParaPuntuar);
          setContexto(dCtx.data);
        }
      }
    } catch {
      // El refresco del router sincronizará el servidor
    }
  };

  const manejarLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIniciandoSesion(true);
    try {
      const fd = new FormData();
      fd.append("identificador", loginIdentificador);
      fd.append("password", loginPassword);
      fd.append("callbackUrl", `/jurado/${contexto.evento.slug}`);
      const res = await iniciarSesionAction(fd);
      if (!res.ok) {
        toast.error(res.error ?? "Credenciales incorrectas.");
        return;
      }
      toast.exito("Sesión de jurado iniciada.");
      await refrescarContextoPostLogin();
      const destino = res.redirectTo || `/jurado/${contexto.evento.slug}`;
      router.push(destino);
      router.refresh();
    } finally {
      setIniciandoSesion(false);
    }
  };

  const manejarSeleccionFotoReg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Selecciona un archivo de imagen válido.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("La fotografía no puede superar los 5 MB.");
      return;
    }
    const url = URL.createObjectURL(file);
    setRegPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setRegFoto(file);
  };

  const manejarRegistroJurado = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegistrando(true);
    try {
      const fd = new FormData();
      fd.append("nombreCompleto", regNombre.toUpperCase());
      fd.append("tipoDocumento", regTipoDoc);
      fd.append(
        "documento",
        formatearDocumentoIdentidad(regTipoDoc, regNumDoc) ?? ""
      );
      fd.append("cargo", regCargo.toUpperCase());
      fd.append("especialidad", regEspecialidad.toUpperCase());
      fd.append("certificacion", regCertificacion.toUpperCase());
      fd.append("experienciaAnos", regExperiencia);
      fd.append("pais", regPais.toUpperCase());
      fd.append("ciudad", regCiudad.toUpperCase());
      fd.append("telefono", regTelefono);
      fd.append("biografia", regBio);
      fd.append("email", regEmail);
      fd.append("password", regPassword);
      fd.append("eventoId", contexto.evento.id);
      if (regFoto) fd.append("foto", regFoto);

      const resp = await fetch("/api/jurados/registro", {
        method: "POST",
        body: fd,
      });
      const json = (await resp.json()) as {
        ok: boolean;
        error?: string;
        mensaje?: string;
      };
      if (!resp.ok || !json.ok) {
        toast.error(json.error ?? "No se pudo completar el registro.");
        return;
      }

      // Iniciar sesión automáticamente con las nuevas credenciales
      const fdLogin = new FormData();
      fdLogin.append("identificador", regEmail);
      fdLogin.append("password", regPassword);
      fdLogin.append("callbackUrl", `/jurado/${contexto.evento.slug}`);
      const resLogin = await iniciarSesionAction(fdLogin);
      toast.exito(json.mensaje ?? "Registro de jurado completado.");
      if (resLogin.ok) {
        setRegPassword("");
        await refrescarContextoPostLogin();
        router.push(`/jurado/${contexto.evento.slug}`);
        router.refresh();
      } else {
        setTabAuth("LOGIN");
        setLoginIdentificador(regEmail);
      }
    } catch {
      toast.error("Error de red durante el registro.");
    } finally {
      setRegistrando(false);
    }
  };

  const llamarApiPuntaje = async (payload: Record<string, unknown>) => {
    setEnviandoPuntaje(true);
    try {
      const resp = await fetch(
        `/api/eventos/${encodeURIComponent(contexto.evento.id)}/jurado/puntajes`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const json = (await resp.json()) as {
        ok: boolean;
        mensaje?: string;
        error?: string;
        contexto?: ContextoJuradoEventoDTO;
      };
      if (!resp.ok || !json.ok) {
        toast.error(json.error ?? "No se pudo registrar la operación.");
        return false;
      }
      if (json.contexto) {
        setContexto(json.contexto);
      }
      toast.exito(json.mensaje ?? "Puntaje actualizado en vivo.");
      return true;
    } catch {
      toast.error("Error de conexión con la API de puntuación.");
      return false;
    } finally {
      setEnviandoPuntaje(false);
    }
  };

  const manejarEnviarOla = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!heatActivo || !surfistaActivo) return;
    const puntajeNum = Number(olaPuntaje.replace(",", "."));
    const numeroInt = Number(olaNumero);
    if (!Number.isFinite(puntajeNum) || puntajeNum < 0) {
      toast.error("Ingresa un puntaje válido.");
      return;
    }
    const ok = await llamarApiPuntaje({
      accion: "GUARDAR_OLA",
      heatId: heatActivo.id,
      heatSurfistaId: surfistaActivo.heatSurfistaId,
      numero: numeroInt,
      puntaje: puntajeNum,
      prioridad: olaPrioridad,
      interferencia: olaInterf,
      comentario: olaComentario.trim() || null,
    });
    if (ok) {
      setOlaPrioridad(false);
      setOlaInterf(false);
      setOlaComentario("");
      router.refresh();
    }
  };

  const manejarEliminarOla = async (olaId: string) => {
    if (!heatActivo) return;
    const okConf = await confirmar({
      titulo: "Eliminar ola puntuada",
      mensaje:
        "Se eliminará esta ola y se recalcularán los puntajes en tiempo real en el tablero público.",
      textoConfirmar: "Eliminar ola",
      variante: "peligro",
    });
    if (!okConf) return;
    await llamarApiPuntaje({
      accion: "ELIMINAR_OLA",
      heatId: heatActivo.id,
      olaId,
    });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-7 sm:px-6 lg:px-8">
      {/* Cabecera del evento en Portal de Jurados */}
      <header className="overflow-hidden rounded-3xl border border-foam-dark bg-gradient-to-br from-ocean to-ocean-deep p-6 text-white shadow-lg">
        <div className="grid grid-cols-1 gap-5 md:grid-cols-12 md:items-center">
          <div className={contexto.evento.flyerUrl ? "md:col-span-9" : "md:col-span-12"}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sun px-3 py-0.5 text-xs font-bold text-ocean-deep">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                Portal Oficial de Jurados
              </span>
              <BadgeEstado estado={contexto.evento.estado} />
              {usuarioActual ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold">
                  <Radio
                    className={conectadoSse ? "size-3 text-sun" : "size-3 text-foam-dark"}
                    aria-hidden="true"
                  />
                  {conectadoSse ? "API en vivo conectada" : "Conectando API..."}
                </span>
              ) : null}
            </div>

            <h1 className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">
              {contexto.evento.nombre}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-foam-dark">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="size-3.5 text-sun" aria-hidden="true" />
                {contexto.evento.playaNombre || "Sede oficial"}
              </span>
              <span>
                {formatearFechaSinDesfase(contexto.evento.fechaInicio)} —{" "}
                {formatearFechaSinDesfase(contexto.evento.fechaFin)}
              </span>
              <Link
                href={`/${contexto.evento.slug}`}
                className="inline-flex items-center gap-1 font-bold text-sun hover:underline"
              >
                <span>Ver tablero público en vivo</span>
                <ExternalLink className="size-3" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {contexto.evento.flyerUrl ? (
            <div className="md:col-span-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={contexto.evento.flyerUrl}
                alt={contexto.evento.nombre}
                className="max-h-36 w-full rounded-2xl border border-white/20 object-cover"
              />
            </div>
          ) : null}
        </div>
      </header>

      {/* CASO 1: Visitante sin sesión -> Login de Juez / Google / Registro completo */}
      {!usuarioActual ? (
        <div className="rounded-3xl border border-foam-dark bg-white p-5 shadow-sm sm:p-7 space-y-6">
          <div className="flex flex-wrap gap-2 border-b border-foam-dark pb-4">
            <button
              type="button"
              onClick={() => setTabAuth("LOGIN")}
              className={cn(
                "boton-tactil rounded-xl px-4 py-2 text-sm font-bold transition-colors",
                tabAuth === "LOGIN"
                  ? "bg-ocean text-white"
                  : "bg-foam/60 text-ocean hover:bg-foam"
              )}
            >
              Ya tengo cuenta de Juez
            </button>
            <button
              type="button"
              onClick={() => setTabAuth("REGISTRO")}
              className={cn(
                "boton-tactil inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition-colors",
                tabAuth === "REGISTRO"
                  ? "bg-ocean text-white"
                  : "bg-foam/60 text-ocean hover:bg-foam"
              )}
            >
              <UserPlus className="size-4" aria-hidden="true" />
              <span>Registrarme como Juez del evento</span>
            </button>
          </div>

          {tabAuth === "LOGIN" ? (
            <div className="mx-auto max-w-md space-y-5">
              <div>
                <h2 className="font-display text-xl font-bold text-ocean">
                  Conectar a la mesa de puntuación
                </h2>
                <p className="text-xs text-slate-600">
                  Inicia sesión con tus credenciales de jurado o directamente con
                  tu cuenta de Google para recibir asignación en tiempo real.
                </p>
              </div>

              {googleHabilitado ? (
                <>
                  <BotonGoogleOAuth
                    etiqueta="Continuar con Google como Juez"
                    action={async (fd) => {
                      fd.set("callbackUrl", `/jurado/${contexto.evento.slug}`);
                      await continuarConGoogleComoJuezAction(fd);
                    }}
                  />
                  <div className="relative py-1 text-center text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                    <span className="bg-white px-2">O ingresa con tu clave</span>
                  </div>
                </>
              ) : null}

              <form onSubmit={(e) => void manejarLogin(e)} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-sm font-semibold text-ocean">
                    Correo o usuario
                  </label>
                  <input
                    type="text"
                    required
                    value={loginIdentificador}
                    onChange={(e) => setLoginIdentificador(e.target.value)}
                    placeholder="juez@correo.com"
                    className="w-full rounded-xl border border-foam-dark px-3.5 py-2.5 text-sm text-ocean"
                  />
                </div>

                <CampoContrasena
                  id="jurado-login-password"
                  label="Contraseña"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                />

                <button
                  type="submit"
                  disabled={iniciandoSesion}
                  className="boton-tactil flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-ocean px-4 py-2.5 text-sm font-bold text-white hover:bg-ocean-deep disabled:opacity-50"
                >
                  {iniciandoSesion ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : null}
                  <span>Conectar a la API del evento</span>
                </button>
              </form>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-ocean">
                    Registro completo de Jurado
                  </h2>
                  <p className="text-xs text-slate-600">
                    Al completar tu ficha, aparecerás automáticamente en vivo en
                    la pantalla del creador del campeonato y en{" "}
                    <Link href="/jurado" className="font-bold underline">
                      /jurado
                    </Link>
                    .
                  </p>
                </div>

                {googleHabilitado ? (
                  <div className="w-full sm:w-auto">
                    <BotonGoogleOAuth
                      etiqueta="Registro rápido con Google"
                      action={async (fd) => {
                        fd.set("callbackUrl", `/jurado/${contexto.evento.slug}`);
                        await continuarConGoogleComoJuezAction(fd);
                      }}
                    />
                  </div>
                ) : null}
              </div>

              <form
                onSubmit={(e) => void manejarRegistroJurado(e)}
                className="space-y-4"
              >
                <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-foam-dark bg-foam/30 p-4">
                  {regPreview ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={regPreview}
                      alt="Vista previa foto de jurado"
                      className="size-20 rounded-2xl border border-foam-dark object-cover"
                    />
                  ) : (
                    <div className="flex size-20 items-center justify-center rounded-2xl bg-ocean text-lg font-bold text-sun">
                      {regNombre.slice(0, 2).toUpperCase() || "JZ"}
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <p className="text-xs font-bold text-ocean">
                      Fotografía oficial del jurado (R2 · Vista previa en vivo)
                    </p>
                    <button
                      type="button"
                      onClick={() => regFileRef.current?.click()}
                      className="boton-tactil inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-ocean px-3 py-1.5 text-xs font-bold text-white"
                    >
                      <Camera className="size-3.5" aria-hidden="true" />
                      <span>{regPreview ? "Cambiar foto" : "Adjuntar foto"}</span>
                    </button>
                    <input
                      ref={regFileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="sr-only"
                      onChange={manejarSeleccionFotoReg}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <CampoDocumentoIdentidad
                      idPrefijo="evt-juez-doc"
                      tipo={regTipoDoc}
                      numero={regNumDoc}
                      alCambiarTipo={setRegTipoDoc}
                      alCambiarNumero={setRegNumDoc}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Nombre completo <span className="text-coral">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={regNombre}
                      onChange={(e) => setRegNombre(e.target.value.toUpperCase())}
                      className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Cargo / Rol <span className="text-coral">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={regCargo}
                      onChange={(e) => setRegCargo(e.target.value.toUpperCase())}
                      placeholder="Ej. Juez de Ola / Head Judge"
                      className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Correo electrónico <span className="text-coral">*</span>
                    </label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                    />
                  </div>

                  <CampoContrasena
                    id="reg-juez-pass"
                    label="Contraseña (mín. 8 caracteres, 1 mayúscula y 1 número)"
                    required
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                  />

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Especialidad
                    </label>
                    <input
                      type="text"
                      value={regEspecialidad}
                      onChange={(e) => setRegEspecialidad(e.target.value)}
                      placeholder="Tabla Corta, Bodyboard, SUP..."
                      className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Certificación / Acreditación
                    </label>
                    <input
                      type="text"
                      value={regCertificacion}
                      onChange={(e) => setRegCertificacion(e.target.value)}
                      placeholder="ISA Nivel 2 · FVS"
                      className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Años de experiencia
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={80}
                      value={regExperiencia}
                      onChange={(e) => setRegExperiencia(e.target.value)}
                      className="w-full rounded-lg border border-foam-dark px-3 py-2 font-mono text-sm text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Teléfono
                    </label>
                    <input
                      type="text"
                      value={regTelefono}
                      onChange={(e) => setRegTelefono(e.target.value)}
                      className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      País
                    </label>
                    <input
                      type="text"
                      required
                      value={regPais}
                      onChange={(e) => setRegPais(e.target.value)}
                      className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Ciudad
                    </label>
                    <input
                      type="text"
                      value={regCiudad}
                      onChange={(e) => setRegCiudad(e.target.value)}
                      className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="block text-xs font-bold text-ocean">
                      Biografía breve
                    </label>
                    <textarea
                      rows={2}
                      value={regBio}
                      onChange={(e) => setRegBio(e.target.value)}
                      className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm text-ocean"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={registrando}
                  className="boton-tactil inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-ocean px-6 py-2.5 text-sm font-bold text-white hover:bg-ocean-deep disabled:opacity-50"
                >
                  {registrando ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <UserPlus className="size-4" aria-hidden="true" />
                  )}
                  <span>
                    {registrando
                      ? "Registrando jurado..."
                      : "Registrarme y conectar al evento"}
                  </span>
                </button>
              </form>
            </div>
          )}
        </div>
      ) : (
        /* CASO 2: Usuario autenticado */
        <div className="space-y-6">
          {/* Tarjeta de perfil propio del jurado y botón personalizar */}
          <div className="rounded-2xl border border-foam-dark bg-white p-4 shadow-xs sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {contexto.perfilJurado?.fotoUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={contexto.perfilJurado.fotoUrl}
                    alt={contexto.perfilJurado.nombreCompleto}
                    className="size-14 rounded-2xl border border-foam-dark object-cover"
                  />
                ) : (
                  <div className="flex size-14 items-center justify-center rounded-2xl bg-ocean text-base font-bold text-sun">
                    {(contexto.perfilJurado?.nombreCompleto ?? usuarioActual.nombre)
                      .slice(0, 2)
                      .toUpperCase()}
                  </div>
                )}

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-base font-bold text-ocean">
                      {contexto.perfilJurado?.nombreCompleto ??
                        usuarioActual.nombre}
                    </p>
                    <BadgeEstado
                      estado={
                        contexto.autorizadoParaPuntuar ? "ACTIVO" : "PROGRAMADO"
                      }
                      etiqueta={
                        contexto.asignacion?.rolEnEvento ??
                        (contexto.autorizadoParaPuntuar
                          ? usuarioActual.rol
                          : "En espera de asignación")
                      }
                      tamano="sm"
                    />
                  </div>
                  <p className="text-xs font-medium text-ocean-light">
                    {contexto.perfilJurado?.cargo ??
                      "Completa tu cargo y especialidad de jurado"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setEditandoFicha((v) => !v)}
                className="boton-tactil inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-foam-dark bg-foam/50 px-3.5 py-2 text-xs font-bold text-ocean hover:bg-foam"
              >
                <Edit3 className="size-3.5" aria-hidden="true" />
                <span>
                  {editandoFicha
                    ? "Cerrar editor de ficha"
                    : contexto.perfilJurado
                      ? "Editar y personalizar mi ficha"
                      : "Completar mi ficha de Juez"}
                </span>
              </button>
            </div>

            {editandoFicha || !contexto.perfilJurado ? (
              <div className="mt-5 border-t border-foam-dark pt-5">
                <FormularioFichaJurado
                  fichaInicial={contexto.perfilJurado}
                  nombreUsuarioFallback={usuarioActual.nombre}
                  alGuardarExito={(fichaActualizada) => {
                    setContexto((prev) => ({
                      ...prev,
                      perfilJurado: {
                        id: prev.perfilJurado?.id ?? "actualizado",
                        ...fichaActualizada,
                      },
                    }));
                    setEditandoFicha(false);
                  }}
                />
              </div>
            ) : null}
          </div>

          {/* Estado de asignación en tiempo real */}
          {!contexto.autorizadoParaPuntuar ? (
            <div className="rounded-3xl border border-sun-dark/45 bg-sand-light p-6 text-ocean shadow-xs">
              <div className="flex items-start gap-3">
                <Clock
                  className="mt-0.5 size-6 shrink-0 text-sun-dark"
                  aria-hidden="true"
                />
                <div className="space-y-2">
                  <h2 className="font-display text-lg font-bold">
                    Esperando habilitación del creador del evento
                  </h2>
                  <p className="text-sm text-slate-700">
                    Tu perfil de jurado ya es visible en tiempo real para el
                    creador de <strong>{contexto.evento.nombre}</strong>. En
                    cuanto te seleccione como jurado del evento, esta pantalla se
                    desbloqueará automáticamente sin recargar.
                  </p>
                  <p className="font-mono text-xs text-slate-600">
                    Endpoint API asignado:{" "}
                    <code>/api/eventos/{contexto.evento.slug}/jurado/puntajes</code>
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* Consola de Puntuación en Tiempo Real del Evento */
            <div className="space-y-5 rounded-3xl border border-ocean-light/30 bg-white p-5 shadow-md sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-foam-dark pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CheckCircle2
                      className="size-5 text-emerald-700"
                      aria-hidden="true"
                    />
                    <h2 className="font-display text-xl font-bold text-ocean">
                      Consola de Puntuación en Tiempo Real
                    </h2>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Cada puntaje que envíes actualiza al instante la vista pública{" "}
                    <Link
                      href={`/${contexto.evento.slug}`}
                      className="font-mono font-bold text-ocean-light underline"
                    >
                      /{contexto.evento.slug}
                    </Link>{" "}
                    vía{" "}
                    <span className="font-mono">
                      POST /api/eventos/{contexto.evento.slug}/jurado/puntajes
                    </span>
                    .
                  </p>
                </div>

                {heatActivo && !heatActivo.enConflictoPropiaParticipacion ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {heatActivo.estado === "PROGRAMADO" ? (
                      <button
                        type="button"
                        disabled={enviandoPuntaje}
                        onClick={() =>
                          void llamarApiPuntaje({
                            accion: "INICIAR_HEAT",
                            heatId: heatActivo.id,
                          })
                        }
                        className="boton-tactil inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-coral px-3.5 py-1.5 text-xs font-bold text-white"
                      >
                        <Play className="size-3.5" aria-hidden="true" />
                        <span>Iniciar heat EN VIVO</span>
                      </button>
                    ) : null}
                    {heatActivo.estado === "EN_CURSO" ? (
                      <button
                        type="button"
                        disabled={enviandoPuntaje}
                        onClick={async () => {
                          const ok = await confirmar({
                            titulo: "Cerrar heat y avanzar clasificados",
                            mensaje:
                              "Se consolidarán las posiciones y avanzarán los clasificados del heat.",
                            textoConfirmar: "Cerrar heat",
                          });
                          if (ok) {
                            await llamarApiPuntaje({
                              accion: "CERRAR_HEAT",
                              heatId: heatActivo.id,
                            });
                          }
                        }}
                        className="boton-tactil inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-ocean px-3.5 py-1.5 text-xs font-bold text-white"
                      >
                        <Sparkles className="size-3.5 text-sun" aria-hidden="true" />
                        <span>Cerrar heat</span>
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              {contexto.heats.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-foam-dark p-6 text-center text-sm text-slate-600">
                  <Waves
                    className="mx-auto mb-2 size-7 text-ocean-light"
                    aria-hidden="true"
                  />
                  Aún no hay heats sorteados en este campeonato. Cuando el
                  organizador sortee series y genere mangas, aparecerán aquí al
                  instante.
                </div>
              ) : (
                <>
                  {/* Selector de heat del campeonato */}
                  <div className="flex flex-wrap gap-2">
                    {contexto.heats.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        onClick={() => {
                          setHeatSelId(h.id);
                          setSurfistaSelId("");
                        }}
                        className={cn(
                          "boton-tactil rounded-xl border px-3 py-2 text-xs font-bold transition-colors",
                          heatActivo?.id === h.id
                            ? "border-ocean bg-ocean text-white"
                            : h.estado === "EN_CURSO"
                              ? "border-coral bg-coral/10 text-coral"
                              : "border-foam-dark bg-foam/40 text-ocean hover:bg-foam"
                        )}
                      >
                        <span>
                          {h.nombre} · {h.categoriaNombre}
                        </span>
                        <span className="ml-1.5 font-mono text-[10px] opacity-80">
                          ({h.estado}
                          {h.enConflictoPropiaParticipacion ? " · COMPITES AQUÍ" : ""})
                        </span>
                      </button>
                    ))}
                  </div>

                  {heatActivo?.enConflictoPropiaParticipacion ? (
                    <div className="flex items-start gap-3 rounded-2xl border border-coral/40 bg-coral/10 p-4 text-sm text-coral-dark">
                      <ShieldAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
                      <div>
                        <p className="font-bold">
                          Compites como surfista en este heat — Inhabilitado para puntuar
                        </p>
                        <p className="text-xs">
                          Por reglamento de imparcialidad, no puedes actuar como juez ni
                          iniciar o cerrar un heat en el que participas.
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {heatActivo ? (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                      {/* Formulario captura rápida */}
                      <form
                        onSubmit={(e) => void manejarEnviarOla(e)}
                        className="space-y-4 rounded-2xl border border-foam-dark bg-foam/30 p-4 lg:col-span-5"
                      >
                        <div className="space-y-2">
                          <label className="block text-xs font-bold text-ocean uppercase">
                            1. Surfista en el agua
                          </label>
                          <div className="grid grid-cols-1 gap-2">
                            {heatActivo.surfistas.map((s) => (
                              <button
                                key={s.heatSurfistaId}
                                type="button"
                                onClick={() => setSurfistaSelId(s.heatSurfistaId)}
                                className={cn(
                                  "flex items-center justify-between gap-2 rounded-xl border p-2.5 text-left transition-all",
                                  surfistaActivo?.heatSurfistaId ===
                                    s.heatSurfistaId
                                    ? "border-ocean bg-white shadow-xs ring-2 ring-sun"
                                    : "border-foam-dark bg-white/80 hover:bg-white"
                                )}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <LycraChip color={s.color} />
                                  <span className="truncate text-xs font-bold text-ocean">
                                    {s.nombreCompleto}
                                  </span>
                                </div>
                                <span className="font-mono text-sm font-extrabold text-ocean">
                                  {s.totalPuntaje !== null
                                    ? s.totalPuntaje.toFixed(2)
                                    : "0.00"}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-ocean">
                              N.º de Ola
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={30}
                              required
                              value={olaNumero}
                              onChange={(e) => {
                                if (!surfistaActivo) return;
                                setOlaNumeroEditada({
                                  surfistaId: surfistaActivo.heatSurfistaId,
                                  baseOlas: surfistaActivo.olas.length,
                                  valor: e.target.value,
                                });
                              }}
                              className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 font-mono text-sm text-ocean"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-ocean">
                              Puntaje (0–{contexto.evento.escalaMaxima})
                            </label>
                            <input
                              type="text"
                              inputMode="decimal"
                              required
                              value={olaPuntaje}
                              onChange={(e) => setOlaPuntaje(e.target.value)}
                              className="w-full rounded-lg border border-foam-dark bg-white px-3 py-2 font-mono text-sm font-bold text-ocean"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {PRESETS_OLA.filter(
                            (p) => p <= contexto.evento.escalaMaxima
                          ).map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setOlaPuntaje(preset.toFixed(2))}
                              className="rounded-lg border border-foam-dark bg-white px-2.5 py-1 font-mono text-xs font-bold text-ocean hover:bg-sun/30"
                            >
                              {preset.toFixed(1)}
                            </button>
                          ))}
                        </div>

                        <div className="flex flex-wrap gap-4 text-xs font-bold text-ocean">
                          <label className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={olaPrioridad}
                              onChange={(e) => setOlaPrioridad(e.target.checked)}
                            />
                            <Flag className="size-3.5 text-ocean-light" aria-hidden="true" />
                            <span>Prioridad</span>
                          </label>
                          <label className="flex items-center gap-1.5 text-coral">
                            <input
                              type="checkbox"
                              checked={olaInterf}
                              onChange={(e) => setOlaInterf(e.target.checked)}
                            />
                            <ShieldAlert className="size-3.5" aria-hidden="true" />
                            <span>Interferencia</span>
                          </label>
                        </div>

                        <button
                          type="submit"
                          disabled={
                            enviandoPuntaje ||
                            !surfistaActivo ||
                            heatActivo.enConflictoPropiaParticipacion
                          }
                          className="boton-tactil flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-ocean px-4 py-2.5 text-sm font-bold text-white hover:bg-ocean-deep disabled:opacity-50"
                        >
                          {enviandoPuntaje ? (
                            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                          ) : null}
                          <span>Enviar puntaje en tiempo real</span>
                        </button>
                      </form>

                      {/* Tabla en vivo de olas del heat */}
                      <div className="space-y-3 lg:col-span-7">
                        <h3 className="font-display text-base font-bold text-ocean">
                          Olas registradas en {heatActivo.nombre}
                        </h3>
                        <div className="space-y-3">
                          {heatActivo.surfistas.map((s) => (
                            <div
                              key={s.heatSurfistaId}
                              className="rounded-2xl border border-foam-dark bg-white p-3.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <LycraChip color={s.color} mostrarTexto />
                                  <span className="font-bold text-ocean">
                                    {s.nombreCompleto}
                                  </span>
                                </div>
                                <span className="font-mono text-base font-extrabold text-ocean">
                                  {s.totalPuntaje !== null
                                    ? s.totalPuntaje.toFixed(2)
                                    : "0.00"}
                                </span>
                              </div>

                              {s.olas.length === 0 ? (
                                <p className="mt-2 text-xs text-slate-400">
                                  Sin olas puntuadas aún.
                                </p>
                              ) : (
                                <div className="mt-2.5 flex flex-wrap gap-2">
                                  {s.olas.map((o) => (
                                    <div
                                      key={o.id}
                                      className={cn(
                                        "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 font-mono text-xs font-bold",
                                        o.interferencia
                                          ? "border-coral/40 bg-coral/10 text-coral"
                                          : o.contabiliza
                                            ? "border-sun-dark bg-sun/25 text-ocean-deep"
                                            : "border-foam-dark bg-foam/40 text-slate-600"
                                      )}
                                    >
                                      <span>
                                        O{o.numero}: {o.puntaje.toFixed(2)}
                                      </span>
                                      <button
                                        type="button"
                                        aria-label={`Eliminar ola ${o.numero}`}
                                        onClick={() =>
                                          void manejarEliminarOla(o.id)
                                        }
                                        className="text-slate-400 hover:text-coral"
                                      >
                                        <Trash2 className="size-3" aria-hidden="true" />
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
