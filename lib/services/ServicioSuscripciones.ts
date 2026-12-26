import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db/client";
import { clientes, declaracionesPago, planes } from "@/db/schema";
import {
  ZodDeclaracionPagoSchema,
  formatearErroresZod,
  type DeclaracionPagoInput,
} from "@/lib/validations";
import type { RolUsuario } from "@/types/next-auth";
import { ServicioAuditoria } from "./ServicioAuditoria";
import { ServicioBase } from "./ServicioBase";
import { ServicioConfiguracion } from "./ServicioConfiguracion";
import { ServicioTasaBcv } from "./ServicioTasaBcv";

/** Registro de declaración de pago en base de datos. */
export type DeclaracionPago = typeof declaracionesPago.$inferSelect;
/** Registro de cliente/organización en base de datos. */
export type ClienteSuscripcion = typeof clientes.$inferSelect;

/**
 * Datos mínimos del usuario que ejecuta operaciones de suscripción.
 */
export interface ActorSuscripcion {
  id: string;
  nombre?: string | null;
  name?: string | null;
  email?: string | null;
  rol: RolUsuario;
  clienteId: string | null;
  esDemo?: boolean;
}

/**
 * Datos editables de vigencia y estado comercial de un cliente por SUPER_ADMIN.
 */
export interface DatosEditarVigenciaCliente {
  estadoSuscripcion?:
    | "CONSULTA_GRATUITA"
    | "PENDIENTE_PAGO"
    | "ACTIVO"
    | "VENCIDO"
    | "SUSPENDIDO";
  temporadaPlan?: "GRATUITO" | "ANUAL" | "TRIANUAL";
  suscripcionInicioAt?: string | null;
  suscripcionFinAt?: string | null;
  planId?: string | null;
  activo?: boolean;
  motivo?: string;
}

/**
 * Suma meses exactos en UTC conservando el último día válido del mes destino
 * (por ejemplo, 29 de febrero + 12 meses = 28 de febrero).
 * @param fechaBase - Fecha exacta de aprobación del pago.
 * @param meses - Cantidad de meses a sumar (12 o 36 por defecto).
 * @returns Nueva instancia Date con la fecha exacta de expiración.
 */
export function sumarMesesExactosUtc(fechaBase: Date, meses: number): Date {
  const resultado = new Date(fechaBase.getTime());
  const diaOriginal = resultado.getUTCDate();
  resultado.setUTCMonth(resultado.getUTCMonth() + meses);
  if (resultado.getUTCDate() !== diaOriginal) {
    resultado.setUTCDate(0);
  }
  return resultado;
}

/**
 * Servicio POO encargado del ciclo de vida de suscripciones, reporte de pagos
 * (Pago Móvil BCV / USDT ERC-20), aprobación con cálculo exacto de vigencia
 * y auditoría completa de cambios comerciales.
 */
