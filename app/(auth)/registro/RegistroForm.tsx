"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Camera,
  CheckCircle2,
  ShieldCheck,
  UserPlus,
  Waves,
} from "lucide-react";
import { CampoDocumentoIdentidad } from "@/components/shared/CampoDocumentoIdentidad";
import { CampoContrasena } from "@/components/ui/CampoContrasena";
import { useToast } from "@/components/ui/ToastProvider";
import {
  formatearDocumentoIdentidad,
  type TipoDocumentoIdentidad,
} from "@/lib/surf/documentos";
import { cn } from "@/lib/utils";
import { BotonGoogleOAuth } from "../_components/BotonGoogleOAuth";
import { iniciarSesionAction } from "../login/actions";
import {
  registrarOrganizacionAction,
  registrarseConGooglePorTipoAction,
} from "./actions";

export type TipoRegistroCuenta = "FEDERACION" | "JUEZ" | "SURFISTA";

const OPCIONES_PERFIL: Array<{
  id: TipoRegistroCuenta;
  titulo: string;
  subtitulo: string;
  descripcion: string;
  icono: React.ReactNode;
}> = [
  {
    id: "FEDERACION",
    titulo: "Federación / Club",
    subtitulo: "Organizador de eventos",
    descripcion:
      "Crea campeonatos, flyers, transmisiones en vivo, heats, series y selecciona surfistas y jurados.",
    icono: <Building2 className="size-5" aria-hidden="true" />,
  },
  {
    id: "JUEZ",
    titulo: "Juez Oficial",
    subtitulo: "Panel de puntuación",
    descripcion:
      "Registra tu ficha con cédula/pasaporte y foto para ser seleccionado por federaciones y puntuar olas en vivo.",
    icono: <ShieldCheck className="size-5" aria-hidden="true" />,
  },
  {
    id: "SURFISTA",
    titulo: "Surfista",
    subtitulo: "Atleta y palmarés",
    descripcion:
      "Crea tu perfil deportivo en el directorio público e incluye los campeonatos en los que has participado.",
    icono: <Waves className="size-5" aria-hidden="true" />,
  },
];

/**
 * Portal unificado de registro público que permite elegir explícitamente el tipo
 * de cuenta (`FEDERACION`, `JUEZ` o `SURFISTA`) con credenciales o con Google.
 */
