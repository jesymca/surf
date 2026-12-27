import { describe, expect, it } from "vitest";
import { ServicioConfiguracion } from "@/lib/services/ServicioConfiguracion";
import { sumarMesesExactosUtc } from "@/lib/services/ServicioSuscripciones";
import { sanitizarSlugEventoBase } from "@/lib/surf/constantes";
import { generarBloquesHorarios } from "@/lib/surf/cronograma";
import {
  aMayusculas,
  descomponerDocumento,
  esNumeroDocumentoValido,
  esRifValido,
  formatearDocumentoIdentidad,
  normalizarDocumentoLibre,
  normalizarRif,
} from "@/lib/surf/documentos";
import {
  firmarGooglePendiente,
  verificarTokenGooglePendiente,
} from "@/lib/auth/google-pendiente";
import { calcularResultadosHeat } from "@/lib/surf/puntajes";
import { sortearParticipantesSeries } from "@/lib/surf/sorteo-series";
import {
  detectarPlataformaUrl,
  normalizarUrlTransmision,
} from "@/lib/surf/transmisiones";
import {
  ZodCambiarPasswordSchema,
  ZodClienteAdminSchema,
  ZodCompletarGoogleOrganizacionSchema,
  ZodConfigGlobalSchema,
  ZodEventoSchema,
  ZodLoginSchema,
  ZodOlaSchema,
  ZodParticipacionCampeonatoSchema,
  ZodPerfilJuradoSchema,
  ZodPerfilSurfistaSchema,
  ZodRegistroJuradoSchema,
  ZodRegistroSchema,
  ZodRegistroSurfistaSchema,
  ZodSolicitudJuezSchema,
} from "@/lib/validations";
import {
  aFechaInputCaracas,
  fechaYmdAIsoCaracas,
  formatearFechaCorta,
  parsearMontoDecimal,
} from "@/components/panel/tipos";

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

  it("valida usuarios de prueba por perfil (federacion, juez, surfista) y prohíbe clave semilla", () => {
    expect(
      ZodLoginSchema.safeParse({
        identificador: "federacion",
        password: "federacion",
      }).success
    ).toBe(true);
    expect(
      ZodLoginSchema.safeParse({ identificador: "juez", password: "juez" })
        .success
    ).toBe(true);
    expect(
      ZodLoginSchema.safeParse({
        identificador: "surfista",
        password: "surfista",
      }).success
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

  it("formatea fechas YYYY-MM-DD y vigencias Caracas sin desfase de -1 día", () => {
    expect(formatearFechaCorta("2026-11-15")).toBe("15/11/2026");
    const inicioIso = fechaYmdAIsoCaracas("2026-11-15", false);
    const finIso = fechaYmdAIsoCaracas("2027-11-15", true);
    expect(inicioIso).toBe("2026-11-15T04:00:00.000Z");
    expect(finIso).toBe("2027-11-16T03:59:59.000Z");
    expect(formatearFechaCorta(inicioIso)).toBe("15/11/2026");
    expect(formatearFechaCorta(finIso)).toBe("15/11/2027");
    expect(aFechaInputCaracas(inicioIso)).toBe("2026-11-15");
    expect(aFechaInputCaracas(finIso)).toBe("2027-11-15");
  });

  it("parsea montos decimales con punto o coma y valida configuración global BCV", () => {
    expect(parsearMontoDecimal("350,50")).toBe(350.5);
    expect(parsearMontoDecimal("1.250,75")).toBe(1250.75);
    expect(parsearMontoDecimal("948.9664")).toBe(948.9664);
    expect(Number.isNaN(parsearMontoDecimal("abc"))).toBe(true);

    const resumenSinDescuento = ServicioConfiguracion.calcularResumenPrecios({
      precioAnualUsd: 300,
      mesesAnual: 12,
      precio3AnosUsd: 950,
      meses3Anos: 36,
    });
    expect(resumenSinDescuento.ahorroUsd).toBe(0);
    expect(resumenSinDescuento.porcentajeAhorro).toBe(0);

    const cfgAutoValida = ZodConfigGlobalSchema.safeParse({
      nombrePlataforma: "SISTEMAS JH",
      subtituloMarca: "Puerto Surf",
      precioAnualUsd: "350,50",
      mesesAnual: 12,
      precio3AnosUsd: 750,
      meses3Anos: 36,
      pagoMovilBanco: "0102 - Banco de Venezuela",
      pagoMovilCedulaRif: "15949430",
      pagoMovilTelefono: "04141448515",
      pagoMovilTitular: "José Herrera",
      usdtRed: "Ethereum (ERC-20)",
      usdtDireccion: "0x3556f3157068ea5287244a1c13276873c29af0d3",
      bcvModo: "AUTO",
      bcvTasaManual: null,
      consultaGratuitaActiva: true,
    });
    expect(cfgAutoValida.success).toBe(true);
    if (cfgAutoValida.success) {
      expect(cfgAutoValida.data.precioAnualUsd).toBe(350.5);
      expect(cfgAutoValida.data.bcvTasaManual).toBeNull();
    }

    const cfgManualSinTasa = ZodConfigGlobalSchema.safeParse({
      nombrePlataforma: "SISTEMAS JH",
      subtituloMarca: "Puerto Surf",
      precioAnualUsd: 350,
      mesesAnual: 12,
      precio3AnosUsd: 750,
      meses3Anos: 36,
      pagoMovilBanco: "0102",
      pagoMovilCedulaRif: "15949430",
      pagoMovilTelefono: "04141448515",
      pagoMovilTitular: "José Herrera",
      usdtRed: "Ethereum (ERC-20)",
      usdtDireccion: "0x3556f3157068ea5287244a1c13276873c29af0d3",
      bcvModo: "MANUAL",
      bcvTasaManual: null,
    });
    expect(cfgManualSinTasa.success).toBe(false);

    expect(
      ZodOlaSchema.safeParse({
        heatSurfistaId: "hs-1",
        numero: 1,
        puntaje: 15.5,
        prioridad: false,
        interferencia: false,
      }).success
    ).toBe(true);
  });

  it("normaliza enlaces de YouTube, Instagram y TikTok para transmisiones en vivo", () => {
    expect(detectarPlataformaUrl("https://www.youtube.com/watch?v=abc123")).toBe(
      "YOUTUBE"
    );
    expect(detectarPlataformaUrl("https://www.instagram.com/reel/Cxyz123/")).toBe(
      "INSTAGRAM"
    );
    expect(
      detectarPlataformaUrl("https://www.tiktok.com/@puertosurf/video/71234567890")
    ).toBe("TIKTOK");

    const yt = normalizarUrlTransmision("https://youtu.be/surfLive99?t=12");
    expect(yt.plataforma).toBe("YOUTUBE");
    expect(yt.embedUrl).toBe("https://www.youtube.com/embed/surfLive99");

    const ytLive = normalizarUrlTransmision("https://www.youtube.com/live/cam123");
    expect(ytLive.embedUrl).toBe("https://www.youtube.com/embed/cam123");

    const ig = normalizarUrlTransmision("https://www.instagram.com/reel/ABC987/");
    expect(ig.plataforma).toBe("INSTAGRAM");
    expect(ig.embedUrl).toBe("https://www.instagram.com/reel/ABC987/embed");

    const tt = normalizarUrlTransmision(
      "https://www.tiktok.com/@federacion/video/7345678901234567890"
    );
    expect(tt.plataforma).toBe("TIKTOK");
    expect(tt.embedUrl).toBe(
      "https://www.tiktok.com/embed/v2/7345678901234567890"
    );

    const ttLive = normalizarUrlTransmision(
      "https://www.tiktok.com/@federacion/live"
    );
    expect(ttLive.plataforma).toBe("TIKTOK");
    expect(ttLive.embedUrl).toBeNull();
    expect(ttLive.externalUrl).toBe("https://www.tiktok.com/@federacion/live");

    const inseguro = normalizarUrlTransmision("http://youtube.com/watch?v=123");
    expect(inseguro.embedUrl).toBeNull();
    expect(inseguro.externalUrl).toBeNull();
  });

  it("evita colisiones de slug público con rutas reservadas del sistema", () => {
    expect(sanitizarSlugEventoBase("jurado")).toBe("jurado-surf");
    expect(sanitizarSlugEventoBase("panel")).toBe("panel-surf");
    expect(sanitizarSlugEventoBase("login")).toBe("login-surf");
    expect(sanitizarSlugEventoBase("copa-choroni-2026")).toBe(
      "copa-choroni-2026"
    );
  });

  it("valida flyer + múltiples transmisiones en eventos y registro de jurados", () => {
    const eventoValido = ZodEventoSchema.safeParse({
      nombre: "Abierto Nacional La Sabana",
      slug: "abierto-la-sabana",
      fechaInicio: "2026-12-28",
      fechaFin: "2026-12-30",
      flyerUrl:
        "https://cdn.puertosurf.test/eventos/demo/flyer.webp",
      flyerKey: "eventos/demo/flyer.webp",
      transmisiones: [
        {
          plataforma: "YOUTUBE",
          titulo: "Podio Principal",
          url: "https://www.youtube.com/watch?v=surf2026",
          activa: true,
        },
        {
          plataforma: "INSTAGRAM",
          titulo: "Backstage",
          url: "https://www.instagram.com/reel/surfReel1/",
          activa: true,
        },
        {
          plataforma: "TIKTOK",
          titulo: "Cámara Drone",
          url: "https://www.tiktok.com/@surf/video/7400000000000000001",
          activa: true,
        },
      ],
    });
    expect(eventoValido.success).toBe(true);

    expect(
      ZodPerfilJuradoSchema.safeParse({
        nombreCompleto: "Carlos Márquez",
        cargo: "Head Judge",
        especialidad: "Tabla Corta / Bodyboard",
        certificacion: "ISA Level 2",
        experienciaAnos: "12",
        pais: "VE",
        publico: true,
        disponible: true,
      }).success
    ).toBe(true);

    expect(
      ZodRegistroJuradoSchema.safeParse({
        nombreCompleto: "Ana Rojas",
        cargo: "Juez de Panel",
        email: "ana.juez@puertosurf.local",
        password: "debildepassword",
      }).success
    ).toBe(false);

    expect(
      ZodRegistroJuradoSchema.safeParse({
        nombreCompleto: "Ana Rojas",
        cargo: "Juez de Panel",
        tipoDocumento: "E",
        documento: "81234567",
        email: "ana.juez@puertosurf.local",
        password: "JuezSeguro2026",
      }).success
    ).toBe(true);
  });

  it("normaliza en MAYÚSCULAS y valida documentos V-, E- y PASAPORTE para jueces y surfistas", () => {
    expect(aMayusculas("  Valentina Suárez  ")).toBe("VALENTINA SUÁREZ");
    expect(formatearDocumentoIdentidad("V", "15.949.430")).toBe("V-15949430");
    expect(formatearDocumentoIdentidad("E", "81234567")).toBe("E-81234567");
    expect(formatearDocumentoIdentidad("PASAPORTE", "ab123456")).toBe(
      "P-AB123456"
    );

    expect(descomponerDocumento("E-84111222")).toEqual({
      tipo: "E",
      numero: "84111222",
    });
    expect(descomponerDocumento("P-US998877")).toEqual({
      tipo: "PASAPORTE",
      numero: "US998877",
    });
    expect(normalizarDocumentoLibre("28456789", "V")).toEqual({
      tipoDocumento: "V",
      documento: "V-28456789",
    });
    expect(esNumeroDocumentoValido("PASAPORTE", "PA908172")).toBe(true);
    expect(esNumeroDocumentoValido("V", "12")).toBe(false);

    const juradoConPasaporte = ZodPerfilJuradoSchema.safeParse({
      nombreCompleto: "kai mendoza",
      tipoDocumento: "PASAPORTE",
      documento: "us998877",
      cargo: "juez de prioridad",
      especialidad: "tabla corta",
      pais: "estados unidos",
      publico: true,
      disponible: true,
    });
    expect(juradoConPasaporte.success).toBe(true);
    if (juradoConPasaporte.success) {
      expect(juradoConPasaporte.data.nombreCompleto).toBe("KAI MENDOZA");
      expect(juradoConPasaporte.data.documento).toBe("P-US998877");
      expect(juradoConPasaporte.data.tipoDocumento).toBe("PASAPORTE");
    }

    const perfilSurfista = ZodPerfilSurfistaSchema.safeParse({
      nombre: "andrea",
      apellido: "delgado",
      fechaNacimiento: "2003-04-12",
      genero: "DAMAS",
      tipoDocumento: "PASAPORTE",
      documento: "es778899",
      nacionalidad: "es",
      procedenciaPais: "españa",
      procedenciaEstado: "cantabria",
      procedenciaCiudad: "somo",
      postura: "GOOFY",
      disciplinaPrincipal: "longboard",
    });
    expect(perfilSurfista.success).toBe(true);
    if (perfilSurfista.success) {
      expect(perfilSurfista.data.nombre).toBe("ANDREA");
      expect(perfilSurfista.data.documento).toBe("P-ES778899");
      expect(perfilSurfista.data.procedenciaEstado).toBe("CANTABRIA");
      expect(perfilSurfista.data.disciplinaPrincipal).toBe("LONGBOARD");
    }

    const registroSurfistaInvalido = ZodRegistroSurfistaSchema.safeParse({
      nombre: "Diego",
      apellido: "Márquez",
      fechaNacimiento: "2005-09-01",
      genero: "VARONES",
      tipoDocumento: "V",
      documento: "123",
      procedenciaPais: "Venezuela",
      procedenciaEstado: "Carabobo",
      email: "diego@puertosurf.local",
      password: "Surfista2026",
    });
    expect(registroSurfistaInvalido.success).toBe(false);

    const part = ZodParticipacionCampeonatoSchema.safeParse({
      nombreCampeonato: "  Campeonato Puerto Cabello 2026  ",
      anio: "2026",
      lugar: "playa quizandal",
      categoria: "open damas",
      disciplina: "tabla corta",
      resultado: "1er lugar",
    });
    expect(part.success).toBe(true);
    if (part.success) {
      expect(part.data.nombreCampeonato).toBe(
        "CAMPEONATO PUERTO CABELLO 2026"
      );
      expect(part.data.lugar).toBe("PLAYA QUIZANDAL");
      expect(part.data.resultado).toBe("1ER LUGAR");
    }
  });

  it("normaliza y valida RIF organizacional, solicitudes de ascenso a juez y cookie firmada de Google", () => {
    expect(normalizarRif("j501234567")).toBe("J-50123456-7");
    expect(normalizarRif("  g-20001234-5 ")).toBe("G-20001234-5");
    expect(esRifValido("J-50123456-7")).toBe(true);
    expect(esRifValido("12")).toBe(false);

    const regOrg = ZodRegistroSchema.safeParse({
      nombre: "Carlos Pérez",
      nombreOrganizacion: "Federación Venezolana de Surf",
      tipoOrganizacion: "FEDERACION",
      rif: "j501234567",
      pais: "ve",
      email: "fvs@puertosurf.local",
      password: "Password2026",
    });
    expect(regOrg.success).toBe(true);
    if (regOrg.success) {
      expect(regOrg.data.rif).toBe("J-50123456-7");
    }

    const regSinRif = ZodRegistroSchema.safeParse({
      nombre: "Carlos Pérez",
      nombreOrganizacion: "Club Sin RIF",
      tipoOrganizacion: "CLUB",
      rif: "",
      pais: "VE",
      email: "sinrif@puertosurf.local",
      password: "Password2026",
    });
    expect(regSinRif.success).toBe(false);

    const cliAdmin = ZodClienteAdminSchema.safeParse({
      nombre: "Liga Carabobo",
      tipo: "ORGANIZADOR_INDEPENDIENTE",
      rif: "v159494300",
      pais: "VE",
      emailContacto: "liga@puertosurf.local",
      temporadaPlan: "GRATUITO",
      estadoSuscripcion: "CONSULTA_GRATUITA",
      activo: true,
    });
    expect(cliAdmin.success).toBe(true);
    if (cliAdmin.success) {
      expect(cliAdmin.data.rif).toBe("V-15949430-0");
    }

    const solJuez = ZodSolicitudJuezSchema.safeParse({
      cargoSolicitado: "juez de panel",
      especialidad: "tabla corta",
      certificacion: "isa nivel 1",
      experienciaAnos: 3,
      motivo: "Experiencia previa juzgando heats regionales en Quizandal.",
    });
    expect(solJuez.success).toBe(true);

    const googleOrg = ZodCompletarGoogleOrganizacionSchema.safeParse({
      nombreResponsable: "María Gómez",
      nombreOrganizacion: "Liga Independiente Nueva Esparta",
      tipoOrganizacion: "ORGANIZADOR_INDEPENDIENTE",
      rif: "j409876541",
      pais: "ve",
    });
    expect(googleOrg.success).toBe(true);
    if (googleOrg.success) {
      expect(googleOrg.data.rif).toBe("J-40987654-1");
    }

    const firmado = firmarGooglePendiente({
      email: "Nuevo@Gmail.com",
      nombre: "Surfista Nuevo",
      avatarUrl: null,
    });
    const verificado = verificarTokenGooglePendiente(firmado);
    expect(verificado?.email).toBe("nuevo@gmail.com");
    expect(verificarTokenGooglePendiente(`${firmado}tampered`)).toBeNull();
  });
});
