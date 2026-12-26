import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import {
  eventosCategorias,
  fechasEvento,
  heatSurfistas,
  heats,
  inscripciones,
  olas,
  progresionNodos,
  series,
  seriesInscripciones,
} from "@/db/schema";
import { ordenarCronograma } from "@/lib/surf/cronograma";
import { nombreRondaSurf } from "@/lib/surf/progresion";
import { verificarAccesoEvento } from "./eventos";

/** Información pública resumida de un surfista dentro de cuadros, series o puntajes. */
export interface ParticipantePublicoResumen {
  inscripcionId: string;
  surfistaId: string;
  nombreCompleto: string;
  nombreListado: string;
  dorsal: string | null;
  seed: number | null;
  clubNombre: string | null;
  clubAbreviatura: string | null;
}

/**
 * Construye los objetos de visualización segura de surfista sin datos personales.
 */
function mapearSurfistaPublico(inscripcion: {
  id: string;
  dorsal: string | null;
  seed: number | null;
  surfista: {
    id: string;
    nombre: string;
    apellido: string;
    club?: {
      nombre: string;
      abreviatura: string | null;
    } | null;
  };
}): ParticipantePublicoResumen {
  return {
    inscripcionId: inscripcion.id,
    surfistaId: inscripcion.surfista.id,
    nombreCompleto: `${inscripcion.surfista.nombre} ${inscripcion.surfista.apellido}`,
    nombreListado: `${inscripcion.surfista.apellido}, ${inscripcion.surfista.nombre}`,
    dorsal: inscripcion.dorsal,
    seed: inscripcion.seed,
    clubNombre: inscripcion.surfista.club?.nombre ?? null,
    clubAbreviatura: inscripcion.surfista.club?.abreviatura ?? null,
  };
}

/**
 * Obtiene el cuadro de progresión eliminatoria completo agrupado por categoría
 * y ronda para un campeonato accesible.
 * @param eventoId - ID o slug del campeonato.
 * @returns Lista de categorías con sus rondas y nodos del cuadro.
 */
export async function getProgresionEvento(eventoId: string) {
  const evento = await verificarAccesoEvento(eventoId);
  if (!evento) {
    return [];
  }

  const categoriasEvento = await db.query.eventosCategorias.findMany({
    where: eq(eventosCategorias.eventoId, evento.id),
    with: {
      categoria: {
        with: {
          disciplina: true,
        },
      },
      progresionNodos: {
        orderBy: [asc(progresionNodos.ronda), asc(progresionNodos.numeroHeat)],
      },
      heats: {
        orderBy: [asc(heats.ronda), asc(heats.numero)],
        with: {
          surfistas: {
            orderBy: [asc(heatSurfistas.posicionSalida)],
          },
        },
      },
    },
  });

  const inscsEvento = await db.query.inscripciones.findMany({
    where: eq(inscripciones.eventoId, evento.id),
    with: {
      surfista: {
        columns: {
          id: true,
          nombre: true,
          apellido: true,
        },
        with: {
          club: {
            columns: {
              nombre: true,
              abreviatura: true,
            },
          },
        },
      },
    },
  });

  const mapaInscripciones = new Map(
    inscsEvento.map((i) => [i.id, mapearSurfistaPublico(i)])
  );

  return categoriasEvento.map((ec) => {
    const mapaHeats = new Map(ec.heats.map((h) => [h.id, h]));
    const totalRondas = ec.progresionNodos.reduce(
      (maxR, nodo) => Math.max(maxR, nodo.ronda),
      ec.heats.reduce((maxR, h) => Math.max(maxR, h.ronda), 1)
    );

    const rondasMap = new Map<
      number,
      Array<{
        id: string;
        ronda: number;
        numeroHeat: number;
        heatId: string | null;
        heatNombre: string;
        heatEstado: string;
        horaInicio: string | null;
        horaFin: string | null;
        esFinal: boolean;
        origenHeatIdA: string | null;
        origenLugarA: number | null;
        origenHeatIdB: string | null;
        origenLugarB: number | null;
        participantes: Array<
          ParticipantePublicoResumen & {
            color: string | null;
            totalPuntaje: number | null;
            lugarFinal: number | null;
            avanzo: boolean;
          }
        >;
      }>
    >();

    for (const nodo of ec.progresionNodos) {
      const heat = nodo.heatId ? mapaHeats.get(nodo.heatId) : undefined;
      const slotsIds = [
        nodo.inscripcionIdA,
        nodo.inscripcionIdB,
        nodo.inscripcionIdC,
        nodo.inscripcionIdD,
      ].filter((id): id is string => Boolean(id));

      const mapaHs = new Map(
        (heat?.surfistas ?? []).map((hs) => [hs.inscripcionId, hs])
      );

      const participantes = slotsIds
        .map((id) => {
          const base = mapaInscripciones.get(id);
          if (!base) return null;
          const hs = mapaHs.get(id);
          return {
            ...base,
            color: hs?.color ?? null,
            totalPuntaje: hs?.totalPuntaje ?? null,
            lugarFinal: hs?.lugarFinal ?? null,
            avanzo: hs?.avanzo ?? false,
          };
        })
        .filter((p): p is NonNullable<typeof p> => p !== null);

      const listaRonda = rondasMap.get(nodo.ronda) ?? [];
      listaRonda.push({
        id: nodo.id,
        ronda: nodo.ronda,
        numeroHeat: nodo.numeroHeat,
        heatId: nodo.heatId,
        heatNombre:
          heat?.nombre ??
          `${nombreRondaSurf(nodo.ronda, totalRondas)} — Heat ${nodo.numeroHeat}`,
        heatEstado: heat?.estado ?? "PROGRAMADO",
        horaInicio: heat?.horaInicio ?? null,
        horaFin: heat?.horaFin ?? null,
        esFinal: nodo.esFinal,
        origenHeatIdA: nodo.origenHeatIdA,
        origenLugarA: nodo.origenLugarA,
        origenHeatIdB: nodo.origenHeatIdB,
        origenLugarB: nodo.origenLugarB,
        participantes,
      });
      rondasMap.set(nodo.ronda, listaRonda);
    }

    const rondas = Array.from(rondasMap.entries())
      .sort(([r1], [r2]) => r1 - r2)
      .map(([ronda, nodos]) => ({
        ronda,
        nombreRonda: nombreRondaSurf(ronda, totalRondas),
        nodos,
      }));

    return {
      eventoCategoriaId: ec.id,
      categoriaId: ec.categoriaId,
      categoriaCodigo: ec.categoria.codigo,
      categoriaNombre: ec.categoria.nombre,
      disciplinaCodigo: ec.categoria.disciplina.codigo,
      disciplinaNombre: ec.categoria.disciplina.nombre,
      estadoCategoria: ec.estado,
      totalRondas,
      rondas,
    };
  });
}

