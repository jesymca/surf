import { and, asc, desc, eq, isNull, like, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  clientes,
  clubes,
  eventos,
  inscripciones,
  playas,
  surfistaParticipaciones,
  surfistas,
} from "@/db/schema";

/** Resultado público de búsqueda global para eventos. */
export interface EventoBuscadoPublico {
  id: string;
  nombre: string;
  slug: string;
  estado: string;
  fechaInicio: string;
  fechaFin: string;
  playaNombre: string | null;
  organizacionNombre: string;
}

/** Resultado público de búsqueda global para surfistas (sin datos privados). */
export interface SurfistaBuscadoPublico {
  id: string;
  nombre: string;
  apellido: string;
  nombreCompleto: string;
  genero: string;
  nacionalidad: string | null;
  ranking: number | null;
  fotoUrl: string | null;
  clubId: string | null;
  clubNombre: string | null;
  clubAbreviatura: string | null;
}

/** Resultado público de búsqueda global para clubes. */
export interface ClubBuscadoPublico {
  id: string;
  nombre: string;
  abreviatura: string | null;
  pais: string | null;
  logoUrl: string | null;
  organizacionNombre: string;
}

/** Respuesta unificada del buscador público. */
export interface ResultadoBuscadorPublico {
  eventos: EventoBuscadoPublico[];
  surfistas: SurfistaBuscadoPublico[];
  clubes: ClubBuscadoPublico[];
}

/**
 * Busca eventos públicos, surfistas y clubes visibles en el portal público.
 * Excluye estrictamente eventos `soloDemo = true`, clientes `esDemo = true`
 * y cualquier dato personal privado de los atletas.
 * @param termino - Texto de búsqueda (mínimo 2 caracteres).
 * @param limitePorTipo - Límite máximo de resultados por categoría.
 * @returns Resultados clasificados en `eventos`, `surfistas` y `clubes`.
 */
export async function buscarPortalPublico(
  termino: string,
  limitePorTipo = 12
): Promise<ResultadoBuscadorPublico> {
  const consulta = termino.trim();
  if (consulta.length < 2) {
    return { eventos: [], surfistas: [], clubes: [] };
  }

  const limite = Math.min(Math.max(limitePorTipo, 1), 50);
  const patron = `%${consulta}%`;

  const [eventosRows, surfistasRows, clubesRows] = await Promise.all([
    db
      .select({
        id: eventos.id,
        nombre: eventos.nombre,
        slug: eventos.slug,
        estado: eventos.estado,
        fechaInicio: eventos.fechaInicio,
        fechaFin: eventos.fechaFin,
        playaNombre: playas.nombre,
        organizacionNombre: clientes.nombre,
      })
      .from(eventos)
      .innerJoin(clientes, eq(eventos.clienteId, clientes.id))
      .leftJoin(playas, eq(eventos.playaId, playas.id))
      .where(
        and(
          eq(eventos.publico, true),
          eq(eventos.soloDemo, false),
          isNull(eventos.deletedAt),
          eq(clientes.esDemo, false),
          eq(clientes.activo, true),
          isNull(clientes.deletedAt),
          or(
            like(eventos.nombre, patron),
            like(eventos.descripcion, patron),
            like(playas.nombre, patron),
            like(clientes.nombre, patron)
          )
        )
      )
      .orderBy(desc(eventos.fechaInicio))
      .limit(limite),

    db
      .select({
        id: surfistas.id,
        nombre: surfistas.nombre,
        apellido: surfistas.apellido,
        genero: surfistas.genero,
        nacionalidad: surfistas.nacionalidad,
        ranking: surfistas.ranking,
        fotoUrl: surfistas.fotoUrl,
        clubId: surfistas.clubId,
        clubNombre: clubes.nombre,
        clubAbreviatura: clubes.abreviatura,
      })
      .from(surfistas)
      .leftJoin(clientes, eq(surfistas.clienteId, clientes.id))
      .leftJoin(clubes, eq(surfistas.clubId, clubes.id))
      .where(
        and(
          eq(surfistas.activo, true),
          eq(surfistas.publico, true),
          isNull(surfistas.deletedAt),
          or(
            isNull(surfistas.clienteId),
            and(
              eq(clientes.esDemo, false),
              eq(clientes.activo, true),
              isNull(clientes.deletedAt)
            )
          ),
          or(
            like(surfistas.nombre, patron),
            like(surfistas.apellido, patron),
            sql`${surfistas.nombre} || ' ' || ${surfistas.apellido} LIKE ${patron}`,
            like(surfistas.procedenciaEstado, patron),
            like(surfistas.procedenciaCiudad, patron),
            like(clubes.nombre, patron)
          )
        )
      )
      .orderBy(asc(surfistas.apellido), asc(surfistas.nombre))
      .limit(limite),

    db
      .select({
        id: clubes.id,
        nombre: clubes.nombre,
        abreviatura: clubes.abreviatura,
        pais: clubes.pais,
        logoUrl: clubes.logoUrl,
        organizacionNombre: clientes.nombre,
      })
      .from(clubes)
      .innerJoin(clientes, eq(clubes.clienteId, clientes.id))
      .where(
        and(
          eq(clubes.activo, true),
          isNull(clubes.deletedAt),
          eq(clientes.esDemo, false),
          eq(clientes.activo, true),
          isNull(clientes.deletedAt),
          or(like(clubes.nombre, patron), like(clubes.abreviatura, patron))
        )
      )
      .orderBy(asc(clubes.nombre))
      .limit(limite),
  ]);

  return {
    eventos: eventosRows,
    surfistas: surfistasRows.map((s) => ({
      ...s,
      nombreCompleto: `${s.nombre} ${s.apellido}`,
    })),
    clubes: clubesRows,
  };
}

