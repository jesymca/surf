import { sql } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { clientes } from "./tenants";
import { categorias, eventos } from "./eventos";

/**
 * Clubes o delegaciones afiliadas a una federación/cliente.
 */
export const clubes = sqliteTable("clubes", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  clienteId: text("cliente_id")
    .notNull()
    .references(() => clientes.id, { onDelete: "cascade" }),
  nombre: text("nombre").notNull(),
  abreviatura: text("abreviatura"),
  logoUrl: text("logo_url"),
  pais: text("pais").default("VE"),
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
 * Surfistas registrados por cliente. Los datos personales nunca se exponen en el portal público.
 */
export const surfistas = sqliteTable("surfistas", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  clienteId: text("cliente_id")
    .notNull()
    .references(() => clientes.id, { onDelete: "cascade" }),
  nombre: text("nombre").notNull(),
  apellido: text("apellido").notNull(),
  fechaNacimiento: text("fecha_nacimiento"),
  genero: text("genero", { enum: ["VARONES", "DAMAS", "MIXTO"] }).notNull(),
  nacionalidad: text("nacionalidad").default("VE"),
  clubId: text("club_id").references(() => clubes.id),
  fotoUrl: text("foto_url"),
  ranking: integer("ranking"),
  email: text("email"),
  telefono: text("telefono"),
  documento: text("documento"),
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
 * Inscripción de un surfista en una categoría de un evento.
 */
export const inscripciones = sqliteTable(
  "inscripciones",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    eventoId: text("evento_id")
      .notNull()
      .references(() => eventos.id, { onDelete: "cascade" }),
    surfistaId: text("surfista_id")
      .notNull()
      .references(() => surfistas.id, { onDelete: "cascade" }),
    categoriaId: text("categoria_id")
      .notNull()
      .references(() => categorias.id, { onDelete: "cascade" }),
    seed: integer("seed"),
    dorsal: text("dorsal"),
    estado: text("estado", {
      enum: ["INSCRITO", "ACTIVO", "ELIMINADO", "RETIRADO"],
    })
      .notNull()
      .default("INSCRITO"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (tabla) => ({
    uniqueEventoSurfistaCategoria: uniqueIndex("uniq_insc").on(
      tabla.eventoId,
      tabla.surfistaId,
      tabla.categoriaId
    ),
  })
);
