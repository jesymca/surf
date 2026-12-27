import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { usuarios } from "./auth";
import { clientes } from "./tenants";

/**
 * Playas o sedes donde se disputan los campeonatos.
 */
export const playas = sqliteTable("playas", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  clienteId: text("cliente_id")
    .notNull()
    .references(() => clientes.id, { onDelete: "cascade" }),
  nombre: text("nombre").notNull(),
  pais: text("pais").notNull().default("Venezuela"),
  region: text("region"),
  latitud: real("latitud"),
  longitud: real("longitud"),
  zonaHoraria: text("zona_horaria").notNull().default("America/Caracas"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  deletedAt: text("deleted_at"),
});

/**
 * Disciplinas oficiales de surf (TC, BB, SUP, LONG).
 */
export const disciplinas = sqliteTable("disciplinas", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  codigo: text("codigo").notNull().unique(),
  nombre: text("nombre").notNull(),
  descripcion: text("descripcion"),
  activa: integer("activa", { mode: "boolean" }).notNull().default(true),
});

/**
 * Campeonatos de surf gestionados en la plataforma.
 * Los marcados con soloDemo=true únicamente son visibles desde la sesión demo.
 */
export const eventos = sqliteTable("eventos", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  clienteId: text("cliente_id")
    .notNull()
    .references(() => clientes.id, { onDelete: "cascade" }),
  nombre: text("nombre").notNull(),
  slug: text("slug").notNull(),
  descripcion: text("descripcion"),
  estado: text("estado", {
    enum: ["BORRADOR", "PROGRAMADO", "EN_CURSO", "FINALIZADO", "CANCELADO"],
  })
    .notNull()
    .default("BORRADOR"),
  fechaInicio: text("fecha_inicio").notNull(),
  fechaFin: text("fecha_fin").notNull(),
  playaId: text("playa_id").references(() => playas.id),
  zonaHoraria: text("zona_horaria").notNull().default("America/Caracas"),
  publico: integer("publico", { mode: "boolean" }).notNull().default(false),
  soloDemo: integer("solo_demo", { mode: "boolean" }).notNull().default(false),
  formato: text("formato", {
    enum: ["ELIM_DIRECTA", "DOUBLE_ELIM", "ROUND_ROBIN"],
  })
    .notNull()
    .default("ELIM_DIRECTA"),
  surfistasPorHeat: integer("surfistas_por_heat").notNull().default(4),
  avanzanPorHeat: integer("avanzan_por_heat").notNull().default(2),
  mejoresOlas: integer("mejores_olas").notNull().default(2),
  escalaMaxima: real("escala_maxima").notNull().default(10.0),
  duracionHeatMin: integer("duracion_heat_min").notNull().default(20),
  iframeLiveUrl: text("iframe_live_url"),
  flyerUrl: text("flyer_url"),
  flyerKey: text("flyer_key"),
  liveVersion: integer("live_version").notNull().default(1),
  publicadoAt: text("publicado_at"),
  finalizadoAt: text("finalizado_at"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  createdBy: text("created_by"),
  deletedAt: text("deleted_at"),
});

/**
 * Categorías por edad, género y disciplina (ej. Juvenil TC VARONES).
 */
export const categorias = sqliteTable("categorias", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  clienteId: text("cliente_id")
    .notNull()
    .references(() => clientes.id, { onDelete: "cascade" }),
  codigo: text("codigo").notNull(),
  nombre: text("nombre").notNull(),
  edadMin: integer("edad_min"),
  edadMax: integer("edad_max"),
  genero: text("genero", { enum: ["VARONES", "DAMAS", "MIXTO"] }).notNull(),
  disciplinaId: text("disciplina_id")
    .notNull()
    .references(() => disciplinas.id),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

/**
 * Categorías habilitadas dentro de un evento específico.
 */
export const eventosCategorias = sqliteTable("eventos_categorias", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  eventoId: text("evento_id")
    .notNull()
    .references(() => eventos.id, { onDelete: "cascade" }),
  categoriaId: text("categoria_id")
    .notNull()
    .references(() => categorias.id, { onDelete: "cascade" }),
  estado: text("estado", {
    enum: ["PENDIENTE", "SERIES_ARMADAS", "EN_CURSO", "FINALIZADO"],
  })
    .notNull()
    .default("PENDIENTE"),
});

/**
 * Días oficiales del cronograma de un evento.
 */
export const fechasEvento = sqliteTable("fechas_evento", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  eventoId: text("evento_id")
    .notNull()
    .references(() => eventos.id, { onDelete: "cascade" }),
  fecha: text("fecha").notNull(),
  nombre: text("nombre"),
  notas: text("notas"),
});

/**
 * Enlaces múltiples de transmisión en vivo asociados a un evento (YouTube, Instagram, TikTok).
 */
export const eventosTransmisiones = sqliteTable("eventos_transmisiones", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  eventoId: text("evento_id")
    .notNull()
    .references(() => eventos.id, { onDelete: "cascade" }),
  plataforma: text("plataforma", {
    enum: ["YOUTUBE", "INSTAGRAM", "TIKTOK", "OTRA"],
  })
    .notNull()
    .default("YOUTUBE"),
  titulo: text("titulo"),
  url: text("url").notNull(),
  orden: integer("orden").notNull().default(1),
  activa: integer("activa", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

/**
 * Jurados seleccionados por el creador/organizador para juzgar un campeonato específico.
 */
export const eventoJurados = sqliteTable(
  "evento_jurados",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    eventoId: text("evento_id")
      .notNull()
      .references(() => eventos.id, { onDelete: "cascade" }),
    usuarioId: text("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    rolEnEvento: text("rol_en_evento", {
      enum: ["HEAD_JUDGE", "JUEZ_PANEL", "JUEZ_PRIORIDAD", "JUEZ"],
    })
      .notNull()
      .default("JUEZ_PANEL"),
    asignadoPor: text("asignado_por"),
    activo: integer("activo", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (tabla) => ({
    uniqueEventoJurado: uniqueIndex("uniq_evento_jurado").on(
      tabla.eventoId,
      tabla.usuarioId
    ),
  })
);
