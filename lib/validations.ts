import { z } from "zod";
import {
  aMayusculas,
  aMayusculasNullable,
  esNumeroDocumentoValido,
  esRifValido,
  normalizarDocumentoLibre,
  normalizarRif,
  TIPOS_DOCUMENTO,
} from "@/lib/surf/documentos";

function normalizarCadenaDecimal(valor: unknown): number | unknown {
  if (typeof valor === "number") return valor;
  if (typeof valor !== "string") return valor;
  const limpio = valor.trim().replace(/\s+/g, "");
  if (!limpio) return Number.NaN;
  const ultimaComa = limpio.lastIndexOf(",");
  const ultimoPunto = limpio.lastIndexOf(".");
  let normalizado = limpio;
  if (ultimaComa !== -1 && ultimoPunto !== -1) {
    normalizado =
      ultimaComa > ultimoPunto
        ? limpio.replace(/\./g, "").replace(",", ".")
        : limpio.replace(/,/g, "");
  } else if (ultimaComa !== -1) {
    const partes = limpio.split(",");
    normalizado =
      partes.length === 2 ? `${partes[0]}.${partes[1]}` : limpio.replace(/,/g, "");
  }
  const n = Number(normalizado);
  return Number.isFinite(n) ? n : valor;
}

function normalizarNumeroNullable(valor: unknown): number | null | undefined | unknown {
  if (valor === undefined) return undefined;
  if (valor === null) return null;
  if (typeof valor === "string" && valor.trim() === "") return null;
  return normalizarCadenaDecimal(valor);
}

function esFechaYmdValida(valor: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor.trim());
  if (!match) return false;
  const anio = Number(match[1]);
  const mes = Number(match[2]);
  const dia = Number(match[3]);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    fecha.getUTCFullYear() === anio &&
    fecha.getUTCMonth() === mes - 1 &&
    fecha.getUTCDate() === dia
  );
}

/**
 * Formatea errores de validación Zod en un mensaje legible en español
 * y un mapa de errores por campo.
 * @param error - Excepción ZodError capturada al validar.
 * @returns Resumen general y mapa de campos con su primer mensaje de error.
 */
export function formatearErroresZod(error: z.ZodError): {
  mensaje: string;
  campos: Record<string, string>;
} {
  const campos: Record<string, string> = {};
  for (const issue of error.issues) {
    const ruta = issue.path.length > 0 ? issue.path.join(".") : "_general";
    if (!campos[ruta]) {
      campos[ruta] = issue.message;
    }
  }
  const primerMensaje =
    error.issues[0]?.message ?? "Los datos enviados no cumplen las validaciones requeridas.";
  return {
    mensaje: primerMensaje,
    campos,
  };
}

/**
 * Esquema para inicio de sesión con email o nombre de usuario (incluye acceso "demo").
 */
export const ZodLoginSchema = z.object({
  identificador: z
    .string({ required_error: "Ingresa tu correo electrónico o usuario." })
    .trim()
    .min(2, "El identificador debe tener al menos 2 caracteres.")
    .max(120, "El identificador es demasiado largo."),
  password: z
    .string({ required_error: "Ingresa tu contraseña." })
    .min(1, "La contraseña es obligatoria.")
    .max(200, "La contraseña supera el límite permitido."),
});

/**
 * Esquema para registro gratuito de nuevas federaciones, clubes u organizadores.
 */
export const ZodRegistroSchema = z.object({
  nombre: z
    .string({ required_error: "Ingresa tu nombre completo." })
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(100, "El nombre no puede superar los 100 caracteres."),
  nombreOrganizacion: z
    .string({ required_error: "Ingresa el nombre de tu federación o club." })
    .trim()
    .min(2, "El nombre de la organización debe tener al menos 2 caracteres.")
    .max(120, "El nombre de la organización no puede superar los 120 caracteres."),
  tipoOrganizacion: z.enum(["FEDERACION", "CLUB", "ORGANIZADOR_INDEPENDIENTE"], {
    errorMap: () => ({
      message: "Selecciona un tipo de organización válido.",
    }),
  }),
  rif: z
    .string({ required_error: "Ingresa el RIF o identificación fiscal." })
    .trim()
    .min(6, "Ingresa un RIF válido (ej. J-12345678-9).")
    .max(30, "El RIF no puede superar 30 caracteres.")
    .refine(esRifValido, "Ingresa un formato de RIF válido (ej. J-12345678-9).")
    .transform((v) => normalizarRif(v) ?? v.toUpperCase()),
  pais: z
    .string({ required_error: "Indica el país de la organización." })
    .trim()
    .min(2, "El país debe tener al menos 2 caracteres.")
    .max(60, "El país no puede superar los 60 caracteres.")
    .default("VE"),
  email: z
    .string({ required_error: "Ingresa un correo electrónico." })
    .trim()
    .toLowerCase()
    .email("El correo electrónico no tiene un formato válido.")
    .max(150, "El correo electrónico es demasiado largo."),
  telefono: z
    .string()
    .trim()
    .max(30, "El teléfono no puede superar los 30 caracteres.")
    .optional()
    .or(z.literal("")),
  password: z
    .string({ required_error: "Define una contraseña segura." })
    .min(8, "La contraseña debe tener al menos 8 caracteres.")
    .max(120, "La contraseña es demasiado larga.")
    .regex(/[A-Z]/, "La contraseña debe incluir al menos una letra mayúscula.")
    .regex(/[0-9]/, "La contraseña debe incluir al menos un número."),
});

