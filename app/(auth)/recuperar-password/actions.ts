"use server";

import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { and, eq, isNull, ne } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { tokens, usuarios } from "@/db/schema";
import { ServicioAuditoria } from "@/lib/services/ServicioAuditoria";
import { formatearErroresZod } from "@/lib/validations";
import { extraerIpDeHeaders, hashTokenRecuperacion } from "../_lib/seguridad";

const SolicitarRecuperacionSchema = z.object({
  email: z
    .string({ required_error: "Ingresa tu correo electrónico." })
    .trim()
    .toLowerCase()
    .email("Ingresa un correo electrónico válido.")
    .max(150),
});

export interface ResultadoRecuperacionAction {
  ok: boolean;
  mensaje?: string;
  error?: string;
}

/**
 * Genera de forma segura un token temporal de recuperación (expira en 1 hora)
 * sin revelar públicamente si el correo existe en la base de datos.
 */
export async function solicitarRecuperacionAction(
  formData: FormData
): Promise<ResultadoRecuperacionAction> {
  const validacion = SolicitarRecuperacionSchema.safeParse({
    email: String(formData.get("email") ?? ""),
  });

  if (!validacion.success) {
    return {
      ok: false,
      error: formatearErroresZod(validacion.error).mensaje,
    };
  }

  const email = validacion.data.email;
  const usuario = await db.query.usuarios.findFirst({
    where: and(
      eq(usuarios.email, email),
      eq(usuarios.activo, true),
      ne(usuarios.rol, "DEMO"),
      isNull(usuarios.deletedAt)
    ),
  });

  if (usuario) {
    const tokenPlano = randomBytes(32).toString("hex");
    const tokenHash = hashTokenRecuperacion(tokenPlano);
    const expiracion = new Date(Date.now() + 60 * 60 * 1000).toISOString();

    await db
      .update(tokens)
      .set({ usado: true })
      .where(
        and(
          eq(tokens.usuarioId, usuario.id),
          eq(tokens.tipo, "RESET"),
          eq(tokens.usado, false)
        )
      );

    await db.insert(tokens).values({
      usuarioId: usuario.id,
      tipo: "RESET",
      token: tokenHash,
      expiresAt: expiracion,
      usado: false,
    });

    const ip = extraerIpDeHeaders(await headers());

    await ServicioAuditoria.registrar({
      usuarioId: usuario.id,
      usuarioNombre: usuario.nombre,
      usuarioEmail: usuario.email,
      usuarioRol: usuario.rol,
      clienteId: usuario.clienteId,
      accion: "SOLICITAR_RESET_PASSWORD",
      entidad: "tokens",
      detalles: { expiraEn: expiracion },
      ip,
    });
  }

  return {
    ok: true,
    mensaje:
      "Si el correo está asociado a una cuenta activa, se registró una solicitud de restablecimiento válida por 60 minutos. Revisa tu bandeja o solicita el enlace al administrador de tu federación.",
  };
}
