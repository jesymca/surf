"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import {
  clientes,
  perfilesJurado,
  planes,
  surfistas,
  usuarios,
} from "@/db/schema";
import { signIn } from "@/lib/auth";
import {
  emitirTokenOnboardingGoogle,
  leerCookieGooglePendiente,
  limpiarCookiesGooglePendiente,
  type PerfilGoogleOnboarding,
} from "@/lib/auth/google-pendiente";
import { notificarCambioJurados } from "@/lib/realtime/bus";
import { ServicioAuditoria } from "@/lib/services/ServicioAuditoria";
import {
  aMayusculas,
  aMayusculasNullable,
  normalizarDocumentoLibre,
  normalizarRif,
} from "@/lib/surf/documentos";
import { generarSlug } from "@/lib/utils";
import {
  ZodCompletarGoogleOrganizacionSchema,
  ZodPerfilJuradoSchema,
  ZodPerfilSurfistaSchema,
  formatearErroresZod,
} from "@/lib/validations";
import { extraerIpDeHeaders } from "../_lib/seguridad";

export interface ResultadoCompletarGoogle {
  ok: boolean;
  error?: string;
  campos?: Record<string, string>;
  redirectTo?: string;
}

export type EntradaCompletarGoogle =
  | {
      perfilSeleccionado: "FEDERACION" | "INDEPENDIENTE";
      nombreResponsable: string;
      nombreOrganizacion: string;
      tipoOrganizacion: "FEDERACION" | "CLUB" | "ORGANIZADOR_INDEPENDIENTE";
      rif: string;
      pais?: string;
      telefono?: string | null;
    }
  | {
      perfilSeleccionado: "JUEZ";
      nombreCompleto: string;
      tipoDocumento: "V" | "E" | "PASAPORTE";
      documento: string;
      cargo: string;
      especialidad?: string | null;
      certificacion?: string | null;
      experienciaAnos?: number | null;
      pais?: string;
      ciudad?: string | null;
      telefono?: string | null;
      biografia?: string | null;
    }
  | {
      perfilSeleccionado: "SURFISTA";
      nombre: string;
      apellido: string;
      fechaNacimiento?: string | null;
      genero: "VARONES" | "DAMAS" | "MIXTO";
      tipoDocumento: "V" | "E" | "PASAPORTE";
      documento: string;
      procedenciaPais?: string;
      procedenciaEstado?: string | null;
      procedenciaCiudad?: string | null;
      postura?: "REGULAR" | "GOOFY";
      disciplinaPrincipal?: string | null;
      categoriaHabitual?: string | null;
      telefono?: string | null;
      biografia?: string | null;
    };

/**
 * Finaliza el alta de una cuenta nueva verificada con Google OAuth luego de elegir su perfil
 * (`FEDERACION`, `INDEPENDIENTE`, `JUEZ` o `SURFISTA`) y completar sus datos obligatorios.
 */
