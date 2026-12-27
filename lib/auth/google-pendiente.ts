import crypto from "node:crypto";
import { cookies } from "next/headers";
import { and, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { tokens } from "@/db/schema";

export const COOKIE_GOOGLE_PENDIENTE = "ps_google_pendiente";
export const COOKIE_LOGIN_HINT = "ps_login_hint";

export type PerfilGoogleOnboarding =
  | "FEDERACION"
  | "INDEPENDIENTE"
  | "JUEZ"
  | "SURFISTA";

export interface GooglePendientePayload {
  email: string;
  nombre: string;
  avatarUrl: string | null;
  exp: number;
}

function obtenerSecretoFirma(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "ps-local-dev-google-onboarding-hmac-secret-2026"
  );
}

function codificarBase64Url(obj: unknown): string {
  return Buffer.from(JSON.stringify(obj), "utf8").toString("base64url");
}

function firmarHmac(datosB64: string): string {
  return crypto
    .createHmac("sha256", obtenerSecretoFirma())
    .update(datosB64)
    .digest("base64url");
}

/**
 * Genera el valor firmado (HMAC-SHA256) para almacenar temporalmente una identidad
 * verificada por Google antes de elegir su rol y completar su registro.
 */
export function firmarGooglePendiente(
  payload: Omit<GooglePendientePayload, "exp">,
  ttlSegundos = 900
): string {
  const completo: GooglePendientePayload = {
    email: payload.email.trim().toLowerCase(),
    nombre: payload.nombre.trim(),
    avatarUrl: payload.avatarUrl ?? null,
    exp: Math.floor(Date.now() / 1000) + ttlSegundos,
  };
  const datosB64 = codificarBase64Url(completo);
  const firma = firmarHmac(datosB64);
  return `${datosB64}.${firma}`;
}

/**
 * Valida firma HMAC-SHA256 (timing-safe) y expiración de la cookie `ps_google_pendiente`.
 */
export function verificarTokenGooglePendiente(
  rawCookie: string | undefined | null
): GooglePendientePayload | null {
  if (!rawCookie || !rawCookie.includes(".")) return null;
  const partes = rawCookie.split(".");
  if (partes.length !== 2) return null;
  const [datosB64, firmaRecibida] = partes;
  if (!datosB64 || !firmaRecibida) return null;

  const firmaEsperada = firmarHmac(datosB64);
  const bufA = Buffer.from(firmaRecibida, "utf8");
  const bufB = Buffer.from(firmaEsperada, "utf8");
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(datosB64, "base64url").toString("utf8")
    ) as GooglePendientePayload;
    if (
      !parsed ||
      typeof parsed.email !== "string" ||
      !parsed.email.includes("@") ||
      typeof parsed.nombre !== "string" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Guarda la cookie HTTPOnly firmada con los datos verificados por Google OAuth.
 */
export async function guardarCookieGooglePendiente(
  payload: Omit<GooglePendientePayload, "exp">
): Promise<void> {
  const token = firmarGooglePendiente(payload);
  const urlBase =
    process.env.AUTH_URL ||
    process.env.NEXTAUTH_URL ||
    process.env.WEB ||
    "";
  const usarSecure =
    process.env.NODE_ENV === "production" && urlBase.startsWith("https://");
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_GOOGLE_PENDIENTE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: usarSecure,
    maxAge: 900,
  });
}

/**
 * Lee y valida la cookie HTTPOnly `ps_google_pendiente`.
 */
export async function leerCookieGooglePendiente(): Promise<GooglePendientePayload | null> {
  try {
    const cookieStore = await cookies();
    const raw = cookieStore.get(COOKIE_GOOGLE_PENDIENTE)?.value;
    return verificarTokenGooglePendiente(raw);
  } catch {
    return null;
  }
}

/**
 * Limpia todas las cookies temporales de onboarding de Google OAuth.
 */
export async function limpiarCookiesGooglePendiente(): Promise<void> {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(COOKIE_GOOGLE_PENDIENTE);
    cookieStore.delete(COOKIE_LOGIN_HINT);
    cookieStore.delete("ps_registro_tipo");
    cookieStore.delete("ps_registro_origen");
  } catch {
    // En contextos donde cookies no sean mutables, omitir silenciosamente
  }
}

/**
 * Emite un token criptográfico de un solo uso (120 segundos) para iniciar sesión
 * justo después de completar `/completar-registro` tras Google OAuth.
 */
export async function emitirTokenOnboardingGoogle(
  usuarioId: string
): Promise<string> {
  const tokenCrudo = crypto.randomBytes(24).toString("hex");
  const tokenHash = crypto
    .createHash("sha256")
    .update(tokenCrudo)
    .digest("hex");

  await db.insert(tokens).values({
    usuarioId,
    tipo: "INVITACION",
    token: tokenHash,
    expiresAt: new Date(Date.now() + 120 * 1000).toISOString(),
    usado: false,
  });

  return tokenCrudo;
}

/**
 * Verifica y consume atómicamente un token `GOOGLE_ONBOARDING:<token>` emitido tras registro con Google.
 */
export async function verificarYConsumirTokenOnboardingGoogle(
  usuarioId: string,
  tokenCrudo: string
): Promise<boolean> {
  if (!tokenCrudo || tokenCrudo.length < 16) return false;
  const tokenHash = crypto
    .createHash("sha256")
    .update(tokenCrudo)
    .digest("hex");

  const reg = await db.query.tokens.findFirst({
    where: and(
      eq(tokens.usuarioId, usuarioId),
      eq(tokens.tipo, "INVITACION"),
      eq(tokens.token, tokenHash),
      eq(tokens.usado, false)
    ),
  });

  if (!reg) return false;
  if (new Date(reg.expiresAt).getTime() <= Date.now()) {
    return false;
  }

  await db.update(tokens).set({ usado: true }).where(eq(tokens.id, reg.id));
  return true;
}
