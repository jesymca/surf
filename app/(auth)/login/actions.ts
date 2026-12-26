"use server";

import { and, eq, isNull, or } from "drizzle-orm";
import { AuthError } from "next-auth";
import { db } from "@/db/client";
import { usuarios } from "@/db/schema";
import { signIn } from "@/lib/auth";
import { ZodLoginSchema, formatearErroresZod } from "@/lib/validations";
import { sanitizarCallbackUrl } from "../_lib/seguridad";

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
      passwordDebeCambiar: true,
    },
  });

  const destino = usuario?.passwordDebeCambiar
    ? "/cambiar-password"
    : callbackSeguro;

  return {
    ok: true,
    redirectTo: destino,
  };
}

/**
 * Inicia el flujo OAuth con Google hacia el panel privado.
 */
export async function continuarConGoogleAction(
  formData: FormData
): Promise<void> {
  const rawCallbackUrl = String(formData.get("callbackUrl") ?? "/panel");
  const destino = sanitizarCallbackUrl(rawCallbackUrl, "/panel");
  await signIn("google", { redirectTo: destino });
}