export class ServicioSuscripciones extends ServicioBase {
  /**
   * Registra una nueva declaración de pago de temporada (Anual o 3 Años).
   * Valida que el usuario/cliente no sea DEMO, calcula el monto USD y en Bs
   * con la tasa BCV vigente si aplica Pago Móvil, y marca al cliente como
   * `PENDIENTE_PAGO` si estaba en `CONSULTA_GRATUITA` o `VENCIDO`.
   * @param datos - Información del pago reportado validada con Zod.
   * @param usuario - Usuario solicitante autenticado.
   * @param ip - Dirección IP opcional para auditoría.
   * @returns Declaración de pago insertada en estado `PENDIENTE`.
   */
  public static async crearDeclaracionPago(
    datos: DeclaracionPagoInput,
    usuario: ActorSuscripcion,
    ip?: string | null
  ): Promise<DeclaracionPago> {
    if (usuario.rol === "DEMO" || usuario.esDemo) {
      throw new Error(
        "El usuario de demostración es de solo lectura y no puede reportar pagos."
      );
    }

    const validacion = ZodDeclaracionPagoSchema.safeParse(datos);
    if (!validacion.success) {
      throw new Error(formatearErroresZod(validacion.error).mensaje);
    }
    const payload = validacion.data;

    const clienteObjetivoId =
      usuario.rol === "SUPER_ADMIN" && payload.clienteId
        ? payload.clienteId
        : usuario.clienteId;

    if (!clienteObjetivoId) {
      throw new Error(
        "Tu usuario no está asociado a una organización cliente para reportar pagos."
      );
    }

    if (usuario.rol !== "SUPER_ADMIN" && usuario.rol !== "ADMIN_CLIENTE") {
      throw new Error(
        "Solo el administrador de la organización puede reportar pagos de suscripción."
      );
    }

    const clienteAntes = await db.query.clientes.findFirst({
      where: eq(clientes.id, clienteObjetivoId),
    });

    if (!clienteAntes || clienteAntes.deletedAt) {
      throw new Error("La organización cliente no existe o fue eliminada.");
    }

    if (clienteAntes.esDemo) {
      throw new Error(
        "La organización de demostración no admite declaraciones de pago ni cambios de plan."
      );
    }

    const config = await ServicioConfiguracion.obtenerConfiguracion();
    const montoUsd =
      payload.planTemporada === "TRIANUAL"
        ? Number(config.precio3AnosUsd)
        : Number(config.precioAnualUsd);

    let tasaBcv: number | null = null;
    let montoBs: number | null = null;

    if (payload.metodoPago === "PAGO_MOVIL") {
      const resultadoBcv = await ServicioTasaBcv.obtenerTasaActual();
      tasaBcv = resultadoBcv.tasa;
      montoBs = Math.round(montoUsd * tasaBcv * 100) / 100;
    }

    const [declaracionCreada] = await db
      .insert(declaracionesPago)
      .values({
        clienteId: clienteAntes.id,
        usuarioId: usuario.id,
        planTemporada: payload.planTemporada,
        metodoPago: payload.metodoPago,
        montoUsd,
        tasaBcv,
        montoBs,
        referencia: payload.referencia,
        bancoORedOrigen: payload.bancoORedOrigen ?? null,
        fechaPagoReportada: payload.fechaPagoReportada,
        notasUsuario: payload.notasUsuario ?? null,
        estado: "PENDIENTE",
      })
      .returning();

    let clienteDespues = clienteAntes;
    if (
      clienteAntes.estadoSuscripcion === "CONSULTA_GRATUITA" ||
      clienteAntes.estadoSuscripcion === "VENCIDO"
    ) {
      const [actualizado] = await db
        .update(clientes)
        .set({
          estadoSuscripcion: "PENDIENTE_PAGO",
          updatedAt: new Date().toISOString(),
        })
        .where(eq(clientes.id, clienteAntes.id))
        .returning();
      if (actualizado) {
        clienteDespues = actualizado;
      }
    }

    await ServicioAuditoria.registrar({
      usuarioId: usuario.id,
      usuarioNombre: usuario.nombre ?? usuario.name ?? null,
      usuarioEmail: usuario.email ?? null,
      usuarioRol: usuario.rol,
      clienteId: clienteAntes.id,
      accion: "CREAR_DECLARACION_PAGO",
      entidad: "declaraciones_pago",
      entidadId: declaracionCreada.id,
      datosAntes: { cliente: clienteAntes },
      datosDespues: { declaracion: declaracionCreada, cliente: clienteDespues },
      detalles: {
        planTemporada: payload.planTemporada,
        metodoPago: payload.metodoPago,
        montoUsd,
        tasaBcv,
        montoBs,
      },
      ip: ip ?? null,
    });

    return declaracionCreada;
  }

