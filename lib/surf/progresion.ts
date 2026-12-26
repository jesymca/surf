import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import {
  eventosCategorias,
  heatSurfistas,
  heats,
  inscripciones,
  progresionNodos,
} from "@/db/schema";
import { consolidarPodioCategoria } from "./podio";
import { nombreRondaSurf } from "./constantes";
import { COLORES_LYCRA, recalcularPuntajesHeat } from "./puntajes";

/** Descripción de un nodo planificado de ronda siguiente. */
export interface NodoRondaSiguientePlan {
  ronda: number;
  numeroHeat: number;
  origenHeatIdA: string | null;
  origenLugarA: number | null;
  origenHeatIdB: string | null;
  origenLugarB: number | null;
  esFinal: boolean;
}

/** Etiqueta deportiva oficial de una ronda (definida en módulo puro `constantes`). */
export { nombreRondaSurf };

/**
 * Estima la cantidad total de rondas de un cuadro eliminatorio dado el número
 * de heats de primera ronda.
 */
export function estimarTotalRondas(
  heatsRonda1: number,
  surfistasPorHeat = 4,
  avanzanPorHeat = 2
): number {
  let rondas = 1;
  let heatsActuales = Math.max(1, heatsRonda1);
  while (heatsActuales > 1) {
    const clasificados = heatsActuales * Math.max(1, avanzanPorHeat);
    const siguientes = Math.max(1, Math.ceil(clasificados / Math.max(2, surfistasPorHeat)));
    rondas += 1;
    if (siguientes >= heatsActuales) {
      break;
    }
    heatsActuales = siguientes;
  }
  return rondas;
}

/**
 * Planifica los nodos de la ronda inmediatamente posterior a partir de los heats
 * de la ronda actual, emparejando orígenes Heat A / Heat B.
 * @param heatsRondaActual - Heats ordenados de la ronda actual.
 * @param surfistasPorHeat - Capacidad máxima de surfistas por heat.
 * @param avanzanPorHeat - Cantidad de surfistas que clasifican de cada heat.
 * @returns Lista de nodos de ronda siguiente (vacía si la ronda actual ya es la Final).
 */
export function planificarNodosRondaSiguiente(
  heatsRondaActual: Array<{ id: string; numero: number; ronda: number }>,
  surfistasPorHeat = 4,
  avanzanPorHeat = 2
): NodoRondaSiguientePlan[] {
  if (heatsRondaActual.length <= 1) {
    return [];
  }

  const ordenados = [...heatsRondaActual].sort((a, b) => a.numero - b.numero);
  const rondaSiguiente = ordenados[0].ronda + 1;
  const cupoTotalClasificados = ordenados.length * Math.max(1, avanzanPorHeat);
  const cantidadHeatsSiguientes = Math.max(
    1,
    Math.ceil(cupoTotalClasificados / Math.max(2, surfistasPorHeat))
  );

  const nodos: NodoRondaSiguientePlan[] = [];
  for (let i = 0; i < cantidadHeatsSiguientes; i += 1) {
    const origenA = ordenados[i * 2] ?? null;
    const origenB = ordenados[i * 2 + 1] ?? null;
    nodos.push({
      ronda: rondaSiguiente,
      numeroHeat: i + 1,
      origenHeatIdA: origenA?.id ?? null,
      origenLugarA: origenA ? 1 : null,
      origenHeatIdB: origenB?.id ?? null,
      origenLugarB: origenB ? 1 : null,
      esFinal: cantidadHeatsSiguientes === 1,
    });
  }

  return nodos;
}

/**
 * Genera y guarda en base de datos los heats y nodos de la ronda siguiente
 * para una categoría, evitando duplicar nodos si ya fueron creados previamente.
 * @param eventoCategoriaId - ID de la categoría dentro del evento.
 * @param rondaActual - Número de ronda desde la cual se proyecta la siguiente fase.
 * @returns Nodos de progresión correspondientes a `rondaActual + 1`.
 */
