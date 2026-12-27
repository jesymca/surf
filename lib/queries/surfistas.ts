import { and, asc, desc, eq, isNull, like, or, sql } from "drizzle-orm";
import { db } from "@/db/client";
import {
  catalogoCampeonatos,
  clientes,
  eventos,
  surfistaParticipaciones,
  surfistas,
} from "@/db/schema";
import { aMayusculas, aMayusculasNullable } from "@/lib/surf/documentos";

export interface ParticipacionSurfistaDTO {
  id: string;
  catalogoCampeonatoId: string;
  nombreCampeonato: string;
  anio: number | null;
  lugar: string | null;
  categoria: string | null;
  disciplina: string | null;
  resultado: string | null;
  eventoOficialId: string | null;
}

export interface SurfistaPublicoDirectorioDTO {
  id: string;
  nombre: string;
  apellido: string;
  nombreCompleto: string;
  fechaNacimiento: string | null;
  genero: "VARONES" | "DAMAS" | "MIXTO";
  nacionalidad: string | null;
  procedenciaPais: string | null;
  procedenciaEstado: string | null;
  procedenciaCiudad: string | null;
  postura: "REGULAR" | "GOOFY";
  disciplinaPrincipal: string | null;
  categoriaHabitual: string | null;
  biografia: string | null;
  fotoUrl: string | null;
  ranking: number | null;
  clubNombre: string | null;
  organizacionNombre: string;
  participacionesHistoricas: ParticipacionSurfistaDTO[];
  totalEventosOficiales: number;
}

export interface SurfistaSeleccionGlobalDTO {
  id: string;
  clienteId: string | null;
  organizacionNombre: string;
  nombre: string;
  apellido: string;
  nombreCompleto: string;
  fechaNacimiento: string | null;
  genero: "VARONES" | "DAMAS" | "MIXTO";
  tipoDocumento: "V" | "E" | "PASAPORTE";
  documento: string | null;
  nacionalidad: string | null;
  procedenciaPais: string | null;
  procedenciaEstado: string | null;
  procedenciaCiudad: string | null;
  disciplinaPrincipal: string | null;
  categoriaHabitual: string | null;
  clubNombre: string | null;
  fotoUrl: string | null;
  ranking: number | null;
}

export interface CampeonatoCatalogoDTO {
  id: string;
  nombre: string;
  anio: number | null;
  lugar: string | null;
  pais: string | null;
  totalAtletas: number;
  origen: "CATALOGO" | "OFICIAL";
}

export { calcularEdadSurfista } from "@/lib/surf/documentos";

/**
 * Lista todos los surfistas activos y públicos del sistema para `/surfistas`
 * (sin exponer correo, teléfono ni documento privado).
 */
