import { describe, expect, it } from "vitest";
import { ServicioConfiguracion } from "@/lib/services/ServicioConfiguracion";
import { sumarMesesExactosUtc } from "@/lib/services/ServicioSuscripciones";
import { calcularResultadosHeat } from "@/lib/surf/puntajes";
import { sortearParticipantesSeries } from "@/lib/surf/sorteo-series";
import { generarBloquesHorarios } from "@/lib/surf/cronograma";
import { ZodLoginSchema, ZodCambiarPasswordSchema } from "@/lib/validations";

describe("Motor de competición de surf y reglas SaaS", () => {
  it("calcula el porcentaje de ahorro y equivalentes mensuales para $350 / $750", () => {
    const resumen = ServicioConfiguracion.calcularResumenPrecios({
      precioAnualUsd: 350,
      mesesAnual: 12,
      precio3AnosUsd: 750,
      meses3Anos: 36,
    });

    expect(resumen.mensualAnual).toBe(29.17);
    expect(resumen.mensual3Anos).toBe(20.83);
    expect(resumen.costoSinDescuento3Anos).toBe(1050);
    expect(resumen.ahorroUsd).toBe(300);
    expect(resumen.porcentajeAhorro).toBe(28.6);
  });

  it("calcula vigencias exactas de 1 año y 3 años desde la fecha de aprobación", () => {
    const aprobacion = new Date("2026-12-26T15:00:00.000Z");
    const unAnio = sumarMesesExactosUtc(aprobacion, 12);
    const tresAnios = sumarMesesExactosUtc(aprobacion, 36);

    expect(unAnio.toISOString()).toBe("2027-12-26T15:00:00.000Z");
    expect(tresAnios.toISOString()).toBe("2029-12-26T15:00:00.000Z");
  });

  it("calcula top-2 mejores olas y aplica penalización por interferencia", () => {
    const resultado = calcularResultadosHeat(
      [
        {
          heatSurfistaId: "hs-1",
          inscripcionId: "i1",
          posicionSalida: 1,
          olas: [
            { id: "o1", numero: 1, puntaje: 8.5, interferencia: false },
            { id: "o2", numero: 2, puntaje: 7.0, interferencia: false },
            { id: "o3", numero: 3, puntaje: 4.5, interferencia: false },
          ],
        },
        {
          heatSurfistaId: "hs-2",
          inscripcionId: "i2",
          posicionSalida: 2,
          olas: [
            { id: "o4", numero: 1, puntaje: 8.0, interferencia: false },
            { id: "o5", numero: 2, puntaje: 7.8, interferencia: true },
          ],
        },
      ],
      { mejoresOlas: 2, avanzanPorHeat: 1 }
    );

    const hs1 = resultado.find((r) => r.heatSurfistaId === "hs-1")!;
    const hs2 = resultado.find((r) => r.heatSurfistaId === "hs-2")!;
    expect(hs1.totalPuntaje).toBe(15.5);
    expect(hs1.lugarFinal).toBe(1);
    expect(hs1.avanzo).toBe(true);
    expect(hs2.totalPuntaje).toBe(8.0);
    expect(hs2.lugarFinal).toBe(2);
    expect(hs2.avanzo).toBe(false);
  });

  it("sortea series por sembrado evitando choques de clubes en la misma serie", () => {
    const participantes = [
      { inscripcionId: "i1", surfistaId: "s1", clubId: "c1", seed: 1, ranking: 1 },
      { inscripcionId: "i2", surfistaId: "s2", clubId: "c1", seed: 2, ranking: 2 },
      { inscripcionId: "i3", surfistaId: "s3", clubId: "c2", seed: 3, ranking: 3 },
      { inscripcionId: "i4", surfistaId: "s4", clubId: "c2", seed: 4, ranking: 4 },
      { inscripcionId: "i5", surfistaId: "s5", clubId: "c3", seed: 5, ranking: 5 },
      { inscripcionId: "i6", surfistaId: "s6", clubId: "c3", seed: 6, ranking: 6 },
      { inscripcionId: "i7", surfistaId: "s7", clubId: "c4", seed: 7, ranking: 7 },
      { inscripcionId: "i8", surfistaId: "s8", clubId: "c4", seed: 8, ranking: 8 },
    ];

    const series = sortearParticipantesSeries({
      participantes,
      surfistasPorHeat: 4,
      criterio: "SEED",
      separarClubes: true,
    });
    expect(series.length).toBe(2);
    expect(series[0].participantes.length).toBe(4);
    expect(series[1].participantes.length).toBe(4);

    // Verifica que no haya clubes repetidos en ninguna de las dos series
    const clubesS1 = new Set(series[0].participantes.map((p) => p.clubId));
    const clubesS2 = new Set(series[1].participantes.map((p) => p.clubId));
    expect(clubesS1.size).toBe(4);
    expect(clubesS2.size).toBe(4);
  });

  it("genera bloques horarios del cronograma sin solapamiento", () => {
    const bloques = generarBloquesHorarios({
      heats: [{ id: "h1" }, { id: "h2" }, { id: "h3" }],
      horaInicio: "08:00",
      duracionDefaultMin: 20,
      descansoEntreHeatsMin: 5,
    });
    expect(bloques).toEqual([
      {
        heatId: "h1",
        horaInicio: "08:00",
        horaFin: "08:20",
        duracionMin: 20,
        excedeJornada: false,
      },
      {
        heatId: "h2",
        horaInicio: "08:25",
        horaFin: "08:45",
        duracionMin: 20,
        excedeJornada: false,
      },
      {
        heatId: "h3",
        horaInicio: "08:50",
        horaFin: "09:10",
        duracionMin: 20,
        excedeJornada: false,
      },
    ]);
  });

  it("valida credenciales demo y prohíbe mantener la clave semilla", () => {
    expect(
      ZodLoginSchema.safeParse({ identificador: "demo", password: "demo" }).success
    ).toBe(true);

    expect(
      ZodCambiarPasswordSchema.safeParse({
        actual: "01012023",
        nueva: "01012023",
        confirmar: "01012023",
      }).success
    ).toBe(false);

    expect(
      ZodCambiarPasswordSchema.safeParse({
        actual: "01012023",
        nueva: "SurfSeguro2026",
        confirmar: "SurfSeguro2026",
      }).success
    ).toBe(true);
  });
});
