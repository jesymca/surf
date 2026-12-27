import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  eventos,
  eventosCategorias,
  heatSurfistas,
  heats,
  olas,
  podio,
  progresionNodos,
} from "@/db/schema";
import { calcularPodioDesdeFinal } from "@/lib/surf/podio";
import { calcularResultadosHeat } from "@/lib/surf/puntajes";
import { verificarAccesoEvento } from "./eventos";
import { listarJuradosEvento, type JuradoAsignadoEventoDTO } from "./jurados";

/** Lugar consolidado en el podio sin datos personales privados. */
export interface LugarPodioPublico {
  lugar: number;
  puntajeTotal: number | null;
  surfistaId: string;
  inscripcionId: string;
  nombreCompleto: string;
  dorsal: string | null;
  clubNombre: string | null;
  clubAbreviatura: string | null;
  nacionalidad: string | null;
}

/** Podio agrupado por categoría dentro de un campeonato. */
export interface PodioCategoriaPublico {
  eventoCategoriaId: string;
  categoriaId: string;
  categoriaCodigo: string;
  categoriaNombre: string;
  disciplinaCodigo: string;
  disciplinaNombre: string;
  estadoCategoria: string;
  enVivo: boolean;
  lugares: LugarPodioPublico[];
}

/** Detalle en vivo de un surfista dentro del heat en curso. */
export interface SurfistaHeatEnVivo {
  heatSurfistaId: string;
  inscripcionId: string;
  surfistaId: string;
  nombreCompleto: string;
  dorsal: string | null;
  clubNombre: string | null;
  clubAbreviatura: string | null;
  color: string;
  posicionSalida: number;
  lugarFinal: number | null;
  totalPuntaje: number | null;
  avanzo: boolean;
  olas: Array<{
    id: string;
    numero: number;
    puntaje: number;
    prioridad: boolean;
    interferencia: boolean;
    contabiliza: boolean;
  }>;
}

/** Información del heat que se encuentra actualmente en curso (`EN_CURSO`). */
export interface HeatEnVivoDetalle {
  heatId: string;
  eventoId: string;
  eventoNombre: string;
  nombre: string;
  ronda: number;
  numero: number;
  horaInicio: string | null;
  horaFin: string | null;
  duracionMin: number | null;
  inicioRealAt: string | null;
  estado: string;
  iframeLiveUrl: string | null;
  escalaMaxima?: number;
  mejoresOlas?: number;
  categoriaNombre: string;
  categoriaCodigo: string;
  disciplinaCodigo: string;
  disciplinaNombre: string;
  fecha: string | null;
  fechaNombre: string | null;
  surfistas: SurfistaHeatEnVivo[];
}

export interface TransmisionEventoVivo {
  id: string;
  plataforma: "YOUTUBE" | "INSTAGRAM" | "TIKTOK" | "OTRA";
  titulo: string | null;
  url: string;
  orden: number;
  activa: boolean;
}

export interface EstadoEventoVivoDTO {
  evento: {
    id: string;
    slug: string;
    nombre: string;
    descripcion: string | null;
    estado: string;
    fechaInicio: string;
    fechaFin: string;
    playaNombre: string | null;
    playaRegion: string | null;
    flyerUrl: string | null;
    escalaMaxima: number;
    mejoresOlas: number;
    avanzanPorHeat: number;
    duracionHeatMin: number;
    liveVersion: number;
    iframeLiveUrl: string | null;
    soloDemo: boolean;
  };
  transmisiones: TransmisionEventoVivo[];
  jurados: JuradoAsignadoEventoDTO[];
  podio: PodioCategoriaPublico[];
  heatEnVivo: HeatEnVivoDetalle | null;
  heatsTablero: HeatEnVivoDetalle[];
}

/**
 * Obtiene el podio actual (consolidado o provisional en vivo durante la final)
 * agrupado por categoría para un campeonato accesible.
 * @param eventoId - ID o slug del campeonato.
 * @returns Arreglo de podios por categoría sin exponer datos personales sensibles.
 */