export async function listarSurfistasPublicos(): Promise<SurfistaPublicoDirectorioDTO[]> {
  const filas = await db.query.surfistas.findMany({
    where: and(
      eq(surfistas.activo, true),
      eq(surfistas.publico, true),
      isNull(surfistas.deletedAt)
    ),
    orderBy: [asc(surfistas.apellido), asc(surfistas.nombre)],
    with: {
      cliente: {
        columns: { id: true, nombre: true, esDemo: true, activo: true, deletedAt: true },
      },
      club: {
        columns: { nombre: true },
      },
      participaciones: {
        orderBy: [desc(surfistaParticipaciones.anio), asc(surfistaParticipaciones.nombreCampeonato)],
      },
      inscripciones: {
        with: {
          evento: {
            columns: { id: true, publico: true, soloDemo: true, deletedAt: true },
          },
        },
      },
    },
  });

  return filas
    .filter(
      (f) =>
        !f.cliente ||
        (!f.cliente.esDemo && f.cliente.activo && !f.cliente.deletedAt)
    )
    .map((f) => {
      const nombreUp = aMayusculas(f.nombre);
      const apellidoUp = aMayusculas(f.apellido);
      const eventosOficialesSet = new Set(
        f.inscripciones
          .filter(
            (i) => i.evento && i.evento.publico && !i.evento.soloDemo && !i.evento.deletedAt
          )
          .map((i) => i.evento.id)
      );

      return {
        id: f.id,
        nombre: nombreUp,
        apellido: apellidoUp,
        nombreCompleto: `${nombreUp} ${apellidoUp}`,
        fechaNacimiento: f.fechaNacimiento,
        genero: f.genero,
        nacionalidad: aMayusculasNullable(f.nacionalidad),
        procedenciaPais: aMayusculasNullable(f.procedenciaPais),
        procedenciaEstado: aMayusculasNullable(f.procedenciaEstado),
        procedenciaCiudad: aMayusculasNullable(f.procedenciaCiudad),
        postura: f.postura ?? "REGULAR",
        disciplinaPrincipal: aMayusculasNullable(f.disciplinaPrincipal),
        categoriaHabitual: aMayusculasNullable(f.categoriaHabitual),
        biografia: f.biografia,
        fotoUrl: f.fotoUrl,
        ranking: f.ranking,
        clubNombre: aMayusculasNullable(f.club?.nombre),
        organizacionNombre: f.cliente
          ? aMayusculas(f.cliente.nombre)
          : "PERFIL INDEPENDIENTE",
        participacionesHistoricas: f.participaciones.map((p) => ({
          id: p.id,
          catalogoCampeonatoId: p.catalogoCampeonatoId,
          nombreCampeonato: aMayusculas(p.nombreCampeonato),
          anio: p.anio,
          lugar: aMayusculasNullable(p.lugar),
          categoria: aMayusculasNullable(p.categoria),
          disciplina: aMayusculasNullable(p.disciplina),
          resultado: aMayusculasNullable(p.resultado),
          eventoOficialId: p.eventoOficialId,
        })),
        totalEventosOficiales: eventosOficialesSet.size,
      };
    });
}

/**
 * Busca en tiempo real surfistas globales registrados en todo el sistema
 * (por nombre, apellido, documento V-/E-/Pasaporte, procedencia o club)
 * para que cualquier federación pueda seleccionarlos e inscribirlos en sus eventos.
 */
export async function buscarSurfistasGlobalesParaSeleccion(
  termino = "",
  limite = 30
): Promise<SurfistaSeleccionGlobalDTO[]> {
  const q = termino.trim();
  const top = Math.min(Math.max(limite, 1), 100);
  const patron = `%${q}%`;

  const filas = await db.query.surfistas.findMany({
    where: and(
      eq(surfistas.activo, true),
      isNull(surfistas.deletedAt),
      q
        ? or(
            like(surfistas.nombre, patron),
            like(surfistas.apellido, patron),
            sql`${surfistas.nombre} || ' ' || ${surfistas.apellido} LIKE ${patron}`,
            like(surfistas.documento, patron),
            like(surfistas.procedenciaEstado, patron),
            like(surfistas.procedenciaCiudad, patron),
            like(surfistas.procedenciaPais, patron)
          )
        : undefined
    ),
    orderBy: [asc(surfistas.apellido), asc(surfistas.nombre)],
    limit: top * 2,
    with: {
      cliente: {
        columns: { id: true, nombre: true, esDemo: true, activo: true, deletedAt: true },
      },
      club: {
        columns: { nombre: true },
      },
    },
  });

  return filas
    .filter(
      (f) =>
        !f.cliente ||
        (!f.cliente.esDemo && f.cliente.activo && !f.cliente.deletedAt)
    )
    .slice(0, top)
    .map((f) => {
      const nombre = aMayusculas(f.nombre);
      const apellido = aMayusculas(f.apellido);
      return {
        id: f.id,
        clienteId: f.clienteId,
        organizacionNombre: f.cliente
          ? aMayusculas(f.cliente.nombre)
          : "PERFIL INDEPENDIENTE",
        nombre,
        apellido,
        nombreCompleto: `${nombre} ${apellido}`,
        fechaNacimiento: f.fechaNacimiento,
        genero: f.genero,
        tipoDocumento: f.tipoDocumento ?? "V",
        documento: aMayusculasNullable(f.documento),
        nacionalidad: aMayusculasNullable(f.nacionalidad),
        procedenciaPais: aMayusculasNullable(f.procedenciaPais),
        procedenciaEstado: aMayusculasNullable(f.procedenciaEstado),
        procedenciaCiudad: aMayusculasNullable(f.procedenciaCiudad),
        disciplinaPrincipal: aMayusculasNullable(f.disciplinaPrincipal),
        categoriaHabitual: aMayusculasNullable(f.categoriaHabitual),
        clubNombre: aMayusculasNullable(f.club?.nombre),
        fotoUrl: f.fotoUrl,
        ranking: f.ranking,
      };
    });
}

