import { relations } from "drizzle-orm";
import { usuarios, tokens, perfilesJurado } from "./auth";
import { clientes, planes, declaracionesPago } from "./tenants";
import {
  playas,
  disciplinas,
  eventos,
  categorias,
  eventosCategorias,
  fechasEvento,
  eventosTransmisiones,
  eventoJurados,
} from "./eventos";
import {
  clubes,
  surfistas,
  inscripciones,
  catalogoCampeonatos,
  surfistaParticipaciones,
  solicitudesRolJuez,
} from "./surfistas";
import {
  series,
  seriesInscripciones,
  heats,
  heatSurfistas,
  olas,
  progresionNodos,
  podio,
} from "./competicion";

export const usuariosRelations = relations(usuarios, ({ one, many }) => ({
  cliente: one(clientes, {
    fields: [usuarios.clienteId],
    references: [clientes.id],
  }),
  tokens: many(tokens),
  perfilJurado: one(perfilesJurado, {
    fields: [usuarios.id],
    references: [perfilesJurado.usuarioId],
  }),
  perfilSurfista: one(surfistas, {
    fields: [usuarios.id],
    references: [surfistas.usuarioId],
  }),
  eventosComoJurado: many(eventoJurados),
  solicitudesRolJuez: many(solicitudesRolJuez, {
    relationName: "solicitudes_usuario",
  }),
}));

export const perfilesJuradoRelations = relations(perfilesJurado, ({ one }) => ({
  usuario: one(usuarios, {
    fields: [perfilesJurado.usuarioId],
    references: [usuarios.id],
  }),
}));

export const clientesRelations = relations(clientes, ({ one, many }) => ({
  plan: one(planes, {
    fields: [clientes.planId],
    references: [planes.id],
  }),
  usuarios: many(usuarios),
  eventos: many(eventos),
  surfistas: many(surfistas),
  clubes: many(clubes),
  declaracionesPago: many(declaracionesPago),
}));

export const declaracionesPagoRelations = relations(declaracionesPago, ({ one }) => ({
  cliente: one(clientes, {
    fields: [declaracionesPago.clienteId],
    references: [clientes.id],
  }),
}));

export const eventosRelations = relations(eventos, ({ one, many }) => ({
  cliente: one(clientes, {
    fields: [eventos.clienteId],
    references: [clientes.id],
  }),
  playa: one(playas, {
    fields: [eventos.playaId],
    references: [playas.id],
  }),
  fechas: many(fechasEvento),
  transmisiones: many(eventosTransmisiones),
  juradosEvento: many(eventoJurados),
  eventosCategorias: many(eventosCategorias),
  inscripciones: many(inscripciones),
}));

export const eventosTransmisionesRelations = relations(
  eventosTransmisiones,
  ({ one }) => ({
    evento: one(eventos, {
      fields: [eventosTransmisiones.eventoId],
      references: [eventos.id],
    }),
  })
);

export const eventoJuradosRelations = relations(eventoJurados, ({ one }) => ({
  evento: one(eventos, {
    fields: [eventoJurados.eventoId],
    references: [eventos.id],
  }),
  usuario: one(usuarios, {
    fields: [eventoJurados.usuarioId],
    references: [usuarios.id],
  }),
}));

export const categoriasRelations = relations(categorias, ({ one, many }) => ({
  disciplina: one(disciplinas, {
    fields: [categorias.disciplinaId],
    references: [disciplinas.id],
  }),
  eventosCategorias: many(eventosCategorias),
}));

export const eventosCategoriasRelations = relations(
  eventosCategorias,
  ({ one, many }) => ({
    evento: one(eventos, {
      fields: [eventosCategorias.eventoId],
      references: [eventos.id],
    }),
    categoria: one(categorias, {
      fields: [eventosCategorias.categoriaId],
      references: [categorias.id],
    }),
    series: many(series),
    heats: many(heats),
    progresionNodos: many(progresionNodos),
    podio: many(podio),
  })
);

export const surfistasRelations = relations(surfistas, ({ one, many }) => ({
  usuario: one(usuarios, {
    fields: [surfistas.usuarioId],
    references: [usuarios.id],
  }),
  cliente: one(clientes, {
    fields: [surfistas.clienteId],
    references: [clientes.id],
  }),
  club: one(clubes, {
    fields: [surfistas.clubId],
    references: [clubes.id],
  }),
  inscripciones: many(inscripciones),
  participaciones: many(surfistaParticipaciones),
  solicitudesRolJuez: many(solicitudesRolJuez),
}));

