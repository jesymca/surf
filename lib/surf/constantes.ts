/**
 * Constantes y utilidades puras de surf, seguras para componentes de cliente
 * (no importan base de datos ni módulos de servidor).
 */

/** Colores oficiales de lycra disponibles en competición. */
export const COLORES_LYCRA = [
  "ROJO",
  "AZUL",
  "VERDE",
  "AMARILLO",
  "BLANCO",
  "NEGRO",
] as const;

export type ColorLycra = (typeof COLORES_LYCRA)[number];

/**
 * Devuelve el nombre legible de una ronda del cuadro de progresión.
 * @param ronda - Número de ronda (1 = primera).
 * @param totalRondas - Cantidad total de rondas del cuadro eliminatorio.
 * @returns Nombre legible de la ronda en español.
 */
export function nombreRondaSurf(ronda: number, totalRondas: number): string {
  if (ronda >= totalRondas) return "Final";
  if (ronda === totalRondas - 1) return "Semifinal";
  if (ronda === totalRondas - 2) return "Cuartos de Final";
  if (ronda === totalRondas - 3) return "Octavos de Final";
  return `Ronda ${ronda}`;
}

/** Rutas reservadas del portal que no pueden usarse como slug público de campeonato. */
export const SLUGS_EVENTO_RESERVADOS = new Set([
  "api",
  "panel",
  "login",
  "registro",
  "jurado",
  "jurados",
  "eventos",
  "evento",
  "planes",
  "buscar",
  "clubes",
  "surfistas",
  "cambiar-password",
  "recuperar-password",
  "reset-password",
  "favicon.ico",
  "robots.txt",
  "sitemap.xml",
]);

/**
 * Normaliza un slug de campeonato asegurando que no colisione con rutas del sistema.
 */
export function sanitizarSlugEventoBase(slugLimpio: string): string {
  const base = slugLimpio.trim().toLowerCase() || "campeonato";
  return SLUGS_EVENTO_RESERVADOS.has(base) ? `${base}-surf` : base;
}
