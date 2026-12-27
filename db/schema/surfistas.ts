import { sql } from "drizzle-orm";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { usuarios } from "./auth";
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
 * Surfistas registrados en el sistema (por una federación o con perfil independiente).
 */
export const surfistas = sqliteTable("surfistas", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  clienteId: text("cliente_id").references(() => clientes.id, {
    onDelete: "set null",
  }),
  usuarioId: text("usuario_id")
    .unique()
    .references(() => usuarios.id, { onDelete: "set null" }),
  nombre: text("nombre").notNull(),
  apellido: text("apellido").notNull(),
  fechaNacimiento: text("fecha_nacimiento"),
  genero: text("genero", { enum: ["VARONES", "DAMAS", "MIXTO"] }).notNull(),
  tipoDocumento: text("tipo_documento", {
    enum: ["V", "E", "PASAPORTE"],
  })
    .notNull()
    .default("V"),
  documento: text("documento"),
  nacionalidad: text("nacionalidad").default("VE"),
  procedenciaPais: text("procedencia_pais").default("VE"),
  procedenciaEstado: text("procedencia_estado"),
  procedenciaCiudad: text("procedencia_ciudad"),
  clubId: text("club_id").references(() => clubes.id),
  postura: text("postura", { enum: ["REGULAR", "GOOFY"] })
    .notNull()
    .default("REGULAR"),
  disciplinaPrincipal: text("disciplina_principal").default("TABLA CORTA"),
  categoriaHabitual: text("categoria_habitual"),
  fotoUrl: text("foto_url"),
  fotoKey: text("foto_key"),
  biografia: text("biografia"),
  ranking: integer("ranking"),
  email: text("email"),
  telefono: text("telefono"),
  publico: integer("publico", { mode: "boolean" }).notNull().default(true),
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
 * Catálogo compartido de campeonatos (alimentado automáticamente por surfistas,
 * eventos oficiales y Super Admin, siempre normalizado en MAYÚSCULAS).
 */
export const catalogoCampeonatos = sqliteTable("catalogo_campeonatos", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  nombre: text("nombre").notNull().unique(),
  anio: integer("anio"),
  lugar: text("lugar"),
  pais: text("pais").default("VE"),
  creadoPorUsuarioId: text("creado_por_usuario_id").references(() => usuarios.id, {
    onDelete: "set null",
  }),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});

/**
 * Historial de campeonatos en los que ha participado cada surfista.
 */
export const surfistaParticipaciones = sqliteTable(
  "surfista_participaciones",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    surfistaId: text("surfista_id")
      .notNull()
      .references(() => surfistas.id, { onDelete: "cascade" }),
    catalogoCampeonatoId: text("catalogo_campeonato_id")
      .notNull()
      .references(() => catalogoCampeonatos.id, { onDelete: "cascade" }),
    nombreCampeonato: text("nombre_campeonato").notNull(),
    anio: integer("anio"),
    lugar: text("lugar"),
    categoria: text("categoria"),
    disciplina: text("disciplina"),
    resultado: text("resultado"),
    eventoOficialId: text("evento_oficial_id").references(() => eventos.id, {
      onDelete: "set null",
    }),
    createdAt: text("created_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (tabla) => ({
    uniqueSurfistaCatalogo: uniqueIndex("uniq_surfista_catalogo_campeonato").on(
      tabla.surfistaId,
      tabla.catalogoCampeonatoId
    ),
  })
);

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

/**
 * Solicitudes de ascenso enviadas por un Surfista para obtener también habilitación como Juez Oficial.
 * Únicamente `SUPER_ADMIN` puede aprobar o rechazar estas peticiones.
 */
export const solicitudesRolJuez = sqliteTable("solicitudes_rol_juez", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  usuarioId: text("usuario_id")
    .notNull()
    .references(() => usuarios.id, { onDelete: "cascade" }),
  surfistaId: text("surfista_id")
    .notNull()
    .references(() => surfistas.id, { onDelete: "cascade" }),
  nombreCompleto: text("nombre_completo").notNull(),
  tipoDocumento: text("tipo_documento", {
    enum: ["V", "E", "PASAPORTE"],
  })
    .notNull()
    .default("V"),
  documento: text("documento"),
  cargoSolicitado: text("cargo_solicitado").notNull().default("JUEZ DE PANEL"),
  especialidad: text("especialidad"),
  certificacion: text("certificacion"),
  experienciaAnos: integer("experiencia_anos"),
  pais: text("pais").notNull().default("VENEZUELA"),
  ciudad: text("ciudad"),
  motivo: text("motivo"),
  estado: text("estado", {
    enum: ["PENDIENTE", "APROBADA", "RECHAZADA"],
  })
    .notNull()
    .default("PENDIENTE"),
  revisadoPorId: text("revisado_por_id").references(() => usuarios.id, {
    onDelete: "set null",
  }),
  respuestaAdmin: text("respuesta_admin"),
  revisadoAt: text("revisado_at"),
  createdAt: text("created_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
});