export function RegistroForm({
  consultaGratuitaActiva,
  tipoInicial = "FEDERACION",
}: {
  consultaGratuitaActiva: boolean;
  tipoInicial?: TipoRegistroCuenta;
}) {
  const router = useRouter();
  const toast = useToast();

  const [tipoPerfil, setTipoPerfil] =
    React.useState<TipoRegistroCuenta>(tipoInicial);

  // Campos comunes de acceso
  const [email, setEmail] = React.useState("");
  const [telefono, setTelefono] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmarPassword, setConfirmarPassword] = React.useState("");

  // Federación / Club
  const [nombreResp, setNombreResp] = React.useState("");
  const [nombreOrganizacion, setNombreOrganizacion] = React.useState("");
  const [tipoOrganizacion, setTipoOrganizacion] = React.useState<
    "FEDERACION" | "CLUB" | "ORGANIZADOR_INDEPENDIENTE"
  >("FEDERACION");
  const [rifFed, setRifFed] = React.useState("");
  const [paisFed, setPaisFed] = React.useState("VE");

  // Documento compartido (Juez + Surfista)
  const [tipoDocumento, setTipoDocumento] =
    React.useState<TipoDocumentoIdentidad>("V");
  const [numeroDocumento, setNumeroDocumento] = React.useState("");

  // Foto compartida R2 (Juez + Surfista)
  const [fotoFile, setFotoFile] = React.useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = React.useState<string | null>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);

  // Campos específicos de Juez
  const [juezNombre, setJuezNombre] = React.useState("");
  const [juezCargo, setJuezCargo] = React.useState("JUEZ DE PANEL");
  const [juezEspecialidad, setJuezEspecialidad] = React.useState("");
  const [juezCertificacion, setJuezCertificacion] = React.useState("");
  const [juezExperiencia, setJuezExperiencia] = React.useState("");
  const [juezPais, setJuezPais] = React.useState("VENEZUELA");
  const [juezCiudad, setJuezCiudad] = React.useState("");
  const [juezBio, setJuezBio] = React.useState("");

  // Campos específicos de Surfista
  const [surfNombre, setSurfNombre] = React.useState("");
  const [surfApellido, setSurfApellido] = React.useState("");
  const [surfNacimiento, setSurfNacimiento] = React.useState("");
  const [surfGenero, setSurfGenero] = React.useState<"VARONES" | "DAMAS" | "MIXTO">(
    "VARONES"
  );
  const [surfPaisProc, setSurfPaisProc] = React.useState("VENEZUELA");
  const [surfEstadoProc, setSurfEstadoProc] = React.useState("");
  const [surfCiudadProc, setSurfCiudadProc] = React.useState("");
  const [surfPostura, setSurfPostura] = React.useState<"REGULAR" | "GOOFY">(
    "REGULAR"
  );
  const [surfDisciplina, setSurfDisciplina] = React.useState("TABLA CORTA");
  const [surfCategoria, setSurfCategoria] = React.useState("");
  const [surfBio, setSurfBio] = React.useState("");

  const [erroresCampo, setErroresCampo] = React.useState<Record<string, string>>(
    {}
  );
  const [errorGeneral, setErrorGeneral] = React.useState<string | null>(null);
  const [enviando, setEnviando] = React.useState(false);

  React.useEffect(() => {
    return () => {
      if (fotoPreview) URL.revokeObjectURL(fotoPreview);
    };
  }, [fotoPreview]);

  const manejarFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Selecciona una imagen JPG, PNG, WebP o AVIF.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("La fotografía no puede superar los 5 MB.");
      return;
    }
    const url = URL.createObjectURL(file);
    setFotoPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setFotoFile(file);
  };

  const perfilActual =
    OPCIONES_PERFIL.find((p) => p.id === tipoPerfil) ?? OPCIONES_PERFIL[0];

  const manejarSubmit = async (evento: React.FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    setErroresCampo({});
    setErrorGeneral(null);

    if (password !== confirmarPassword) {
      setErroresCampo({ confirmarPassword: "Las contraseñas no coinciden." });
      return;
    }

    setEnviando(true);
    try {
      if (tipoPerfil === "FEDERACION") {
        const fd = new FormData();
        fd.set("nombre", nombreResp);
        fd.set("nombreOrganizacion", nombreOrganizacion);
        fd.set("tipoOrganizacion", tipoOrganizacion);
        fd.set("rif", rifFed.trim().toUpperCase());
        fd.set("pais", paisFed);
        fd.set("email", email);
        fd.set("telefono", telefono);
        fd.set("password", password);
        fd.set("confirmarPassword", confirmarPassword);

        const res = await registrarOrganizacionAction(fd);
        if (!res.ok) {
          if (res.campos) setErroresCampo(res.campos);
          const msg =
            res.error ?? "Verifica los campos de tu organización.";
          setErrorGeneral(msg);
          toast.error(msg);
          return;
        }
        toast.exito("Cuenta de Federación creada en Consulta Gratuita.");
        router.push(res.redirectTo || "/panel/cliente");
        router.refresh();
        return;
      }

      if (tipoPerfil === "JUEZ") {
        const docFormateado = formatearDocumentoIdentidad(
          tipoDocumento,
          numeroDocumento
        );
        const fd = new FormData();
        fd.append("nombreCompleto", juezNombre.toUpperCase());
        fd.append("tipoDocumento", tipoDocumento);
        fd.append("documento", docFormateado ?? "");
        fd.append("cargo", juezCargo.toUpperCase());
        fd.append("especialidad", juezEspecialidad.toUpperCase());
        fd.append("certificacion", juezCertificacion.toUpperCase());
        fd.append("experienciaAnos", juezExperiencia);
        fd.append("pais", juezPais.toUpperCase());
        fd.append("ciudad", juezCiudad.toUpperCase());
        fd.append("telefono", telefono);
        fd.append("biografia", juezBio);
        fd.append("email", email);
        fd.append("password", password);
        if (fotoFile) fd.append("foto", fotoFile);

        const resp = await fetch("/api/jurados/registro", {
          method: "POST",
          body: fd,
        });
        const json = (await resp.json()) as {
          ok: boolean;
          error?: string;
          campos?: Record<string, string>;
        };
        if (!resp.ok || !json.ok) {
          if (json.campos) setErroresCampo(json.campos);
          const msg = json.error ?? "No se pudo registrar el jurado.";
          setErrorGeneral(msg);
          toast.error(msg);
          return;
        }

        const fdLogin = new FormData();
        fdLogin.append("identificador", email);
        fdLogin.append("password", password);
        fdLogin.append("callbackUrl", "/panel/juez");
        const resLogin = await iniciarSesionAction(fdLogin);
        toast.exito("Cuenta de Juez registrada correctamente.");
        router.push(resLogin.ok ? "/panel/juez" : "/login");
        router.refresh();
        return;
      }

      // SURFISTA
      const docFormateado = formatearDocumentoIdentidad(
        tipoDocumento,
        numeroDocumento
      );
      if (!docFormateado) {
        setErroresCampo({
          documento: "Ingresa tu número de cédula o pasaporte.",
        });
        setErrorGeneral("El número de cédula (V-/E-) o pasaporte es obligatorio.");
        return;
      }

      const fd = new FormData();
      fd.append("nombre", surfNombre.toUpperCase());
      fd.append("apellido", surfApellido.toUpperCase());
      fd.append("fechaNacimiento", surfNacimiento);
      fd.append("genero", surfGenero);
      fd.append("tipoDocumento", tipoDocumento);
      fd.append("documento", docFormateado);
      fd.append("nacionalidad", surfPaisProc.slice(0, 2).toUpperCase() || "VE");
      fd.append("procedenciaPais", surfPaisProc.toUpperCase());
      fd.append("procedenciaEstado", surfEstadoProc.toUpperCase());
      fd.append("procedenciaCiudad", surfCiudadProc.toUpperCase());
      fd.append("postura", surfPostura);
      fd.append("disciplinaPrincipal", surfDisciplina.toUpperCase());
      fd.append("categoriaHabitual", surfCategoria.toUpperCase());
      fd.append("telefono", telefono);
      fd.append("biografia", surfBio);
      fd.append("email", email);
      fd.append("password", password);
      if (fotoFile) fd.append("foto", fotoFile);

      const resp = await fetch("/api/surfistas/registro", {
        method: "POST",
        body: fd,
      });
      const json = (await resp.json()) as {
        ok: boolean;
        error?: string;
        campos?: Record<string, string>;
      };
      if (!resp.ok || !json.ok) {
        if (json.campos) setErroresCampo(json.campos);
        const msg = json.error ?? "No se pudo completar el registro de surfista.";
        setErrorGeneral(msg);
        toast.error(msg);
        return;
      }

      const fdLogin = new FormData();
      fdLogin.append("identificador", email);
      fdLogin.append("password", password);
      fdLogin.append("callbackUrl", "/panel/surfista");
      const resLogin = await iniciarSesionAction(fdLogin);
      toast.exito("Perfil de Surfista registrado correctamente.");
      router.push(resLogin.ok ? "/panel/surfista" : "/login");
      router.refresh();
    } catch {
      const msg = "Ocurrió un inconveniente al completar el registro.";
      setErrorGeneral(msg);
      toast.error(msg);
    } finally {
      setEnviando(false);
    }
  };

  const googlePorTipo = async () => {
    const fd = new FormData();
    fd.set("tipo", tipoPerfil);
    await registrarseConGooglePorTipoAction(fd);
  };

  return (
    <div className="w-full max-w-3xl overflow-hidden rounded-2xl border border-foam-dark bg-white shadow-xl">
      <div className="bg-ocean px-6 py-7 text-white sm:px-8">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-sun uppercase">
          <Waves className="size-4" aria-hidden="true" />
          <span>Registro de Plataforma · SISTEMAS JH</span>
        </div>
        <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Elige cómo deseas registrarte
        </h1>
        <p className="mt-1.5 text-sm text-foam-dark">
          Selecciona si ingresarás como <strong>Federación / Club</strong>,{" "}
          <strong>Juez Oficial</strong> o <strong>Surfista</strong>. Cada rol
          habilita exactamente su espacio dedicado.
        </p>
      </div>

      <div className="space-y-6 px-5 py-6 sm:px-8 sm:py-7">
        {/* Selector explícito del tipo de cuenta */}
        <section aria-label="Tipo de perfil para registro" className="space-y-2.5">
          <p className="text-xs font-bold tracking-wide text-ocean uppercase">
            1. Selecciona tu perfil
          </p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {OPCIONES_PERFIL.map((op) => {
              const activo = tipoPerfil === op.id;
              return (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => {
                    setTipoPerfil(op.id);
                    setErrorGeneral(null);
                    setErroresCampo({});
                  }}
                  aria-pressed={activo}
                  className={cn(
                    "boton-tactil flex flex-col items-start rounded-2xl border-2 p-4 text-left transition-all",
                    activo
                      ? "border-ocean bg-foam/70 shadow-sm ring-2 ring-sun/60"
                      : "border-foam-dark bg-white hover:border-ocean-light"
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={cn(
                        "flex size-9 items-center justify-center rounded-xl",
                        activo
                          ? "bg-ocean text-sun"
                          : "bg-foam text-ocean"
                      )}
                    >
                      {op.icono}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                        activo
                          ? "bg-ocean text-sun"
                          : "bg-foam text-slate-600"
                      )}
                    >
                      {op.subtitulo}
                    </span>
                  </div>
                  <p className="mt-3 font-display text-base font-bold text-ocean">
                    {op.titulo}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {op.descripcion}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        <div className="rounded-xl border border-sun-dark/35 bg-sand-light p-4 text-xs text-ocean">
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 size-4 shrink-0 text-[#15803d]"
              aria-hidden="true"
            />
            <p className="leading-relaxed">
              <strong>Perfil elegido — {perfilActual.titulo}:</strong>{" "}
              {perfilActual.descripcion}
            </p>
          </div>
        </div>

        {tipoPerfil === "FEDERACION" && !consultaGratuitaActiva ? (
          <div
            role="alert"
            className="rounded-xl border border-coral/35 bg-coral/10 px-4 py-3 text-sm font-medium text-coral"
          >
            El alta de federaciones en Consulta Gratuita está temporalmente
            deshabilitada por administración.
          </div>
        ) : null}

        {errorGeneral ? (
          <div
            role="alert"
            className="rounded-xl border border-coral/35 bg-coral/10 px-4 py-3 text-sm font-medium text-coral"
          >
            {errorGeneral}
          </div>
        ) : null}

        <form onSubmit={manejarSubmit} className="space-y-4" noValidate>
          {tipoPerfil === "FEDERACION" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="reg-nombre"
                  className="block text-xs font-bold text-ocean"
                >
                  Nombre del responsable <span className="text-coral">*</span>
                </label>
                <input
                  id="reg-nombre"
                  type="text"
                  required
                  value={nombreResp}
                  onChange={(e) => setNombreResp(e.target.value)}
                  placeholder="Ej. María González"
                  className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="reg-org"
                  className="block text-xs font-bold text-ocean"
                >
                  Nombre de la federación o club{" "}
                  <span className="text-coral">*</span>
                </label>
                <input
                  id="reg-org"
                  type="text"
                  required
                  value={nombreOrganizacion}
                  onChange={(e) => setNombreOrganizacion(e.target.value)}
                  placeholder="Ej. Asociación de Surf La Guaira"
                  className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="reg-tipo-org"
                  className="block text-xs font-bold text-ocean"
                >
                  Tipo de organización
                </label>
                <select
                  id="reg-tipo-org"
                  value={tipoOrganizacion}
                  onChange={(e) =>
                    setTipoOrganizacion(
                      e.target.value as typeof tipoOrganizacion
                    )
                  }
                  className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm text-ocean"
                >
                  <option value="FEDERACION">Federación</option>
                  <option value="CLUB">Club de surf</option>
                  <option value="ORGANIZADOR_INDEPENDIENTE">
                    Organizador independiente
                  </option>
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="reg-rif"
                  className="block text-xs font-bold text-ocean"
                >
                  RIF de la organización{" "}
                  <span className="text-coral">*</span>
                </label>
                <input
                  id="reg-rif"
                  type="text"
                  required
                  value={rifFed}
                  onChange={(e) => setRifFed(e.target.value.toUpperCase())}
                  placeholder="Ej. J-12345678-9"
                  className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm font-mono uppercase text-ocean"
                />
                {erroresCampo.rif && (
                  <p className="text-xs text-coral-dark">{erroresCampo.rif}</p>
                )}
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="reg-pais"
                  className="block text-xs font-bold text-ocean"
                >
                  País
                </label>
                <input
                  id="reg-pais"
                  type="text"
                  required
                  value={paisFed}
                  onChange={(e) => setPaisFed(e.target.value.toUpperCase())}
                  className="w-full rounded-lg border border-foam-dark bg-white px-3.5 py-2.5 text-sm uppercase text-ocean"
                />
              </div>
            </div>
          ) : (
            /* Foto en tiempo real R2 compartida para Juez y Surfista */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-foam-dark bg-foam/30 p-4">
                {fotoPreview ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={fotoPreview}
                    alt="Vista previa fotografía de perfil"
                    className="size-20 rounded-2xl border border-foam-dark object-cover"
                  />
                ) : (
                  <div className="flex size-20 items-center justify-center rounded-2xl bg-ocean font-display text-lg font-bold text-sun">
                    {tipoPerfil === "JUEZ" ? "JZ" : "SF"}
                  </div>
                )}
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-ocean">
                    Fotografía oficial (R2 · Vista previa en tiempo real)
                  </p>
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="boton-tactil inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-ocean px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <Camera className="size-3.5" aria-hidden="true" />
                    <span>{fotoPreview ? "Cambiar foto" : "Adjuntar foto"}</span>
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="sr-only"
                    onChange={manejarFoto}
                  />
                </div>
              </div>

              <CampoDocumentoIdentidad
                idPrefijo="reg-doc"
                obligatorio={tipoPerfil === "SURFISTA"}
                tipo={tipoDocumento}
                numero={numeroDocumento}
                alCambiarTipo={setTipoDocumento}
                alCambiarNumero={setNumeroDocumento}
              />
              {erroresCampo.documento ? (
                <p role="alert" className="text-xs font-medium text-coral">
                  {erroresCampo.documento}
                </p>
              ) : null}

              {tipoPerfil === "JUEZ" ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Nombre completo (en MAYÚSCULAS){" "}
                      <span className="text-coral">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={juezNombre}
                      onChange={(e) =>
                        setJuezNombre(e.target.value.toUpperCase())
                      }
                      placeholder="CARLOS MENDOZA"
                      className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Cargo / Rol <span className="text-coral">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={juezCargo}
                      onChange={(e) =>
                        setJuezCargo(e.target.value.toUpperCase())
                      }
                      placeholder="HEAD JUDGE / JUEZ DE PANEL"
                      className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Especialidad
                    </label>
                    <input
                      type="text"
                      value={juezEspecialidad}
                      onChange={(e) =>
                        setJuezEspecialidad(e.target.value.toUpperCase())
                      }
                      placeholder="TABLA CORTA · BODYBOARD"
                      className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Certificación
                    </label>
                    <input
                      type="text"
                      value={juezCertificacion}
                      onChange={(e) =>
                        setJuezCertificacion(e.target.value.toUpperCase())
                      }
                      placeholder="ISA NIVEL 2"
                      className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      País
                    </label>
                    <input
                      type="text"
                      required
                      value={juezPais}
                      onChange={(e) =>
                        setJuezPais(e.target.value.toUpperCase())
                      }
                      className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Ciudad / Años experiencia
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={juezCiudad}
                        onChange={(e) =>
                          setJuezCiudad(e.target.value.toUpperCase())
                        }
                        placeholder="LA GUAIRA"
                        className="w-full rounded-lg border border-foam-dark px-3 py-2 text-sm uppercase text-ocean"
                      />
                      <input
                        type="number"
                        min={0}
                        max={80}
                        value={juezExperiencia}
                        onChange={(e) => setJuezExperiencia(e.target.value)}
                        placeholder="Años"
                        className="w-full rounded-lg border border-foam-dark px-3 py-2 font-mono text-sm text-ocean"
                      />
                    </div>
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="block text-xs font-bold text-ocean">
                      Biografía breve
                    </label>
                    <textarea
                      rows={2}
                      value={juezBio}
                      onChange={(e) => setJuezBio(e.target.value)}
                      className="w-full rounded-lg border border-foam-dark px-3.5 py-2 text-sm text-ocean"
                    />
                  </div>
                </div>
              ) : (
                /* Formulario específico de SURFISTA (MAYÚSCULAS) */
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Nombres (en MAYÚSCULAS){" "}
                      <span className="text-coral">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={surfNombre}
                      onChange={(e) =>
                        setSurfNombre(e.target.value.toUpperCase())
                      }
                      placeholder="VALENTINA"
                      className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Apellidos (en MAYÚSCULAS){" "}
                      <span className="text-coral">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={surfApellido}
                      onChange={(e) =>
                        setSurfApellido(e.target.value.toUpperCase())
                      }
                      placeholder="SUÁREZ"
                      className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Fecha de nacimiento <span className="text-coral">*</span>
                    </label>
                    <input
                      type="date"
                      required
                      value={surfNacimiento}
                      onChange={(e) => setSurfNacimiento(e.target.value)}
                      className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Categoría / División <span className="text-coral">*</span>
                    </label>
                    <select
                      value={surfGenero}
                      onChange={(e) =>
                        setSurfGenero(e.target.value as typeof surfGenero)
                      }
                      className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm text-ocean"
                    >
                      <option value="VARONES">VARONES</option>
                      <option value="DAMAS">DAMAS</option>
                      <option value="MIXTO">MIXTO / OPEN</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      País de procedencia <span className="text-coral">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={surfPaisProc}
                      onChange={(e) =>
                        setSurfPaisProc(e.target.value.toUpperCase())
                      }
                      placeholder="VENEZUELA"
                      className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Estado / Región de procedencia{" "}
                      <span className="text-coral">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={surfEstadoProc}
                      onChange={(e) =>
                        setSurfEstadoProc(e.target.value.toUpperCase())
                      }
                      placeholder="CARABOBO / LA GUAIRA / NUEVA ESPARTA"
                      className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Ciudad / Playa origen
                    </label>
                    <input
                      type="text"
                      value={surfCiudadProc}
                      onChange={(e) =>
                        setSurfCiudadProc(e.target.value.toUpperCase())
                      }
                      placeholder="PUERTO CABELLO"
                      className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-ocean">
                      Postura / Disciplina principal
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={surfPostura}
                        onChange={(e) =>
                          setSurfPostura(e.target.value as "REGULAR" | "GOOFY")
                        }
                        className="w-full rounded-lg border border-foam-dark px-2.5 py-2 text-xs font-bold text-ocean"
                      >
                        <option value="REGULAR">REGULAR</option>
                        <option value="GOOFY">GOOFY</option>
                      </select>
                      <input
                        type="text"
                        value={surfDisciplina}
                        onChange={(e) =>
                          setSurfDisciplina(e.target.value.toUpperCase())
                        }
                        placeholder="TABLA CORTA"
                        className="w-full rounded-lg border border-foam-dark px-2.5 py-2 text-xs uppercase text-ocean"
                      />
                    </div>
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="block text-xs font-bold text-ocean">
                      Categoría habitual (opcional)
                    </label>
                    <input
                      type="text"
                      value={surfCategoria}
                      onChange={(e) =>
                        setSurfCategoria(e.target.value.toUpperCase())
                      }
                      placeholder="OPEN TABLA CORTA / SUB-18"
                      className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm uppercase text-ocean"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="block text-xs font-bold text-ocean">
                      Biografía deportiva (opcional)
                    </label>
                    <textarea
                      rows={2}
                      value={surfBio}
                      onChange={(e) => setSurfBio(e.target.value)}
                      className="w-full rounded-lg border border-foam-dark px-3.5 py-2 text-sm text-ocean"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Credenciales de acceso comunes */}
          <div className="grid grid-cols-1 gap-4 border-t border-foam-dark pt-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label
                htmlFor="reg-email"
                className="block text-xs font-bold text-ocean"
              >
                Correo electrónico <span className="text-coral">*</span>
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="correo@ejemplo.com"
                className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm text-ocean"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="reg-tel"
                className="block text-xs font-bold text-ocean"
              >
                Teléfono de contacto
              </label>
              <input
                id="reg-tel"
                type="tel"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="+58 414 0000000"
                className="w-full rounded-lg border border-foam-dark px-3.5 py-2.5 text-sm text-ocean"
              />
            </div>

            <CampoContrasena
              label="Contraseña (mín. 8 caracteres, 1 mayúscula y 1 número)"
              name="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={enviando}
              error={erroresCampo.password}
            />

            <CampoContrasena
              label="Confirmar contraseña"
              name="confirmarPassword"
              autoComplete="new-password"
              required
              value={confirmarPassword}
              onChange={(e) => setConfirmarPassword(e.target.value)}
              disabled={enviando}
              error={erroresCampo.confirmarPassword}
            />
          </div>

          <button
            type="submit"
            disabled={
              enviando ||
              (tipoPerfil === "FEDERACION" && !consultaGratuitaActiva)
            }
            className="boton-tactil inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-ocean px-4 py-2.5 font-display text-sm font-bold text-white shadow-sm hover:bg-ocean-deep disabled:cursor-not-allowed disabled:opacity-55"
          >
            <UserPlus className="size-4" aria-hidden="true" />
            <span>
              {enviando
                ? "Creando cuenta..."
                : `Registrarme como ${perfilActual.titulo}`}
            </span>
          </button>
        </form>

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-foam-dark" />
          <span className="mx-3 shrink text-xs font-semibold tracking-wider text-slate-500 uppercase">
            o regístrate con Google como {perfilActual.titulo}
          </span>
          <div className="flex-grow border-t border-foam-dark" />
        </div>

        <BotonGoogleOAuth
          etiqueta={`Continuar con Google como ${perfilActual.titulo}`}
          action={googlePorTipo}
        />

        <p className="text-center text-xs text-slate-600">
          ¿Ya tienes una cuenta activa?{" "}
          <Link
            href="/login"
            className="font-bold text-ocean underline-offset-2 hover:underline"
          >
            Inicia sesión aquí
          </Link>
        </p>
      </div>
    </div>
  );
}