export async function generarNodosRondaSiguiente(
  eventoCategoriaId: string,
  rondaActual: number
): Promise<Array<typeof progresionNodos.$inferSelect>> {
  const rondaSiguiente = rondaActual + 1;
  const nodosExistentes = await db.query.progresionNodos.findMany({
    where: and(
      eq(progresionNodos.eventoCategoriaId, eventoCategoriaId),
      eq(progresionNodos.ronda, rondaSiguiente)
    ),
    orderBy: [asc(progresionNodos.numeroHeat)],
  });

  if (nodosExistentes.length > 0) {
    return nodosExistentes;
  }

  const eventoCat = await db.query.eventosCategorias.findFirst({
    where: eq(eventosCategorias.id, eventoCategoriaId),
    with: {
      evento: true,
      categoria: true,
    },
  });

  if (!eventoCat) {
    throw new Error("No se encontró la categoría del evento para generar el cuadro.");
  }

  const heatsRondaActual = await db.query.heats.findMany({
    where: and(
      eq(heats.eventoCategoriaId, eventoCategoriaId),
      eq(heats.ronda, rondaActual)
    ),
    orderBy: [asc(heats.numero)],
  });

  const plan = planificarNodosRondaSiguiente(
    heatsRondaActual,
    eventoCat.evento.surfistasPorHeat,
    eventoCat.evento.avanzanPorHeat
  );

  if (plan.length === 0) {
    return [];
  }

  const heatsRonda1 = await db.query.heats.findMany({
    where: and(
      eq(heats.eventoCategoriaId, eventoCategoriaId),
      eq(heats.ronda, 1)
    ),
  });
  const totalRondasEstimado = estimarTotalRondas(
    heatsRonda1.length || heatsRondaActual.length,
    eventoCat.evento.surfistasPorHeat,
    eventoCat.evento.avanzanPorHeat
  );

  const nodosCreados: Array<typeof progresionNodos.$inferSelect> = [];

  for (const item of plan) {
    const etiquetaRonda = item.esFinal
      ? `Final ${eventoCat.categoria.nombre}`
      : `${nombreRondaSurf(item.ronda, totalRondasEstimado)} — Heat ${item.numeroHeat}`;

    const [heatNuevo] = await db
      .insert(heats)
      .values({
        eventoCategoriaId,
        ronda: item.ronda,
        numero: item.numeroHeat,
        nombre: etiquetaRonda,
        duracionMin: eventoCat.evento.duracionHeatMin,
        estado: "PROGRAMADO",
        publicado: eventoCat.evento.publico,
      })
      .onConflictDoNothing()
      .returning();

    const heatDestino =
      heatNuevo ??
      (await db.query.heats.findFirst({
        where: and(
          eq(heats.eventoCategoriaId, eventoCategoriaId),
          eq(heats.ronda, item.ronda),
          eq(heats.numero, item.numeroHeat)
        ),
      }));

    if (!heatDestino) continue;

    const [nodoCreado] = await db
      .insert(progresionNodos)
      .values({
        eventoCategoriaId,
        ronda: item.ronda,
        numeroHeat: item.numeroHeat,
        heatId: heatDestino.id,
        origenHeatIdA: item.origenHeatIdA,
        origenLugarA: item.origenLugarA,
        origenHeatIdB: item.origenHeatIdB,
        origenLugarB: item.origenLugarB,
        esFinal: item.esFinal,
      })
      .returning();

    nodosCreados.push(nodoCreado);
  }

  return nodosCreados;
}

/**
 * Cierra un heat, recalcula sus puntajes finales, avanza a los surfistas
 * clasificados hacia el siguiente heat del cuadro de progresión o consolida
 * el podio si el heat corresponde a la Final.
 * @param heatId - Identificador del heat a cerrar y progresar.
 * @returns Resumen de cierre con clasificados o podio consolidado.
 */