/**
 * Esquema para cambio obligatorio u ordinario de contraseña.
 * Exige al menos 10 caracteres, una mayúscula, un número y prohíbe la clave semilla.
 */
export const ZodCambiarPasswordSchema = z
  .object({
    actual: z
      .string({ required_error: "Ingresa tu contraseña actual." })
      .min(1, "La contraseña actual es obligatoria."),
    nueva: z
      .string({ required_error: "Ingresa la nueva contraseña." })
      .min(10, "La nueva contraseña debe tener al menos 10 caracteres.")
      .max(120, "La nueva contraseña no puede superar los 120 caracteres.")
      .regex(/[A-Z]/, "La nueva contraseña debe contener al menos una letra mayúscula.")
      .regex(/[0-9]/, "La nueva contraseña debe contener al menos un número."),
    confirmar: z
      .string({ required_error: "Confirma la nueva contraseña." })
      .min(1, "Debes confirmar la nueva contraseña."),
  })
  .refine((datos) => datos.nueva === datos.confirmar, {
    message: "Las contraseñas no coinciden.",
    path: ["confirmar"],
  })
  .refine((datos) => datos.nueva !== "01012023", {
    message: "No puedes utilizar la contraseña inicial semilla.",
    path: ["nueva"],
  })
  .refine((datos) => datos.nueva !== datos.actual, {
    message: "La nueva contraseña debe ser diferente a la actual.",
    path: ["nueva"],
  });

/**
 * Esquema para declarar un pago de suscripción (Pago Móvil VE o USDT ERC-20).
 */
export const ZodDeclaracionPagoSchema = z.object({
  planTemporada: z.enum(["ANUAL", "TRIANUAL"], {
    errorMap: () => ({
      message: "Selecciona una temporada válida (Anual o 3 Años).",
    }),
  }),
  metodoPago: z.enum(["PAGO_MOVIL", "USDT_ERC20"], {
    errorMap: () => ({
      message: "Selecciona un método de pago válido (Pago Móvil o USDT ERC-20).",
    }),
  }),
  referencia: z
    .string({ required_error: "Ingresa el número de referencia o hash de transacción." })
    .trim()
    .min(4, "La referencia o hash debe tener al menos 4 caracteres.")
    .max(140, "La referencia no puede superar los 140 caracteres."),
  bancoORedOrigen: z
    .string()
    .trim()
    .max(80, "El banco o red de origen no puede superar los 80 caracteres.")
    .optional()
    .nullable(),
  fechaPagoReportada: z
    .string({ required_error: "Indica la fecha en que realizaste el pago." })
    .trim()
    .refine(esFechaYmdValida, "Ingresa una fecha de pago válida (AAAA-MM-DD)."),
  notasUsuario: z
    .string()
    .trim()
    .max(500, "Las notas no pueden superar los 500 caracteres.")
    .optional()
    .nullable(),
  clienteId: z.string().trim().optional(),
});

/**
 * Esquema base de configuración global SaaS administrada por SUPER_ADMIN.
 */