  /**
   * Aprueba una declaración de pago (exclusivo SUPER_ADMIN) y activa la vigencia
   * exacta por `mesesAnual` o `meses3Anos` contados desde el instante de aprobación.
   * @param declaracionId - ID de la declaración en estado `PENDIENTE`.
   * @param adminUsuario - Administrador global `SUPER_ADMIN`.
   * @param ip - Dirección IP opcional para auditoría.
   * @returns Declaración aprobada y registro actualizado del cliente.
   */
  public static async aprobarDeclaracionPago(
    declaracionId: string,
    adminUsuario: ActorSuscripcion,
    ip?: string | null
  ): Promise<{ declaracion: DeclaracionPago; cliente: ClienteSuscripcion }> {
    if (adminUsuario.rol !== "SUPER_ADMIN") {
      throw new Error(
        "Acceso denegado: solo SUPER_ADMIN puede aprobar declaraciones de pago."
      );
    }

    const declaracionAntes = await db.query.declaracionesPago.findFirst({
      where: eq(declaracionesPago.id, declaracionId),
    });

    if (!declaracionAntes) {
      throw new Error("No se encontró la declaración de pago solicitada.");
    }

    if (declaracionAntes.estado !== "PENDIENTE") {
      throw new Error(
        `La declaración ya fue procesada anteriormente (estado actual: ${declaracionAntes.estado}).`
      );
    }

    const clienteAntes = await db.query.clientes.findFirst({
      where: eq(clientes.id, declaracionAntes.clienteId),
    });

    if (!clienteAntes || clienteAntes.deletedAt) {
      throw new Error("La organización asociada al pago no existe o fue eliminada.");
    }

    if (clienteAntes.esDemo) {
      throw new Error("No es posible activar suscripciones sobre la cuenta DEMO.");
    }

    const config = await ServicioConfiguracion.obtenerConfiguracion();
    const mesesVigencia =
      declaracionAntes.planTemporada === "TRIANUAL"
        ? Number(config.meses3Anos)
        : Number(config.mesesAnual);

    const fechaAprobacion = new Date();
    const vigenciaDesde = fechaAprobacion.toISOString();
    const vigenciaHasta = sumarMesesExactosUtc(
      fechaAprobacion,
      mesesVigencia
    ).toISOString();

    const planCorrespondiente = await db.query.planes.findFirst({
      where: eq(planes.temporada, declaracionAntes.planTemporada),
    });

    const [declaracionDespues] = await db
      .update(declaracionesPago)
      .set({
        estado: "APROBADO",
        revisadoPorId: adminUsuario.id,
        fechaAprobacion: vigenciaDesde,
        vigenciaDesde,
        vigenciaHasta,
        motivoRechazo: null,
        updatedAt: vigenciaDesde,
      })
      .where(eq(declaracionesPago.id, declaracionId))
      .returning();

    const [clienteDespues] = await db
      .update(clientes)
      .set({
        estadoSuscripcion: "ACTIVO",
        temporadaPlan: declaracionAntes.planTemporada,
        planId: planCorrespondiente?.id ?? clienteAntes.planId,
        suscripcionInicioAt: vigenciaDesde,
        suscripcionFinAt: vigenciaHasta,
        suspendidoAt: null,
        activo: true,
        updatedAt: vigenciaDesde,
      })
      .where(eq(clientes.id, clienteAntes.id))
      .returning();

    await ServicioAuditoria.registrar({
      usuarioId: adminUsuario.id,
      usuarioNombre: adminUsuario.nombre ?? adminUsuario.name ?? null,
      usuarioEmail: adminUsuario.email ?? null,
      usuarioRol: adminUsuario.rol,
      clienteId: clienteAntes.id,
      accion: "APROBAR_DECLARACION_PAGO",
      entidad: "declaraciones_pago",
      entidadId: declaracionId,
      datosAntes: { declaracion: declaracionAntes, cliente: clienteAntes },
      datosDespues: { declaracion: declaracionDespues, cliente: clienteDespues },
      motivo: `Aprobación de temporada ${declaracionAntes.planTemporada} (${mesesVigencia} meses)`,
      ip: ip ?? null,
    });

    return {
      declaracion: declaracionDespues,
      cliente: clienteDespues,
    };
  }