/**
 * Obtiene el perfil completo de un usuario con rol `SURFISTA` (ficha + historial de campeonatos).
 */
export async function obtenerPerfilSurfistaPorUsuario(usuarioId: string) {
  return db.query.surfistas.findFirst({
    where: and(eq(surfistas.usuarioId, usuarioId), isNull(surfistas.deletedAt)),
    with: {
      club: true,
      participaciones: {
        orderBy: [
          desc(surfistaParticipaciones.anio),
          asc(surfistaParticipaciones.nombreCampeonato),
        ],
      },
      inscripciones: {
        with: {
          evento: {
            columns: {
              id: true,
              nombre: true,
              slug: true,
              fechaInicio: true,
              estado: true,
            },
          },
          categoria: true,
        },
      },
    },
  });
}

/**
 * Consulta en tiempo real el catálogo compartido de campeonatos en MAYÚSCULAS
 * (nutrido por surfistas previos y por campeonatos oficiales de la plataforma).
 */
export async function buscarCatalogoCampeonatos(
  termino = "",
  limite = 30
): Promise<CampeonatoCatalogoDTO[]> {
  const qUp = aMayusculas(termino);
  const patron = `%${qUp}%`;

  const [catalogoRows, eventosRows, conteoPart] = await Promise.all([
    db
      .select()
      .from(catalogoCampeonatos)
      .where(qUp ? like(catalogoCampeonatos.nombre, patron) : undefined)
      .orderBy(desc(catalogoCampeonatos.anio), asc(catalogoCampeonatos.nombre))
      .limit(limite),
    db
      .select({
        id: eventos.id,
        nombre: eventos.nombre,
        fechaInicio: eventos.fechaInicio,
      })
      .from(eventos)
      .innerJoin(clientes, eq(eventos.clienteId, clientes.id))
      .where(
        and(
          eq(eventos.soloDemo, false),
          isNull(eventos.deletedAt),
          eq(clientes.esDemo, false),
          qUp ? like(eventos.nombre, patron) : undefined
        )
      )
      .orderBy(desc(eventos.fechaInicio))
      .limit(limite),
    db
      .select({
        catalogoId: surfistaParticipaciones.catalogoCampeonatoId,
        total: sql<number>`count(*)`,
      })
      .from(surfistaParticipaciones)
      .groupBy(surfistaParticipaciones.catalogoCampeonatoId),
  ]);

  const mapaConteo = new Map(conteoPart.map((c) => [c.catalogoId, Number(c.total)]));
  const resultado = new Map<string, CampeonatoCatalogoDTO>();

  for (const row of catalogoRows) {
    const key = aMayusculas(row.nombre);
    resultado.set(key, {
      id: row.id,
      nombre: key,
      anio: row.anio,
      lugar: aMayusculasNullable(row.lugar),
      pais: aMayusculasNullable(row.pais),
      totalAtletas: mapaConteo.get(row.id) ?? 0,
      origen: "CATALOGO",
    });
  }

  for (const ev of eventosRows) {
    const key = aMayusculas(ev.nombre);
    if (!resultado.has(key)) {
      const anioMatch = /^(\d{4})/.exec(ev.fechaInicio ?? "");
      resultado.set(key, {
        id: ev.id,
        nombre: key,
        anio: anioMatch ? Number(anioMatch[1]) : null,
        lugar: null,
        pais: "VENEZUELA",
        totalAtletas: 0,
        origen: "OFICIAL",
      });
    }
  }

  return Array.from(resultado.values()).slice(0, limite);
}