export async function completarRegistroGoogleAction(
  entrada: EntradaCompletarGoogle
): Promise<ResultadoCompletarGoogle> {
  const pendiente = await leerCookieGooglePendiente();
  if (!pendiente) {
    return {
      ok: false,
      error:
        "Tu verificación temporal con Google expiró. Vuelve a iniciar sesión con Google.",
    };
  }

  const emailGoogle = pendiente.email.toLowerCase();
  const existente = await db.query.usuarios.findFirst({
    where: eq(usuarios.email, emailGoogle),
    columns: { id: true, deletedAt: true },
  });
  if (existente) {
    return {
      ok: false,
      error: existente.deletedAt
        ? "Esta cuenta fue archivada anteriormente. Contacta al Super Administrador."
        : "Este correo ya se encuentra registrado. Inicia sesión normalmente.",
    };
  }

  const ip = extraerIpDeHeaders(await headers());
  const ahora = new Date().toISOString();
  let nuevoUsuarioId = "";
  let destino = "/panel";

  if (
    entrada.perfilSeleccionado === "FEDERACION" ||
    entrada.perfilSeleccionado === "INDEPENDIENTE"
  ) {
    const tipoOrgFinal =
      entrada.perfilSeleccionado === "INDEPENDIENTE"
        ? "ORGANIZADOR_INDEPENDIENTE"
        : entrada.tipoOrganizacion === "CLUB"
          ? "CLUB"
          : "FEDERACION";

    const val = ZodCompletarGoogleOrganizacionSchema.safeParse({
      nombreResponsable: entrada.nombreResponsable || pendiente.nombre,
      nombreOrganizacion: entrada.nombreOrganizacion,
      tipoOrganizacion: tipoOrgFinal,
      rif: entrada.rif,
      pais: entrada.pais || "VE",
      telefono: entrada.telefono || null,
    });
    if (!val.success) {
      const e = formatearErroresZod(val.error);
      return { ok: false, error: e.mensaje, campos: e.campos };
    }
    const d = val.data;

    const planConsulta = await db.query.planes.findFirst({
      where: eq(planes.slug, "consulta-gratuita"),
      columns: { id: true },
    });
    const slugBase = generarSlug(d.nombreOrganizacion) || "organizacion";
    const slugUnico = `${slugBase}-${crypto.randomUUID().slice(0, 6)}`;
    const rifNorm = normalizarRif(d.rif) ?? d.rif;

    const [nuevoCliente] = await db
      .insert(clientes)
      .values({
        nombre: d.nombreOrganizacion,
        slug: slugUnico,
        tipo: d.tipoOrganizacion,
        rif: rifNorm,
        pais: d.pais,
        emailContacto: emailGoogle,
        telefonoContacto: d.telefono?.trim() || null,
        logoUrl: pendiente.avatarUrl ?? null,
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
        email: emailGoogle,
        passwordHash: "OAUTH_GOOGLE_SIN_CLAVE",
        nombre: d.nombreResponsable,
        rol: "ADMIN_CLIENTE",
        clienteId: nuevoCliente.id,
        telefono: d.telefono?.trim() || null,
        avatarUrl: pendiente.avatarUrl ?? null,
        authProvider: "google",
        activo: true,
        passwordDebeCambiar: false,
        tokenVersion: 1,
        ultimoLoginAt: ahora,
      })
      .returning();

    await ServicioAuditoria.registrar({
      usuarioId: nuevoUsuario.id,
      usuarioNombre: nuevoUsuario.nombre,
      usuarioEmail: nuevoUsuario.email,
      usuarioRol: nuevoUsuario.rol,
      clienteId: nuevoCliente.id,
      accion: "REGISTRO_GOOGLE_COMPLETADO",
      entidad: "clientes",
      entidadId: nuevoCliente.id,
      datosDespues: { cliente: nuevoCliente, usuarioId: nuevoUsuario.id },
      motivo: `Alta vía Google con diálogo de selección (${d.tipoOrganizacion})`,
      ip,
    });

    nuevoUsuarioId = nuevoUsuario.id;
    destino = "/panel/cliente";
  } else if (entrada.perfilSeleccionado === "JUEZ") {
    const val = ZodPerfilJuradoSchema.safeParse({
      nombreCompleto: entrada.nombreCompleto || pendiente.nombre,
      tipoDocumento: entrada.tipoDocumento,
      documento: entrada.documento,
      cargo: entrada.cargo || "JUEZ DE PANEL",
      especialidad: entrada.especialidad || null,
      certificacion: entrada.certificacion || null,
      experienciaAnos: entrada.experienciaAnos ?? null,
      pais: entrada.pais || "VENEZUELA",
      ciudad: entrada.ciudad || null,
      telefono: entrada.telefono || null,
      biografia: entrada.biografia || null,
      publico: true,
      disponible: true,
    });
    if (!val.success) {
      const e = formatearErroresZod(val.error);
      return { ok: false, error: e.mensaje, campos: e.campos };
    }
    const d = val.data;
    const { tipoDocumento: tipoDocNorm, documento: docNorm } =
      normalizarDocumentoLibre(d.documento, d.tipoDocumento);
    if (!docNorm) {
      return {
        ok: false,
        error: "La cédula (V-/E-) o pasaporte es obligatoria para jueces.",
        campos: { documento: "Ingresa tu número de cédula o pasaporte." },
      };
    }

    const dupJurado = await db.query.perfilesJurado.findFirst({
      where: and(
        eq(perfilesJurado.documento, docNorm),
        isNull(perfilesJurado.deletedAt)
      ),
      columns: { id: true },
    });
    if (dupJurado) {
      return {
        ok: false,
        error: `Ya existe un jurado registrado con el documento ${docNorm}.`,
        campos: { documento: "Documento ya registrado en el sistema." },
      };
    }

    const [nuevoJuez] = await db
      .insert(usuarios)
      .values({
        email: emailGoogle,
        passwordHash: "OAUTH_GOOGLE_SIN_CLAVE",
        nombre: aMayusculas(d.nombreCompleto),
        rol: "JUEZ",
        clienteId: null,
        telefono: d.telefono?.trim() || null,
        avatarUrl: pendiente.avatarUrl ?? null,
        authProvider: "google",
        activo: true,
        passwordDebeCambiar: false,
        tokenVersion: 1,
        ultimoLoginAt: ahora,
      })
      .returning();

    const [fichaJuez] = await db
      .insert(perfilesJurado)
      .values({
        usuarioId: nuevoJuez.id,
        nombreCompleto: aMayusculas(d.nombreCompleto),
        tipoDocumento: tipoDocNorm,
        documento: docNorm,
        cargo: aMayusculas(d.cargo),
        especialidad: aMayusculasNullable(d.especialidad),
        certificacion: aMayusculasNullable(d.certificacion),
        experienciaAnos: d.experienciaAnos ?? null,
        pais: aMayusculasNullable(d.pais) ?? "VENEZUELA",
        ciudad: aMayusculasNullable(d.ciudad),
        biografia: d.biografia?.trim() || null,
        telefono: d.telefono?.trim() || null,
        fotoUrl: pendiente.avatarUrl ?? null,
        publico: true,
        disponible: true,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();

    await ServicioAuditoria.registrar({
      usuarioId: nuevoJuez.id,
      usuarioNombre: nuevoJuez.nombre,
      usuarioEmail: nuevoJuez.email,
      usuarioRol: nuevoJuez.rol,
      clienteId: null,
      accion: "REGISTRO_JUEZ_GOOGLE_COMPLETADO",
      entidad: "perfiles_jurado",
      entidadId: fichaJuez.id,
      datosDespues: { usuarioId: nuevoJuez.id, fichaJuez },
      motivo: "Alta de Juez vía Google con selección de rol",
      ip,
    });

    notificarCambioJurados("NUEVO_JUEZ_REGISTRADO", {
      usuarioId: nuevoJuez.id,
    });
    revalidatePath("/jurado");

    nuevoUsuarioId = nuevoJuez.id;
    destino = "/panel/juez";
  } else if (entrada.perfilSeleccionado === "SURFISTA") {
    const val = ZodPerfilSurfistaSchema.safeParse({
      nombre: entrada.nombre,
      apellido: entrada.apellido,
      fechaNacimiento: entrada.fechaNacimiento || null,
      genero: entrada.genero,
      tipoDocumento: entrada.tipoDocumento,
      documento: entrada.documento,
      nacionalidad: (entrada.procedenciaPais ?? "VE").slice(0, 2).toUpperCase() || "VE",
      procedenciaPais: entrada.procedenciaPais || "VENEZUELA",
      procedenciaEstado: entrada.procedenciaEstado || null,
      procedenciaCiudad: entrada.procedenciaCiudad || null,
      postura: entrada.postura ?? "REGULAR",
      disciplinaPrincipal: entrada.disciplinaPrincipal || "TABLA CORTA",
      categoriaHabitual: entrada.categoriaHabitual || null,
      telefono: entrada.telefono || null,
      biografia: entrada.biografia || null,
      publico: true,
    });
    if (!val.success) {
      const e = formatearErroresZod(val.error);
      return { ok: false, error: e.mensaje, campos: e.campos };
    }
    const d = val.data;
    const { tipoDocumento: tipoDocNorm, documento: docNorm } =
      normalizarDocumentoLibre(d.documento, d.tipoDocumento);
    if (!docNorm) {
      return {
        ok: false,
        error: "La cédula (V-/E-) o pasaporte es obligatoria para surfistas.",
        campos: { documento: "Ingresa tu número de cédula o pasaporte." },
      };
    }

    const dupSurfista = await db.query.surfistas.findFirst({
      where: and(
        eq(surfistas.documento, docNorm),
        isNull(surfistas.deletedAt)
      ),
    });
    if (dupSurfista?.usuarioId) {
      return {
        ok: false,
        error: `Ya existe una cuenta de surfista asociada al documento ${docNorm}.`,
        campos: { documento: "Documento ya vinculado a otra cuenta." },
      };
    }

    const nombreUp = aMayusculas(d.nombre);
    const apellidoUp = aMayusculas(d.apellido);

    const [nuevoSurfistaUsr] = await db
      .insert(usuarios)
      .values({
        email: emailGoogle,
        passwordHash: "OAUTH_GOOGLE_SIN_CLAVE",
        nombre: `${nombreUp} ${apellidoUp}`,
        rol: "SURFISTA",
        clienteId: null,
        telefono: d.telefono?.trim() || null,
        avatarUrl: pendiente.avatarUrl ?? null,
        authProvider: "google",
        activo: true,
        passwordDebeCambiar: false,
        tokenVersion: 1,
        ultimoLoginAt: ahora,
      })
      .returning();

    let fichaSurfistaId = "";
    if (dupSurfista) {
      const [vinculada] = await db
        .update(surfistas)
        .set({
          usuarioId: nuevoSurfistaUsr.id,
          nombre: nombreUp,
          apellido: apellidoUp,
          fechaNacimiento: d.fechaNacimiento ?? null,
          genero: d.genero,
          tipoDocumento: tipoDocNorm,
          documento: docNorm,
          nacionalidad: aMayusculasNullable(d.nacionalidad) ?? "VE",
          procedenciaPais: aMayusculasNullable(d.procedenciaPais) ?? "VENEZUELA",
          procedenciaEstado: aMayusculasNullable(d.procedenciaEstado),
          procedenciaCiudad: aMayusculasNullable(d.procedenciaCiudad),
          postura: d.postura,
          disciplinaPrincipal: aMayusculasNullable(d.disciplinaPrincipal),
          categoriaHabitual: aMayusculasNullable(d.categoriaHabitual),
          telefono: d.telefono?.trim() || null,
          biografia: d.biografia?.trim() || null,
          email: emailGoogle,
          fotoUrl: dupSurfista.fotoUrl ?? pendiente.avatarUrl ?? null,
          publico: true,
          activo: true,
          updatedAt: ahora,
        })
        .where(eq(surfistas.id, dupSurfista.id))
        .returning();
      fichaSurfistaId = vinculada.id;
    } else {
      const [creada] = await db
        .insert(surfistas)
        .values({
          usuarioId: nuevoSurfistaUsr.id,
          clienteId: null,
          nombre: nombreUp,
          apellido: apellidoUp,
          fechaNacimiento: d.fechaNacimiento ?? null,
          genero: d.genero,
          tipoDocumento: tipoDocNorm,
          documento: docNorm,
          nacionalidad: aMayusculasNullable(d.nacionalidad) ?? "VE",
          procedenciaPais: aMayusculasNullable(d.procedenciaPais) ?? "VENEZUELA",
          procedenciaEstado: aMayusculasNullable(d.procedenciaEstado),
          procedenciaCiudad: aMayusculasNullable(d.procedenciaCiudad),
          postura: d.postura,
          disciplinaPrincipal: aMayusculasNullable(d.disciplinaPrincipal),
          categoriaHabitual: aMayusculasNullable(d.categoriaHabitual),
          telefono: d.telefono?.trim() || null,
          biografia: d.biografia?.trim() || null,
          email: emailGoogle,
          fotoUrl: pendiente.avatarUrl ?? null,
          publico: true,
          activo: true,
          createdAt: ahora,
          updatedAt: ahora,
        })
        .returning();
      fichaSurfistaId = creada.id;
    }

    await ServicioAuditoria.registrar({
      usuarioId: nuevoSurfistaUsr.id,
      usuarioNombre: nuevoSurfistaUsr.nombre,
      usuarioEmail: nuevoSurfistaUsr.email,
      usuarioRol: nuevoSurfistaUsr.rol,
      clienteId: null,
      accion: "REGISTRO_SURFISTA_GOOGLE_COMPLETADO",
      entidad: "surfistas",
      entidadId: fichaSurfistaId,
      datosDespues: { usuarioId: nuevoSurfistaUsr.id, surfistaId: fichaSurfistaId },
      motivo: "Alta de Surfista vía Google con selección de rol",
      ip,
    });
    revalidatePath("/surfistas");

    nuevoUsuarioId = nuevoSurfistaUsr.id;
    destino = "/panel/surfista";
  }

  const tokenOnboarding = await emitirTokenOnboardingGoogle(nuevoUsuarioId);
  await signIn("credentials", {
    identificador: emailGoogle,
    password: `GOOGLE_ONBOARDING:${tokenOnboarding}`,
    redirect: false,
  });

  await limpiarCookiesGooglePendiente();
  revalidatePath("/panel");
  revalidatePath("/panel/super-admin");

  return {
    ok: true,
    redirectTo: destino,
  };
}

/**
 * Cancela el proceso de alta con Google y limpia las cookies temporales.
 */
export async function cancelarRegistroGoogleAction(): Promise<void> {
  await limpiarCookiesGooglePendiente();
  redirect("/login");
}

export type PerfilSugeridoCookie = PerfilGoogleOnboarding;
