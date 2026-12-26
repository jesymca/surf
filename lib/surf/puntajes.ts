import { asc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { heatSurfistas, heats, olas } from "@/db/schema";
import { COLORES_LYCRA, type ColorLycra } from "./constantes";

export { COLORES_LYCRA };
export type { ColorLycra };

/** Modo de aplicación de penalización ante una interferencia. */
export type ModoInterferencia = "ELIMINAR_SEGUNDA" | "MITAD_SEGUNDA";

/** Datos de una ola para cálculo de puntajes. */
export interface OlaCalculoInput {
  id?: string;
  numero: number;
  puntaje: number;
  prioridad?: boolean | null;
  interferencia?: boolean | null;
}

/** Participante de un heat con sus olas registradas. */
export interface ParticipanteCalculoInput {
  heatSurfistaId: string;
  inscripcionId: string;
  posicionSalida: number;
  olas: OlaCalculoInput[];
}

/** Parámetros deportivos para evaluar un heat. */
export interface OpcionesCalculoHeat {
  mejoresOlas?: number;
  avanzanPorHeat?: number;
  escalaMaxima?: number;
  modoInterferencia?: ModoInterferencia;
}

/** Resultado evaluado de una ola individual. */
export interface ResultadoOlaEvaluada {
  id?: string;
  numero: number;
  puntajeOriginal: number;
  puntajeEfectivo: number;
  interferencia: boolean;
  contabiliza: boolean;
}

/** Resultado consolidado de un surfista dentro de un heat. */
export interface ResultadoSurfistaHeat {
  heatSurfistaId: string;
  inscripcionId: string;
  posicionSalida: number;
  totalPuntaje: number;
  lugarFinal: number;
  avanzo: boolean;
  cantidadInterferencias: number;
  descalificadoPorInterferencias: boolean;
  mejoresPuntajesOrdenados: number[];
  olasEvaluadas: ResultadoOlaEvaluada[];
}

/**
 * Redondea un puntaje deportivo a exactamente 2 decimales.
 * @param valor - Puntaje numérico sin redondear.
 * @returns Valor redondeado a centésimas.
 */
export function redondearPuntaje(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/**
 * Evalúa las olas de cada participante en un heat:
 * - Determina las top-N mejores olas (`contabiliza = true`).
 * - Aplica penalización por interferencia (pierde segunda mejor ola o se reduce 50%,
 *   y 2 o más interferencias anulan el total del heat).
 * - Ordena posiciones (`1..N`) aplicando desempate oficial por mejor ola individual.
 * - Marca `avanzo = true` para los clasificados según `avanzanPorHeat`.
 * @param participantes - Surfistas del heat junto con sus olas registradas.
 * @param opciones - Reglas de evaluación (`mejoresOlas`, `avanzanPorHeat`, `escalaMaxima`).
 * @returns Arreglo ordenado por `lugarFinal` ascendente (`1..N`).
 */
export function calcularResultadosHeat(
  participantes: ParticipanteCalculoInput[],
  opciones: OpcionesCalculoHeat = {}
): ResultadoSurfistaHeat[] {
  const mejoresOlas = Math.max(1, opciones.mejoresOlas ?? 2);
  const avanzanPorHeat = Math.max(1, opciones.avanzanPorHeat ?? 2);
  const escalaMaxima = Math.max(1, opciones.escalaMaxima ?? 10);
  const modoInterferencia = opciones.modoInterferencia ?? "ELIMINAR_SEGUNDA";

  const evaluados = participantes.map((participante) => {
    const olasNormalizadas = participante.olas.map((ola) => {
      const puntajeClamped = Math.min(
        escalaMaxima,
        Math.max(0, Number(ola.puntaje) || 0)
      );
      return {
        id: ola.id,
        numero: ola.numero,
        puntaje: redondearPuntaje(puntajeClamped),
        interferencia: Boolean(ola.interferencia),
      };
    });

    const cantidadInterferencias = olasNormalizadas.filter(
      (o) => o.interferencia
    ).length;
    const descalificadoPorInterferencias = cantidadInterferencias >= 2;

    // Las olas marcadas con interferencia nunca suman puntos positivos
    const olasCandidatas = olasNormalizadas
      .filter((o) => !o.interferencia)
      .sort((a, b) => {
        if (b.puntaje !== a.puntaje) return b.puntaje - a.puntaje;
        return a.numero - b.numero;
      });

    let limiteEfectivo = mejoresOlas;
    if (descalificadoPorInterferencias) {
      limiteEfectivo = 0;
    } else if (
      cantidadInterferencias === 1 &&
      modoInterferencia === "ELIMINAR_SEGUNDA"
    ) {
      limiteEfectivo = Math.max(0, mejoresOlas - 1);
    }

    const seleccionadas = olasCandidatas.slice(0, limiteEfectivo);
    const numerosContabilizados = new Set(seleccionadas.map((o) => o.numero));

    let sumaTotal = 0;
    const mejoresPuntajesOrdenados: number[] = [];

    const olasEvaluadas: ResultadoOlaEvaluada[] = olasNormalizadas
      .slice()
      .sort((a, b) => a.numero - b.numero)
      .map((ola) => {
        const contabiliza = numerosContabilizados.has(ola.numero);
        let puntajeEfectivo = contabiliza ? ola.puntaje : 0;

        if (
          contabiliza &&
          cantidadInterferencias === 1 &&
          modoInterferencia === "MITAD_SEGUNDA" &&
          seleccionadas[1]?.numero === ola.numero
        ) {
          puntajeEfectivo = redondearPuntaje(ola.puntaje * 0.5);
        }

        if (contabiliza) {
          sumaTotal += puntajeEfectivo;
        }

        return {
          id: ola.id,
          numero: ola.numero,
          puntajeOriginal: ola.puntaje,
          puntajeEfectivo,
          interferencia: ola.interferencia,
          contabiliza,
        };
      });

    for (const s of seleccionadas) {
      const encontrada = olasEvaluadas.find((o) => o.numero === s.numero);
      mejoresPuntajesOrdenados.push(encontrada ? encontrada.puntajeEfectivo : 0);
    }

    return {
      heatSurfistaId: participante.heatSurfistaId,
      inscripcionId: participante.inscripcionId,
      posicionSalida: participante.posicionSalida,
      totalPuntaje: redondearPuntaje(sumaTotal),
      lugarFinal: 0,
      avanzo: false,
      cantidadInterferencias,
      descalificadoPorInterferencias,
      mejoresPuntajesOrdenados,
      olasEvaluadas,
    };
  });

  evaluados.sort((a, b) => {
    if (b.totalPuntaje !== a.totalPuntaje) {
      return b.totalPuntaje - a.totalPuntaje;
    }
    const maxLen = Math.max(
      a.mejoresPuntajesOrdenados.length,
      b.mejoresPuntajesOrdenados.length
    );
    for (let i = 0; i < maxLen; i += 1) {
      const scoreA = a.mejoresPuntajesOrdenados[i] ?? 0;
      const scoreB = b.mejoresPuntajesOrdenados[i] ?? 0;
      if (scoreB !== scoreA) {
        return scoreB - scoreA;
      }
    }
    if (a.cantidadInterferencias !== b.cantidadInterferencias) {
      return a.cantidadInterferencias - b.cantidadInterferencias;
    }
    return a.posicionSalida - b.posicionSalida;
  });

  const cuposAvance = Math.min(avanzanPorHeat, evaluados.length);
  return evaluados.map((item, idx) => {
    const lugarFinal = idx + 1;
    const avanzo =
      lugarFinal <= cuposAvance && !item.descalificadoPorInterferencias;
    return {
      ...item,
      lugarFinal,
      avanzo,
    };
  });
}

/**
 * Recalcula desde base de datos las mejores olas (`contabiliza`), el `totalPuntaje`,
 * el `lugarFinal` y el indicador `avanzo` de todos los surfistas de un heat.
 * @param heatId - Identificador del heat a recalcular.
 * @param opcionesExtra - Configuración opcional adicional (por ejemplo modo de interferencia).
 * @returns Resultados actualizados y persistidos en base de datos.
 */
export async function recalcularPuntajesHeat(
  heatId: string,
  opcionesExtra: Pick<OpcionesCalculoHeat, "modoInterferencia"> = {}
): Promise<ResultadoSurfistaHeat[]> {
  const heat = await db.query.heats.findFirst({
    where: eq(heats.id, heatId),
    with: {
      eventoCategoria: {
        with: {
          evento: true,
        },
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

  if (!heat) {
    throw new Error("No se encontró el heat solicitado para calcular puntajes.");
  }

  const evento = heat.eventoCategoria.evento;
  const resultados = calcularResultadosHeat(
    heat.surfistas.map((hs) => ({
      heatSurfistaId: hs.id,
      inscripcionId: hs.inscripcionId,
      posicionSalida: hs.posicionSalida,
      olas: hs.olas,
    })),
    {
      mejoresOlas: evento.mejoresOlas,
      avanzanPorHeat: evento.avanzanPorHeat,
      escalaMaxima: evento.escalaMaxima,
      modoInterferencia: opcionesExtra.modoInterferencia,
    }
  );

  for (const resultado of resultados) {
    await db
      .update(heatSurfistas)
      .set({
        totalPuntaje: resultado.totalPuntaje,
        lugarFinal: resultado.lugarFinal,
        avanzo: resultado.avanzo,
      })
      .where(eq(heatSurfistas.id, resultado.heatSurfistaId));

    for (const olaEvaluada of resultado.olasEvaluadas) {
      if (olaEvaluada.id) {
        await db
          .update(olas)
          .set({ contabiliza: olaEvaluada.contabiliza })
          .where(eq(olas.id, olaEvaluada.id));
      }
    }
  }

  return resultados;
}
