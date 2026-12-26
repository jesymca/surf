import { asc, desc, inArray, isNull } from "drizzle-orm";
import { db } from "@/db/client";
import {
  categorias,
  clientes,
  clubes,
  disciplinas,
  eventos,
  heatSurfistas,
  heats,
  olas,
  playas,
  surfistas,
  usuarios,
} from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import {
  SuperAdminEventosClient,
  type SuperEventosDatosDTO,
} from "@/components/panel/SuperAdminEventosClient";

export const dynamic = "force-dynamic";

/**
 * Página CRUD global de campeonatos, playas, categorías, clubes, surfistas,
 * heats y puntajes para SUPER_ADMIN.
 */
export default async function SuperAdminEventosPage() {
  await requireRol("SUPER_ADMIN");

  const [
    listaClientes,
    listaDisciplinas,
    listaJueces,
    listaPlayas,
    listaCategorias,
    listaClubes,
    listaSurfistas,
    listaEventos,
    listaHeats,
    listaInscripciones,
  ] = await Promise.all([
    db
      .select({
        id: clientes.id,
        nombre: clientes.nombre,
        esDemo: clientes.esDemo,
      })
      .from(clientes)
      .where(isNull(clientes.deletedAt))
      .orderBy(desc(clientes.createdAt)),
    db.select().from(disciplinas).orderBy(asc(disciplinas.codigo)),
    db
      .select({
        id: usuarios.id,
        nombre: usuarios.nombre,
        clienteId: usuarios.clienteId,
      })
      .from(usuarios)
      .where(
        inArray(usuarios.rol, ["JUEZ", "ORGANIZADOR", "ADMIN_CLIENTE", "SUPER_ADMIN"])
      ),
    db
      .select()
      .from(playas)
      .where(isNull(playas.deletedAt))
      .orderBy(asc(playas.nombre)),
    db.query.categorias.findMany({
      with: { disciplina: true },
      orderBy: [asc(categorias.nombre)],
    }),
    db
      .select()
      .from(clubes)
      .where(isNull(clubes.deletedAt))
      .orderBy(asc(clubes.nombre)),
    db
      .select()
      .from(surfistas)
      .where(isNull(surfistas.deletedAt))
      .orderBy(asc(surfistas.apellido), asc(surfistas.nombre)),
    db.query.eventos.findMany({
      with: {
        cliente: true,
        playa: true,
        eventosCategorias: {
          with: { categoria: true },
        },
      },
      orderBy: [desc(eventos.fechaInicio)],
    }),
    db.query.heats.findMany({
      with: {
        eventoCategoria: {
          with: { categoria: true },
        },
        surfistas: {
          orderBy: [asc(heatSurfistas.posicionSalida)],
          with: {
            olas: { orderBy: [asc(olas.numero)] },
            inscripcion: {
              with: { surfista: true },
            },
          },
        },
      },
      orderBy: [asc(heats.ronda), asc(heats.numero)],
    }),
    db.query.inscripciones.findMany({
      with: { surfista: true },
    }),
  ]);

  const datos: SuperEventosDatosDTO = {
    clientes: listaClientes,
    disciplinas: listaDisciplinas,
    jueces: listaJueces,
    playas: listaPlayas,
    categorias: listaCategorias.map((c) => ({
      id: c.id,
      clienteId: c.clienteId,
      codigo: c.codigo,
      nombre: c.nombre,
      edadMin: c.edadMin,
      edadMax: c.edadMax,
      genero: c.genero,
      disciplinaId: c.disciplinaId,
      disciplinaCodigo: c.disciplina.codigo,
    })),
    clubes: listaClubes,
    surfistas: listaSurfistas,
    eventos: listaEventos.map((e) => ({
      id: e.id,
      clienteId: e.clienteId,
      clienteNombre: e.cliente?.nombre ?? e.clienteId,
      nombre: e.nombre,
      slug: e.slug,
      descripcion: e.descripcion,
      estado: e.estado,
      fechaInicio: e.fechaInicio,
      fechaFin: e.fechaFin,
      playaId: e.playaId,
      playaNombre: e.playa?.nombre ?? null,
      zonaHoraria: e.zonaHoraria,
      publico: e.publico,
      soloDemo: e.soloDemo,
      formato: e.formato,
      surfistasPorHeat: e.surfistasPorHeat,
      avanzanPorHeat: e.avanzanPorHeat,
      mejoresOlas: e.mejoresOlas,
      escalaMaxima: e.escalaMaxima,
      duracionHeatMin: e.duracionHeatMin,
      iframeLiveUrl: e.iframeLiveUrl,
      deletedAt: e.deletedAt,
      categoriasHabilitadas: e.eventosCategorias.map((ec) => ({
        eventoCategoriaId: ec.id,
        categoriaId: ec.categoriaId,
        categoriaNombre: ec.categoria.nombre,
        categoriaCodigo: ec.categoria.codigo,
      })),
    })),
    heats: listaHeats.map((h) => ({
      id: h.id,
      eventoId: h.eventoCategoria.eventoId,
      eventoCategoriaId: h.eventoCategoriaId,
      categoriaNombre: h.eventoCategoria.categoria.nombre,
      ronda: h.ronda,
      numero: h.numero,
      nombre: h.nombre,
      estado: h.estado,
      juezId: h.juezId,
      horaInicio: h.horaInicio,
      horaFin: h.horaFin,
      duracionMin: h.duracionMin,
      publicado: h.publicado,
      surfistas: h.surfistas.map((hs) => ({
        heatSurfistaId: hs.id,
        inscripcionId: hs.inscripcionId,
        surfistaNombre: `${hs.inscripcion.surfista.nombre} ${hs.inscripcion.surfista.apellido}`,
        dorsal: hs.inscripcion.dorsal,
        color: hs.color,
        posicionSalida: hs.posicionSalida,
        totalPuntaje: hs.totalPuntaje,
        lugarFinal: hs.lugarFinal,
        olas: hs.olas.map((o) => ({
          id: o.id,
          numero: o.numero,
          puntaje: o.puntaje,
          prioridad: Boolean(o.prioridad),
          interferencia: Boolean(o.interferencia),
          contabiliza: o.contabiliza,
          comentario: o.comentario,
        })),
      })),
    })),
    inscripciones: listaInscripciones.map((i) => ({
      id: i.id,
      eventoId: i.eventoId,
      categoriaId: i.categoriaId,
      surfistaId: i.surfistaId,
      surfistaNombre: `${i.surfista.apellido}, ${i.surfista.nombre}`,
      dorsal: i.dorsal,
      seed: i.seed,
    })),
  };

  return <SuperAdminEventosClient datos={datos} />;
}
