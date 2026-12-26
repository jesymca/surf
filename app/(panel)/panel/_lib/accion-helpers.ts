import { headers } from "next/headers";
import { ErrorPermisos, type UsuarioSesion } from "@/lib/permissions";
import { ServicioAuditoria } from "@/lib/services/ServicioAuditoria";

/** Respuesta estandarizada para todas las Server Actions del panel privado. */
export type ResultadoAccion<T = undefined> =
  | { ok: true; mensaje?: string; datos?: T }
  | { ok: false; error: string };

/**
 * Extrae la IP del solicitante desde cabeceras de Next.js de forma segura.
 */
export async function obtenerIpSolicitud(): Promise<string | null> {
  try {
    const cabeceras = await headers();
    const forwarded = cabeceras.get("x-forwarded-for");
    if (forwarded) {
      return forwarded.split(",")[0]?.trim() || null;
    }
    return cabeceras.get("x-real-ip") || null;
  } catch {
    return null;
  }
}

/**
 * Registra un evento en la bitácora de auditoría con los metadatos del actor actual.
 */
export async function auditarAccionPanel(params: {
  usuario: UsuarioSesion;
  clienteId?: string | null;
  accion: string;
  entidad: string;
  entidadId?: string | null;
  datosAntes?: unknown;
  datosDespues?: unknown;
  motivo?: string | null;
  detalles?: unknown;
}) {
  const ip = await obtenerIpSolicitud();
  await ServicioAuditoria.registrar({
    usuarioId: params.usuario.id,
    usuarioNombre: params.usuario.name ?? null,
    usuarioEmail: params.usuario.email ?? null,
    usuarioRol: params.usuario.rol,
    clienteId:
      params.clienteId !== undefined
        ? params.clienteId
        : params.usuario.clienteId,
    accion: params.accion,
    entidad: params.entidad,
    entidadId: params.entidadId ?? null,
    datosAntes: params.datosAntes,
    datosDespues: params.datosDespues,
    motivo: params.motivo ?? null,
    detalles: params.detalles,
    ip,
  });
}

/**
 * Convierte cualquier excepción capturada en una respuesta controlada en español.
 */
export function manejarErrorAccion(
  error: unknown,
  mensajeRespaldo = "No se pudo completar la operación solicitada."
): { ok: false; error: string } {
  if (error instanceof ErrorPermisos) {
    return { ok: false, error: error.message };
  }
  if (error instanceof Error && error.message) {
    return { ok: false, error: error.message };
  }
  return { ok: false, error: mensajeRespaldo };
}

/**
 * Construye el objeto ActorSuscripcion esperado por ServicioSuscripciones y ServicioConfiguracion.
 */
export function aActorServicio(usuario: UsuarioSesion) {
  return {
    id: usuario.id,
    nombre: usuario.name ?? null,
    name: usuario.name ?? null,
    email: usuario.email ?? null,
    rol: usuario.rol,
    clienteId: usuario.clienteId,
    esDemo: usuario.esDemo,
  };
}