  /**
   * Rechaza una declaración de pago (exclusivo SUPER_ADMIN) indicando un motivo auditable.
   * Restaura el estado previo del cliente sin quitarle su acceso de consulta gratuita.
   * @param declaracionId - ID de la declaración a rechazar.
   * @param motivo - Justificación visible para el cliente y auditoría.
   * @param adminUsuario - Administrador global `SUPER_ADMIN`.
   * @param ip - Dirección IP opcional para auditoría.
   * @returns Declaración actualizada con estado `RECHAZADO` y cliente resultante.
   */
  public static async rechazarDeclaracionPago(
    declaracionId: string,
    motivo: string,
    adminUsuario: ActorSuscripcion,
    ip?: string | null
  ): Promise<{ declaracion: DeclaracionPago; cliente: ClienteSuscripcion | null }> {
    if (adminUsuario.rol !== "SUPER_ADMIN") {
      throw new Error(
        "Acceso denegado: solo SUPER_ADMIN puede rechazar declaraciones de pago."
      );
    }

    const motivoLimpio = motivo.trim();
    if (motivoLimpio.length < 3) {
      throw new Error(
        "Debes proporcionar un motivo válido (mínimo 3 caracteres) para rechazar el pago."
      );
    }

    const declaracionAntes = await db.query.declaracionesPago.findFirst({
      where: eq(declaracionesPago.id, declaracionId),
    });

    if (!declaracionAntes) {
      throw new Error("No se encontró la declaración de pago solicitada.");
    }

    if (declaracionAntes.estado !== "PENDIENTE") {
      throw new Error(
        `La declaración ya fue procesada anteriormente (estado actual: ${declaracionAntes.estado}).`
      );
    }

    const clienteAntes = await db.query.clientes.findFirst({
      where: eq(clientes.id, declaracionAntes.clienteId),
    });

    const ahora = new Date().toISOString();
    const [declaracionDespues] = await db
      .update(declaracionesPago)
      .set({
        estado: "RECHAZADO",
        revisadoPorId: adminUsuario.id,
        motivoRechazo: motivoLimpio,
        updatedAt: ahora,
      })
      .where(eq(declaracionesPago.id, declaracionId))
      .returning();

    let clienteDespues = clienteAntes ?? null;
    if (clienteAntes && clienteAntes.estadoSuscripcion === "PENDIENTE_PAGO") {
      const otrasPendientes = await db.query.declaracionesPago.findFirst({
        where: and(
          eq(declaracionesPago.clienteId, clienteAntes.id),
          eq(declaracionesPago.estado, "PENDIENTE"),
          ne(declaracionesPago.id, declaracionId)
        ),
      });

      if (!otrasPendientes) {
        const estabaVencido =
          Boolean(clienteAntes.suscripcionFinAt) &&
          new Date(clienteAntes.suscripcionFinAt!).getTime() <= Date.now();
        const estadoRestaurado = estabaVencido ? "VENCIDO" : "CONSULTA_GRATUITA";

        const [actualizado] = await db
          .update(clientes)
          .set({
            estadoSuscripcion: estadoRestaurado,
            updatedAt: ahora,
          })
          .where(eq(clientes.id, clienteAntes.id))
          .returning();
        if (actualizado) {
          clienteDespues = actualizado;
        }
      }
    }

    await ServicioAuditoria.registrar({
      usuarioId: adminUsuario.id,
      usuarioNombre: adminUsuario.nombre ?? adminUsuario.name ?? null,
      usuarioEmail: adminUsuario.email ?? null,
      usuarioRol: adminUsuario.rol,
      clienteId: declaracionAntes.clienteId,
      accion: "RECHAZAR_DECLARACION_PAGO",
      entidad: "declaraciones_pago",
      entidadId: declaracionId,
      datosAntes: { declaracion: declaracionAntes, cliente: clienteAntes },
      datosDespues: { declaracion: declaracionDespues, cliente: clienteDespues },
      motivo: motivoLimpio,
      ip: ip ?? null,
    });

    return {
      declaracion: declaracionDespues,
      cliente: clienteDespues,
    };
  }

  /**
   * Edita manualmente la vigencia, plan o estado de suscripción de un cliente
   * (exclusivo SUPER_ADMIN) registrando snapshot antes/después en auditoría.
   * @param clienteId - ID del cliente a modificar.
   * @param datos - Nuevos parámetros de vigencia o estado comercial.
   * @param adminUsuario - Administrador global `SUPER_ADMIN`.
   * @param ip - Dirección IP opcional para auditoría.
   * @returns Registro actualizado del cliente.
   */
  public static async editarVigenciaCliente(
    clienteId: string,
    datos: DatosEditarVigenciaCliente,
    adminUsuario: ActorSuscripcion,
    ip?: string | null
  ): Promise<ClienteSuscripcion> {
    if (adminUsuario.rol !== "SUPER_ADMIN") {
      throw new Error(
        "Acceso denegado: solo SUPER_ADMIN puede editar la vigencia de un cliente."
      );
    }

    const clienteAntes = await db.query.clientes.findFirst({
      where: eq(clientes.id, clienteId),
    });

    if (!clienteAntes || clienteAntes.deletedAt) {
      throw new Error("No se encontró la organización cliente solicitada.");
    }

    if (clienteAntes.esDemo) {
      throw new Error(
        "La organización de demostración mantiene estado fijo y no puede editarse."
      );
    }

    const ahora = new Date().toISOString();
    const { motivo, ...campos } = datos;

    if (
      campos.suscripcionInicioAt &&
      campos.suscripcionFinAt &&
      new Date(campos.suscripcionFinAt).getTime() <=
        new Date(campos.suscripcionInicioAt).getTime()
    ) {
      throw new Error(
        "La fecha de fin de vigencia debe ser posterior a la fecha de inicio."
      );
    }

    const suspendidoAt =
      campos.estadoSuscripcion === "SUSPENDIDO"
        ? clienteAntes.suspendidoAt ?? ahora
        : campos.estadoSuscripcion
          ? null
          : clienteAntes.suspendidoAt;

    const [clienteDespues] = await db
      .update(clientes)
      .set({
        ...campos,
        suspendidoAt,
        updatedAt: ahora,
      })
      .where(eq(clientes.id, clienteId))
      .returning();

    await ServicioAuditoria.registrar({
      usuarioId: adminUsuario.id,
      usuarioNombre: adminUsuario.nombre ?? adminUsuario.name ?? null,
      usuarioEmail: adminUsuario.email ?? null,
      usuarioRol: adminUsuario.rol,
      clienteId,
      accion: "EDITAR_VIGENCIA_CLIENTE",
      entidad: "clientes",
      entidadId: clienteId,
      datosAntes: clienteAntes,
      datosDespues: clienteDespues,
      motivo: motivo ?? "Ajuste manual de vigencia o estado de suscripción",
      ip: ip ?? null,
    });

    return clienteDespues;
  }

