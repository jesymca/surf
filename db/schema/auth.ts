import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { clientes } from "./tenants";

/**
 * Usuarios del sistema (globales, federaciones y acceso de demostración).
 */
export const usuarios = sqliteTable("usuarios", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  email: text("email").notNull().unique(),
  username: text("username").unique(),
  passwordHash: text("password_hash").notNull(),
  nombre: text("nombre").notNull(),
  rol: text("rol", {
    enum: [
      "SUPER_ADMIN",
      "ADMIN_CLIENTE",
      "ORGANIZADOR",
      "JUEZ",
      "SURFISTA",
      "LECTOR",
      "DEMO",
    ],
  }).notNull(),
  clienteId: text("cliente_id").references(() => clientes.id),
  telefono: text("telefono"),
  avatarUrl: text("avatar_url"),
  authProvider: text("auth_provider", { enum: ["credentials", "google"] })
    .notNull()
    .default("credentials"),
  activo: integer("activo", { mode: "boolean" }).notNull().default(true),
  passwordDebeCambiar: integer("password_debe_cambiar", { mode: "boolean" })
    .notNull()
    .default(false),
  intentosFallidos: integer("intentos_fallidos").notNull().default(0),
  bloqueadoHasta: text("bloqueado_hasta"),
  tokenVersion: integer("token_version").notNull().default(1),
  ultimoLoginAt: text("ultimo_login_at"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  deletedAt: text("deleted_at"),
});

/**
 * Tokens temporales para recuperación de contraseña e invitaciones de perfil.
 */
export const tokens = sqliteTable("tokens", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  usuarioId: text("usuario_id")
    .notNull()
    .references(() => usuarios.id, { onDelete: "cascade" }),
  tipo: text("tipo", { enum: ["RESET", "INVITACION"] }).notNull(),
  token: text("token").notNull().unique(),
  expiresAt: text("expires_at").notNull(),
  usado: integer("usado", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

/**
 * Ficha profesional editable de cada juez registrado (con foto en R2 y directorio público).
 */
export const perfilesJurado = sqliteTable("perfiles_jurado", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  usuarioId: text("usuario_id")
    .notNull()
    .unique()
    .references(() => usuarios.id, { onDelete: "cascade" }),
  nombreCompleto: text("nombre_completo").notNull(),
  tipoDocumento: text("tipo_documento", {
    enum: ["V", "E", "PASAPORTE"],
  })
    .notNull()
    .default("V"),
  documento: text("documento"),
  cargo: text("cargo").notNull(),
  especialidad: text("especialidad"),
  certificacion: text("certificacion"),
  experienciaAnos: integer("experiencia_anos"),
  pais: text("pais").notNull().default("VE"),
  ciudad: text("ciudad"),
  biografia: text("biografia"),
  telefono: text("telefono"),
  fotoUrl: text("foto_url"),
  fotoKey: text("foto_key"),
  publico: integer("publico", { mode: "boolean" }).notNull().default(true),
  disponible: integer("disponible", { mode: "boolean" }).notNull().default(true),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  deletedAt: text("deleted_at"),
});