export const ZodConfigGlobalBaseSchema = z.object({
  nombrePlataforma: z
    .string()
    .trim()
    .min(2, "El nombre de la plataforma debe tener al menos 2 caracteres.")
    .max(80, "El nombre de la plataforma no puede superar los 80 caracteres."),
  subtituloMarca: z
    .string()
    .trim()
    .min(2, "El subtítulo de marca debe tener al menos 2 caracteres.")
    .max(140, "El subtítulo de marca no puede superar los 140 caracteres."),
  precioAnualUsd: z.preprocess(
    normalizarCadenaDecimal,
    z
      .number({ invalid_type_error: "El precio anual debe ser numérico." })
      .positive("El precio anual en USD debe ser mayor a cero.")
      .max(1000000, "El precio anual excede el máximo permitido.")
      .transform((n) => Math.round(n * 100) / 100)
  ),
  mesesAnual: z.preprocess(
    normalizarCadenaDecimal,
    z
      .number({ invalid_type_error: "Los meses del plan anual deben ser enteros." })
      .int("Los meses del plan anual deben ser un número entero.")
      .min(1, "La duración del plan anual debe ser al menos 1 mes.")
      .max(60, "La duración del plan anual no puede superar 60 meses.")
  ),
  precio3AnosUsd: z.preprocess(
    normalizarCadenaDecimal,
    z
      .number({ invalid_type_error: "El precio de 3 años debe ser numérico." })
      .positive("El precio de 3 años en USD debe ser mayor a cero.")
      .max(1000000, "El precio multianual excede el máximo permitido.")
      .transform((n) => Math.round(n * 100) / 100)
  ),
  meses3Anos: z.preprocess(
    normalizarCadenaDecimal,
    z
      .number({ invalid_type_error: "Los meses del plan de 3 años deben ser enteros." })
      .int("Los meses del plan de 3 años deben ser un número entero.")
      .min(2, "La duración del plan multianual debe ser mayor a 1 mes.")
      .max(120, "La duración del plan multianual no puede superar 120 meses.")
  ),
  pagoMovilBanco: z
    .string()
    .trim()
    .min(4, "El código o nombre del banco Pago Móvil debe tener al menos 4 caracteres.")
    .max(50, "El banco Pago Móvil no puede superar los 50 caracteres."),
  pagoMovilCedulaRif: z
    .string()
    .trim()
    .min(5, "La cédula o RIF debe tener al menos 5 caracteres.")
    .max(30, "La cédula o RIF no puede superar los 30 caracteres."),
  pagoMovilTelefono: z
    .string()
    .trim()
    .min(7, "El teléfono de Pago Móvil debe tener al menos 7 dígitos.")
    .max(25, "El teléfono de Pago Móvil no puede superar los 25 caracteres."),
  pagoMovilTitular: z
    .string()
    .trim()
    .min(2, "El titular de Pago Móvil es obligatorio.")
    .max(100, "El titular no puede superar los 100 caracteres."),
  usdtRed: z
    .string()
    .trim()
    .min(3, "La red USDT es obligatoria.")
    .max(60, "La red USDT no puede superar los 60 caracteres."),
  usdtDireccion: z
    .string()
    .trim()
    .min(10, "La dirección USDT debe tener al menos 10 caracteres.")
    .max(120, "La dirección USDT no puede superar los 120 caracteres."),
  bcvModo: z.enum(["AUTO", "MANUAL"], {
    errorMap: () => ({
      message: "El modo de tasa BCV debe ser AUTO o MANUAL.",
    }),
  }),
  bcvTasaManual: z.preprocess(
    normalizarNumeroNullable,
    z
      .number({ invalid_type_error: "La tasa manual BCV debe ser un número." })
      .positive("La tasa manual BCV debe ser mayor a cero.")
      .transform((n) => Math.round(n * 10000) / 10000)
      .nullable()
      .optional()
  ),
  consultaGratuitaActiva: z.boolean().optional(),
  motivo: z
    .string()
    .trim()
    .max(300, "El motivo no puede superar los 300 caracteres.")
    .optional(),
});

/**
 * Esquema completo para actualizar configuración global SaaS con validación de modo manual BCV.
 */
export const ZodConfigGlobalSchema = ZodConfigGlobalBaseSchema.refine(
  (datos) =>
    datos.bcvModo !== "MANUAL" ||
    (typeof datos.bcvTasaManual === "number" && datos.bcvTasaManual > 0),
  {
    message: "Debes indicar una tasa BCV manual positiva cuando el modo es MANUAL.",
    path: ["bcvTasaManual"],
  }
);

/**
 * Esquema parcial para actualizaciones incrementales de configuración global.
 */
export const ZodConfigGlobalParcialSchema = ZodConfigGlobalBaseSchema.partial().refine(
  (datos) =>
    datos.bcvModo !== "MANUAL" ||
    (typeof datos.bcvTasaManual === "number" && datos.bcvTasaManual > 0),
  {
    message: "Debes indicar una tasa BCV manual positiva cuando el modo es MANUAL.",
    path: ["bcvTasaManual"],
  }
);

/**
 * Esquema para creación o edición de campeonatos de surf.
 */
