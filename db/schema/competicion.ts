import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { usuarios } from "./auth";
import { eventosCategorias, fechasEvento } from "./eventos";
import { inscripciones } from "./surfistas";

/**
 * Series iniciales sorteadas por categoría para la primera ronda.
 */
export const series = sqliteTable("series", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  eventoCategoriaId: text("evento_categoria_id")
    .notNull()
    .references(() => eventosCategorias.id, { onDelete: "cascade" }),
  numero: integer("numero").notNull(),
  nombre: text("nombre"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

/**
 * Posición de cada surfista inscrito dentro de una serie sorteada.
 */
export const seriesInscripciones = sqliteTable("series_inscripciones", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  serieId: text("serie_id")
    .notNull()
    .references(() => series.id, { onDelete: "cascade" }),
  inscripcionId: text("inscripcion_id")
    .notNull()
    .references(() => inscripciones.id, { onDelete: "cascade" }),
  posicion: integer("posicion").notNull(),
});

/**
 * Heats o mangas eliminatorias dentro de cada ronda de una categoría.
 */
export const heats = sqliteTable(
  "heats",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    eventoCategoriaId: text("evento_categoria_id")
      .notNull()
      .references(() => eventosCategorias.id, { onDelete: "cascade" }),
    serieId: text("serie_id").references(() => series.id),
    ronda: integer("ronda").notNull(),
    numero: integer("numero").notNull(),
    nombre: text("nombre").notNull(),
    fechaEventoId: text("fecha_evento_id").references(() => fechasEvento.id),
    horaInicio: text("hora_inicio"),
    horaFin: text("hora_fin"),
    duracionMin: integer("duracion_min"),
    estado: text("estado", {
      enum: ["PROGRAMADO", "EN_CURSO", "FINALIZADO", "CANCELADO"],
    })
      .notNull()
      .default("PROGRAMADO"),
    juezId: text("juez_id").references(() => usuarios.id),
    inicioRealAt: text("inicio_real_at"),
    finRealAt: text("fin_real_at"),
    publicado: integer("publicado", { mode: "boolean" }).notNull().default(false),
    publicadoAt: text("publicado_at"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (tabla) => ({
    uniqueRondaNumero: uniqueIndex("uniq_heat").on(
      tabla.eventoCategoriaId,
      tabla.ronda,
      tabla.numero
    ),
  })
);

/**
 * Participación de cada surfista en un heat con su color de lycra y total.
 */
export const heatSurfistas = sqliteTable(
  "heat_surfistas",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    heatId: text("heat_id")
      .notNull()
      .references(() => heats.id, { onDelete: "cascade" }),
    inscripcionId: text("inscripcion_id")
      .notNull()
      .references(() => inscripciones.id, { onDelete: "cascade" }),
    color: text("color", {
      enum: ["ROJO", "AZUL", "VERDE", "AMARILLO", "BLANCO", "NEGRO"],
    }).notNull(),
    posicionSalida: integer("posicion_salida").notNull(),
    avanzo: integer("avanzo", { mode: "boolean" }).notNull().default(false),
    lugarFinal: integer("lugar_final"),
    totalPuntaje: real("total_puntaje"),
  },
  (tabla) => ({
    uniqueHeatInscripcion: uniqueIndex("uniq_hs").on(
      tabla.heatId,
      tabla.inscripcionId
    ),
  })
);

/**
 * Olas puntuadas por jueces en cada heat.
 */
export const olas = sqliteTable(
  "olas",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    heatSurfistaId: text("heat_surfista_id")
      .notNull()
      .references(() => heatSurfistas.id, { onDelete: "cascade" }),
    numero: integer("numero").notNull(),
    puntaje: real("puntaje").notNull(),
    juezId: text("juez_id")
      .notNull()
      .references(() => usuarios.id),
    prioridad: integer("prioridad", { mode: "boolean" }).default(false),
    interferencia: integer("interferencia", { mode: "boolean" }).default(false),
    comentario: text("comentario"),
    contabiliza: integer("contabiliza", { mode: "boolean" }).notNull().default(true),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (tabla) => ({
    uniqueHeatOla: uniqueIndex("uniq_ola").on(tabla.heatSurfistaId, tabla.numero),
  })
);

/**
 * Nodos del cuadro eliminatorio de progresión.
 */
export const progresionNodos = sqliteTable("progresion_nodos", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  eventoCategoriaId: text("evento_categoria_id")
    .notNull()
    .references(() => eventosCategorias.id, { onDelete: "cascade" }),
  ronda: integer("ronda").notNull(),
  numeroHeat: integer("numero_heat").notNull(),
  heatId: text("heat_id").references(() => heats.id),
  origenHeatIdA: text("origen_heat_id_a").references(() => heats.id),
  origenLugarA: integer("origen_lugar_a"),
  origenHeatIdB: text("origen_heat_id_b").references(() => heats.id),
  origenLugarB: integer("origen_lugar_b"),
  inscripcionIdA: text("inscripcion_id_a").references(() => inscripciones.id),
  inscripcionIdB: text("inscripcion_id_b").references(() => inscripciones.id),
  inscripcionIdC: text("inscripcion_id_c").references(() => inscripciones.id),
  inscripcionIdD: text("inscripcion_id_d").references(() => inscripciones.id),
  esFinal: integer("es_final", { mode: "boolean" }).notNull().default(false),
  lugarPodio: integer("lugar_podio"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

/**
 * Podio consolidado por categoría dentro de un campeonato.
 */
export const podio = sqliteTable(
  "podio",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    eventoCategoriaId: text("evento_categoria_id")
      .notNull()
      .references(() => eventosCategorias.id, { onDelete: "cascade" }),
    inscripcionId: text("inscripcion_id")
      .notNull()
      .references(() => inscripciones.id, { onDelete: "cascade" }),
    lugar: integer("lugar").notNull(),
    puntajeTotal: real("puntaje_total"),
    actualizadoAt: text("actualizado_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (tabla) => ({
    uniqueEventoLugar: uniqueIndex("uniq_podio").on(
      tabla.eventoCategoriaId,
      tabla.lugar
    ),
  })
);

/**
 * Bitácora auditable de todas las acciones y ediciones realizadas en el sistema,
 * incluyendo snapshots antes y después de cada cambio administrativo.
 */
export const auditoria = sqliteTable("auditoria", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  clienteId: text("cliente_id"),
  usuarioId: text("usuario_id").notNull(),
  usuarioNombre: text("usuario_nombre"),
  usuarioEmail: text("usuario_email"),
  usuarioRol: text("usuario_rol"),
  accion: text("accion").notNull(),
  entidad: text("entidad").notNull(),
  entidadId: text("entidad_id"),
  datosAntes: text("datos_antes"),
  datosDespues: text("datos_despues"),
  motivo: text("motivo"),
  detalles: text("detalles"),
  ip: text("ip"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});