  /**
   * Lista declaraciones de pago filtradas opcionalmente por cliente o estado.
   * @param filtros - Filtros opcionales (`clienteId`, `estado`).
   * @returns Declaraciones ordenadas de más reciente a más antigua.
   */
  public static async listarDeclaraciones(filtros?: {
    clienteId?: string;
    estado?: "PENDIENTE" | "APROBADO" | "RECHAZADO";
  }): Promise<DeclaracionPago[]> {
    const condiciones = [];
    if (filtros?.clienteId) {
      condiciones.push(eq(declaracionesPago.clienteId, filtros.clienteId));
    }
    if (filtros?.estado) {
      condiciones.push(eq(declaracionesPago.estado, filtros.estado));
    }

    return db
      .select()
      .from(declaracionesPago)
      .where(condiciones.length > 0 ? and(...condiciones) : undefined)
      .orderBy(desc(declaracionesPago.createdAt));
  }

  /** @see ServicioSuscripciones.crearDeclaracionPago */
  public async crearDeclaracionPago(
    datos: DeclaracionPagoInput,
    usuario: ActorSuscripcion,
    ip?: string | null
  ): Promise<DeclaracionPago> {
    return ServicioSuscripciones.crearDeclaracionPago(datos, usuario, ip);
  }

  /** @see ServicioSuscripciones.aprobarDeclaracionPago */
  public async aprobarDeclaracionPago(
    declaracionId: string,
    adminUsuario: ActorSuscripcion,
    ip?: string | null
  ): Promise<{ declaracion: DeclaracionPago; cliente: ClienteSuscripcion }> {
    return ServicioSuscripciones.aprobarDeclaracionPago(
      declaracionId,
      adminUsuario,
      ip
    );
  }

  /** @see ServicioSuscripciones.rechazarDeclaracionPago */
  public async rechazarDeclaracionPago(
    declaracionId: string,
    motivo: string,
    adminUsuario: ActorSuscripcion,
    ip?: string | null
  ): Promise<{ declaracion: DeclaracionPago; cliente: ClienteSuscripcion | null }> {
    return ServicioSuscripciones.rechazarDeclaracionPago(
      declaracionId,
      motivo,
      adminUsuario,
      ip
    );
  }

  /** @see ServicioSuscripciones.editarVigenciaCliente */
  public async editarVigenciaCliente(
    clienteId: string,
    datos: DatosEditarVigenciaCliente,
    adminUsuario: ActorSuscripcion,
    ip?: string | null
  ): Promise<ClienteSuscripcion> {
    return ServicioSuscripciones.editarVigenciaCliente(
      clienteId,
      datos,
      adminUsuario,
      ip
    );
  }

  /** @see ServicioSuscripciones.listarDeclaraciones */
  public async listarDeclaraciones(filtros?: {
    clienteId?: string;
    estado?: "PENDIENTE" | "APROBADO" | "RECHAZADO";
  }): Promise<DeclaracionPago[]> {
    return ServicioSuscripciones.listarDeclaraciones(filtros);
  }
}
