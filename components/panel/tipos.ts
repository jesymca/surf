import type { RolUsuario } from "@/types/next-auth";

/** Datos serializables de configuración global SaaS compartidos con el panel cliente. */
export interface ConfiguracionPanelDTO {
  id: string;
  nombrePlataforma: string;
  subtituloMarca: string;
  precioAnualUsd: number;
  mesesAnual: number;
  precio3AnosUsd: number;
  meses3Anos: number;
  pagoMovilBanco: string;
  pagoMovilCedulaRif: string;
  pagoMovilTelefono: string;
  pagoMovilTitular: string;
  usdtRed: string;
  usdtDireccion: string;
  bcvModo: "AUTO" | "MANUAL";
  bcvTasaManual: number | null;
  bcvUltimaTasa: number | null;
  bcvUltimaActualizacion: string | null;
  consultaGratuitaActiva: boolean;
  updatedAt: string;
}

/** Datos serializables del usuario autenticado para el shell del panel. */
export interface UsuarioPanelDTO {
  id: string;
  nombre: string;
  email: string;
  rol: RolUsuario;
  clienteId: string | null;
  esDemo: boolean;
  avatarUrl?: string | null;
}

/** Datos serializables de la organización cliente asociada al usuario. */
export interface ClientePanelDTO {
  id: string;
  nombre: string;
  slug: string;
  tipo: "FEDERACION" | "CLUB" | "ORGANIZADOR_INDEPENDIENTE";
  pais: string;
  emailContacto: string;
  telefonoContacto: string | null;
  temporadaPlan: "GRATUITO" | "ANUAL" | "TRIANUAL";
  estadoSuscripcion:
    | "CONSULTA_GRATUITA"
    | "PENDIENTE_PAGO"
    | "ACTIVO"
    | "VENCIDO"
    | "SUSPENDIDO";
  esDemo: boolean;
  suscripcionInicioAt: string | null;
  suscripcionFinAt: string | null;
  activo: boolean;
}

/** Resultado normalizado de tasa BCV recibido del servidor o de `/api/tasa-bcv`. */
export interface TasaBcvDTO {
  tasa: number;
  fuente: string;
  modo: "AUTO" | "MANUAL";
  fechaActualizacion: string;
}

/** Resumen dinámico de tarifas por temporada y ahorro calculado en cliente. */
export interface ResumenPreciosPanel {
  precioAnualUsd: number;
  mesesAnual: number;
  precio3AnosUsd: number;
  meses3Anos: number;
  mensualAnual: number;
  mensual3Anos: number;
  costoSinDescuento3Anos: number;
  ahorroUsd: number;
  porcentajeAhorro: number;
}

/**
 * Calcula en tiempo real los equivalentes mensuales, costo base y porcentaje de ahorro
 * de la temporada de 3 años respecto a la temporada anual.
 */
export function calcularResumenPreciosPanel(params: {
  precioAnualUsd: number;
  mesesAnual: number;
  precio3AnosUsd: number;
  meses3Anos: number;
}): ResumenPreciosPanel {
  const precioAnualUsd = Math.max(0, Number(params.precioAnualUsd) || 0);
  const mesesAnual = Math.max(1, Number(params.mesesAnual) || 12);
  const precio3AnosUsd = Math.max(0, Number(params.precio3AnosUsd) || 0);
  const meses3Anos = Math.max(1, Number(params.meses3Anos) || 36);

  const mensualAnual = Math.round((precioAnualUsd / mesesAnual) * 100) / 100;
  const mensual3Anos = Math.round((precio3AnosUsd / meses3Anos) * 100) / 100;
  const costoSinDescuento3Anos =
    Math.round(precioAnualUsd * (meses3Anos / mesesAnual) * 100) / 100;
  const ahorroUsd = Math.max(
    0,
    Math.round((costoSinDescuento3Anos - precio3AnosUsd) * 100) / 100
  );
  const porcentajeAhorro =
    costoSinDescuento3Anos > 0
      ? Math.max(0, Math.round((ahorroUsd / costoSinDescuento3Anos) * 1000) / 10)
      : 0;

  return {
    precioAnualUsd,
    mesesAnual,
    precio3AnosUsd,
    meses3Anos,
    mensualAnual,
    mensual3Anos,
    costoSinDescuento3Anos,
    ahorroUsd,
    porcentajeAhorro,
  };
}

/** Etiquetas legibles por rol de usuario en español. */
export const ETIQUETAS_ROL: Record<RolUsuario, string> = {
  SUPER_ADMIN: "Super Administrador",
  ADMIN_CLIENTE: "Administrador Federación",
  ORGANIZADOR: "Organizador Deportivo",
  JUEZ: "Juez Oficial",
  SURFISTA: "Surfista",
  LECTOR: "Lector (Consulta)",
  DEMO: "Demo (Solo Lectura)",
};

/** Etiquetas oficiales por disciplina de surf. */
export const ETIQUETAS_DISCIPLINA: Record<string, string> = {
  TC: "Tabla Corta (TC)",
  BB: "Bodyboard (BB)",
  SUP: "Stand Up Paddle (SUP)",
  LONG: "Longboard (LONG)",
};

/** Estilos visuales oficiales de cada color de lycra en competición. */
export const ESTILOS_LYCRA: Record<
  string,
  { etiqueta: string; hex: string; claseFondo: string; claseTexto: string }
