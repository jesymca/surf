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
  const ahorroUsd =
    Math.round((costoSinDescuento3Anos - precio3AnosUsd) * 100) / 100;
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
  JUEZ: "Juez de Playa",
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

/**
 * Formatea una fecha ISO en formato legible es-VE (dd/mm/yyyy).
 */
export function formatearFechaCorta(fechaIso: string | null | undefined): string {
  if (!fechaIso) return "—";
  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) return fechaIso;
  return new Intl.DateTimeFormat("es-VE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "America/Caracas",
  }).format(fecha);
}

/**
 * Formatea una fecha y hora ISO en formato legible es-VE.
 */
export function formatearFechaHora(fechaIso: string | null | undefined): string {
  if (!fechaIso) return "—";
  const fecha = new Date(fechaIso);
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
