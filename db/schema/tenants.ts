import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Configuración global SaaS administrada por SUPER_ADMIN.
 * Controla precios, cuentas receptoras, modo de tasa BCV y marca visible.
 */
export const configuracionSaas = sqliteTable("configuracion_saas", {
  id: text("id").primaryKey().default("global"),
  nombrePlataforma: text("nombre_plataforma").notNull().default("SISTEMAS JH"),
  subtituloMarca: text("subtitulo_marca")
    .notNull()
    .default("Puerto Surf · Emprendimiento José Herrera"),
  precioAnualUsd: real("precio_anual_usd").notNull().default(350),
  mesesAnual: integer("meses_anual").notNull().default(12),
  precio3AnosUsd: real("precio_3_anos_usd").notNull().default(750),
  meses3Anos: integer("meses_3_anos").notNull().default(36),
  pagoMovilBanco: text("pago_movil_banco").notNull().default("0102"),
  pagoMovilCedulaRif: text("pago_movil_cedula_rif").notNull().default("15949430"),
  pagoMovilTelefono: text("pago_movil_telefono").notNull().default("04141448515"),
  pagoMovilTitular: text("pago_movil_titular")
    .notNull()
    .default("SISTEMAS JH · José Herrera"),
  usdtRed: text("usdt_red").notNull().default("Ethereum (ERC-20)"),
  usdtDireccion: text("usdt_direccion")
    .notNull()
    .default("0x3556f3157068ea5287244a1c13276873c29af0d3"),
  bcvModo: text("bcv_modo", { enum: ["AUTO", "MANUAL"] })
    .notNull()
    .default("AUTO"),
  bcvTasaManual: real("bcv_tasa_manual"),
  bcvUltimaTasa: real("bcv_ultima_tasa"),
  bcvUltimaActualizacion: text("bcv_ultima_actualizacion"),
  consultaGratuitaActiva: integer("consulta_gratuita_activa", { mode: "boolean" })
    .notNull()
    .default(true),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedBy: text("updated_by"),
});

/**
 * Planes comerciales disponibles en la plataforma.
 */
export const planes = sqliteTable("planes", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  nombre: text("nombre").notNull(),
  slug: text("slug").notNull().unique(),
  descripcion: text("descripcion"),
  temporada: text("temporada", { enum: ["CONSULTA", "ANUAL", "TRIANUAL"] })
    .notNull()
    .default("ANUAL"),
  precioUsdCents: integer("precio_usd_cents").notNull().default(35000),
  duracionMeses: integer("duracion_meses").notNull().default(12),
  maxEventosActivos: integer("max_eventos_activos").notNull().default(10),
  maxSurfistas: integer("max_surfistas").notNull().default(500),
  maxJueces: integer("max_jueces").notNull().default(15),
  modulos: text("modulos").notNull().default("[]"),
  activo: integer("activo", { mode: "boolean" }).notNull().default(true),
  destacado: integer("destacado", { mode: "boolean" }).notNull().default(false),
  orden: integer("orden").notNull().default(0),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

/**
 * Clientes multi-tenant (federaciones, clubes, organizadores y entorno demo).
 */
export const clientes = sqliteTable("clientes", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  nombre: text("nombre").notNull(),
  slug: text("slug").notNull().unique(),
  tipo: text("tipo", {
    enum: ["FEDERACION", "CLUB", "ORGANIZADOR_INDEPENDIENTE"],
  }).notNull(),
  rif: text("rif"),
  pais: text("pais").notNull().default("VE"),
  emailContacto: text("email_contacto").notNull(),
  telefonoContacto: text("telefono_contacto"),
  logoUrl: text("logo_url"),
  planId: text("plan_id").references(() => planes.id),
  temporadaPlan: text("temporada_plan", { enum: ["GRATUITO", "ANUAL", "TRIANUAL"] })
    .notNull()
    .default("GRATUITO"),
  estadoSuscripcion: text("estado_suscripcion", {
    enum: ["CONSULTA_GRATUITA", "PENDIENTE_PAGO", "ACTIVO", "VENCIDO", "SUSPENDIDO"],
  })
    .notNull()
    .default("CONSULTA_GRATUITA"),
  esDemo: integer("es_demo", { mode: "boolean" }).notNull().default(false),
  suscripcionInicioAt: text("suscripcion_inicio_at"),
  suscripcionFinAt: text("suscripcion_fin_at"),
  suspendidoAt: text("suspendido_at"),
  activo: integer("activo", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  deletedAt: text("deleted_at"),
});

/**
 * Declaraciones de pago reportadas por federaciones mediante Pago Móvil o USDT ERC-20.
 * La vigencia inicia exactamente desde la fecha de aprobación por SUPER_ADMIN.
 */
export const declaracionesPago = sqliteTable("declaraciones_pago", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  clienteId: text("cliente_id")
    .notNull()
    .references(() => clientes.id, { onDelete: "cascade" }),
  usuarioId: text("usuario_id").notNull(),
  planTemporada: text("plan_temporada", { enum: ["ANUAL", "TRIANUAL"] }).notNull(),
  metodoPago: text("metodo_pago", { enum: ["PAGO_MOVIL", "USDT_ERC20"] }).notNull(),
  montoUsd: real("monto_usd").notNull(),
  tasaBcv: real("tasa_bcv"),
  montoBs: real("monto_bs"),
  referencia: text("referencia").notNull(),
  bancoORedOrigen: text("banco_o_red_origen"),
  fechaPagoReportada: text("fecha_pago_reportada").notNull(),
  notasUsuario: text("notas_usuario"),
  estado: text("estado", { enum: ["PENDIENTE", "APROBADO", "RECHAZADO"] })
    .notNull()
    .default("PENDIENTE"),
  revisadoPorId: text("revisado_por_id"),
  fechaAprobacion: text("fecha_aprobacion"),
  vigenciaDesde: text("vigencia_desde"),
  vigenciaHasta: text("vigencia_hasta"),
  motivoRechazo: text("motivo_rechazo"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});