export const ZodEventoSchema = z
  .object({
    nombre: z
      .string({ required_error: "El nombre del campeonato es obligatorio." })
      .trim()
      .min(3, "El nombre del evento debe tener al menos 3 caracteres.")
      .max(150, "El nombre del evento no puede superar los 150 caracteres."),
    slug: z
      .string()
      .trim()
      .max(160, "El slug no puede superar los 160 caracteres.")
      .optional(),
    descripcion: z
      .string()
      .trim()
      .max(2000, "La descripción no puede superar los 2000 caracteres.")
      .optional()
      .nullable(),
    estado: z
      .enum(["BORRADOR", "PROGRAMADO", "EN_CURSO", "FINALIZADO", "CANCELADO"], {
        errorMap: () => ({ message: "Estado de campeonato inválido." }),
      })
      .default("BORRADOR"),
    fechaInicio: z
      .string({ required_error: "La fecha de inicio es obligatoria." })
      .trim()
      .refine(esFechaYmdValida, "Ingresa una fecha de inicio válida (AAAA-MM-DD)."),
    fechaFin: z
      .string({ required_error: "La fecha de cierre es obligatoria." })
      .trim()
      .refine(esFechaYmdValida, "Ingresa una fecha de cierre válida (AAAA-MM-DD)."),
    playaId: z.string().trim().optional().nullable(),
    zonaHoraria: z.string().trim().min(3).max(60).default("America/Caracas"),
    publico: z.boolean().default(false),
    formato: z
      .enum(["ELIM_DIRECTA", "DOUBLE_ELIM", "ROUND_ROBIN"], {
        errorMap: () => ({ message: "Formato de competición inválido." }),
      })
      .default("ELIM_DIRECTA"),
    surfistasPorHeat: z.coerce
      .number()
      .int("La cantidad de surfistas por heat debe ser entera.")
      .min(2, "Cada heat debe tener al menos 2 surfistas.")
      .max(6, "Cada heat admite máximo 6 surfistas.")
      .default(4),
    avanzanPorHeat: z.coerce
      .number()
      .int("La cantidad de clasificados por heat debe ser entera.")
      .min(1, "Debe avanzar al menos 1 surfista por heat.")
      .max(3, "Pueden avanzar máximo 3 surfistas por heat.")
      .default(2),
    mejoresOlas: z.coerce
      .number()
      .int("Las mejores olas contabilizadas deben ser un número entero.")
      .min(1, "Debe contabilizarse al menos 1 ola.")
      .max(4, "Pueden contabilizarse máximo 4 olas.")
      .default(2),
    escalaMaxima: z.coerce
      .number()
      .min(1, "La escala máxima debe ser al menos 1.00.")
      .max(100, "La escala máxima no puede superar 100.")
      .default(10.0),
    duracionHeatMin: z.coerce
      .number()
      .int("La duración del heat debe expresarse en minutos enteros.")
      .min(5, "La duración mínima de un heat es 5 minutos.")
      .max(60, "La duración máxima de un heat es 60 minutos.")
      .default(20),
    iframeLiveUrl: z
      .string()
      .trim()
      .url("La URL de transmisión en vivo debe ser válida.")
      .optional()
      .nullable()
      .or(z.literal("")),
    flyerUrl: z
      .string()
      .trim()
      .url("La URL del flyer del evento debe ser válida.")
      .optional()
      .nullable()
      .or(z.literal("")),
    flyerKey: z.string().trim().max(300).optional().nullable(),
    transmisiones: z
      .array(
        z.object({
          id: z.string().trim().optional(),
          plataforma: z
            .enum(["YOUTUBE", "INSTAGRAM", "TIKTOK", "OTRA"])
            .default("YOUTUBE"),
          titulo: z
            .string()
            .trim()
            .max(120, "El título de la transmisión no puede superar 120 caracteres.")
            .optional()
            .nullable(),
          url: z
            .string()
            .trim()
            .url("Cada enlace de transmisión debe ser una URL HTTPS válida.")
            .refine(
              (u) => u.startsWith("https://"),
              "Los enlaces de transmisión deben iniciar con https://"
            ),
          activa: z.boolean().default(true),
        })
      )
      .max(12, "Se permiten máximo 12 enlaces de transmisión por evento.")
      .optional(),
  })
  .refine((datos) => datos.avanzanPorHeat < datos.surfistasPorHeat, {
    message:
      "La cantidad de surfistas que avanzan debe ser menor a los surfistas por heat.",
    path: ["avanzanPorHeat"],
  })
  .refine((datos) => datos.fechaFin >= datos.fechaInicio, {
    message: "La fecha de finalización no puede ser anterior a la fecha de inicio.",
    path: ["fechaFin"],
  });

/**
 * Esquema para registrar o editar un surfista con datos normalizados en MAYÚSCULAS
 * y documento (`V-`, `E-` o `PASAPORTE`).
 */
export const ZodSurfistaSchema = z.object({
  nombre: z
    .string({ required_error: "El nombre del surfista es obligatorio." })
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(80, "El nombre no puede superar los 80 caracteres.")
    .transform(aMayusculas),
  apellido: z
    .string({ required_error: "El apellido del surfista es obligatorio." })
    .trim()
    .min(2, "El apellido debe tener al menos 2 caracteres.")
    .max(80, "El apellido no puede superar los 80 caracteres.")
    .transform(aMayusculas),
  fechaNacimiento: z
    .string()
    .trim()
    .max(20, "Fecha de nacimiento inválida.")
    .refine(
      (v) => !v || esFechaYmdValida(v),
      "Ingresa la fecha de nacimiento válida (AAAA-MM-DD)."
    )
    .optional()
    .nullable(),
  genero: z.enum(["VARONES", "DAMAS", "MIXTO"], {
    errorMap: () => ({ message: "Selecciona un género deportivo válido." }),
  }),
  tipoDocumento: z.enum(TIPOS_DOCUMENTO).default("V"),
  documento: z
    .string()
    .trim()
    .max(40, "El documento no puede superar 40 caracteres.")
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  nacionalidad: z
    .string()
    .trim()
    .min(2, "Indica la nacionalidad.")
    .max(40)
    .default("VE")
    .transform(aMayusculas),
  procedenciaPais: z
    .string()
    .trim()
    .max(60)
    .default("VENEZUELA")
    .transform(aMayusculas),
  procedenciaEstado: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  procedenciaCiudad: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  postura: z.enum(["REGULAR", "GOOFY"]).default("REGULAR"),
  disciplinaPrincipal: z
    .string()
    .trim()
    .max(60)
    .default("TABLA CORTA")
    .transform(aMayusculas),
  categoriaHabitual: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  clubId: z.string().trim().optional().nullable(),
  fotoUrl: z
    .string()
    .trim()
    .url("La URL de la foto debe ser válida.")
    .optional()
    .nullable()
    .or(z.literal("")),
  fotoKey: z.string().trim().max(300).optional().nullable(),
  biografia: z.string().trim().max(1000).optional().nullable(),
  ranking: z.preprocess(
    normalizarNumeroNullable,
    z
      .number({ invalid_type_error: "El ranking debe ser numérico." })
      .int("El ranking debe ser un número entero.")
      .positive("El ranking debe ser mayor a cero.")
      .optional()
      .nullable()
  ),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("El correo del surfista no es válido.")
    .optional()
    .nullable()
    .or(z.literal("")),
  telefono: z.string().trim().max(30).optional().nullable(),
  publico: z.boolean().default(true),
  activo: z.boolean().default(true),
});

