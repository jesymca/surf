import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  heatSurfistas,
  heats,
  olas,
  podio,
  progresionNodos,
} from "@/db/schema";
import { calcularResultadosHeat } from "./puntajes";

/** Entrada consolidada del podio de una categoría (1.º, 2.º o 3.º lugar). */
export interface EntradaPodio {
  lugar: 1 | 2 | 3;
  inscripcionId: string;
  puntajeTotal: number;
}

/**
 * Extrae y ordena las 3 posiciones del podio (1.º, 2.º y 3.º) a partir de los
 * participantes evaluados de una manga final.
 * @param participantes - Lista de participantes ya ordenados o con `lugarFinal`/`totalPuntaje`.
 * @returns Hasta 3 entradas del podio ordenadas por lugar ascendente.
 */
export function calcularPodioDesdeFinal(
  participantes: Array<{
    inscripcionId: string;
    lugarFinal: number | null;
    totalPuntaje: number | null;
    posicionSalida: number;
  }>
): EntradaPodio[] {
  const ordenados = [...participantes].sort((a, b) => {
    const lugarA = a.lugarFinal ?? Number.MAX_SAFE_INTEGER;
    const lugarB = b.lugarFinal ?? Number.MAX_SAFE_INTEGER;
    if (lugarA !== lugarB) return lugarA - lugarB;
    const puntA = a.totalPuntaje ?? 0;
    const puntB = b.totalPuntaje ?? 0;
    if (puntB !== puntA) return puntB - puntA;
    return a.posicionSalida - b.posicionSalida;
  });

  const resultado: EntradaPodio[] = [];
  for (let i = 0; i < Math.min(3, ordenados.length); i += 1) {
    const lugar = (i + 1) as 1 | 2 | 3;
    resultado.push({
      lugar,
      inscripcionId: ordenados[i].inscripcionId,
      puntajeTotal: ordenados[i].totalPuntaje ?? 0,
    });
  }
  return resultado;
}

/**
 * Consolida y persiste el podio oficial (1.º, 2.º, 3.º) de una categoría
 * tras finalizar la final o en vivo mientras la final se disputa.
 * @param eventoCategoriaId - ID de la categoría habilitada dentro del campeonato.
 * @param heatFinalId - Identificador opcional del heat final si ya es conocido.
 * @returns Lista de registros persistidos en la tabla `podio`.
 */
export async function consolidarPodioCategoria(
  eventoCategoriaId: string,
  heatFinalId?: string
): Promise<Array<typeof podio.$inferSelect>> {
  let idFinal = heatFinalId;

  if (!idFinal) {
    const nodoFinal = await db.query.progresionNodos.findFirst({
      where: and(
        eq(progresionNodos.eventoCategoriaId, eventoCategoriaId),
        eq(progresionNodos.esFinal, true)
      ),
    });

    if (nodoFinal?.heatId) {
      idFinal = nodoFinal.heatId;
    } else {
      const heatMayorRonda = await db.query.heats.findFirst({
        where: and(
          eq(heats.eventoCategoriaId, eventoCategoriaId),
          inArray(heats.estado, ["EN_CURSO", "FINALIZADO"])
        ),
        orderBy: [desc(heats.ronda), asc(heats.numero)],
      });
      idFinal = heatMayorRonda?.id;
    }
  }

  if (!idFinal) {
    return [];
  }

  const heatFinal = await db.query.heats.findFirst({
    where: eq(heats.id, idFinal),
    with: {
      eventoCategoria: {
        with: { evento: true },
      },
      surfistas: {
        orderBy: [asc(heatSurfistas.posicionSalida)],
        with: {
          olas: {
            orderBy: [asc(olas.numero)],
          },
        },
      },
    },
  });

  if (!heatFinal || heatFinal.surfistas.length === 0) {
    return [];
  }

  const hayPuntajesCalculados = heatFinal.surfistas.every(
    (s) => s.lugarFinal !== null && s.totalPuntaje !== null
  );

  let participantesParaPodio: Array<{
    inscripcionId: string;
    lugarFinal: number | null;
    totalPuntaje: number | null;
    posicionSalida: number;
  }>;

  if (hayPuntajesCalculados) {
    participantesParaPodio = heatFinal.surfistas;
  } else {
    const evento = heatFinal.eventoCategoria.evento;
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

    participantesParaPodio = calculados.map((c) => ({
      inscripcionId: c.inscripcionId,
      lugarFinal: c.lugarFinal,
      totalPuntaje: c.totalPuntaje,
      posicionSalida: c.posicionSalida,
    }));
  }

  const entradas = calcularPodioDesdeFinal(participantesParaPodio);
  if (entradas.length === 0) {
    return [];
  }

  const ahora = new Date().toISOString();
  await db
    .delete(podio)
    .where(eq(podio.eventoCategoriaId, eventoCategoriaId));

  const insertados = await db
    .insert(podio)
    .values(
      entradas.map((e) => ({
        eventoCategoriaId,
        inscripcionId: e.inscripcionId,
        lugar: e.lugar,
        puntajeTotal: e.puntajeTotal,
        actualizadoAt: ahora,
      }))
    )
    .returning();

  return insertados;
}
