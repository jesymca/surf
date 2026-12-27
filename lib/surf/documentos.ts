/**
 * Utilidades compartidas para normalización de texto en MAYÚSCULAS
 * y manejo uniforme de documentos de identidad (`V-`, `E-` y `PASAPORTE`)
 * tanto para jurados como para surfistas.
 */

export const TIPOS_DOCUMENTO = ["V", "E", "PASAPORTE"] as const;

export type TipoDocumentoIdentidad = (typeof TIPOS_DOCUMENTO)[number];

export const ETIQUETAS_TIPO_DOCUMENTO: Record<TipoDocumentoIdentidad, string> = {
  V: "Cédula V- (Venezolano)",
  E: "Cédula E- (Extranjero residente)",
  PASAPORTE: "Pasaporte (Extranjero sin cédula)",
};

/** Convierte una cadena a MAYÚSCULAS limpiando espacios extremos. */
export function aMayusculas(texto: string): string {
  return texto.trim().toLocaleUpperCase("es-VE");
}

/** Convierte una cadena opcional a MAYÚSCULAS o devuelve `null` si queda vacía. */
export function aMayusculasNullable(
  texto: string | null | undefined
): string | null {
  if (!texto) return null;
  const limpio = aMayusculas(texto);
  return limpio.length > 0 ? limpio : null;
}

/**
 * Extrae el tipo de documento (`V`, `E` o `PASAPORTE`) y su parte numérica/alfanumérica
 * a partir de una cadena guardada en base de datos.
 */
export function descomponerDocumento(raw: string | null | undefined): {
  tipo: TipoDocumentoIdentidad;
  numero: string;
} {
  const limpio = aMayusculas(raw ?? "");
  if (!limpio) {
    return { tipo: "V", numero: "" };
  }
  if (limpio.startsWith("E-")) {
    return { tipo: "E", numero: limpio.slice(2).trim() };
  }
  if (limpio.startsWith("V-")) {
    return { tipo: "V", numero: limpio.slice(2).trim() };
  }
  if (limpio.startsWith("P-")) {
    return { tipo: "PASAPORTE", numero: limpio.slice(2).trim() };
  }
  if (limpio.startsWith("PASAPORTE ")) {
    return { tipo: "PASAPORTE", numero: limpio.slice(10).trim() };
  }
  if (/^[A-Z]/.test(limpio)) {
    return { tipo: "PASAPORTE", numero: limpio };
  }
  return { tipo: "V", numero: limpio };
}

/**
 * Sanitiza solo el número/código del documento según el tipo elegido.
 */
export function sanitizarNumeroDocumento(
  tipo: TipoDocumentoIdentidad,
  numeroBruto: string
): string {
  const upper = aMayusculas(numeroBruto);
  if (tipo === "V") {
    return upper.replace(/^V-?/i, "").replace(/[^0-9]/g, "");
  }
  if (tipo === "E") {
    return upper.replace(/^E-?/i, "").replace(/[^0-9]/g, "");
  }
  return upper
    .replace(/^P(?:AS(?:APORTE)?)?[-:\s]*/i, "")
    .replace(/[^A-Z0-9-]/g, "");
}

/**
 * Construye la representación canónica en mayúsculas (`V-15949430`, `E-81234567`, `P-AB123456`).
 */
export function formatearDocumentoIdentidad(
  tipo: TipoDocumentoIdentidad,
  numeroBruto: string
): string | null {
  const num = sanitizarNumeroDocumento(tipo, numeroBruto);
  if (!num) return null;
  if (tipo === "V") return `V-${num}`;
  if (tipo === "E") return `E-${num}`;
  return `P-${num}`;
}

/**
 * Valida la sintaxis del número de documento acorde al tipo (`V`, `E` o `PASAPORTE`).
 */
export function esNumeroDocumentoValido(
  tipo: TipoDocumentoIdentidad,
  numeroBruto: string
): boolean {
  const num = sanitizarNumeroDocumento(tipo, numeroBruto);
  if (!num) return false;
  if (tipo === "V" || tipo === "E") {
    return /^\d{5,12}$/.test(num);
  }
  return /^[A-Z0-9-]{4,24}$/.test(num);
}

/**
 * Normaliza un documento ingresado como cadena libre (`V-123456`, `E-123456`, `P-AB1234` o pasaporte).
 */
export function normalizarDocumentoLibre(
  raw: string | null | undefined,
  tipoExplicito?: TipoDocumentoIdentidad | null
): {
  tipoDocumento: TipoDocumentoIdentidad;
  documento: string | null;
} {
  const limpio = aMayusculas(raw ?? "");
  if (!limpio) {
    return {
      tipoDocumento: tipoExplicito ?? "V",
      documento: null,
    };
  }
  const descomp = descomponerDocumento(limpio);
  const tipoFinal = tipoExplicito ?? descomp.tipo;
  const documento = formatearDocumentoIdentidad(tipoFinal, descomp.numero);
  return {
    tipoDocumento: tipoFinal,
    documento,
  };
}

/**
 * Calcula la edad actual en años cumplidos a partir de `YYYY-MM-DD`.
 */
export function calcularEdadSurfista(
  fechaNacimiento: string | null | undefined
): number | null {
  if (!fechaNacimiento) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaNacimiento.trim());
  if (!match) return null;
  const anioNac = Number(match[1]);
  const mesNac = Number(match[2]);
  const diaNac = Number(match[3]);
  const hoy = new Date();
  let edad = hoy.getUTCFullYear() - anioNac;
  const mesActual = hoy.getUTCMonth() + 1;
  const diaActual = hoy.getUTCDate();
  if (mesActual < mesNac || (mesActual === mesNac && diaActual < diaNac)) {
    edad -= 1;
  }
  return edad >= 0 && edad < 120 ? edad : null;
}

/**
 * Normaliza un RIF / identificación fiscal organizacional en MAYÚSCULAS (`J-12345678-9`, `G-...`, `V-...`).
 */
export function normalizarRif(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const limpio = aMayusculas(raw).replace(/[^A-Z0-9-]/g, "");
  if (limpio.length === 0) return null;
  const ve = /^([JGVECP])-?(\d{8})-?(\d)$/.exec(limpio);
  if (ve) return `${ve[1]}-${ve[2]}-${ve[3]}`;
  return limpio;
}

/**
 * Valida la estructura básica de un RIF o identificación fiscal (Venezolano o extranjero).
 */
export function esRifValido(raw: string | null | undefined): boolean {
  const norm = normalizarRif(raw);
  if (!norm) return false;
  return /^[JGVECP]-?\d{6,10}(?:-\d)?$/.test(norm) || /^[A-Z0-9-]{6,24}$/.test(norm);
}