/**
 * Registra o reutiliza un campeonato en el catálogo compartido en MAYÚSCULAS
 * y lo asocia como participación histórica del surfista indicado.
 */
export async function upsertParticipacionSurfista(params: {
  surfistaId: string;
  creadoPorUsuarioId?: string | null;
  nombreCampeonato: string;
  anio?: number | null;
  lugar?: string | null;
  categoria?: string | null;
  disciplina?: string | null;
  resultado?: string | null;
}) {
  const nombreUp = aMayusculas(params.nombreCampeonato);
  const lugarUp = aMayusculasNullable(params.lugar);
  const catUp = aMayusculasNullable(params.categoria);
  const discUp = aMayusculasNullable(params.disciplina);
  const resUp = aMayusculasNullable(params.resultado);
  const ahora = new Date().toISOString();

  let catalogo = await db.query.catalogoCampeonatos.findFirst({
    where: eq(catalogoCampeonatos.nombre, nombreUp),
  });

  if (!catalogo) {
    const [creado] = await db
      .insert(catalogoCampeonatos)
      .values({
        nombre: nombreUp,
        anio: params.anio ?? null,
        lugar: lugarUp,
        pais: "VENEZUELA",
        creadoPorUsuarioId: params.creadoPorUsuarioId ?? null,
        createdAt: ahora,
        updatedAt: ahora,
      })
      .returning();
    catalogo = creado;
  }

  // Vincular evento oficial si existe uno con nombre coincidente
  const todosEventos = await db
    .select({ id: eventos.id, nombre: eventos.nombre })
    .from(eventos)
    .where(and(eq(eventos.soloDemo, false), isNull(eventos.deletedAt)));
  const eventoMatch = todosEventos.find((e) => aMayusculas(e.nombre) === nombreUp);

  const existente = await db.query.surfistaParticipaciones.findFirst({
    where: and(
      eq(surfistaParticipaciones.surfistaId, params.surfistaId),
      eq(surfistaParticipaciones.catalogoCampeonatoId, catalogo.id)
    ),
  });

  if (existente) {
    const [actualizado] = await db
      .update(surfistaParticipaciones)
      .set({
        nombreCampeonato: nombreUp,
        anio: params.anio ?? existente.anio,
        lugar: lugarUp ?? existente.lugar,
        categoria: catUp ?? existente.categoria,
        disciplina: discUp ?? existente.disciplina,
        resultado: resUp ?? existente.resultado,
        eventoOficialId: eventoMatch?.id ?? existente.eventoOficialId,
        updatedAt: ahora,
      })
      .where(eq(surfistaParticipaciones.id, existente.id))
      .returning();
    return { catalogo, participacion: actualizado, creado: false };
  }

  const [creado] = await db
    .insert(surfistaParticipaciones)
    .values({
      surfistaId: params.surfistaId,
      catalogoCampeonatoId: catalogo.id,
      nombreCampeonato: nombreUp,
      anio: params.anio ?? catalogo.anio,
      lugar: lugarUp ?? catalogo.lugar,
      categoria: catUp,
      disciplina: discUp,
      resultado: resUp,
      eventoOficialId: eventoMatch?.id ?? null,
      createdAt: ahora,
      updatedAt: ahora,
    })
    .returning();

  return { catalogo, participacion: creado, creado: true };
}
