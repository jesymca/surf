import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/db/client";
import { eventos, fechasEvento, heats } from "@/db/schema";

/** Bloque horario asignado a un heat dentro de una jornada y playa. */
export interface BloqueHorarioHeat {
  heatId: string;
  horaInicio: string;
  horaFin: string;
  duracionMin: number;
  excedeJornada: boolean;
}

/**
 * Convierte una hora `HH:MM` (24h) a minutos transcurridos desde medianoche.
 * @param hhmm - Hora en formato `HH:MM`.
 * @returns Cantidad entera de minutos (0..1439).
 */
export function horaAMinutos(hhmm: string): number {
  const coincidencia = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm.trim());
  if (!coincidencia) {
    throw new Error(
      `Formato de hora inválido ("${hhmm}"). Utiliza el formato 24 horas HH:MM.`
    );
  }
  const horas = Number(coincidencia[1]);
  const minutos = Number(coincidencia[2]);
  return horas * 60 + minutos;
}

/**
 * Convierte un conteo de minutos desde medianoche al formato `HH:MM`.
 * @param minutos - Minutos totales (ajustados módulo 1440 si superan el día).
 * @returns Cadena `HH:MM`.
 */
export function minutosAHora(minutos: number): string {
  const normalizados = ((Math.floor(minutos) % 1440) + 1440) % 1440;
  const h = Math.floor(normalizados / 60);
  const m = normalizados % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/**
 * Calcula bloques horarios consecutivos (`HH:MM` inicio y fin) para un listado
 * ordenado de heats considerando su duración individual y pausa entre mangas.
 * @param params - Heats ordenados, hora inicial, duración por defecto y pausa entre heats.
 * @returns Arreglo de bloques horarios asignados.
 */
export function generarBloquesHorarios(params: {
  heats: Array<{ id: string; duracionMin?: number | null }>;
  horaInicio?: string;
  duracionDefaultMin?: number;
  descansoEntreHeatsMin?: number;
  horaLimite?: string;
}): BloqueHorarioHeat[] {
  const {
    heats: listaHeats,
    horaInicio = "08:00",
    duracionDefaultMin = 20,
    descansoEntreHeatsMin = 5,
    horaLimite = "18:30",
  } = params;

  let cursorMin = horaAMinutos(horaInicio);
  const limiteMin = horaAMinutos(horaLimite);
  const pausaMin = Math.max(0, descansoEntreHeatsMin);

  return listaHeats.map((heat) => {
    const duracion = Math.max(5, heat.duracionMin ?? duracionDefaultMin);
    const inicioMin = cursorMin;
    const finMin = inicioMin + duracion;
    cursorMin = finMin + pausaMin;

    return {
      heatId: heat.id,
      horaInicio: minutosAHora(inicioMin),
      horaFin: minutosAHora(finMin),
      duracionMin: duracion,
      excedeJornada: finMin > limiteMin || finMin >= 1440,
    };
  });
}

/**
 * Asigna y persiste en base de datos los bloques horarios de un conjunto de heats
 * para una fecha y playa específica de un campeonato.
 * @param params - ID del evento, fecha del cronograma, heats ordenados y hora de inicio.
 * @returns Bloques generados y datos de la playa asignada.
 */
export async function asignarCronogramaFecha(params: {
  eventoId: string;
  fechaEventoId: string;
  heatIds: string[];
  horaInicio?: string;
  descansoEntreHeatsMin?: number;
}): Promise<{
  eventoId: string;
  fechaEventoId: string;
  playaNombre: string | null;
  bloques: BloqueHorarioHeat[];
}> {
  const {
    eventoId,
    fechaEventoId,
    heatIds,
    horaInicio = "08:00",
    descansoEntreHeatsMin = 5,
  } = params;

  if (heatIds.length === 0) {
    throw new Error("Debes seleccionar al menos un heat para programar el horario.");
  }

  const evento = await db.query.eventos.findFirst({
    where: eq(eventos.id, eventoId),
    with: { playa: true },
  });

  if (!evento) {
    throw new Error("No se encontró el campeonato solicitado.");
  }

  const fecha = await db.query.fechasEvento.findFirst({
    where: and(
      eq(fechasEvento.id, fechaEventoId),
      eq(fechasEvento.eventoId, eventoId)
    ),
  });

  if (!fecha) {
    throw new Error(
      "La fecha seleccionada no pertenece a este campeonato."
    );
  }

  const heatsDb = await db.query.heats.findMany({
    where: inArray(heats.id, heatIds),
    with: {
      eventoCategoria: true,
    },
  });

  const mapaHeats = new Map(heatsDb.map((h) => [h.id, h]));
  const heatsOrdenados = heatIds.map((id) => {
    const encontrado = mapaHeats.get(id);
    if (!encontrado || encontrado.eventoCategoria.eventoId !== eventoId) {
      throw new Error(
        `El heat "${id}" no existe o no pertenece a este campeonato.`
      );
    }
    return encontrado;
  });

  const bloques = generarBloquesHorarios({
    heats: heatsOrdenados.map((h) => ({ id: h.id, duracionMin: h.duracionMin })),
    horaInicio,
    duracionDefaultMin: evento.duracionHeatMin,
    descansoEntreHeatsMin,
  });

  const ahora = new Date().toISOString();
  for (const bloque of bloques) {
    await db
      .update(heats)
      .set({
        fechaEventoId,
        horaInicio: bloque.horaInicio,
        horaFin: bloque.horaFin,
        duracionMin: bloque.duracionMin,
        updatedAt: ahora,
      })
      .where(
        and(
          eq(heats.id, bloque.heatId),
          eq(heats.eventoCategoriaId, mapaHeats.get(bloque.heatId)!.eventoCategoriaId)
        )
      );
  }

  return {
    eventoId,
    fechaEventoId,
    playaNombre: evento.playa?.nombre ?? null,
    bloques,
  };
}

/**
 * Ordena los heats de un cronograma cronológicamente por fecha y hora de inicio.
 * @param items - Lista de heats con campos `fecha` y `horaInicio`.
 * @returns Arreglo ordenado cronológicamente.
 */
export function ordenarCronograma<
  T extends { fecha?: string | null; horaInicio?: string | null; ronda?: number; numero?: number }
>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const fechaA = a.fecha ?? "9999-99-99";
    const fechaB = b.fecha ?? "9999-99-99";
    if (fechaA !== fechaB) return fechaA.localeCompare(fechaB);

    const horaA = a.horaInicio ?? "99:99";
    const horaB = b.horaInicio ?? "99:99";
    if (horaA !== horaB) return horaA.localeCompare(horaB);

    if ((a.ronda ?? 0) !== (b.ronda ?? 0)) return (a.ronda ?? 0) - (b.ronda ?? 0);
    return (a.numero ?? 0) - (b.numero ?? 0);
  });
}