export const solicitudesRolJuezRelations = relations(
  solicitudesRolJuez,
  ({ one }) => ({
    usuario: one(usuarios, {
      fields: [solicitudesRolJuez.usuarioId],
      references: [usuarios.id],
      relationName: "solicitudes_usuario",
    }),
    surfista: one(surfistas, {
      fields: [solicitudesRolJuez.surfistaId],
      references: [surfistas.id],
    }),
    revisadoPor: one(usuarios, {
      fields: [solicitudesRolJuez.revisadoPorId],
      references: [usuarios.id],
      relationName: "solicitudes_revisor",
    }),
  })
);

export const catalogoCampeonatosRelations = relations(
  catalogoCampeonatos,
  ({ one, many }) => ({
    creadoPor: one(usuarios, {
      fields: [catalogoCampeonatos.creadoPorUsuarioId],
      references: [usuarios.id],
    }),
    participaciones: many(surfistaParticipaciones),
  })
);

export const surfistaParticipacionesRelations = relations(
  surfistaParticipaciones,
  ({ one }) => ({
    surfista: one(surfistas, {
      fields: [surfistaParticipaciones.surfistaId],
      references: [surfistas.id],
    }),
    catalogoCampeonato: one(catalogoCampeonatos, {
      fields: [surfistaParticipaciones.catalogoCampeonatoId],
      references: [catalogoCampeonatos.id],
    }),
    eventoOficial: one(eventos, {
      fields: [surfistaParticipaciones.eventoOficialId],
      references: [eventos.id],
    }),
  })
);

export const clubesRelations = relations(clubes, ({ one, many }) => ({
  cliente: one(clientes, {
    fields: [clubes.clienteId],
    references: [clientes.id],
  }),
  surfistas: many(surfistas),
}));

export const fechasEventoRelations = relations(fechasEvento, ({ one }) => ({
  evento: one(eventos, {
    fields: [fechasEvento.eventoId],
    references: [eventos.id],
  }),
}));

export const tokensRelations = relations(tokens, ({ one }) => ({
  usuario: one(usuarios, {
    fields: [tokens.usuarioId],
    references: [usuarios.id],
  }),
}));

export const progresionNodosRelations = relations(progresionNodos, ({ one }) => ({
  eventoCategoria: one(eventosCategorias, {
    fields: [progresionNodos.eventoCategoriaId],
    references: [eventosCategorias.id],
  }),
}));

export const inscripcionesRelations = relations(inscripciones, ({ one }) => ({
  evento: one(eventos, {
    fields: [inscripciones.eventoId],
    references: [eventos.id],
  }),
  surfista: one(surfistas, {
    fields: [inscripciones.surfistaId],
    references: [surfistas.id],
  }),
  categoria: one(categorias, {
    fields: [inscripciones.categoriaId],
    references: [categorias.id],
  }),
}));

export const seriesRelations = relations(series, ({ one, many }) => ({
  eventoCategoria: one(eventosCategorias, {
    fields: [series.eventoCategoriaId],
    references: [eventosCategorias.id],
  }),
  participantes: many(seriesInscripciones),
}));

export const seriesInscripcionesRelations = relations(
  seriesInscripciones,
  ({ one }) => ({
    serie: one(series, {
      fields: [seriesInscripciones.serieId],
      references: [series.id],
    }),
    inscripcion: one(inscripciones, {
      fields: [seriesInscripciones.inscripcionId],
      references: [inscripciones.id],
    }),
  })
);

export const heatsRelations = relations(heats, ({ one, many }) => ({
  eventoCategoria: one(eventosCategorias, {
    fields: [heats.eventoCategoriaId],
    references: [eventosCategorias.id],
  }),
  fechaEvento: one(fechasEvento, {
    fields: [heats.fechaEventoId],
    references: [fechasEvento.id],
  }),
  juez: one(usuarios, {
    fields: [heats.juezId],
    references: [usuarios.id],
  }),
  surfistas: many(heatSurfistas),
}));

export const heatSurfistasRelations = relations(
  heatSurfistas,
  ({ one, many }) => ({
    heat: one(heats, {
      fields: [heatSurfistas.heatId],
      references: [heats.id],
    }),
    inscripcion: one(inscripciones, {
      fields: [heatSurfistas.inscripcionId],
      references: [inscripciones.id],
    }),
    olas: many(olas),
  })
);

export const olasRelations = relations(olas, ({ one }) => ({
  heatSurfista: one(heatSurfistas, {
    fields: [olas.heatSurfistaId],
    references: [heatSurfistas.id],
  }),
}));

export const podioRelations = relations(podio, ({ one }) => ({
  eventoCategoria: one(eventosCategorias, {
    fields: [podio.eventoCategoriaId],
    references: [eventosCategorias.id],
  }),
  inscripcion: one(inscripciones, {
    fields: [podio.inscripcionId],
    references: [inscripciones.id],
  }),
}));
