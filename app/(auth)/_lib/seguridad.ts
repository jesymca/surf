import { createHash } from "node:crypto";
import type { ReadonlyHeaders } from "next/dist/server/web/spec-extension/adapters/headers";

/**
 * Extrae de forma segura la IP del solicitante desde cabeceras HTTP.
 */
export function extraerIpDeHeaders(headersList: ReadonlyHeaders): string | null {
  const forwarded = headersList.get("x-forwarded-for");
  if (forwarded) {
    const primera = forwarded.split(",")[0]?.trim();
    if (primera) return primera;
  }
  return headersList.get("x-real-ip")?.trim() || null;
}

/**
 * Sanitiza la URL de redirección evitando ataques Open Redirect.
 * Solo permite rutas internas relativas que comiencen con `/` único.
 */
export function sanitizarCallbackUrl(
  callbackUrl: string | null | undefined,
  porDefecto = "/panel"
): string {
  if (!callbackUrl) return porDefecto;
  const limpia = callbackUrl.trim();
  if (!limpia.startsWith("/") || limpia.startsWith("//") || limpia.startsWith("/\\")) {
    return porDefecto;
  }
  return limpia;
}

/**
 * Calcula el resumen SHA-256 hexadecimal de un token temporal de recuperación.
 */
export function hashTokenRecuperacion(tokenCrudo: string): string {
  return createHash("sha256").update(tokenCrudo).digest("hex");
}