/**
 * Obtiene el perfil público de un surfista (sin datos personales privados)
 * y su historial de participaciones en campeonatos públicos no demo.
 * @param surfistaId - ID del surfista.
 * @returns Perfil deportivo público o `null` si pertenece al entorno demo o no existe.
 */
export async function getSurfistaPublico(surfistaId: string) {
  const surfista = await db.query.surfistas.findFirst({
    where: and(
      eq(surfistas.id, surfistaId),
      eq(surfistas.activo, true),
      eq(surfistas.publico, true),
      isNull(surfistas.deletedAt)
    ),
    columns: {
      id: true,
      clienteId: true,
      nombre: true,
      apellido: true,
      fechaNacimiento: true,
      genero: true,
      nacionalidad: true,
      procedenciaPais: true,
      procedenciaEstado: true,
      procedenciaCiudad: true,
      postura: true,
      disciplinaPrincipal: true,
      categoriaHabitual: true,
      biografia: true,
      clubId: true,
      fotoUrl: true,
      ranking: true,
    },
    with: {
      club: {
        columns: {
          id: true,
          nombre: true,
          abreviatura: true,
          pais: true,
        },
      },
      participaciones: {
        orderBy: [desc(surfistaParticipaciones.anio), asc(surfistaParticipaciones.nombreCampeonato)],
      },
    },
  });

  if (!surfista) {
    return null;
  }

  let cliente: { id: string; nombre: string } = {
    id: "independiente",
    nombre: "ATLETA INDEPENDIENTE",
  };
  if (surfista.clienteId) {
    const cli = await db.query.clientes.findFirst({
      where: and(
        eq(clientes.id, surfista.clienteId),
        eq(clientes.esDemo, false),
        isNull(clientes.deletedAt)
      ),
      columns: { id: true, nombre: true },
    });
    if (!cli) return null;
    cliente = cli;
  }

  const participaciones = await db.query.inscripciones.findMany({
    where: eq(inscripciones.surfistaId, surfista.id),
    with: {
      evento: {
        columns: {
          id: true,
          nombre: true,
          slug: true,
          estado: true,
          fechaInicio: true,
          fechaFin: true,
          publico: true,
          soloDemo: true,
        },
      },
      categoria: {
        with: {
          disciplina: true,
        },
      },
    },
  });

  return {
    ...surfista,
    nombreCompleto: `${surfista.nombre} ${surfista.apellido}`.toUpperCase(),
    organizacion: cliente,
    participaciones: participaciones.filter(
      (p) => p.evento.publico && !p.evento.soloDemo
    ),
    participacionesHistoricas: surfista.participaciones ?? [],
  };
}

/**
 * Obtiene el perfil público de un club junto con sus surfistas activos.
 * Excluye clubes pertenecientes al cliente de demostración.
 * @param clubId - ID del club.
 * @returns Datos públicos del club y atletas afiliados o `null`.
 */
export async function getClubPublico(clubId: string) {
  const club = await db.query.clubes.findFirst({
    where: and(
      eq(clubes.id, clubId),
      eq(clubes.activo, true),
      isNull(clubes.deletedAt)
    ),
    columns: {
      id: true,
      clienteId: true,
      nombre: true,
      abreviatura: true,
      logoUrl: true,
      pais: true,
    },
  });

  if (!club) {
    return null;
  }

  const cliente = await db.query.clientes.findFirst({
    where: and(
      eq(clientes.id, club.clienteId),
      eq(clientes.esDemo, false),
      isNull(clientes.deletedAt)
    ),
    columns: { id: true, nombre: true },
  });

  if (!cliente) {
    return null;
  }

  const atletas = await db.query.surfistas.findMany({
    where: and(
      eq(surfistas.clubId, club.id),
      eq(surfistas.activo, true),
      isNull(surfistas.deletedAt)
    ),
    columns: {
      id: true,
      nombre: true,
      apellido: true,
      genero: true,
      nacionalidad: true,
      fotoUrl: true,
      ranking: true,
    },
    orderBy: [asc(surfistas.ranking), asc(surfistas.apellido)],
  });

  return {
    ...club,
    organizacion: cliente,
    surfistas: atletas.map((a) => ({
      ...a,
      nombreCompleto: `${a.nombre} ${a.apellido}`,
    })),
  };
}
