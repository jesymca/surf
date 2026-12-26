"use server";

import { headers } from "next/headers";
import bcrypt from "bcryptjs";
import { and, eq, isNull, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { tokens, usuarios } from "@/db/schema";
import { ServicioAuditoria } from "@/lib/services/ServicioAuditoria";
import { formatearErroresZod } from "@/lib/validations";
import { extraerIpDeHeaders, hashTokenRecuperacion } from "../_lib/seguridad";

const ResetPasswordSchema = z
  .object({
    token: z
      .string({ required_error: "Token de recuperación faltante." })
      .trim()
      .min(16, "El token de recuperación no es válido."),
    nueva: z
      .string({ required_error: "Ingresa la nueva contraseña." })
      .min(10, "La nueva contraseña debe tener al menos 10 caracteres.")
      .max(120, "La contraseña es demasiado larga.")
      .regex(/[A-Z]/, "Debe incluir al menos una letra mayúscula.")
      .regex(/[0-9]/, "Debe incluir al menos un número."),
    confirmar: z
      .string({ required_error: "Confirma tu nueva contraseña." })
      .min(1, "Debes confirmar la nueva contraseña."),
  })
  .refine((d) => d.nueva === d.confirmar, {
    message: "Las contraseñas no coinciden.",
    path: ["confirmar"],
  })
  .refine((d) => d.nueva !== "01012023", {
    message: "No puedes utilizar la contraseña semilla del sistema.",
    path: ["nueva"],
  });

export interface ResultadoResetPasswordAction {
  ok: boolean;
  error?: string;
  campos?: Record<string, string>;
}

/**
 * Valida un token temporal de recuperación y actualiza la contraseña del usuario,
 * invalidando sesiones anteriores mediante incremento de `tokenVersion`.
 */
export async function restablecerPasswordAction(
  formData: FormData
): Promise<ResultadoResetPasswordAction> {
  const validacion = ResetPasswordSchema.safeParse({
    token: String(formData.get("token") ?? ""),
    nueva: String(formData.get("nueva") ?? ""),
    confirmar: String(formData.get("confirmar") ?? ""),
  });

  if (!validacion.success) {
    const errores = formatearErroresZod(validacion.error);
    return {
      ok: false,
      error: errores.mensaje,
      campos: errores.campos,
    };
  }

  const tokenCrudo = validacion.data.token;
  const tokenHash = hashTokenRecuperacion(tokenCrudo);

  const registroToken = await db.query.tokens.findFirst({
    where: and(
      or(eq(tokens.token, tokenHash), eq(tokens.token, tokenCrudo)),
      eq(tokens.tipo, "RESET"),
      eq(tokens.usado, false)
    ),
  });

  if (
    !registroToken ||
    new Date(registroToken.expiresAt).getTime() <= Date.now()
  ) {
    return {
      ok: false,
      error: "El enlace de restablecimiento expiró o ya fue utilizado.",
    };
  }

  const usuario = await db.query.usuarios.findFirst({
    where: and(
      eq(usuarios.id, registroToken.usuarioId),
      eq(usuarios.activo, true),
      isNull(usuarios.deletedAt)
    ),
  });

  if (!usuario || usuario.rol === "DEMO") {
    return {
      ok: false,
      error: "La cuenta asociada no permite restablecer contraseña.",
    };
  }

  const nuevoHash = await bcrypt.hash(validacion.data.nueva, 10);
  const ahora = new Date().toISOString();

  await db
    .update(usuarios)
    .set({
      passwordHash: nuevoHash,
      passwordDebeCambiar: false,
      intentosFallidos: 0,
      bloqueadoHasta: null,
      tokenVersion: (usuario.tokenVersion ?? 1) + 1,
      updatedAt: ahora,
    })
    .where(eq(usuarios.id, usuario.id));

  await db
    .update(tokens)
    .set({ usado: true })
    .where(eq(tokens.id, registroToken.id));

  const ip = extraerIpDeHeaders(await headers());

  await ServicioAuditoria.registrar({
    usuarioId: usuario.id,
    usuarioNombre: usuario.nombre,
    usuarioEmail: usuario.email,
    usuarioRol: usuario.rol,
    clienteId: usuario.clienteId,
    accion: "RESTABLECER_PASSWORD",
    entidad: "usuarios",
    entidadId: usuario.id,
    motivo: "Restablecimiento de contraseña mediante token temporal",
    ip,
  });

  return { ok: true };
}