/**
 * Esquema para registrar o editar el puntaje de una ola por parte de un juez.
 */
export const ZodOlaSchema = z.object({
  heatSurfistaId: z
    .string({ required_error: "El participante del heat es obligatorio." })
    .trim()
    .min(1, "Identificador de surfista en heat inválido."),
  numero: z.coerce
    .number({ invalid_type_error: "El número de ola debe ser un entero." })
    .int("El número de ola debe ser entero.")
    .min(1, "El número de ola debe ser mayor o igual a 1.")
    .max(30, "Se admite un máximo de 30 olas por heat."),
  puntaje: z.coerce
    .number({ invalid_type_error: "El puntaje de la ola debe ser numérico." })
    .min(0, "El puntaje mínimo es 0.00.")
    .max(100, "El puntaje máximo permitido por ola es 100.00."),
  prioridad: z.boolean().default(false),
  interferencia: z.boolean().default(false),
  comentario: z
    .string()
    .trim()
    .max(300, "El comentario no puede superar los 300 caracteres.")
    .optional()
    .nullable(),
});

/**
 * Esquema administrativo para crear o editar usuarios desde SUPER_ADMIN o ADMIN_CLIENTE.
 */
export const ZodUsuarioAdminSchema = z.object({
  nombre: z
    .string({ required_error: "El nombre del usuario es obligatorio." })
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(100, "El nombre no puede superar los 100 caracteres."),
  email: z
    .string({ required_error: "El correo electrónico es obligatorio." })
    .trim()
    .toLowerCase()
    .email("Ingresa un correo electrónico válido.")
    .max(150),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "El nombre de usuario debe tener al menos 2 caracteres.")
    .max(50, "El nombre de usuario no puede superar los 50 caracteres.")
    .regex(
      /^[a-z0-9._-]+$/,
      "El nombre de usuario solo admite letras, números, puntos, guiones y guion bajo."
    )
    .optional()
    .nullable()
    .or(z.literal("")),
  rol: z.enum(
    ["SUPER_ADMIN", "ADMIN_CLIENTE", "ORGANIZADOR", "JUEZ", "SURFISTA", "LECTOR"],
    {
      errorMap: () => ({ message: "Rol de usuario no válido." }),
    }
  ),
  clienteId: z.string().trim().optional().nullable(),
  telefono: z.string().trim().max(30).optional().nullable(),
  password: z
    .string()
    .min(8, "La contraseña temporal debe tener al menos 8 caracteres.")
    .max(120)
    .optional()
    .or(z.literal("")),
  activo: z.boolean().default(true),
  passwordDebeCambiar: z.boolean().default(false),
  motivo: z.string().trim().max(300).optional(),
});

/**
 * Esquema administrativo para crear o editar organizaciones clientes desde SUPER_ADMIN.
 */
export const ZodClienteAdminSchema = z.object({
  nombre: z
    .string({ required_error: "El nombre del cliente es obligatorio." })
    .trim()
    .min(2, "El nombre del cliente debe tener al menos 2 caracteres.")
    .max(120, "El nombre del cliente no puede superar los 120 caracteres."),
  slug: z
    .string()
    .trim()
    .max(140)
    .optional(),
  tipo: z.enum(["FEDERACION", "CLUB", "ORGANIZADOR_INDEPENDIENTE"], {
    errorMap: () => ({ message: "Tipo de organización inválido." }),
  }),
  rif: z
    .string()
    .trim()
    .max(30, "El RIF no puede superar los 30 caracteres.")
    .optional()
    .nullable()
    .refine((v) => !v || esRifValido(v), "Formato de RIF inválido (ej. J-12345678-9).")
    .transform((v) => (v ? normalizarRif(v) : null)),
  pais: z.string().trim().min(2, "El país es obligatorio.").max(60).default("VE"),
  emailContacto: z
    .string({ required_error: "El correo de contacto es obligatorio." })
    .trim()
    .toLowerCase()
    .email("El correo de contacto no es válido."),
  telefonoContacto: z.string().trim().max(30).optional().nullable(),
  planId: z.string().trim().optional().nullable(),
  temporadaPlan: z
    .enum(["GRATUITO", "ANUAL", "TRIANUAL"], {
      errorMap: () => ({ message: "Temporada de plan inválida." }),
    })
    .default("GRATUITO"),
  estadoSuscripcion: z
    .enum(
      ["CONSULTA_GRATUITA", "PENDIENTE_PAGO", "ACTIVO", "VENCIDO", "SUSPENDIDO"],
      {
        errorMap: () => ({ message: "Estado de suscripción inválido." }),
      }
    )
    .default("CONSULTA_GRATUITA"),
  suscripcionInicioAt: z.string().trim().optional().nullable(),
  suscripcionFinAt: z.string().trim().optional().nullable(),
  activo: z.boolean().default(true),
  motivo: z.string().trim().max(300).optional(),
});