export async function getPodioActual(
  eventoId: string
): Promise<PodioCategoriaPublico[]> {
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
      podio: {
        orderBy: [asc(podio.lugar)],
        with: {
          inscripcion: {
            with: {
              surfista: {
                columns: {
                  id: true,
                  nombre: true,
                  apellido: true,
                  nacionalidad: true,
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
  });

  const resultado: PodioCategoriaPublico[] = [];

  for (const ec of categoriasEvento) {
    let lugares: LugarPodioPublico[] = ec.podio.map((p) => ({
      lugar: p.lugar,
      puntajeTotal: p.puntajeTotal,
      surfistaId: p.inscripcion.surfista.id,
      inscripcionId: p.inscripcionId,
      nombreCompleto: `${p.inscripcion.surfista.nombre} ${p.inscripcion.surfista.apellido}`,
      dorsal: p.inscripcion.dorsal,
      clubNombre: p.inscripcion.surfista.club?.nombre ?? null,
      clubAbreviatura: p.inscripcion.surfista.club?.abreviatura ?? null,
      nacionalidad: p.inscripcion.surfista.nacionalidad,
    }));

    let enVivo = false;
    const nodoFinal = await db.query.progresionNodos.findFirst({
      where: and(
        eq(progresionNodos.eventoCategoriaId, ec.id),
        eq(progresionNodos.esFinal, true)
      ),
    });

    if (nodoFinal?.heatId) {
      const heatFinal = await db.query.heats.findFirst({
        where: eq(heats.id, nodoFinal.heatId),
        with: {
          surfistas: {
            orderBy: [asc(heatSurfistas.posicionSalida)],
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
                      nacionalidad: true,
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
      });

      if (heatFinal) {
        enVivo = heatFinal.estado === "EN_CURSO";
        if (lugares.length === 0 && heatFinal.surfistas.length > 0 && (heatFinal.estado === "EN_CURSO" || heatFinal.estado === "FINALIZADO")) {
          const calculados = calcularResultadosHeat(
            heatFinal.surfistas.map((hs) => ({
              heatSurfistaId: hs.id,
              inscripcionId: hs.inscripcionId,
              posicionSalida: hs.posicionSalida,
              olas: hs.olas,
            })),
            {
              mejoresOlas: evento.mejoresOlas,
              avanzanPorHeat: evento.avanzanPorHeat,
              escalaMaxima: evento.escalaMaxima,
            }
          );

          const entradasProvisionales = calcularPodioDesdeFinal(
            calculados.map((c) => ({
              inscripcionId: c.inscripcionId,
              lugarFinal: c.lugarFinal,
              totalPuntaje: c.totalPuntaje,
              posicionSalida: c.posicionSalida,
            }))
          );

          const mapaSurfistas = new Map(
            heatFinal.surfistas.map((hs) => [hs.inscripcionId, hs])
          );

          lugares = entradasProvisionales
            .map((ep): LugarPodioPublico | null => {
              const hs = mapaSurfistas.get(ep.inscripcionId);
              if (!hs) return null;
              return {
                lugar: ep.lugar,
                puntajeTotal: ep.puntajeTotal,
                surfistaId: hs.inscripcion.surfista.id,
                inscripcionId: hs.inscripcionId,
                nombreCompleto: `${hs.inscripcion.surfista.nombre} ${hs.inscripcion.surfista.apellido}`,
                dorsal: hs.inscripcion.dorsal,
                clubNombre: hs.inscripcion.surfista.club?.nombre ?? null,
                clubAbreviatura:
                  hs.inscripcion.surfista.club?.abreviatura ?? null,
                nacionalidad: hs.inscripcion.surfista.nacionalidad,
              };
            })
            .filter((item): item is LugarPodioPublico => item !== null);
        }
      }
    }

    resultado.push({
      eventoCategoriaId: ec.id,
      categoriaId: ec.categoriaId,
      categoriaCodigo: ec.categoria.codigo,
      categoriaNombre: ec.categoria.nombre,
      disciplinaCodigo: ec.categoria.disciplina.codigo,
      disciplinaNombre: ec.categoria.disciplina.nombre,
      estadoCategoria: ec.estado,
      enVivo,
      lugares,
    });
  }

  return resultado;
}

/**
 * Obtiene el heat actualmente en disputa (`EN_CURSO`) para mostrar en vivo
 * dentro del portal o transmisión SSE del campeonato.
 * @param eventoId - ID o slug del campeonato.
 * @returns Detalle del heat en vivo con sus surfistas y olas o `null` si no hay heat activo.
 */
export async function getHeatEnVivo(
  eventoId: string
): Promise<HeatEnVivoDetalle | null> {
  const evento = await verificarAccesoEvento(eventoId);
  if (!evento) {
    return null;
  }

  const categoriaIds = evento.eventosCategorias.map((ec) => ec.id);
  if (categoriaIds.length === 0) {
    return null;
  }

  const heatActivo = await db.query.heats.findFirst({
    where: and(
      inArray(heats.eventoCategoriaId, categoriaIds),
      eq(heats.estado, "EN_CURSO")
    ),
    orderBy: [desc(heats.ronda), asc(heats.numero)],
    with: {
      eventoCategoria: {
        with: {
          categoria: {
            with: {
              disciplina: true,
            },
          },
        },
      },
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
  });

  if (!heatActivo) {
    return null;
  }

  return {
    heatId: heatActivo.id,
    eventoId: evento.id,
    eventoNombre: evento.nombre,
    nombre: heatActivo.nombre,
    ronda: heatActivo.ronda,
    numero: heatActivo.numero,
    horaInicio: heatActivo.horaInicio,
    horaFin: heatActivo.horaFin,
    duracionMin: heatActivo.duracionMin,
    inicioRealAt: heatActivo.inicioRealAt,
    estado: heatActivo.estado,
    iframeLiveUrl:
      evento.iframeLiveUrl || evento.transmisiones?.[0]?.url || null,
    escalaMaxima: evento.escalaMaxima,
    mejoresOlas: evento.mejoresOlas,
    categoriaNombre: heatActivo.eventoCategoria.categoria.nombre,
    categoriaCodigo: heatActivo.eventoCategoria.categoria.codigo,
    disciplinaCodigo: heatActivo.eventoCategoria.categoria.disciplina.codigo,
    disciplinaNombre: heatActivo.eventoCategoria.categoria.disciplina.nombre,
    fecha: heatActivo.fechaEvento?.fecha ?? null,
    fechaNombre: heatActivo.fechaEvento?.nombre ?? null,
    surfistas: heatActivo.surfistas.map((hs) => ({
      heatSurfistaId: hs.id,
      inscripcionId: hs.inscripcionId,
      surfistaId: hs.inscripcion.surfista.id,
      nombreCompleto: `${hs.inscripcion.surfista.nombre} ${hs.inscripcion.surfista.apellido}`,
      dorsal: hs.inscripcion.dorsal,
      clubNombre: hs.inscripcion.surfista.club?.nombre ?? null,
      clubAbreviatura: hs.inscripcion.surfista.club?.abreviatura ?? null,
      color: hs.color,
      posicionSalida: hs.posicionSalida,
      lugarFinal: hs.lugarFinal,
      totalPuntaje: hs.totalPuntaje,
      avanzo: hs.avanzo,
      olas: hs.olas.map((o) => ({
        id: o.id,
        numero: o.numero,
        puntaje: o.puntaje,
        prioridad: Boolean(o.prioridad),
        interferencia: Boolean(o.interferencia),
        contabiliza: o.contabiliza,
      })),
    })),
  };
}

/**
 * Consulta ultraliviana para detectar cambios de versión en tiempo real (multi-instancia SSE).
 */
export async function obtenerHuellaVivoEvento(
  eventoId: string
): Promise<string> {
  const [fila] = await db
    .select({
      liveVersion: eventos.liveVersion,
      updatedAt: eventos.updatedAt,
      estado: eventos.estado,
    })
    .from(eventos)
    .where(eq(eventos.id, eventoId))
    .limit(1);
  if (!fila) return "0";
  return `${fila.liveVersion}:${fila.estado}:${fila.updatedAt}`;
}

/**
 * Obtiene la instantánea completa en tiempo real de un campeonato (`/[evento]` y `/api/eventos/[id]/vivo`):
 * flyer, múltiples transmisiones, jurados oficiales, podio, heat en vivo y tablero de heats.
 */
export async function getEstadoEventoVivo(
  eventoIdOrSlug: string
): Promise<EstadoEventoVivoDTO | null> {
  const evento = await verificarAccesoEvento(eventoIdOrSlug);
  if (!evento) {
    return null;
  }

  const categoriaIds = evento.eventosCategorias.map((ec) => ec.id);
  const [podioActual, juradosLista, heatsLista] = await Promise.all([
    getPodioActual(evento.id),
    listarJuradosEvento(evento.id),
    categoriaIds.length > 0
      ? db.query.heats.findMany({
          where: inArray(heats.eventoCategoriaId, categoriaIds),
          orderBy: [asc(heats.ronda), asc(heats.numero)],
          with: {
            eventoCategoria: {
              with: {
                categoria: { with: { disciplina: true } },
              },
            },
            fechaEvento: true,
            surfistas: {
              orderBy: [
                asc(heatSurfistas.lugarFinal),
                asc(heatSurfistas.posicionSalida),
              ],
              with: {
                olas: { orderBy: [asc(olas.numero)] },
                inscripcion: {
                  with: {
                    surfista: {
                      columns: { id: true, nombre: true, apellido: true },
                      with: {
                        club: { columns: { nombre: true, abreviatura: true } },
                      },
                    },
                  },
                },
              },
            },
          },
        })
      : Promise.resolve([]),
  ]);

  const transmisionesMapeadas: TransmisionEventoVivo[] = (
    evento.transmisiones ?? []
  ).map((t) => ({
    id: t.id,
    plataforma: t.plataforma,
    titulo: t.titulo,
    url: t.url,
    orden: t.orden,
    activa: t.activa,
  }));

  if (transmisionesMapeadas.length === 0 && evento.iframeLiveUrl) {
    transmisionesMapeadas.push({
      id: `legacy-${evento.id}`,
      plataforma: "OTRA",
      titulo: "Transmisión oficial",
      url: evento.iframeLiveUrl,
      orden: 1,
      activa: true,
    });
  }

  const heatsTablero: HeatEnVivoDetalle[] = heatsLista.map((h) => ({
    heatId: h.id,
    eventoId: evento.id,
    eventoNombre: evento.nombre,
    nombre: h.nombre,
    ronda: h.ronda,
    numero: h.numero,
    horaInicio: h.horaInicio,
    horaFin: h.horaFin,
    duracionMin: h.duracionMin ?? evento.duracionHeatMin,
    inicioRealAt: h.inicioRealAt,
    estado: h.estado,
    iframeLiveUrl: transmisionesMapeadas[0]?.url ?? evento.iframeLiveUrl,
    escalaMaxima: evento.escalaMaxima,
    mejoresOlas: evento.mejoresOlas,
    categoriaNombre: h.eventoCategoria.categoria.nombre,
    categoriaCodigo: h.eventoCategoria.categoria.codigo,
    disciplinaCodigo: h.eventoCategoria.categoria.disciplina.codigo,
    disciplinaNombre: h.eventoCategoria.categoria.disciplina.nombre,
    fecha: h.fechaEvento?.fecha ?? null,
    fechaNombre: h.fechaEvento?.nombre ?? null,
    surfistas: h.surfistas.map((hs) => ({
      heatSurfistaId: hs.id,
      inscripcionId: hs.inscripcionId,
      surfistaId: hs.inscripcion.surfista.id,
      nombreCompleto: `${hs.inscripcion.surfista.nombre} ${hs.inscripcion.surfista.apellido}`,
      dorsal: hs.inscripcion.dorsal,
      clubNombre: hs.inscripcion.surfista.club?.nombre ?? null,
      clubAbreviatura: hs.inscripcion.surfista.club?.abreviatura ?? null,
      color: hs.color,
      posicionSalida: hs.posicionSalida,
      lugarFinal: hs.lugarFinal,
      totalPuntaje: hs.totalPuntaje,
      avanzo: hs.avanzo,
      olas: hs.olas.map((o) => ({
        id: o.id,
        numero: o.numero,
        puntaje: o.puntaje,
        prioridad: Boolean(o.prioridad),
        interferencia: Boolean(o.interferencia),
        contabiliza: o.contabiliza,
      })),
    })),
  }));

  const heatEnVivo =
    heatsTablero.find((h) => h.estado === "EN_CURSO") ?? null;

  return {
    evento: {
      id: evento.id,
      slug: evento.slug,
      nombre: evento.nombre,
      descripcion: evento.descripcion,
      estado: evento.estado,
      fechaInicio: evento.fechaInicio,
      fechaFin: evento.fechaFin,
      playaNombre: evento.playa?.nombre ?? null,
      playaRegion: evento.playa?.region ?? null,
      flyerUrl: evento.flyerUrl ?? null,
      escalaMaxima: evento.escalaMaxima,
      mejoresOlas: evento.mejoresOlas,
      avanzanPorHeat: evento.avanzanPorHeat,
      duracionHeatMin: evento.duracionHeatMin,
      liveVersion: evento.liveVersion,
      iframeLiveUrl: evento.iframeLiveUrl,
      soloDemo: evento.soloDemo,
    },
    transmisiones: transmisionesMapeadas,
    jurados: juradosLista,
    podio: podioActual,
    heatEnVivo,
    heatsTablero,
  };
}
