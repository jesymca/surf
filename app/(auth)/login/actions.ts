"use server";

import { cookies } from "next/headers";
import { and, eq, isNull, or } from "drizzle-orm";
import { AuthError } from "next-auth";
import { db } from "@/db/client";
import { usuarios } from "@/db/schema";
import { signIn } from "@/lib/auth";
import { COOKIE_LOGIN_HINT } from "@/lib/auth/google-pendiente";
import { ZodLoginSchema, formatearErroresZod } from "@/lib/validations";
import { sanitizarCallbackUrl } from "../_lib/seguridad";

function resolverRutaPorRol(rol: string | undefined, callbackSeguro: string): string {
  const rutaRol =
    rol === "SUPER_ADMIN"
      ? "/panel/super-admin"
      : rol === "ADMIN_CLIENTE" || rol === "DEMO"
        ? "/panel/cliente"
        : rol === "ORGANIZADOR"
          ? "/panel/organizador"
          : rol === "JUEZ"
            ? "/panel/juez"
            : rol === "SURFISTA"
              ? "/panel/surfista"
              : "/panel";

  // Mantener rutas públicas explícitas (p. ej. /jurado/[evento]) cuando no son /panel/* de otro rol
  if (callbackSeguro !== "/panel" && !callbackSeguro.startsWith("/panel")) {
    return callbackSeguro;
  }
  return rutaRol;
}

export interface ResultadoLoginAction {
  ok: boolean;
  error?: string;
  campos?: Record<string, string>;
  redirectTo?: string;
}

/**
 * Inicia sesión con correo electrónico o nombre de usuario (`Credentials`).
 */
export async function iniciarSesionAction(
  formData: FormData
): Promise<ResultadoLoginAction> {
  const rawIdentificador = String(formData.get("identificador") ?? "");
  const rawPassword = String(formData.get("password") ?? "");
  const rawCallbackUrl = String(formData.get("callbackUrl") ?? "/panel");

  const validacion = ZodLoginSchema.safeParse({
    identificador: rawIdentificador,
    password: rawPassword,
  });

  if (!validacion.success) {
    const errores = formatearErroresZod(validacion.error);
    return {
      ok: false,
      error: errores.mensaje,
      campos: errores.campos,
    };
  }

  const identificador = validacion.data.identificador.toLowerCase();
  const callbackSeguro = sanitizarCallbackUrl(rawCallbackUrl, "/panel");

  try {
    await signIn("credentials", {
      identificador,
      password: validacion.data.password,
      redirect: false,
    });
  } catch (error) {
    if (error instanceof AuthError) {
      return {
        ok: false,
        error:
          "Correo/usuario o contraseña incorrectos, o cuenta bloqueada temporalmente.",
      };
    }
    return {
      ok: false,
      error: "No fue posible iniciar sesión. Intenta nuevamente.",
    };
  }

  const usuario = await db.query.usuarios.findFirst({
    where: and(
      or(
        eq(usuarios.email, identificador),
        eq(usuarios.username, identificador)
      ),
      eq(usuarios.activo, true),
      isNull(usuarios.deletedAt)
    ),
    columns: {
      rol: true,
      passwordDebeCambiar: true,
    },
  });

  const destino = usuario?.passwordDebeCambiar
    ? "/cambiar-password"
    : resolverRutaPorRol(usuario?.rol, callbackSeguro);

  return {
    ok: true,
    redirectTo: destino,
  };
}

/**
 * Inicia el flujo OAuth con Google desde /login:
 * - Si la cuenta ya existe, entra automáticamente a su sección real registrada.
 * - Si es nueva, redirige a `/completar-registro` para elegir su rol y datos requeridos.
 */
export async function continuarConGoogleAction(
  formData: FormData
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete("ps_registro_tipo");
  cookieStore.delete("ps_registro_origen");

  const hintRaw = String(formData.get("perfilHint") ?? "")
    .trim()
    .toUpperCase();
  if (
    hintRaw === "FEDERACION" ||
    hintRaw === "INDEPENDIENTE" ||
    hintRaw === "JUEZ" ||
    hintRaw === "SURFISTA"
  ) {
    cookieStore.set(COOKIE_LOGIN_HINT, hintRaw, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 900,
    });
  } else {
    cookieStore.delete(COOKIE_LOGIN_HINT);
  }

  await signIn("google", { redirectTo: "/panel" });
}

/**
 * Inicia el flujo OAuth con Google marcando el alta automática como JUEZ
 * desde el portal público de un evento (`/jurado` y `/jurado/[evento]`).
 */
export async function continuarConGoogleComoJuezAction(
  formData: FormData
): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set("ps_registro_tipo", "JUEZ", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  cookieStore.set("ps_registro_origen", "jurado_evento", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
  const rawCallbackUrl = String(formData.get("callbackUrl") ?? "/jurado");
  const destino = sanitizarCallbackUrl(rawCallbackUrl, "/jurado");
  await signIn("google", { redirectTo: destino });
}
