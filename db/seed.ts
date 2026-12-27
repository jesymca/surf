import { config as loadEnv } from "dotenv";
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });

import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "./client";
import {
  auditoria,
  catalogoCampeonatos,
  categorias,
  clientes,
  clubes,
  configuracionSaas,
  disciplinas,
  eventoJurados,
  eventos,
  eventosCategorias,
  fechasEvento,
  heatSurfistas,
  heats,
  inscripciones,
  olas,
  perfilesJurado,
  planes,
  playas,
  podio,
  progresionNodos,
  series,
  seriesInscripciones,
  surfistaParticipaciones,
  surfistas,
  usuarios,
} from "./schema";

/**
 * Inicializa la base de datos de forma idempotente con configuración global,
 * usuario SUPER_ADMIN semilla, usuario DEMO exclusivo y evento público inicial.
 */
async function main() {
  console.log("🌊 Iniciando semilla de SISTEMAS JH — Puerto Surf...");

  // 1. Configuración global SaaS
  await db
    .insert(configuracionSaas)
    .values({
      id: "global",
      nombrePlataforma: "SISTEMAS JH",
      subtituloMarca: "Puerto Surf · Emprendimiento José Herrera",
      precioAnualUsd: 350,
      mesesAnual: 12,
      precio3AnosUsd: 750,
      meses3Anos: 36,
      pagoMovilBanco: "0102",
      pagoMovilCedulaRif: "15949430",
      pagoMovilTelefono: "04141448515",
      pagoMovilTitular: "SISTEMAS JH · José Herrera",
      usdtRed: "Ethereum (ERC-20)",
      usdtDireccion: "0x3556f3157068ea5287244a1c13276873c29af0d3",
      bcvModo: "AUTO",
      bcvUltimaTasa: 948.9664,
      bcvUltimaActualizacion: new Date().toISOString(),
      consultaGratuitaActiva: true,
    })
    .onConflictDoNothing({ target: configuracionSaas.id });

  // 2. Disciplinas oficiales de surf
  const listaDisciplinas = [
    {
      id: "disc-tc",
      codigo: "TC",
      nombre: "Tabla Corta",
      descripcion: "Shortboard, surf de pie con maniobras radicales",
    },
    {
      id: "disc-bb",
      codigo: "BB",
      nombre: "Bodyboard",
      descripcion: "Surf tumbado sobre tabla corta y flexible",
    },
    {
      id: "disc-sup",
      codigo: "SUP",
      nombre: "Stand Up Paddle",
      descripcion: "Surf de pie con remo",
    },
    {
      id: "disc-long",
      codigo: "LONG",
      nombre: "Longboard",
      descripcion: "Surf clásico sobre tabla larga",
    },
  ];
  for (const d of listaDisciplinas) {
    await db
      .insert(disciplinas)
      .values(d)
      .onConflictDoNothing({ target: disciplinas.codigo });
  }

  // 3. Planes SaaS por temporada
  const listaPlanes = [
    {
      id: "plan-consulta",
      nombre: "Consulta Gratuita",
      slug: "consulta-gratuita",
      descripcion:
        "Acceso de consulta para federaciones y clubes registrados: podio en vivo, cronogramas, series y PDFs.",
      temporada: "CONSULTA" as const,
      precioUsdCents: 0,
      duracionMeses: 12,
      maxEventosActivos: 0,
      maxSurfistas: 0,
      maxJueces: 0,
      modulos: '["consulta","podio","cronograma","series","progresion","puntajes","pdfs"]',
      activo: true,
      destacado: false,
      orden: 1,
    },
    {
      id: "plan-anual",
      nombre: "Temporada Anual",
      slug: "temporada-anual",
      descripcion:
        "Gestión completa de campeonatos por 1 año contado desde la aprobación del pago.",
      temporada: "ANUAL" as const,
      precioUsdCents: 35000,
      duracionMeses: 12,
      maxEventosActivos: 25,
      maxSurfistas: 2000,
      maxJueces: 30,
      modulos:
        '["eventos","series","cronograma","jueces","progresion","podio_sse","pdfs","auditoria"]',
      activo: true,
      destacado: false,
      orden: 2,
    },
    {
      id: "plan-3-anos",
      nombre: "Temporada 3 Años",
      slug: "temporada-3-anos",
      descripcion:
        "Cobertura multianual de 36 meses continuos con ahorro destacado para federaciones.",
      temporada: "TRIANUAL" as const,
      precioUsdCents: 75000,
      duracionMeses: 36,
      maxEventosActivos: 100,
      maxSurfistas: 10000,
      maxJueces: 100,
      modulos:
        '["eventos","series","cronograma","jueces","progresion","podio_sse","pdfs","auditoria","multi_sede"]',
      activo: true,
      destacado: true,
      orden: 3,
    },
  ];
  for (const p of listaPlanes) {
    await db.insert(planes).values(p).onConflictDoNothing({ target: planes.slug });
  }

  // 4. Usuario SUPER_ADMIN semilla (contraseña inicial forzada a cambio en primer ingreso)
  const adminEmail = (
    process.env.SEED_SUPER_ADMIN_EMAIL || "herrejose@gmail.com"
  ).toLowerCase();
  const adminPass = process.env.SEED_SUPER_ADMIN_PASSWORD || "01012023";
  const adminHash = await bcrypt.hash(adminPass, 10);

  await db
    .insert(usuarios)
    .values({
      id: "usr-super-admin",
      email: adminEmail,
      username: "superadmin",
      passwordHash: adminHash,
      nombre: "José Herrera",
      rol: "SUPER_ADMIN",
      clienteId: null,
      authProvider: "credentials",
      activo: true,
      passwordDebeCambiar: true,
    })
    .onConflictDoNothing({ target: usuarios.email });

  // 5. Cliente demo interno (aislado para eventos ejemplo)
  await db
    .insert(clientes)
    .values({
      id: "cli-demo",
      nombre: "Federación Demo Puerto Surf",
      slug: "federacion-demo-puertosurf",
      tipo: "FEDERACION",
      rif: "J-50000000-0",
      pais: "VE",
      emailContacto: "ejemplo@puertosurf.local",
      planId: "plan-consulta",
      temporadaPlan: "GRATUITO",
      estadoSuscripcion: "CONSULTA_GRATUITA",
      esDemo: true,
      activo: true,
    })
    .onConflictDoNothing({ target: clientes.slug });

  // 6. Cliente público nacional y usuarios de prueba por perfil (federacion, juez, surfista)
  await db
    .insert(clientes)
    .values({
      id: "cli-nacional",
      nombre: "Circuito Nacional Puerto Surf",
      slug: "circuito-nacional-puertosurf",
      tipo: "FEDERACION",
      rif: "J-50123456-7",
      pais: "VE",
      emailContacto: "contacto@puertosurf.local",
      planId: "plan-3-anos",
      temporadaPlan: "TRIANUAL",
      estadoSuscripcion: "ACTIVO",
      esDemo: false,
      suscripcionInicioAt: "2026-01-01T00:00:00.000Z",
      suscripcionFinAt: "2029-01-01T00:00:00.000Z",
      activo: true,
    })
    .onConflictDoNothing({ target: clientes.slug });

  // Desactivar usuario legacy `demo` si existía en una base de datos previa (reemplazado por federacion:federacion)
  await db
    .update(usuarios)
    .set({
      activo: false,
      deletedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    .where(eq(usuarios.id, "usr-demo"));

  // Usuario de prueba FEDERACION (reemplaza demo:demo)
  const fedHash = await bcrypt.hash("federacion", 10);
  await db
    .insert(usuarios)
    .values({
      id: "usr-federacion-prueba",
      email: "federacion@puertosurf.local",
      username: "federacion",
      passwordHash: fedHash,
      nombre: "FEDERACIÓN DE SURF (PRUEBA)",
      rol: "ADMIN_CLIENTE",
      clienteId: "cli-nacional",
      authProvider: "credentials",
      activo: true,
      passwordDebeCambiar: false,
    })
    .onConflictDoNothing({ target: usuarios.email });

  // Usuario de prueba JUEZ (juez:juez) con ficha en MAYÚSCULAS y cédula V-
  const juezHash = await bcrypt.hash("juez", 10);
  await db
    .insert(usuarios)
    .values({
      id: "usr-juez-prueba",
      email: "juez@puertosurf.local",
      username: "juez",
      passwordHash: juezHash,
      nombre: "CARLOS MENDOZA",
      rol: "JUEZ",
      clienteId: null,
      authProvider: "credentials",
      activo: true,
      passwordDebeCambiar: false,
    })
    .onConflictDoNothing({ target: usuarios.email });

  await db
    .insert(perfilesJurado)
    .values({
      id: "perf-juez-prueba",
      usuarioId: "usr-juez-prueba",
      nombreCompleto: "CARLOS MENDOZA",
      tipoDocumento: "V",
      documento: "V-15949430",
      cargo: "HEAD JUDGE",
      especialidad: "TABLA CORTA · BODYBOARD",
      certificacion: "ISA NIVEL 2 · FVS",
      experienciaAnos: 10,
      pais: "VENEZUELA",
      ciudad: "LA GUAIRA",
      biografia: "Juez oficial nacional asignado a campeonatos Puerto Surf.",
      publico: true,
      disponible: true,
    })
    .onConflictDoNothing({ target: perfilesJurado.usuarioId });

  // Usuario de prueba SURFISTA (surfista:surfista) con ficha en MAYÚSCULAS y campeonato compartido
  const surfistaHash = await bcrypt.hash("surfista", 10);
  await db
    .insert(usuarios)
    .values({
      id: "usr-surfista-prueba",
      email: "surfista@puertosurf.local",
      username: "surfista",
      passwordHash: surfistaHash,
      nombre: "VALENTINA SUÁREZ",
      rol: "SURFISTA",
      clienteId: null,
      authProvider: "credentials",
      activo: true,
      passwordDebeCambiar: false,
    })
    .onConflictDoNothing({ target: usuarios.email });

  await db
    .insert(surfistas)
    .values({
      id: "srf-prueba-valentina",
      usuarioId: "usr-surfista-prueba",
      clienteId: null,
      nombre: "VALENTINA",
      apellido: "SUÁREZ",
      fechaNacimiento: "2004-06-18",
      genero: "DAMAS",
      tipoDocumento: "V",
      documento: "V-28456789",
      nacionalidad: "VE",
      procedenciaPais: "VENEZUELA",
      procedenciaEstado: "CARABOBO",
      procedenciaCiudad: "PUERTO CABELLO",
      postura: "REGULAR",
      disciplinaPrincipal: "TABLA CORTA",
      categoriaHabitual: "OPEN DAMAS",
      biografia: "Competidora de tabla corta representante de Puerto Cabello.",
      email: "surfista@puertosurf.local",
      publico: true,
      activo: true,
    })
    .onConflictDoNothing({ target: surfistas.id });

  // Catálogo compartido inicial de campeonatos en MAYÚSCULAS
  await db
    .insert(catalogoCampeonatos)
    .values([
      {
        id: "cat-camp-puerto-cabello-2026",
        nombre: "CAMPEONATO PUERTO CABELLO 2026",
        anio: 2026,
        lugar: "PLAYA QUIZANDAL · PUERTO CABELLO",
        pais: "VENEZUELA",
        creadoPorUsuarioId: "usr-surfista-prueba",
      },
      {
        id: "cat-camp-copa-nacional-2026",
        nombre: "COPA NACIONAL PUERTO SURF 2026",
        anio: 2026,
        lugar: "PLAYA LOS CARACAS · LA GUAIRA",
        pais: "VENEZUELA",
        creadoPorUsuarioId: "usr-super-admin",
      },
    ])
    .onConflictDoNothing({ target: catalogoCampeonatos.nombre });

  await db
    .insert(surfistaParticipaciones)
    .values({
      id: "part-valentina-puerto-cabello",
      surfistaId: "srf-prueba-valentina",
      catalogoCampeonatoId: "cat-camp-puerto-cabello-2026",
      nombreCampeonato: "CAMPEONATO PUERTO CABELLO 2026",
      anio: 2026,
      lugar: "PLAYA QUIZANDAL · PUERTO CABELLO",
      categoria: "OPEN DAMAS",
      disciplina: "TABLA CORTA",
      resultado: "1ER LUGAR",
    })
    .onConflictDoNothing({ target: surfistaParticipaciones.id });

  // 7. Sembrar campeonato EXCLUSIVO DEMO si aún no existe
  const eventoDemoExistente = await db.query.eventos.findFirst({
    where: eq(eventos.id, "evt-demo-clasico"),
  });

  if (!eventoDemoExistente) {
    await sembrarCampeonato({
      prefijo: "demo",
      clienteId: "cli-demo",
      eventoId: "evt-demo-clasico",
      eventoNombre: "Clásico Demo Puerto Surf 2026 (Ejemplo Exclusivo)",
      eventoSlug: "clasico-demo-puertosurf-2026",
      playaNombre: "Playa Parguito",
      playaRegion: "Nueva Esparta",
      publico: false,
      soloDemo: true,
      juezId: "usr-super-admin",
      surfistasBase: [
        { nombre: "Mateo", apellido: "Rivas", club: "Club Parguito", abrev: "CPG", seed: 1, dorsal: "01" },
        { nombre: "Santiago", apellido: "León", club: "Olas del Caribe", abrev: "ODC", seed: 2, dorsal: "02" },
        { nombre: "Lucas", apellido: "Fermín", club: "Escuela Los Roques", abrev: "ELR", seed: 3, dorsal: "03" },
        { nombre: "Diego", apellido: "Marín", club: "Club Parguito", abrev: "CPG", seed: 4, dorsal: "04" },
        { nombre: "Andrés", apellido: "Salazar", club: "Olas del Caribe", abrev: "ODC", seed: 5, dorsal: "05" },
        { nombre: "Gabriel", apellido: "Cedeño", club: "Escuela Los Roques", abrev: "ELR", seed: 6, dorsal: "06" },
        { nombre: "Rafael", apellido: "Núñez", club: "Club Guacuco", abrev: "CGU", seed: 7, dorsal: "07" },
        { nombre: "Sebastián", apellido: "Vargas", club: "Club Guacuco", abrev: "CGU", seed: 8, dorsal: "08" },
      ],
    });
  }

  // 8. Sembrar campeonato PÚBLICO inicial si aún no existe
  const eventoPublicoExistente = await db.query.eventos.findFirst({
    where: eq(eventos.id, "evt-copa-caracas"),
  });

  if (!eventoPublicoExistente) {
    await sembrarCampeonato({
      prefijo: "nac",
      clienteId: "cli-nacional",
      eventoId: "evt-copa-caracas",
      eventoNombre: "Copa Nacional Puerto Surf 2026",
      eventoSlug: "copa-nacional-puertosurf-2026",
      playaNombre: "Playa Los Caracas",
      playaRegion: "La Guaira",
      publico: true,
      soloDemo: false,
      juezId: "usr-juez-prueba",
      surfistasBase: [
        { nombre: "Alejandro", apellido: "Blanco", club: "Club La Guaira", abrev: "CLG", seed: 1, dorsal: "11" },
        { nombre: "Valentín", apellido: "Pacheco", club: "Choroni Surf", abrev: "CHS", seed: 2, dorsal: "12" },
        { nombre: "Enrique", apellido: "Morales", club: "Cuyagua Riders", abrev: "CYR", seed: 3, dorsal: "13" },
        { nombre: "Tomás", apellido: "Delgado", club: "Club La Guaira", abrev: "CLG", seed: 4, dorsal: "14" },
        { nombre: "Héctor", apellido: "Suárez", club: "Choroni Surf", abrev: "CHS", seed: 5, dorsal: "15" },
        { nombre: "Daniel", apellido: "Castro", club: "Cuyagua Riders", abrev: "CYR", seed: 6, dorsal: "16" },
        { nombre: "Nicolás", apellido: "Pérez", club: "Margarita Pro", abrev: "MGP", seed: 7, dorsal: "17" },
        { nombre: "Emilio", apellido: "Romero", club: "Margarita Pro", abrev: "MGP", seed: 8, dorsal: "18" },
      ],
    });
  }

  // Asegurar inclusión del juez de prueba en el evento público semilla
  await db
    .insert(eventoJurados)
    .values({
      id: "ej-copa-caracas-juez-prueba",
      eventoId: "evt-copa-caracas",
      usuarioId: "usr-juez-prueba",
      rolEnEvento: "HEAD_JUDGE",
      activo: true,
    })
    .onConflictDoNothing();

  // 9. Registro auditable de inicialización
  await db.insert(auditoria).values({
    id: "aud-seed-inicial",
    clienteId: null,
    usuarioId: "usr-super-admin",
    usuarioNombre: "José Herrera",
    usuarioEmail: adminEmail,
    usuarioRol: "SUPER_ADMIN",
    accion: "SEED_INICIAL",
    entidad: "sistema",
    entidadId: "global",
    detalles: JSON.stringify({
      mensaje: "Inicialización semilla de plataforma y entorno demo",
    }),
  }).onConflictDoNothing({ target: auditoria.id });

  console.log("✅ Semilla completada exitosamente.");
}

async function sembrarCampeonato(params: {
  prefijo: string;
  clienteId: string;
  eventoId: string;
  eventoNombre: string;
  eventoSlug: string;
  playaNombre: string;
  playaRegion: string;
  publico: boolean;
  soloDemo: boolean;
  juezId: string;
  surfistasBase: Array<{
    nombre: string;
    apellido: string;
    club: string;
    abrev: string;
    seed: number;
    dorsal: string;
  }>;
}) {
  const {
    prefijo,
    clienteId,
    eventoId,
    eventoNombre,
    eventoSlug,
    playaNombre,
    playaRegion,
    publico,
    soloDemo,
    juezId,
    surfistasBase,
  } = params;

  const playaId = `playa-${prefijo}-1`;
  await db
    .insert(playas)
    .values({
      id: playaId,
      clienteId,
      nombre: playaNombre,
      pais: "Venezuela",
      region: playaRegion,
      zonaHoraria: "America/Caracas",
    })
    .onConflictDoNothing();

  await db
    .insert(eventos)
    .values({
      id: eventoId,
      clienteId,
      nombre: eventoNombre,
      slug: eventoSlug,
      descripcion: soloDemo
        ? "Campeonato de demostración interactiva exclusivo del perfil demo (solo lectura)."
        : "Válida nacional oficial con cronograma, series, cuadro de progresión y puntajes en vivo.",
      estado: "EN_CURSO",
      fechaInicio: "2026-11-15",
      fechaFin: "2026-11-17",
      playaId,
      zonaHoraria: "America/Caracas",
      publico,
      soloDemo,
      formato: "ELIM_DIRECTA",
      surfistasPorHeat: 4,
      avanzanPorHeat: 2,
      mejoresOlas: 2,
      escalaMaxima: 10.0,
      duracionHeatMin: 20,
      publicadoAt: publico ? new Date().toISOString() : null,
      createdBy: "usr-super-admin",
    })
    .onConflictDoNothing();

  const fecha1Id = `fecha-${prefijo}-1`;
  const fecha2Id = `fecha-${prefijo}-2`;
  await db.insert(fechasEvento).values([
    {
      id: fecha1Id,
      eventoId,
      fecha: "2026-11-15",
      nombre: "Día 1 — Rondas Clasificatorias",
      notas: "Marea alta matutina, heats de 20 minutos.",
    },
    {
      id: fecha2Id,
      eventoId,
      fecha: "2026-11-16",
      nombre: "Día 2 — Semifinales y Final",
      notas: "Definición de podio oficial.",
    },
  ]);

  const cat1Id = `cat-${prefijo}-tc-var`;
  const cat2Id = `cat-${prefijo}-bb-dam`;
  await db.insert(categorias).values([
    {
      id: cat1Id,
      clienteId,
      codigo: "JUVENIL_TC_VARONES",
      nombre: "Juvenil TC VARONES",
      edadMin: 15,
      edadMax: 18,
      genero: "VARONES",
      disciplinaId: "disc-tc",
    },
    {
      id: cat2Id,
      clienteId,
      codigo: "OPEN_BB_DAMAS",
      nombre: "Open BB DAMAS",
      edadMin: 14,
      edadMax: 40,
      genero: "DAMAS",
      disciplinaId: "disc-bb",
    },
  ]);

  const ec1Id = `ec-${prefijo}-1`;
  const ec2Id = `ec-${prefijo}-2`;
  await db.insert(eventosCategorias).values([
    {
      id: ec1Id,
      eventoId,
      categoriaId: cat1Id,
      estado: "EN_CURSO",
    },
    {
      id: ec2Id,
      eventoId,
      categoriaId: cat2Id,
      estado: "SERIES_ARMADAS",
    },
  ]);

  // Clubes únicos
  const clubIdsPorNombre = new Map<string, string>();
  let clubIdx = 1;
  for (const s of surfistasBase) {
    if (!clubIdsPorNombre.has(s.club)) {
      const cid = `club-${prefijo}-${clubIdx++}`;
      clubIdsPorNombre.set(s.club, cid);
      await db.insert(clubes).values({
        id: cid,
        clienteId,
        nombre: s.club,
        abreviatura: s.abrev,
        pais: "VE",
        activo: true,
      });
    }
  }

  // Surfistas e inscripciones
  const inscripcionIds: string[] = [];
  for (let i = 0; i < surfistasBase.length; i++) {
    const s = surfistasBase[i];
    const sid = `surf-${prefijo}-${i + 1}`;
    const iid = `insc-${prefijo}-${i + 1}`;
    inscripcionIds.push(iid);

    await db.insert(surfistas).values({
      id: sid,
      clienteId,
      nombre: s.nombre.toUpperCase(),
      apellido: s.apellido.toUpperCase(),
      fechaNacimiento: "2008-05-12",
      genero: "VARONES",
      tipoDocumento: "V",
      documento: `V-30000${prefijo === "demo" ? "1" : "2"}${i + 1}`,
      nacionalidad: "VE",
      procedenciaPais: "VENEZUELA",
      procedenciaEstado: playaRegion.toUpperCase(),
      procedenciaCiudad: playaNombre.toUpperCase(),
      postura: i % 2 === 0 ? "REGULAR" : "GOOFY",
      disciplinaPrincipal: "TABLA CORTA",
      categoriaHabitual: "JUVENIL TC VARONES",
      clubId: clubIdsPorNombre.get(s.club)!,
      ranking: s.seed,
      publico: !soloDemo,
      activo: true,
    });

    await db.insert(inscripciones).values({
      id: iid,
      eventoId,
      surfistaId: sid,
      categoriaId: cat1Id,
      seed: s.seed,
      dorsal: s.dorsal,
      estado: "ACTIVO",
    });
  }

  // Series (2 series de 4 surfistas)
  const serie1Id = `ser-${prefijo}-1`;
  const serie2Id = `ser-${prefijo}-2`;
  await db.insert(series).values([
    { id: serie1Id, eventoCategoriaId: ec1Id, numero: 1, nombre: "Serie 1" },
    { id: serie2Id, eventoCategoriaId: ec1Id, numero: 2, nombre: "Serie 2" },
  ]);

  const serie1Lista = [inscripcionIds[0], inscripcionIds[3], inscripcionIds[4], inscripcionIds[7]];
  const serie2Lista = [inscripcionIds[1], inscripcionIds[2], inscripcionIds[5], inscripcionIds[6]];

  for (let p = 0; p < 4; p++) {
    await db.insert(seriesInscripciones).values([
      { id: `si-${prefijo}-1-${p}`, serieId: serie1Id, inscripcionId: serie1Lista[p], posicion: p + 1 },
      { id: `si-${prefijo}-2-${p}`, serieId: serie2Id, inscripcionId: serie2Lista[p], posicion: p + 1 },
    ]);
  }

  // Heats: Ronda 1 (Heat 1 y Heat 2 finalizados) + Ronda 2 (Final en curso)
  const heat1Id = `heat-${prefijo}-r1-1`;
  const heat2Id = `heat-${prefijo}-r1-2`;
  const heatFinalId = `heat-${prefijo}-r2-1`;

  await db.insert(heats).values([
    {
      id: heat1Id,
      eventoCategoriaId: ec1Id,
      serieId: serie1Id,
      ronda: 1,
      numero: 1,
      nombre: "Semifinal Heat 1",
      fechaEventoId: fecha1Id,
      horaInicio: "08:00",
      horaFin: "08:20",
      duracionMin: 20,
      estado: "FINALIZADO",
      juezId,
      publicado: true,
      publicadoAt: new Date().toISOString(),
    },
    {
      id: heat2Id,
      eventoCategoriaId: ec1Id,
      serieId: serie2Id,
      ronda: 1,
      numero: 2,
      nombre: "Semifinal Heat 2",
      fechaEventoId: fecha1Id,
      horaInicio: "08:25",
      horaFin: "08:45",
      duracionMin: 20,
      estado: "FINALIZADO",
      juezId,
      publicado: true,
      publicadoAt: new Date().toISOString(),
    },
    {
      id: heatFinalId,
      eventoCategoriaId: ec1Id,
      serieId: null,
      ronda: 2,
      numero: 1,
      nombre: "Final Juvenil TC VARONES",
      fechaEventoId: fecha2Id,
      horaInicio: "10:00",
      horaFin: "10:25",
      duracionMin: 25,
      estado: "EN_CURSO",
      juezId,
      publicado: true,
      publicadoAt: new Date().toISOString(),
    },
  ]);

  const lycras = ["ROJO", "AZUL", "VERDE", "AMARILLO"] as const;
  const puntajesH1 = [
    { o1: 7.5, o2: 6.75, o3: 4.2, total: 14.25, lugar: 1, avanzo: true },
    { o1: 6.5, o2: 5.8, o3: 3.1, total: 12.3, lugar: 2, avanzo: true },
    { o1: 5.0, o2: 4.5, o3: 2.9, total: 9.5, lugar: 3, avanzo: false },
    { o1: 4.1, o2: 3.8, o3: 2.0, total: 7.9, lugar: 4, avanzo: false },
  ];
  const puntajesH2 = [
    { o1: 8.2, o2: 7.1, o3: 5.4, total: 15.3, lugar: 1, avanzo: true },
    { o1: 6.9, o2: 6.2, o3: 4.0, total: 13.1, lugar: 2, avanzo: true },
    { o1: 5.3, o2: 4.9, o3: 3.2, total: 10.2, lugar: 3, avanzo: false },
    { o1: 4.0, o2: 3.5, o3: 1.8, total: 7.5, lugar: 4, avanzo: false },
  ];

  for (let i = 0; i < 4; i++) {
    const hs1Id = `hs-${prefijo}-1-${i}`;
    const hs2Id = `hs-${prefijo}-2-${i}`;
    await db.insert(heatSurfistas).values([
      {
        id: hs1Id,
        heatId: heat1Id,
        inscripcionId: serie1Lista[i],
        color: lycras[i],
        posicionSalida: i + 1,
        avanzo: puntajesH1[i].avanzo,
        lugarFinal: puntajesH1[i].lugar,
        totalPuntaje: puntajesH1[i].total,
      },
      {
        id: hs2Id,
        heatId: heat2Id,
        inscripcionId: serie2Lista[i],
        color: lycras[i],
        posicionSalida: i + 1,
        avanzo: puntajesH2[i].avanzo,
        lugarFinal: puntajesH2[i].lugar,
        totalPuntaje: puntajesH2[i].total,
      },
    ]);

    await db.insert(olas).values([
      { id: `ola-${prefijo}-1-${i}-1`, heatSurfistaId: hs1Id, numero: 1, puntaje: puntajesH1[i].o1, juezId, contabiliza: true },
      { id: `ola-${prefijo}-1-${i}-2`, heatSurfistaId: hs1Id, numero: 2, puntaje: puntajesH1[i].o2, juezId, contabiliza: true },
      { id: `ola-${prefijo}-1-${i}-3`, heatSurfistaId: hs1Id, numero: 3, puntaje: puntajesH1[i].o3, juezId, contabiliza: false },
      { id: `ola-${prefijo}-2-${i}-1`, heatSurfistaId: hs2Id, numero: 1, puntaje: puntajesH2[i].o1, juezId, contabiliza: true },
      { id: `ola-${prefijo}-2-${i}-2`, heatSurfistaId: hs2Id, numero: 2, puntaje: puntajesH2[i].o2, juezId, contabiliza: true },
      { id: `ola-${prefijo}-2-${i}-3`, heatSurfistaId: hs2Id, numero: 3, puntaje: puntajesH2[i].o3, juezId, contabiliza: false },
    ]);
  }

  // Finalistas en vivo
  const finalistas = [serie1Lista[0], serie1Lista[1], serie2Lista[0], serie2Lista[1]];
  const puntajesFinal = [
    { o1: 8.6, o2: 7.45, total: 16.05, lugar: 1 },
    { o1: 7.8, o2: 6.9, total: 14.7, lugar: 2 },
    { o1: 7.1, o2: 6.4, total: 13.5, lugar: 3 },
    { o1: 6.1, o2: 5.2, total: 11.3, lugar: 4 },
  ];
  for (let i = 0; i < 4; i++) {
    const hsfId = `hs-${prefijo}-f-${i}`;
    await db.insert(heatSurfistas).values({
      id: hsfId,
      heatId: heatFinalId,
      inscripcionId: finalistas[i],
      color: lycras[i],
      posicionSalida: i + 1,
      avanzo: false,
      lugarFinal: puntajesFinal[i].lugar,
      totalPuntaje: puntajesFinal[i].total,
    });
    await db.insert(olas).values([
      { id: `ola-${prefijo}-f-${i}-1`, heatSurfistaId: hsfId, numero: 1, puntaje: puntajesFinal[i].o1, juezId, prioridad: i === 0, contabiliza: true },
      { id: `ola-${prefijo}-f-${i}-2`, heatSurfistaId: hsfId, numero: 2, puntaje: puntajesFinal[i].o2, juezId, contabiliza: true },
    ]);
  }

  // Progresión (cuadro eliminatorio)
  await db.insert(progresionNodos).values([
    {
      id: `prog-${prefijo}-1`,
      eventoCategoriaId: ec1Id,
      ronda: 1,
      numeroHeat: 1,
      heatId: heat1Id,
      inscripcionIdA: serie1Lista[0],
      inscripcionIdB: serie1Lista[1],
      inscripcionIdC: serie1Lista[2],
      inscripcionIdD: serie1Lista[3],
      esFinal: false,
    },
    {
      id: `prog-${prefijo}-2`,
      eventoCategoriaId: ec1Id,
      ronda: 1,
      numeroHeat: 2,
      heatId: heat2Id,
      inscripcionIdA: serie2Lista[0],
      inscripcionIdB: serie2Lista[1],
      inscripcionIdC: serie2Lista[2],
      inscripcionIdD: serie2Lista[3],
      esFinal: false,
    },
    {
      id: `prog-${prefijo}-3`,
      eventoCategoriaId: ec1Id,
      ronda: 2,
      numeroHeat: 1,
      heatId: heatFinalId,
      origenHeatIdA: heat1Id,
      origenLugarA: 1,
      origenHeatIdB: heat2Id,
      origenLugarB: 1,
      inscripcionIdA: finalistas[0],
      inscripcionIdB: finalistas[1],
      inscripcionIdC: finalistas[2],
      inscripcionIdD: finalistas[3],
      esFinal: true,
    },
  ]);

  // Podio parcial en vivo
  await db.insert(podio).values([
    { id: `pod-${prefijo}-1`, eventoCategoriaId: ec1Id, inscripcionId: finalistas[0], lugar: 1, puntajeTotal: 16.05 },
    { id: `pod-${prefijo}-2`, eventoCategoriaId: ec1Id, inscripcionId: finalistas[1], lugar: 2, puntajeTotal: 14.7 },
    { id: `pod-${prefijo}-3`, eventoCategoriaId: ec1Id, inscripcionId: finalistas[2], lugar: 3, puntajeTotal: 13.5 },
  ]);
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Error en seed:", err);
    process.exit(1);
  });
