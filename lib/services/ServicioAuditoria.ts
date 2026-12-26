import { and, desc, eq, like, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db/client";
import { auditoria } from "@/db/schema";
import { ServicioBase } from "./ServicioBase";

/** Claves sensibles que nunca deben persistirse en claro dentro de la bitácora. */
const CLAVES_SENSIBLES = new Set([
  "password",
  "passwordhash",
  "password_hash",
  "actual",
  "nueva",
  "confirmar",
  "token",
  "secret",
  "auth_secret",
]);

/**
 * Datos de entrada para registrar un evento en la bitácora de auditoría.
 */
export interface DatosRegistroAuditoria {
  usuarioId: string;
  usuarioNombre?: string | null;
  usuarioEmail?: string | null;
  usuarioRol?: string | null;
  clienteId?: string | null;
  accion: string;
  entidad: string;
  entidadId?: string | null;
  datosAntes?: unknown;
  datosDespues?: unknown;
  motivo?: string | null;
  detalles?: unknown;
  ip?: string | null;
}

/**
 * Filtros disponibles para consultar la bitácora de auditoría desde SUPER_ADMIN.
 */
export interface FiltrosAuditoria {
  rol?: string;
  accion?: string;
  entidad?: string;
  clienteId?: string;
  texto?: string;
  limite?: number;
  offset?: number;
}

/** Registro individual devuelto por la tabla de auditoría. */
export type RegistroAuditoria = typeof auditoria.$inferSelect;

/**
 * Respuesta paginada al consultar el historial de auditoría.
 */
export interface ResultadoListadoAuditoria {
  registros: RegistroAuditoria[];
  total: number;
  limite: number;
  offset: number;
}

/**
 * Redacta recursivamente campos confidenciales antes de serializar snapshots JSON.
 * @param valor - Estructura de datos a inspeccionar.
 * @returns Copia segura apta para JSON.stringify.
 */
function sanitizarParaAuditoria(valor: unknown): unknown {
  if (valor === null || valor === undefined) {
    return valor;
  }
  if (Array.isArray(valor)) {
    return valor.map((item) => sanitizarParaAuditoria(item));
  }
  if (typeof valor === "object") {
    const salida: Record<string, unknown> = {};
    for (const [clave, val] of Object.entries(valor as Record<string, unknown>)) {
      if (CLAVES_SENSIBLES.has(clave.toLowerCase())) {
        salida[clave] = "[REDACTADO]";
      } else {
        salida[clave] = sanitizarParaAuditoria(val);
      }
    }
    return salida;
  }
  return valor;
}

/**
 * Serializa de forma segura un objeto o texto a JSON para columnas de auditoría.
 * @param valor - Snapshot o detalle a serializar.
 * @returns Cadena JSON o null si no existe contenido.
 */
function serializarCampoAuditoria(valor: unknown): string | null {
  if (valor === undefined || valor === null) {
    return null;
  }
  if (typeof valor === "string") {
    return valor;
  }
  try {
    return JSON.stringify(sanitizarParaAuditoria(valor));
  } catch {
    return JSON.stringify({ errorSerializacion: "No se pudo serializar el objeto" });
  }
}

/**
 * Servicio POO encargado de la trazabilidad integral del sistema.
 * Registra snapshots antes/después de cada mutación administrativa y de negocio,
 * y permite su consulta filtrada por SUPER_ADMIN.
 */
export class ServicioAuditoria extends ServicioBase {
  /**
   * Inserta un nuevo registro auditable en la base de datos.
   * @param datos - Información del actor, acción, entidad, snapshots e IP.
   * @returns Registro insertado en la tabla `auditoria`.
   */
  public static async registrar(
    datos: DatosRegistroAuditoria
  ): Promise<RegistroAuditoria> {
    const [insertado] = await db
      .insert(auditoria)
      .values({
        usuarioId: datos.usuarioId,
        usuarioNombre: datos.usuarioNombre ?? null,
        usuarioEmail: datos.usuarioEmail ?? null,
        usuarioRol: datos.usuarioRol ?? null,
        clienteId: datos.clienteId ?? null,
        accion: datos.accion,
        entidad: datos.entidad,
        entidadId: datos.entidadId ?? null,
        datosAntes: serializarCampoAuditoria(datos.datosAntes),
        datosDespues: serializarCampoAuditoria(datos.datosDespues),
        motivo: datos.motivo ?? null,
        detalles: serializarCampoAuditoria(datos.detalles),
        ip: datos.ip ?? null,
      })
      .returning();

    return insertado;
  }

  /**
   * Consulta el historial de auditoría con filtros por rol, acción, entidad, cliente o texto libre.
   * @param filtros - Criterios de filtrado y paginación.
   * @returns Registros ordenados cronológicamente de más reciente a más antiguo.
   */
  public static async listarAuditoria(
    filtros: FiltrosAuditoria = {}
  ): Promise<ResultadoListadoAuditoria> {
    const limite = Math.min(Math.max(filtros.limite ?? 100, 1), 500);
    const offset = Math.max(filtros.offset ?? 0, 0);

    const condiciones: SQL[] = [];

    if (filtros.rol?.trim()) {
      condiciones.push(eq(auditoria.usuarioRol, filtros.rol.trim()));
    }
    if (filtros.accion?.trim()) {
      condiciones.push(eq(auditoria.accion, filtros.accion.trim()));
    }
    if (filtros.entidad?.trim()) {
      condiciones.push(eq(auditoria.entidad, filtros.entidad.trim()));
    }
    if (filtros.clienteId?.trim()) {
      condiciones.push(eq(auditoria.clienteId, filtros.clienteId.trim()));
    }
    if (filtros.texto?.trim()) {
      const patron = `%${filtros.texto.trim()}%`;
      const filtroTexto = or(
        like(auditoria.usuarioNombre, patron),
        like(auditoria.usuarioEmail, patron),
        like(auditoria.accion, patron),
        like(auditoria.entidad, patron),
        like(auditoria.entidadId, patron),
        like(auditoria.motivo, patron),
        like(auditoria.detalles, patron)
      );
      if (filtroTexto) {
        condiciones.push(filtroTexto);
      }
    }

    const whereClause = condiciones.length > 0 ? and(...condiciones) : undefined;

    const [registros, conteo] = await Promise.all([
      db
        .select()
        .from(auditoria)
        .where(whereClause)
        .orderBy(desc(auditoria.createdAt))
        .limit(limite)
        .offset(offset),
      db
        .select({ total: sql<number>`count(*)` })
        .from(auditoria)
        .where(whereClause),
    ]);

    return {
      registros,
      total: Number(conteo[0]?.total ?? 0),
      limite,
      offset,
    };
  }

  /**
   * Método de instancia que delega en el registro estático de auditoría.
   * @param datos - Información del evento auditable.
   * @returns Registro insertado en bitácora.
   */
  public async registrar(
    datos: DatosRegistroAuditoria
  ): Promise<RegistroAuditoria> {
    return ServicioAuditoria.registrar(datos);
  }

  /**
   * Método de instancia que consulta el historial filtrado de auditoría.
   * @param filtros - Criterios de búsqueda y paginación.
   * @returns Resultado paginado de auditoría.
   */
  public async listarAuditoria(
    filtros: FiltrosAuditoria = {}
  ): Promise<ResultadoListadoAuditoria> {
    return ServicioAuditoria.listarAuditoria(filtros);
  }
}
