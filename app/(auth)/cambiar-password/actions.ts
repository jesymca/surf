"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import { usuarios } from "@/db/schema";
import { unstable_update } from "@/lib/auth";
import { getCurrentUser } from "@/lib/permissions";
import { ServicioAuditoria } from "@/lib/services/ServicioAuditoria";
import {
  ZodCambiarPasswordSchema,
  formatearErroresZod,
} from "@/lib/validations";
import { extraerIpDeHeaders } from "../_lib/seguridad";

export interface ResultadoCambioPasswordAction {
  ok: boolean;
  error?: string;
  campos?: Record<string, string>;
}

/**
 * Actualiza la contraseña del usuario autenticado (obligatorio cuando `passwordDebeCambiar = true`),
 * refresca la cookie JWT vía `unstable_update` y redirige a `/panel`.
 */
export async function cambiarPasswordAction(
  formData: FormData
): Promise<ResultadoCambioPasswordAction> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  if (user.rol === "DEMO" || user.esDemo) {
    return {
      ok: false,
      error: "La cuenta Demo de solo lectura no puede modificar su contraseña.",
    };
  }

  const actual = String(formData.get("actual") ?? "");
  const nueva = String(formData.get("nueva") ?? "");
  const confirmar = String(formData.get("confirmar") ?? "");

  const validacion = ZodCambiarPasswordSchema.safeParse({
    actual,
    nueva,
    confirmar,
  });

  if (!validacion.success) {
    const errores = formatearErroresZod(validacion.error);
    return {
      ok: false,
      error: errores.mensaje,
      campos: errores.campos,
    };
  }

  const usuarioDb = await db.query.usuarios.findFirst({
    where: and(
      eq(usuarios.id, user.id),
      eq(usuarios.activo, true),
      isNull(usuarios.deletedAt)
    ),
  });

  if (!usuarioDb) {
    return {
      ok: false,
      error: "Tu cuenta no se encuentra activa en el sistema.",
    };
  }

  if (
    usuarioDb.authProvider === "google" &&
    usuarioDb.passwordHash === "OAUTH_GOOGLE_SIN_CLAVE"
  ) {
    return {
      ok: false,
      error:
        "Tu cuenta accede mediante Google OAuth y no utiliza contraseña local.",
    };
  }

  const actualValida = await bcrypt.compare(
    validacion.data.actual,
    usuarioDb.passwordHash
  );

  if (!actualValida) {
    return {
      ok: false,
      error: "La contraseña actual ingresada es incorrecta.",
      campos: {
        actual: "La contraseña actual no coincide con la registrada.",
      },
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
      updatedAt: ahora,
    })
    .where(eq(usuarios.id, usuarioDb.id));

  const ip = extraerIpDeHeaders(await headers());

  await ServicioAuditoria.registrar({
    usuarioId: usuarioDb.id,
    usuarioNombre: usuarioDb.nombre,
    usuarioEmail: usuarioDb.email,
    usuarioRol: usuarioDb.rol,
    clienteId: usuarioDb.clienteId,
    accion: "CAMBIO_PASSWORD",
    entidad: "usuarios",
    entidadId: usuarioDb.id,
    datosAntes: { passwordDebeCambiar: usuarioDb.passwordDebeCambiar },
    datosDespues: { passwordDebeCambiar: false },
    motivo: usuarioDb.passwordDebeCambiar
      ? "Cambio obligatorio de contraseña inicial"
      : "Actualización voluntaria de contraseña",
    ip,
  });

  await unstable_update({
    user: {
      passwordDebeCambiar: false,
    },
  });

  redirect("/panel");
}