/**
 * Esquema para enlace individual de transmisión en vivo (YouTube, Instagram, TikTok).
 */
export const ZodTransmisionEventoSchema = z.object({
  plataforma: z
    .enum(["YOUTUBE", "INSTAGRAM", "TIKTOK", "OTRA"])
    .default("YOUTUBE"),
  titulo: z.string().trim().max(120).optional().nullable(),
  url: z
    .string({ required_error: "Ingresa la URL de transmisión." })
    .trim()
    .url("La URL de transmisión no es válida.")
    .refine(
      (u) => u.startsWith("https://"),
      "La transmisión en vivo debe usar protocolo HTTPS."
    ),
  activa: z.boolean().default(true),
});

/**
 * Esquema para edición o creación de ficha de juez por el propio jurado o SUPER_ADMIN.
 */
function refinarPerfilJuradoOpcional<
  T extends { documento?: string | null; tipoDocumento: "V" | "E" | "PASAPORTE" }
>(d: T, ctx: z.RefinementCtx): T {
  if (!d.documento || d.documento.trim().length === 0) {
    return {
      ...d,
      documento: null,
    };
  }
  const norm = normalizarDocumentoLibre(d.documento, d.tipoDocumento);
  if (
    !norm.documento ||
    !esNumeroDocumentoValido(norm.tipoDocumento, norm.documento)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["documento"],
      message:
        norm.tipoDocumento === "PASAPORTE"
          ? "Ingresa un número de pasaporte válido (4 a 24 caracteres alfanuméricos)."
          : "Ingresa un número de cédula válido (5 a 12 dígitos).",
    });
    return z.NEVER;
  }
  return {
    ...d,
    tipoDocumento: norm.tipoDocumento,
    documento: norm.documento,
  };
}

const ZodPerfilJuradoBaseSchema = z.object({
  nombreCompleto: z
    .string({ required_error: "El nombre completo del juez es obligatorio." })
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(120, "El nombre no puede superar 120 caracteres.")
    .transform(aMayusculas),
  tipoDocumento: z.enum(TIPOS_DOCUMENTO).default("V"),
  documento: z
    .string()
    .trim()
    .max(40, "El documento no puede superar 40 caracteres.")
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  cargo: z
    .string({ required_error: "Indica tu cargo o función como jurado." })
    .trim()
    .min(2, "El cargo debe tener al menos 2 caracteres.")
    .max(120, "El cargo no puede superar 120 caracteres.")
    .transform(aMayusculas),
  especialidad: z
    .string()
    .trim()
    .max(160, "La especialidad no puede superar 160 caracteres.")
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  certificacion: z
    .string()
    .trim()
    .max(160, "La certificación no puede superar 160 caracteres.")
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  experienciaAnos: z.preprocess(
    normalizarNumeroNullable,
    z
      .number({ invalid_type_error: "Los años de experiencia deben ser un número." })
      .int("Los años de experiencia deben ser enteros.")
      .min(0, "Los años de experiencia no pueden ser negativos.")
      .max(80, "Valor de experiencia inválido.")
      .nullable()
      .optional()
  ),
  pais: z
    .string()
    .trim()
    .min(2, "Indica el país.")
    .max(60)
    .default("VE")
    .transform(aMayusculas),
  ciudad: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  biografia: z.string().trim().max(1000).optional().nullable(),
  telefono: z.string().trim().max(30).optional().nullable(),
  fotoUrl: z
    .string()
    .trim()
    .url("La URL de la fotografía debe ser válida.")
    .optional()
    .nullable()
    .or(z.literal("")),
  fotoKey: z.string().trim().max(300).optional().nullable(),
  publico: z.boolean().default(true),
  disponible: z.boolean().default(true),
});

/**
 * Esquema para edición o creación de ficha de juez por el propio jurado o SUPER_ADMIN.
 */
export const ZodPerfilJuradoSchema = ZodPerfilJuradoBaseSchema.transform(
  refinarPerfilJuradoOpcional
);

/**
 * Esquema para auto-registro de un nuevo juez con credenciales en /jurado/[evento].
 */
export const ZodRegistroJuradoSchema = ZodPerfilJuradoBaseSchema.extend({
  email: z
    .string({ required_error: "El correo electrónico es obligatorio." })
    .trim()
    .toLowerCase()
    .email("Ingresa un correo electrónico válido.")
    .max(150),
  password: z
    .string({ required_error: "Define una contraseña segura." })
    .min(8, "La contraseña debe tener al menos 8 caracteres.")
    .max(120, "La contraseña es demasiado larga.")
    .regex(/[A-Z]/, "La contraseña debe incluir al menos una letra mayúscula.")
    .regex(/[0-9]/, "La contraseña debe incluir al menos un número."),
  eventoId: z.string().trim().optional().nullable(),
}).transform(refinarPerfilJuradoOpcional);

