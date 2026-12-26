import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Combina clases de Tailwind CSS evitando colisiones de utilidades.
 * @param inputs - Clases condicionales o cadenas de texto CSS.
 * @returns Cadena final combinada.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formatea un monto numérico en dólares estadounidenses.
 * @param monto - Valor en USD.
 * @returns Cadena formateada como moneda USD.
 */
export function formatearUsd(monto: number): string {
  return new Intl.NumberFormat("es-VE", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(monto);
}

/**
 * Formatea un monto numérico en Bolívares (VES) según formato venezolano.
 * @param monto - Valor en Bolívares.
 * @returns Cadena formateada en Bs.
 */
export function formatearBs(monto: number): string {
  return `Bs. ${new Intl.NumberFormat("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(monto)}`;
}

/**
 * Genera un slug URL-safe en minúsculas sin acentos ni caracteres especiales.
 * @param texto - Texto origen.
 * @returns Slug normalizado.
 */
export function generarSlug(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

/**
 * Calcula la edad actual a partir de una fecha de nacimiento ISO.
 * @param fechaNacimiento - Fecha YYYY-MM-DD.
 * @returns Edad en años o null si no es válida.
 */
export function calcularEdad(fechaNacimiento: string | null | undefined): number | null {
  if (!fechaNacimiento) return null;
  const nacimiento = new Date(fechaNacimiento);
  if (Number.isNaN(nacimiento.getTime())) return null;
  const hoy = new Date();
  let edad = hoy.getFullYear() - nacimiento.getFullYear();
  const diffMes = hoy.getMonth() - nacimiento.getMonth();
  if (diffMes < 0 || (diffMes === 0 && hoy.getDate() < nacimiento.getDate())) {
    edad -= 1;
  }
  return edad;
}

/**
 * Determina si la suscripción de una organización está activa y vigente respecto al instante actual.
 * @param estadoSuscripcion - Estado comercial del cliente.
 * @param suscripcionFinAt - Fecha límite ISO opcional.
 * @returns Verdadero si la licencia se encuentra activa y no vencida.
 */
export function esSuscripcionVigente(
  estadoSuscripcion: string,
  suscripcionFinAt?: string | null
): boolean {
  if (estadoSuscripcion !== "ACTIVO") {
    return false;
  }
  if (!suscripcionFinAt) {
    return true;
  }
  return new Date(suscripcionFinAt).getTime() > Date.now();
}