> = {
  ROJO: {
    etiqueta: "Rojo",
    hex: "#dc2626",
    claseFondo: "bg-[#dc2626] border-[#b91c1c]",
    claseTexto: "text-white",
  },
  AZUL: {
    etiqueta: "Azul",
    hex: "#2563eb",
    claseFondo: "bg-[#2563eb] border-[#1d4ed8]",
    claseTexto: "text-white",
  },
  VERDE: {
    etiqueta: "Verde",
    hex: "#16a34a",
    claseFondo: "bg-[#16a34a] border-[#15803d]",
    claseTexto: "text-white",
  },
  AMARILLO: {
    etiqueta: "Amarillo",
    hex: "#eab308",
    claseFondo: "bg-[#eab308] border-[#ca8a04]",
    claseTexto: "text-ocean-deep",
  },
  BLANCO: {
    etiqueta: "Blanco",
    hex: "#f8fafc",
    claseFondo: "bg-[#f8fafc] border-slate-400",
    claseTexto: "text-ocean",
  },
  NEGRO: {
    etiqueta: "Negro",
    hex: "#0f172a",
    claseFondo: "bg-[#0f172a] border-slate-800",
    claseTexto: "text-white",
  },
};

const FECHA_YMD_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

function extraerPartesCaracas(fecha: Date): {
  year: string;
  month: string;
  day: string;
} {
  const partes = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "America/Caracas",
  }).formatToParts(fecha);
  const obtener = (tipo: Intl.DateTimeFormatPartTypes) =>
    partes.find((p) => p.type === tipo)?.value ?? "";
  return {
    year: obtener("year"),
    month: obtener("month"),
    day: obtener("day"),
  };
}

/**
 * Retorna la fecha calendario actual en Venezuela (YYYY-MM-DD) sin desfase UTC.
 */
export function obtenerFechaHoyCaracas(): string {
  const { year, month, day } = extraerPartesCaracas(new Date());
  return `${year}-${month}-${day}`;
}

/**
 * Convierte una fecha ISO o YYYY-MM-DD a valor seguro para `<input type="date">` en America/Caracas.
 */
export function aFechaInputCaracas(
  fechaIso: string | null | undefined
): string {
  if (!fechaIso) return "";
  const limpio = fechaIso.trim();
  if (FECHA_YMD_REGEX.test(limpio)) return limpio;
  const fecha = new Date(limpio);
  if (Number.isNaN(fecha.getTime())) return "";
  const { year, month, day } = extraerPartesCaracas(fecha);
  return `${year}-${month}-${day}`;
}

/**
 * Convierte una fecha calendario YYYY-MM-DD al inicio o fin del día en Venezuela (UTC-4) en formato ISO.
 */
export function fechaYmdAIsoCaracas(
  fechaYmd: string | null | undefined,
  finDeDia = false
): string | null {
  if (!fechaYmd) return null;
  const limpio = fechaYmd.trim();
  if (!FECHA_YMD_REGEX.test(limpio)) return null;
  const hora = finDeDia ? "23:59:59-04:00" : "00:00:00-04:00";
  const fecha = new Date(`${limpio}T${hora}`);
  return Number.isNaN(fecha.getTime()) ? null : fecha.toISOString();
}

/**
 * Parsea un monto ingresado por el usuario aceptando punto o coma decimal.
 */
export function parsearMontoDecimal(
  valor: string | number | null | undefined
): number {
  if (typeof valor === "number") {
    return Number.isFinite(valor) ? valor : Number.NaN;
  }
  if (typeof valor !== "string") return Number.NaN;
  const limpio = valor.trim().replace(/\s+/g, "");
  if (!limpio) return Number.NaN;

  const ultimaComa = limpio.lastIndexOf(",");
  const ultimoPunto = limpio.lastIndexOf(".");
  let normalizado = limpio;

  if (ultimaComa !== -1 && ultimoPunto !== -1) {
    // El separador ubicado más a la derecha actúa como decimal; el otro como miles
    normalizado =
      ultimaComa > ultimoPunto
        ? limpio.replace(/\./g, "").replace(",", ".")
        : limpio.replace(/,/g, "");
  } else if (ultimaComa !== -1) {
    const partes = limpio.split(",");
    normalizado =
      partes.length === 2 ? `${partes[0]}.${partes[1]}` : limpio.replace(/,/g, "");
  } else if (ultimoPunto !== -1) {
    const partes = limpio.split(".");
    if (partes.length > 2) {
      const dec = partes.pop();
      normalizado = `${partes.join("")}.${dec ?? ""}`;
    }
  }

  if (!/^-?\d+(\.\d+)?$/.test(normalizado)) return Number.NaN;
  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : Number.NaN;
}

/**
 * Formatea una fecha ISO o YYYY-MM-DD en formato legible es-VE (dd/mm/yyyy).
 */
export function formatearFechaCorta(fechaIso: string | null | undefined): string {
  if (!fechaIso) return "—";
  const limpio = fechaIso.trim();
  const soloFecha = FECHA_YMD_REGEX.exec(limpio);
  if (soloFecha) {
    return `${soloFecha[3]}/${soloFecha[2]}/${soloFecha[1]}`;
  }
  const fecha = new Date(limpio);
  if (Number.isNaN(fecha.getTime())) return fechaIso;
  const { year, month, day } = extraerPartesCaracas(fecha);
  return `${day}/${month}/${year}`;
}

/**
 * Formatea una fecha y hora ISO en formato legible es-VE.
 */
export function formatearFechaHora(fechaIso: string | null | undefined): string {
  if (!fechaIso) return "—";
  const limpio = fechaIso.trim();
  if (FECHA_YMD_REGEX.test(limpio)) {
    return formatearFechaCorta(limpio);
  }
  const fecha = new Date(limpio);
  if (Number.isNaN(fecha.getTime())) return fechaIso;
  return new Intl.DateTimeFormat("es-VE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "America/Caracas",
  }).format(fecha);
}