/**
 * Esquema para administración de jurados desde SUPER_ADMIN.
 */
export const ZodJuradoAdminSchema = ZodPerfilJuradoBaseSchema.extend({
  email: z
    .string({ required_error: "El correo electrónico es obligatorio." })
    .trim()
    .toLowerCase()
    .email("Ingresa un correo electrónico válido.")
    .max(150),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres.")
    .max(120)
    .optional()
    .or(z.literal("")),
  activo: z.boolean().default(true),
  motivo: z.string().trim().max(300).optional(),
}).transform(refinarPerfilJuradoOpcional);

/**
 * Esquema para asignar o actualizar el rol de un jurado dentro de un campeonato.
 */
export const ZodAsignacionJuradoSchema = z.object({
  usuarioId: z.string().trim().min(1, "Selecciona un jurado válido."),
  rolEnEvento: z
    .enum(["HEAD_JUDGE", "JUEZ_PANEL", "JUEZ_PRIORIDAD", "JUEZ"])
    .default("JUEZ_PANEL"),
});

function refinarPerfilSurfista<T extends { documento: string; tipoDocumento: "V" | "E" | "PASAPORTE" }>(
  d: T,
  ctx: z.RefinementCtx
): T {
  const norm = normalizarDocumentoLibre(d.documento, d.tipoDocumento);
  if (!norm.documento || !esNumeroDocumentoValido(norm.tipoDocumento, norm.documento)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["documento"],
      message:
        norm.tipoDocumento === "PASAPORTE"
          ? "Ingresa un número de pasaporte válido (4 a 24 caracteres alfanuméricos)."
          : "Ingresa un número de cédula válido (5 a 12 dígitos).",
    });
    return z.NEVER;
  }
  return {
    ...d,
    tipoDocumento: norm.tipoDocumento,
    documento: norm.documento,
  };
}

const ZodPerfilSurfistaBaseSchema = z.object({
  nombre: z
    .string({ required_error: "El nombre del surfista es obligatorio." })
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(80)
    .transform(aMayusculas),
  apellido: z
    .string({ required_error: "El apellido del surfista es obligatorio." })
    .trim()
    .min(2, "El apellido debe tener al menos 2 caracteres.")
    .max(80)
    .transform(aMayusculas),
  fechaNacimiento: z
    .string({ required_error: "La fecha de nacimiento es obligatoria." })
    .trim()
    .refine(esFechaYmdValida, "Indica la fecha de nacimiento (AAAA-MM-DD)."),
  genero: z.enum(["VARONES", "DAMAS", "MIXTO"]),
  tipoDocumento: z.enum(TIPOS_DOCUMENTO).default("V"),
  documento: z
    .string({ required_error: "El número de cédula o pasaporte es obligatorio." })
    .trim()
    .min(4, "Ingresa un número de documento válido.")
    .max(40),
  nacionalidad: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .default("VE")
    .transform(aMayusculas),
  procedenciaPais: z
    .string()
    .trim()
    .min(2, "Indica el país de procedencia.")
    .max(60)
    .default("VENEZUELA")
    .transform(aMayusculas),
  procedenciaEstado: z
    .string()
    .trim()
    .min(2, "Indica el estado o región de procedencia.")
    .max(80)
    .transform(aMayusculas),
  procedenciaCiudad: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  postura: z.enum(["REGULAR", "GOOFY"]).default("REGULAR"),
  disciplinaPrincipal: z
    .string()
    .trim()
    .min(2)
    .max(60)
    .default("TABLA CORTA")
    .transform(aMayusculas),
  categoriaHabitual: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  telefono: z.string().trim().max(30).optional().nullable(),
  biografia: z.string().trim().max(1000).optional().nullable(),
  fotoUrl: z
    .string()
    .trim()
    .url("La URL de la foto debe ser válida.")
    .optional()
    .nullable()
    .or(z.literal("")),
  fotoKey: z.string().trim().max(300).optional().nullable(),
  publico: z.boolean().default(true),
});

/**
 * Esquema para edición de ficha propia de Surfista (siempre en MAYÚSCULAS).
 */
export const ZodPerfilSurfistaSchema = ZodPerfilSurfistaBaseSchema.transform(
  refinarPerfilSurfista
);

/**
 * Esquema para registrar cuenta pública con rol SURFISTA desde `/registro`.
 */
export const ZodRegistroSurfistaSchema = ZodPerfilSurfistaBaseSchema.extend({
  email: z
    .string({ required_error: "El correo electrónico es obligatorio." })
    .trim()
    .toLowerCase()
    .email("Ingresa un correo electrónico válido.")
    .max(150),
  password: z
    .string({ required_error: "Define una contraseña segura." })
    .min(8, "La contraseña debe tener al menos 8 caracteres.")
    .max(120)
    .regex(/[A-Z]/, "Debe incluir al menos una letra mayúscula.")
    .regex(/[0-9]/, "Debe incluir al menos un número."),
}).transform(refinarPerfilSurfista);

