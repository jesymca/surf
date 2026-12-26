import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { db } from "@/db/client";
import {
  eventosCategorias,
  heatSurfistas,
  heats,
  inscripciones,
  podio,
  progresionNodos,
  series,
  seriesInscripciones,
} from "@/db/schema";
import { COLORES_LYCRA, type ColorLycra } from "./puntajes";

export type CriterioSorteo = "SEED" | "ALEATORIO" | "MANUAL";

/** Participante inscrito preparado para sorteo de series. */
export interface ParticipanteSorteoInput {
  inscripcionId: string;
  surfistaId: string;
  clubId: string | null;
  seed: number | null;
  ranking: number | null;
  nombreCompleto?: string;
}

/** Participante ubicado dentro de una serie sorteada. */
export interface ParticipanteEnSerie {
  inscripcionId: string;
  surfistaId: string;
  clubId: string | null;
  posicion: number;
  color: ColorLycra;
  seedEfectivo: number | null;
}

/** Serie generada con sus surfistas asignados. */
export interface SerieSorteada {
  numero: number;
  nombre: string;
  participantes: ParticipanteEnSerie[];
}

/**
 * Mezcla aleatoria uniforme Fisher-Yates para sorteos sin sesgo.
 */
function barajarFisherYates<T>(items: T[]): T[] {
  const copia = [...items];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/**
 * Calcula la cantidad total de pares de surfistas del mismo club dentro de las series.
 */
function contarColisionesClub(
  grupos: ParticipanteSorteoInput[][]
): number {
  let colisiones = 0;
  for (const grupo of grupos) {
    const conteoPorClub = new Map<string, number>();
    for (const p of grupo) {
      if (!p.clubId) continue;
      conteoPorClub.set(p.clubId, (conteoPorClub.get(p.clubId) ?? 0) + 1);
    }
    for (const cantidad of conteoPorClub.values()) {
      if (cantidad > 1) {
        colisiones += cantidad - 1;
      }
    }
  }
  return colisiones;
}

/**
 * Reduce colisiones de surfistas del mismo club en primera ronda mediante intercambios
 * mínimos entre series equivalentes, preservando el equilibrio numérico de los heats.
 */
function minimizarColisionesClubes(
  grupos: ParticipanteSorteoInput[][]
): ParticipanteSorteoInput[][] {
  if (grupos.length <= 1) return grupos;
  const resultado = grupos.map((g) => [...g]);

  let huboMejora = true;
  let iteraciones = 0;
  const maxIteraciones = resultado.length * 10;

  while (huboMejora && iteraciones < maxIteraciones) {
    huboMejora = false;
    iteraciones += 1;
    const colisionesActuales = contarColisionesClub(resultado);
    if (colisionesActuales === 0) break;

    for (let sA = 0; sA < resultado.length; sA += 1) {
      const grupoA = resultado[sA];
      const clubesA = new Map<string, number>();
      for (const p of grupoA) {
        if (p.clubId) clubesA.set(p.clubId, (clubesA.get(p.clubId) ?? 0) + 1);
      }

      const idxRepetido = grupoA.findIndex(
        (p) => p.clubId && (clubesA.get(p.clubId) ?? 0) > 1
      );
      if (idxRepetido === -1) continue;

      const candidatoA = grupoA[idxRepetido];

      // Buscar intercambio desde el mismo nivel de sembrado hacia otros niveles
      for (let sB = 0; sB < resultado.length && !huboMejora; sB += 1) {
        if (sB === sA) continue;
        const grupoB = resultado[sB];

        // Priorizar la misma posición de fila (mismo tier de sembrado)
        const indicesB = Array.from({ length: grupoB.length }, (_, i) => i).sort(
          (i1, i2) =>
            Math.abs(i1 - idxRepetido) - Math.abs(i2 - idxRepetido)
        );

        for (const idxB of indicesB) {
          const candidatoB = grupoB[idxB];
          if (candidatoA.clubId === candidatoB.clubId) continue;

          // Simular intercambio y verificar que reduce estrictamente las colisiones
          grupoA[idxRepetido] = candidatoB;
          grupoB[idxB] = candidatoA;
          const colisionesNuevas = contarColisionesClub(resultado);

          if (colisionesNuevas < colisionesActuales) {
            huboMejora = true;
            break;
          }

          // Revertir si no mejoró
          grupoA[idxRepetido] = candidatoA;
          grupoB[idxB] = candidatoB;
        }
      }
    }
  }

  return resultado;
}

/**
 * Ordena y distribuye surfistas en series de primera ronda usando sembrado serpentine (snake),
 * sorteo aleatorio o disposición manual, separando compañeros de club cuando es posible.
 * @param params - Participantes inscritos, tamaño de heat y criterio de sorteo.
 * @returns Arreglo de series numeradas con posiciones y colores de lycra asignados.
 */
export function sortearParticipantesSeries(params: {
  participantes: ParticipanteSorteoInput[];
  surfistasPorHeat?: number;
  criterio?: CriterioSorteo;
  ordenManualIds?: string[];
  separarClubes?: boolean;
}): SerieSorteada[] {
  const {
    participantes,
    surfistasPorHeat = 4,
    criterio = "SEED",
    ordenManualIds,
    separarClubes = true,
  } = params;

  if (participantes.length === 0) {
    return [];
  }

  const tamanoHeat = Math.min(6, Math.max(2, surfistasPorHeat));
  const numSeries = Math.max(1, Math.ceil(participantes.length / tamanoHeat));
  let grupos: ParticipanteSorteoInput[][] = Array.from(
    { length: numSeries },
    () => []
  );

  if (criterio === "MANUAL" && ordenManualIds && ordenManualIds.length > 0) {
    const mapa = new Map(participantes.map((p) => [p.inscripcionId, p]));
    const ordenados: ParticipanteSorteoInput[] = [];
    const yaAgregados = new Set<string>();

    for (const id of ordenManualIds) {
      const encontrado = mapa.get(id);
      if (encontrado && !yaAgregados.has(id)) {
        ordenados.push(encontrado);
        yaAgregados.add(id);
      }
    }
    for (const p of participantes) {
      if (!yaAgregados.has(p.inscripcionId)) {
        ordenados.push(p);
      }
    }

    // Distribución secuencial balanceada respetando el orden manual
    for (let i = 0; i < ordenados.length; i += 1) {
      const serieIdx = Math.min(numSeries - 1, Math.floor(i / tamanoHeat));
      grupos[serieIdx].push(ordenados[i]);
    }
  } else if (criterio === "ALEATORIO") {
    const mezclados = barajarFisherYates(participantes);
    mezclados.forEach((p, idx) => {
      grupos[idx % numSeries].push(p);
    });
    if (separarClubes) {
      grupos = minimizarColisionesClubes(grupos);
    }
  } else {
    // SEED: ordenamiento snake / serpentine (1..N, luego N..1, etc.)
    const ordenadosSeed = [...participantes].sort((a, b) => {
      const seedA = a.seed ?? a.ranking ?? Number.MAX_SAFE_INTEGER;
      const seedB = b.seed ?? b.ranking ?? Number.MAX_SAFE_INTEGER;
      if (seedA !== seedB) return seedA - seedB;
      return (a.nombreCompleto ?? a.inscripcionId).localeCompare(
        b.nombreCompleto ?? b.inscripcionId
      );
    });

    ordenadosSeed.forEach((participante, indice) => {
      const pasada = Math.floor(indice / numSeries);
      const offset = indice % numSeries;
      const serieIdx =
        pasada % 2 === 0 ? offset : numSeries - 1 - offset;
      grupos[serieIdx].push(participante);
    });

    if (separarClubes) {
      grupos = minimizarColisionesClubes(grupos);
    }
  }

  return grupos
    .filter((g) => g.length > 0)
    .map((grupo, idxSerie) => ({
      numero: idxSerie + 1,
      nombre: `Serie ${idxSerie + 1}`,
      participantes: grupo.map((p, idxPos) => ({
        inscripcionId: p.inscripcionId,
        surfistaId: p.surfistaId,
        clubId: p.clubId,
        posicion: idxPos + 1,
        color: COLORES_LYCRA[idxPos % COLORES_LYCRA.length],
        seedEfectivo: p.seed ?? p.ranking ?? null,
      })),
    }));
}

/**
 * Genera y persiste en base de datos las series iniciales y heats de Ronda 1
 * para una categoría habilitada dentro de un evento.
 * @param params - Parámetros de generación y criterio de sorteo.
 * @returns Series sorteadas y cantidad de heats de primera ronda creados.
 */
export async function generarYGuardarSeries(params: {
  eventoCategoriaId: string;
  criterio?: CriterioSorteo;
  ordenManualIds?: string[];
  separarClubes?: boolean;
}): Promise<{ seriesGeneradas: SerieSorteada[]; heatsCreadosIds: string[] }> {
  const {
    eventoCategoriaId,
    criterio = "SEED",
    ordenManualIds,
    separarClubes = true,
  } = params;

  const eventoCat = await db.query.eventosCategorias.findFirst({
    where: eq(eventosCategorias.id, eventoCategoriaId),
    with: {
      evento: true,
      categoria: true,
    },
  });

  if (!eventoCat) {
    throw new Error("No se encontró la categoría habilitada en el campeonato.");
  }

  const heatsExistentes = await db.query.heats.findMany({
    where: eq(heats.eventoCategoriaId, eventoCategoriaId),
  });

  const hayHeatsIniciados = heatsExistentes.some(
    (h) => h.estado === "EN_CURSO" || h.estado === "FINALIZADO"
  );
  if (hayHeatsIniciados) {
    throw new Error(
      "No se pueden volver a sortear las series porque ya existen heats en curso o finalizados en esta categoría."
    );
  }

  const inscs = await db.query.inscripciones.findMany({
    where: and(
      eq(inscripciones.eventoId, eventoCat.eventoId),
      eq(inscripciones.categoriaId, eventoCat.categoriaId),
      ne(inscripciones.estado, "RETIRADO")
    ),
    with: {
      surfista: true,
    },
    orderBy: [asc(inscripciones.seed), asc(inscripciones.createdAt)],
  });

  if (inscs.length === 0) {
    throw new Error(
      "No existen surfistas inscritos en esta categoría para armar las series."
    );
  }

  const seriesGeneradas = sortearParticipantesSeries({
    participantes: inscs.map((i) => ({
      inscripcionId: i.id,
      surfistaId: i.surfistaId,
      clubId: i.surfista.clubId,
      seed: i.seed,
      ranking: i.surfista.ranking,
      nombreCompleto: `${i.surfista.apellido}, ${i.surfista.nombre}`,
    })),
    surfistasPorHeat: eventoCat.evento.surfistasPorHeat,
    criterio,
    ordenManualIds,
    separarClubes,
  });

  // Limpiar sorteo previo no iniciado
  await db
    .delete(podio)
    .where(eq(podio.eventoCategoriaId, eventoCategoriaId));
  await db
    .delete(progresionNodos)
    .where(eq(progresionNodos.eventoCategoriaId, eventoCategoriaId));
  await db
    .delete(heats)
    .where(eq(heats.eventoCategoriaId, eventoCategoriaId));
  await db
    .delete(series)
    .where(eq(series.eventoCategoriaId, eventoCategoriaId));

  const esUnicoHeatFinal = seriesGeneradas.length === 1;
  const heatsCreadosIds: string[] = [];

  for (const serie of seriesGeneradas) {
    const [serieInsertada] = await db
      .insert(series)
      .values({
        eventoCategoriaId,
        numero: serie.numero,
        nombre: serie.nombre,
      })
      .returning();

    if (serie.participantes.length > 0) {
      await db.insert(seriesInscripciones).values(
        serie.participantes.map((p) => ({
          serieId: serieInsertada.id,
          inscripcionId: p.inscripcionId,
          posicion: p.posicion,
        }))
      );
    }

    const nombreHeat = esUnicoHeatFinal
      ? `Final ${eventoCat.categoria.nombre}`
      : `Ronda 1 — Heat ${serie.numero}`;

    const [heatInsertado] = await db
      .insert(heats)
      .values({
        eventoCategoriaId,
        serieId: serieInsertada.id,
        ronda: 1,
        numero: serie.numero,
        nombre: nombreHeat,
        duracionMin: eventoCat.evento.duracionHeatMin,
        estado: "PROGRAMADO",
        publicado: eventoCat.evento.publico,
      })
      .returning();

    heatsCreadosIds.push(heatInsertado.id);

    if (serie.participantes.length > 0) {
      await db.insert(heatSurfistas).values(
        serie.participantes.map((p) => ({
          heatId: heatInsertado.id,
          inscripcionId: p.inscripcionId,
          color: p.color,
          posicionSalida: p.posicion,
          avanzo: false,
        }))
      );
    }

    await db.insert(progresionNodos).values({
      eventoCategoriaId,
      ronda: 1,
      numeroHeat: serie.numero,
      heatId: heatInsertado.id,
      inscripcionIdA: serie.participantes[0]?.inscripcionId ?? null,
      inscripcionIdB: serie.participantes[1]?.inscripcionId ?? null,
      inscripcionIdC: serie.participantes[2]?.inscripcionId ?? null,
      inscripcionIdD: serie.participantes[3]?.inscripcionId ?? null,
      esFinal: esUnicoHeatFinal,
    });
  }

  // Asegurar estado activo de inscripciones sorteadas
  const inscripcionIds = inscs.map((i) => i.id);
  if (inscripcionIds.length > 0) {
    await db
      .update(inscripciones)
      .set({ estado: "ACTIVO" })
      .where(inArray(inscripciones.id, inscripcionIds));
  }

  await db
    .update(eventosCategorias)
    .set({ estado: "SERIES_ARMADAS" })
    .where(eq(eventosCategorias.id, eventoCategoriaId));

  return {
    seriesGeneradas,
    heatsCreadosIds,
  };
}