/**
 * Obtiene las series iniciales sorteadas por categoría para un campeonato.
 * @param eventoId - ID o slug del campeonato.
 * @returns Categorías con sus series ordenadas y participantes sembrados.
 */
export async function getSeriesEvento(eventoId: string) {
  const evento = await verificarAccesoEvento(eventoId);
  if (!evento) {
    return [];
  }

  const categoriasEvento = await db.query.eventosCategorias.findMany({
    where: eq(eventosCategorias.eventoId, evento.id),
    with: {
      categoria: {
        with: {
          disciplina: true,
        },
      },
      series: {
        orderBy: [asc(series.numero)],
        with: {
          participantes: {
            orderBy: [asc(seriesInscripciones.posicion)],
            with: {
              inscripcion: {
                with: {
                  surfista: {
                    columns: {
                      id: true,
                      nombre: true,
                      apellido: true,
                    },
                    with: {
                      club: {
                        columns: {
                          nombre: true,
                          abreviatura: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  return categoriasEvento.map((ec) => ({
    eventoCategoriaId: ec.id,
    categoriaId: ec.categoriaId,
    categoriaCodigo: ec.categoria.codigo,
    categoriaNombre: ec.categoria.nombre,
    disciplinaCodigo: ec.categoria.disciplina.codigo,
    disciplinaNombre: ec.categoria.disciplina.nombre,
    estadoCategoria: ec.estado,
    series: ec.series.map((s) => ({
      id: s.id,
      numero: s.numero,
      nombre: s.nombre ?? `Serie ${s.numero}`,
      participantes: s.participantes.map((sp) => ({
        posicion: sp.posicion,
        ...mapearSurfistaPublico(sp.inscripcion),
      })),
    })),
  }));
}

/**
 * Obtiene el cronograma completo de heats organizado por fecha oficial y playa.
 * @param eventoId - ID o slug del campeonato.
 * @returns Días programados con sus heats ordenados cronológicamente y heats sin fecha.
 */
export async function getCronogramaEvento(eventoId: string) {
  const evento = await verificarAccesoEvento(eventoId);
  if (!evento) {
    return {
      eventoId,
      playa: null,
      zonaHoraria: "America/Caracas",
      fechas: [],
      sinFecha: [],
    };
  }

  const [fechas, categoriasEvento] = await Promise.all([
    db.query.fechasEvento.findMany({
      where: eq(fechasEvento.eventoId, evento.id),
      orderBy: [asc(fechasEvento.fecha)],
    }),
    db.query.eventosCategorias.findMany({
      where: eq(eventosCategorias.eventoId, evento.id),
      with: {
        categoria: {
          with: {
            disciplina: true,
          },
        },
        heats: {
          orderBy: [asc(heats.ronda), asc(heats.numero)],
          with: {
            surfistas: {
              orderBy: [asc(heatSurfistas.posicionSalida)],
              with: {
                inscripcion: {
                  with: {
                    surfista: {
                      columns: {
                        id: true,
                        nombre: true,
                        apellido: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  const mapaFechas = new Map(fechas.map((f) => [f.id, f]));
  const itemsPlanos = categoriasEvento.flatMap((ec) =>
    ec.heats.map((h) => {
      const fechaObj = h.fechaEventoId ? mapaFechas.get(h.fechaEventoId) : undefined;
      return {
        heatId: h.id,
        nombre: h.nombre,
        ronda: h.ronda,
        numero: h.numero,
        fechaEventoId: h.fechaEventoId,
        fecha: fechaObj?.fecha ?? null,
        horaInicio: h.horaInicio,
        horaFin: h.horaFin,
        duracionMin: h.duracionMin ?? evento.duracionHeatMin,
        estado: h.estado,
        publicado: h.publicado,
        categoriaId: ec.categoriaId,
        categoriaCodigo: ec.categoria.codigo,
        categoriaNombre: ec.categoria.nombre,
        disciplinaCodigo: ec.categoria.disciplina.codigo,
        cantidadSurfistas: h.surfistas.length,
        surfistas: h.surfistas.map((hs) => ({
          color: hs.color,
          nombreCompleto: `${hs.inscripcion.surfista.nombre} ${hs.inscripcion.surfista.apellido}`,
          dorsal: hs.inscripcion.dorsal,
        })),
      };
    })
  );

  const ordenados = ordenarCronograma(itemsPlanos);

  const fechasAgrupadas = fechas.map((f) => ({
    id: f.id,
    fecha: f.fecha,
    nombre: f.nombre,
    notas: f.notas,
    heats: ordenados.filter((item) => item.fechaEventoId === f.id),
  }));

  const sinFecha = ordenados.filter((item) => !item.fechaEventoId);

  return {
    eventoId: evento.id,
    playa: evento.playa
      ? {
          id: evento.playa.id,
          nombre: evento.playa.nombre,
          pais: evento.playa.pais,
          region: evento.playa.region,
        }
      : null,
    zonaHoraria: evento.zonaHoraria,
    fechas: fechasAgrupadas,
    sinFecha,
  };
}

/**
 * Obtiene los puntajes detallados ola por ola de todos los heats de un campeonato,
 * agrupados por categoría.
 * @param eventoId - ID o slug del campeonato.
 * @returns Categorías con heats, surfistas, colores de lycra, olas y totales.
 */
export async function getPuntajesEvento(eventoId: string) {
  const evento = await verificarAccesoEvento(eventoId);
  if (!evento) {
    return [];
  }

  const categoriasEvento = await db.query.eventosCategorias.findMany({
    where: eq(eventosCategorias.eventoId, evento.id),
    with: {
      categoria: {
        with: {
          disciplina: true,
        },
      },
      heats: {
        orderBy: [asc(heats.ronda), asc(heats.numero)],
        with: {
          fechaEvento: true,
          surfistas: {
            orderBy: [
              asc(heatSurfistas.lugarFinal),
              asc(heatSurfistas.posicionSalida),
            ],
            with: {
              olas: {
                orderBy: [asc(olas.numero)],
              },
              inscripcion: {
                with: {
                  surfista: {
                    columns: {
                      id: true,
                      nombre: true,
                      apellido: true,
                    },
                    with: {
                      club: {
                        columns: {
                          nombre: true,
                          abreviatura: true,
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });

  return categoriasEvento.map((ec) => ({
    eventoCategoriaId: ec.id,
    categoriaId: ec.categoriaId,
    categoriaCodigo: ec.categoria.codigo,
    categoriaNombre: ec.categoria.nombre,
    disciplinaCodigo: ec.categoria.disciplina.codigo,
    disciplinaNombre: ec.categoria.disciplina.nombre,
    mejoresOlas: evento.mejoresOlas,
    escalaMaxima: evento.escalaMaxima,
    heats: ec.heats.map((h) => ({
      heatId: h.id,
      ronda: h.ronda,
      numero: h.numero,
      nombre: h.nombre,
      estado: h.estado,
      fecha: h.fechaEvento?.fecha ?? null,
      horaInicio: h.horaInicio,
      horaFin: h.horaFin,
      surfistas: h.surfistas.map((hs) => ({
        heatSurfistaId: hs.id,
        color: hs.color,
        posicionSalida: hs.posicionSalida,
        lugarFinal: hs.lugarFinal,
        totalPuntaje: hs.totalPuntaje,
        avanzo: hs.avanzo,
        ...mapearSurfistaPublico(hs.inscripcion),
        olas: hs.olas.map((o) => ({
          id: o.id,
          numero: o.numero,
          puntaje: o.puntaje,
          prioridad: Boolean(o.prioridad),
          interferencia: Boolean(o.interferencia),
          contabiliza: o.contabiliza,
          comentario: o.comentario,
        })),
      })),
    })),
  }));
}