export async function avanzarClasificadosHeat(heatId: string): Promise<{
  heatId: string;
  esFinal: boolean;
  heatSiguienteId: string | null;
  clasificadosIds: string[];
}> {
  const heat = await db.query.heats.findFirst({
    where: eq(heats.id, heatId),
    with: {
      eventoCategoria: {
        with: { evento: true },
      },
      surfistas: true,
    },
  });

  if (!heat) {
    throw new Error("No se encontró el heat solicitado para cerrar.");
  }

  if (heat.estado === "CANCELADO") {
    throw new Error("No es posible cerrar ni avanzar un heat cancelado.");
  }

  if (heat.surfistas.length === 0) {
    throw new Error("El heat no tiene surfistas asignados.");
  }

  const resultados = await recalcularPuntajesHeat(heatId);
  const ahora = new Date().toISOString();

  await db
    .update(heats)
    .set({
      estado: "FINALIZADO",
      finRealAt: heat.finRealAt ?? ahora,
      updatedAt: ahora,
    })
    .where(eq(heats.id, heatId));

  const nodoActual = await db.query.progresionNodos.findFirst({
    where: eq(progresionNodos.heatId, heatId),
  });

  const heatsMismaRonda = await db.query.heats.findMany({
    where: and(
      eq(heats.eventoCategoriaId, heat.eventoCategoriaId),
      eq(heats.ronda, heat.ronda)
    ),
  });

  const esHeatFinal =
    Boolean(nodoActual?.esFinal) || heatsMismaRonda.length <= 1;

  if (esHeatFinal) {
    await consolidarPodioCategoria(heat.eventoCategoriaId, heatId);
    await db
      .update(eventosCategorias)
      .set({ estado: "FINALIZADO" })
      .where(eq(eventosCategorias.id, heat.eventoCategoriaId));

    return {
      heatId,
      esFinal: true,
      heatSiguienteId: null,
      clasificadosIds: [],
    };
  }

  const nodosSiguienteRonda = await generarNodosRondaSiguiente(
    heat.eventoCategoriaId,
    heat.ronda
  );

  // Ubicar el nodo destino que espera los clasificados de este heat
  let nodoDestino = nodosSiguienteRonda.find(
    (n) => n.origenHeatIdA === heatId || n.origenHeatIdB === heatId
  );

  if (!nodoDestino && nodosSiguienteRonda.length > 0) {
    const idxDestino = Math.min(
      nodosSiguienteRonda.length - 1,
      Math.floor((heat.numero - 1) / 2)
    );
    nodoDestino = nodosSiguienteRonda[idxDestino];
  }

  const clasificados = resultados.filter((r) => r.avanzo);
  const eliminados = resultados.filter((r) => !r.avanzo);

  if (eliminados.length > 0) {
    await db
      .update(inscripciones)
      .set({ estado: "ELIMINADO" })
      .where(
        inArray(
          inscripciones.id,
          eliminados.map((e) => e.inscripcionId)
        )
      );
  }

  if (clasificados.length > 0) {
    await db
      .update(inscripciones)
      .set({ estado: "ACTIVO" })
      .where(
        inArray(
          inscripciones.id,
          clasificados.map((c) => c.inscripcionId)
        )
      );
  }

  let heatSiguienteId: string | null = null;

  if (nodoDestino?.heatId && clasificados.length > 0) {
    heatSiguienteId = nodoDestino.heatId;

    const existentesDestino = await db.query.heatSurfistas.findMany({
      where: eq(heatSurfistas.heatId, heatSiguienteId),
      orderBy: [asc(heatSurfistas.posicionSalida)],
    });

    const yaEnDestino = new Set(
      existentesDestino.map((e) => e.inscripcionId)
    );
    let siguientePosicion =
      existentesDestino.reduce(
        (maxPos, item) => Math.max(maxPos, item.posicionSalida),
        0
      ) + 1;

    for (const clasificado of clasificados) {
      if (yaEnDestino.has(clasificado.inscripcionId)) continue;
      const posicion = siguientePosicion;
      siguientePosicion += 1;

      await db
        .insert(heatSurfistas)
        .values({
          heatId: heatSiguienteId,
          inscripcionId: clasificado.inscripcionId,
          color: COLORES_LYCRA[(posicion - 1) % COLORES_LYCRA.length],
          posicionSalida: posicion,
          avanzo: false,
        })
        .onConflictDoNothing();
    }

    const todosDestino = await db.query.heatSurfistas.findMany({
      where: eq(heatSurfistas.heatId, heatSiguienteId),
      orderBy: [asc(heatSurfistas.posicionSalida)],
    });

    await db
      .update(progresionNodos)
      .set({
        inscripcionIdA: todosDestino[0]?.inscripcionId ?? null,
        inscripcionIdB: todosDestino[1]?.inscripcionId ?? null,
        inscripcionIdC: todosDestino[2]?.inscripcionId ?? null,
        inscripcionIdD: todosDestino[3]?.inscripcionId ?? null,
        updatedAt: ahora,
      })
      .where(eq(progresionNodos.id, nodoDestino.id));
  }

  await db
    .update(eventosCategorias)
    .set({ estado: "EN_CURSO" })
    .where(eq(eventosCategorias.id, heat.eventoCategoriaId));

  return {
    heatId,
    esFinal: false,
    heatSiguienteId,
    clasificadosIds: clasificados.map((c) => c.inscripcionId),
  };
}