/**
 * Esquema para agregar una participación en campeonato del surfista
 * (alimenta automáticamente `catalogo_campeonatos` en MAYÚSCULAS).
 */
export const ZodParticipacionCampeonatoSchema = z.object({
  nombreCampeonato: z
    .string({ required_error: "El nombre del campeonato es obligatorio." })
    .trim()
    .min(3, "El nombre del campeonato debe tener al menos 3 caracteres.")
    .max(160, "El nombre no puede superar 160 caracteres.")
    .transform(aMayusculas),
  anio: z.preprocess(
    normalizarNumeroNullable,
    z
      .number({ invalid_type_error: "El año debe ser numérico." })
      .int("El año debe ser entero.")
      .min(1960, "Año inválido.")
      .max(2100, "Año inválido.")
      .optional()
      .nullable()
  ),
  lugar: z
    .string()
    .trim()
    .max(120)
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  categoria: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  disciplina: z
    .string()
    .trim()
    .max(60)
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  resultado: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
});

/**
 * Esquema para que un Surfista solicite escalar también al rol de Juez Oficial (aprobación exclusiva de SUPER_ADMIN).
 */
export const ZodSolicitudJuezSchema = z.object({
  cargoSolicitado: z
    .string({ required_error: "Indica el cargo o función a desempeñar como juez." })
    .trim()
    .min(2, "El cargo debe tener al menos 2 caracteres.")
    .max(120)
    .transform(aMayusculas),
  especialidad: z
    .string()
    .trim()
    .max(160)
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  certificacion: z
    .string()
    .trim()
    .max(160)
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  experienciaAnos: z.preprocess(
    normalizarNumeroNullable,
    z
      .number({ invalid_type_error: "Los años de experiencia deben ser un número." })
      .int("Debe ser un número entero.")
      .min(0, "No puede ser negativo.")
      .max(80, "Valor inválido.")
      .optional()
      .nullable()
  ),
  ciudad: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((v) => aMayusculasNullable(v)),
  motivo: z
    .string({ required_error: "Explica tu experiencia o respaldo para actuar como juez." })
    .trim()
    .min(10, "Describe brevemente tu experiencia (mínimo 10 caracteres).")
    .max(800),
});

/**
 * Esquema para completar el alta de organización (Federación / Club / Independiente) desde Google OAuth.
 */
export const ZodCompletarGoogleOrganizacionSchema = z.object({
  nombreResponsable: z
    .string({ required_error: "Ingresa tu nombre completo." })
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(100),
  nombreOrganizacion: z
    .string({ required_error: "Ingresa el nombre de tu organización." })
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres.")
    .max(120),
  tipoOrganizacion: z.enum(["FEDERACION", "CLUB", "ORGANIZADOR_INDEPENDIENTE"]),
  rif: z
    .string({ required_error: "Ingresa el RIF o identificación fiscal." })
    .trim()
    .min(6, "Ingresa un RIF válido (ej. J-12345678-9).")
    .max(30)
    .refine(esRifValido, "Ingresa un formato de RIF válido (ej. J-12345678-9).")
    .transform((v) => normalizarRif(v) ?? v.toUpperCase()),
  pais: z.string().trim().min(2).max(60).default("VE").transform(aMayusculas),
  telefono: z.string().trim().max(30).optional().nullable(),
});

export type LoginInput = z.infer<typeof ZodLoginSchema>;
export type RegistroInput = z.input<typeof ZodRegistroSchema>;
export type CambiarPasswordInput = z.infer<typeof ZodCambiarPasswordSchema>;
export type DeclaracionPagoInput = z.infer<typeof ZodDeclaracionPagoSchema>;
export type ConfigGlobalInput = z.infer<typeof ZodConfigGlobalSchema>;
export type ConfigGlobalParcialInput = z.infer<typeof ZodConfigGlobalParcialSchema>;
export type EventoInput = z.infer<typeof ZodEventoSchema>;
export type SurfistaInput = z.input<typeof ZodSurfistaSchema>;
export type OlaInput = z.infer<typeof ZodOlaSchema>;
export type UsuarioAdminInput = z.infer<typeof ZodUsuarioAdminSchema>;
export type ClienteAdminInput = z.input<typeof ZodClienteAdminSchema>;
export type PerfilJuradoInput = z.infer<typeof ZodPerfilJuradoSchema>;
export type RegistroJuradoInput = z.infer<typeof ZodRegistroJuradoSchema>;
export type JuradoAdminInput = z.infer<typeof ZodJuradoAdminSchema>;
export type PerfilSurfistaInput = z.infer<typeof ZodPerfilSurfistaSchema>;
export type ParticipacionCampeonatoInput = z.infer<
  typeof ZodParticipacionCampeonatoSchema
>;
export type SolicitudJuezInput = z.input<typeof ZodSolicitudJuezSchema>;
export type CompletarGoogleOrganizacionInput = z.input<
  typeof ZodCompletarGoogleOrganizacionSchema
>;
