"use server";

import { cookies, headers } from "next/headers";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { clientes, planes, usuarios } from "@/db/schema";
import { signIn } from "@/lib/auth";
import { ServicioAuditoria } from "@/lib/services/ServicioAuditoria";
import { ServicioConfiguracion } from "@/lib/services/ServicioConfiguracion";
import { generarSlug } from "@/lib/utils";
import { ZodRegistroSchema, formatearErroresZod } from "@/lib/validations";
import { extraerIpDeHeaders } from "../_lib/seguridad";

const RegistroCompletoSchema = ZodRegistroSchema.extend({
  confirmarPassword: z
    .string({ required_error: "Confirma tu contraseña." })
    .min(1, "Debes confirmar tu contraseña."),
}).refine((datos) => datos.password === datos.confirmarPassword, {
  message: "Las contraseñas no coinciden.",
  path: ["confirmarPassword"],
});

export interface ResultadoRegistroAction {
  ok: boolean;
  error?: string;
  campos?: Record<string, string>;
  redirectTo?: string;
}

/**
 * Da de alta gratuitamente a una federación, club u organizador en modalidad `CONSULTA_GRATUITA`,
 * creando su organización (`clientes`), su administrador (`ADMIN_CLIENTE`) y su registro en auditoría.
 */
export async function registrarOrganizacionAction(
  formData: FormData
): Promise<ResultadoRegistroAction> {
  const datosCrudos = {
    nombre: String(formData.get("nombre") ?? ""),
    nombreOrganizacion: String(formData.get("nombreOrganizacion") ?? ""),
    tipoOrganizacion: String(formData.get("tipoOrganizacion") ?? ""),
    pais: String(formData.get("pais") ?? "VE"),
    email: String(formData.get("email") ?? ""),
    telefono: String(formData.get("telefono") ?? ""),
    password: String(formData.get("password") ?? ""),
    confirmarPassword: String(formData.get("confirmarPassword") ?? ""),
  };

  const validacion = RegistroCompletoSchema.safeParse(datosCrudos);
  if (!validacion.success) {
    const errores = formatearErroresZod(validacion.error);
    return {
      ok: false,
      error: errores.mensaje,
      campos: errores.campos,
    };
  }

  const config = await ServicioConfiguracion.obtenerConfiguracion();
  if (!config.consultaGratuitaActiva) {
    return {
      ok: false,
      error:
        "El alta automática en consulta gratuita está temporalmente deshabilitada.",
    };
  }

  const payload = validacion.data;
  const emailNormalizado = payload.email.toLowerCase();

  const existente = await db.query.usuarios.findFirst({
    where: eq(usuarios.email, emailNormalizado),
    columns: { id: true },
  });

  if (existente) {
    return {
      ok: false,
      error: "Ya existe un usuario registrado con ese correo electrónico.",
      campos: {
        email: "Este correo ya está registrado. Inicia sesión o recupera tu clave.",
      },
    };
  }

  const planConsulta = await db.query.planes.findFirst({
    where: eq(planes.slug, "consulta-gratuita"),
    columns: { id: true },
  });

  const slugBase = generarSlug(payload.nombreOrganizacion) || "organizacion";
  const slugUnico = `${slugBase}-${crypto.randomUUID().slice(0, 6)}`;
  const passwordHash = await bcrypt.hash(payload.password, 10);

  const [nuevoCliente] = await db
    .insert(clientes)
    .values({
      nombre: payload.nombreOrganizacion,
      slug: slugUnico,
      tipo: payload.tipoOrganizacion,
      pais: payload.pais || "VE",
      emailContacto: emailNormalizado,
      telefonoContacto: payload.telefono ? payload.telefono : null,
      planId: planConsulta?.id ?? null,
      temporadaPlan: "GRATUITO",
      estadoSuscripcion: "CONSULTA_GRATUITA",
      esDemo: false,
      activo: true,
    })
    .returning();

  const [nuevoUsuario] = await db
    .insert(usuarios)
    .values({
      email: emailNormalizado,
      passwordHash,
      nombre: payload.nombre,
      rol: "ADMIN_CLIENTE",
      clienteId: nuevoCliente.id,
      telefono: payload.telefono ? payload.telefono : null,
      authProvider: "credentials",
      activo: true,
      passwordDebeCambiar: false,
      tokenVersion: 1,
    })
    .returning();

  const ip = extraerIpDeHeaders(await headers());

  await ServicioAuditoria.registrar({
    usuarioId: nuevoUsuario.id,
    usuarioNombre: nuevoUsuario.nombre,
    usuarioEmail: nuevoUsuario.email,
    usuarioRol: nuevoUsuario.rol,
    clienteId: nuevoCliente.id,
    accion: "REGISTRO_CONSULTA_GRATUITA",
    entidad: "clientes",
    entidadId: nuevoCliente.id,
    datosDespues: {
      cliente: nuevoCliente,
      usuario: {
        id: nuevoUsuario.id,
        email: nuevoUsuario.email,
        nombre: nuevoUsuario.nombre,
        rol: nuevoUsuario.rol,
        clienteId: nuevoUsuario.clienteId,
      },
    },
    motivo: "Alta gratuita desde portal público en modalidad CONSULTA_GRATUITA",
    ip,
  });

  try {
    await signIn("credentials", {
      identificador: emailNormalizado,
      password: payload.password,
      redirect: false,
    });
  } catch {
    return {
      ok: true,
      redirectTo: "/login",
    };
  }

  return {
    ok: true,
    redirectTo: "/panel",
  };
}

/**
 * Registra o ingresa con Google asignando automáticamente el perfil elegido
 * (`FEDERACION`, `JUEZ` o `SURFISTA`).
 */
export async function registrarseConGooglePorTipoAction(
  formData: FormData
): Promise<void> {
  const tipoRaw = String(formData.get("tipo") ?? "FEDERACION")
    .trim()
    .toUpperCase();
  const tipoSeguro =
    tipoRaw === "JUEZ" || tipoRaw === "SURFISTA" ? tipoRaw : "FEDERACION";
  const destino =
    tipoSeguro === "JUEZ"
      ? "/panel/juez"
      : tipoSeguro === "SURFISTA"
        ? "/panel/surfista"
        : "/panel";

  const cookieStore = await cookies();
  cookieStore.set("ps_registro_tipo", tipoSeguro, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });

  await signIn("google", { redirectTo: destino });
}

/**
 * Registra o ingresa con Google creando la organización en Consulta Gratuita automáticamente.
 */
export async function registrarseConGoogleAction(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set("ps_registro_tipo", "FEDERACION", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });
  await signIn("google", { redirectTo: "/panel" });
}
