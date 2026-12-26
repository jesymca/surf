import type * as React from "react";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { promises as fs } from "node:fs";
import path from "node:path";

const DIR_PRIMARIO_EVENTOS = path.join(process.cwd(), "public", "eventos");
const DIR_RESPALDO_TMP = path.join("/tmp", "sistemas-jh-pdfs");

/** Opciones de renderizado y caché de documentos PDF. */
export interface OpcionesRenderPdf {
  /** Fuerza la regeneración del PDF aunque exista en caché. */
  forzarRegenerar?: boolean;
}

/**
 * Valida y normaliza un identificador para evitar ataques de Path Traversal.
 */
function sanitizarIdentificador(valor: string): string {
  const limpio = valor.trim().replace(/[^a-zA-Z0-9_-]/g, "_");
  if (!limpio || limpio === "." || limpio === "..") {
    throw new Error("Identificador de evento inválido para generación PDF.");
  }
  return limpio;
}

/**
 * Normaliza el nombre de archivo PDF garantizando extensión `.pdf` y sin rutas relativas.
 */
function sanitizarNombreArchivo(filename: string): string {
  const base = path.basename(filename.trim()).replace(/[^a-zA-Z0-9._-]/g, "_");
  if (!base || base === "." || base === "..") {
    throw new Error("Nombre de archivo PDF inválido.");
  }
  return base.toLowerCase().endsWith(".pdf") ? base : `${base}.pdf`;
}

function obtenerRutasCache(eventoId: string, filename: string) {
  const idSeguro = sanitizarIdentificador(eventoId);
  const archivoSeguro = sanitizarNombreArchivo(filename);

  const dirPrimario = path.join(DIR_PRIMARIO_EVENTOS, idSeguro, "pdfs");
  const rutaPrimaria = path.join(dirPrimario, archivoSeguro);

  const dirRespaldo = path.join(DIR_RESPALDO_TMP, idSeguro);
  const rutaRespaldo = path.join(dirRespaldo, archivoSeguro);

  return { dirPrimario, rutaPrimaria, dirRespaldo, rutaRespaldo };
}

/**
 * Lee un PDF desde caché si existe en `public/eventos/[id]/pdfs/` o en `/tmp/sistemas-jh-pdfs/`.
 */
async function leerDesdeCache(rutas: string[]): Promise<Buffer | null> {
  for (const ruta of rutas) {
    try {
      const contenido = await fs.readFile(/*turbopackIgnore: true*/ ruta);
      if (contenido.byteLength > 0) {
        return contenido;
      }
    } catch {
      // No existe o no es legible en esta ubicación; intentar siguiente respaldo
    }
  }
  return null;
}

/**
 * Guarda el PDF en `public/eventos/[id]/pdfs/` o recurre automáticamente
 * a `/tmp/sistemas-jh-pdfs/` cuando el sistema de archivos es de solo lectura.
 */
async function guardarEnCache(
  dirPrimario: string,
  rutaPrimaria: string,
  dirRespaldo: string,
  rutaRespaldo: string,
  buffer: Buffer
): Promise<void> {
  try {
    await fs.mkdir(/*turbopackIgnore: true*/ dirPrimario, { recursive: true });
    await fs.writeFile(/*turbopackIgnore: true*/ rutaPrimaria, buffer);
    return;
  } catch {
    // Entorno serverless de solo lectura (EROFS / EACCES): usar respaldo en /tmp
  }

  try {
    await fs.mkdir(/*turbopackIgnore: true*/ dirRespaldo, { recursive: true });
    await fs.writeFile(/*turbopackIgnore: true*/ rutaRespaldo, buffer);
  } catch {
    // Si tampoco es posible escribir en /tmp, devolver el buffer sin interrumpir la descarga
  }
}

/**
 * Renderiza un documento `@react-pdf/renderer` a `Buffer`, reutilizando caché en disco
 * cuando está disponible e implementando respaldo seguro en `/tmp/sistemas-jh-pdfs/`.
 *
 * @param eventoId - Identificador único del campeonato.
 * @param filename - Nombre determinista del archivo PDF en caché.
 * @param element - Árbol React con raíz `<Document>` (vía `<BaseLayout>`).
 * @param opciones - Parámetros opcionales de regeneración.
 * @returns Buffer binario válido del PDF generado.
 */
export async function renderPdf(
  eventoId: string,
  filename: string,
  element: React.ReactElement,
  opciones: OpcionesRenderPdf = {}
): Promise<Buffer> {
  const { dirPrimario, rutaPrimaria, dirRespaldo, rutaRespaldo } =
    obtenerRutasCache(eventoId, filename);

  if (!opciones.forzarRegenerar) {
    const cacheado = await leerDesdeCache([rutaPrimaria, rutaRespaldo]);
    if (cacheado) {
      return cacheado;
    }
  }

  const resultado = await renderToBuffer(
    element as React.ReactElement<DocumentProps>
  );
  const buffer = Buffer.isBuffer(resultado) ? resultado : Buffer.from(resultado);

  await guardarEnCache(
    dirPrimario,
    rutaPrimaria,
    dirRespaldo,
    rutaRespaldo,
    buffer
  );

  return buffer;
}

/**
 * Elimina los PDFs cacheados de un evento que coincidan con el patrón indicado,
 * limpiando tanto `public/eventos/[id]/pdfs/` como `/tmp/sistemas-jh-pdfs/`.
 *
 * @param eventoId - Identificador único del campeonato.
 * @param pattern - Subcadena para filtrar archivos; si se omite, limpia todos los PDFs del evento.
 */
export async function invalidarPdfs(
  eventoId: string,
  pattern = ""
): Promise<void> {
  const idSeguro = sanitizarIdentificador(eventoId);
  const directorios = [
    path.join(DIR_PRIMARIO_EVENTOS, idSeguro, "pdfs"),
    path.join(DIR_RESPALDO_TMP, idSeguro),
  ];

  await Promise.all(
    directorios.map(async (dir) => {
      try {
        const archivos = await fs.readdir(/*turbopackIgnore: true*/ dir);
        const coincidentes = archivos.filter((archivo) =>
          pattern ? archivo.includes(pattern) : archivo.endsWith(".pdf")
        );
        await Promise.all(
          coincidentes.map((archivo) =>
            fs
              .unlink(/*turbopackIgnore: true*/ path.join(dir, archivo))
              .catch(() => undefined)
          )
        );
      } catch {
        // El directorio no existe o no es accesible; ignorar de forma segura
      }
    })
  );
}
