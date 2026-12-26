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
    enum: ["SUPER_ADMIN", "ADMIN_CLIENTE", "ORGANIZADOR", "JUEZ", "LECTOR", "DEMO"],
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
