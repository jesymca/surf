import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db/client";
import {
  heatSurfistas,
  heats,
  inscripciones,
  usuarios,
} from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { esSuscripcionVigente } from "@/lib/utils";
import { getEventoParaPanel } from "@/lib/queries/eventos";
import { listarJuradosParaSelector } from "@/lib/queries/jurados";
import { getPodioActual } from "@/lib/queries/podio";
import {
  getCronogramaEvento,
  getProgresionEvento,
  getSeriesEvento,
} from "@/lib/queries/progresion";
import { OrganizadorEventoClient } from "@/components/panel/OrganizadorEventoClient";

export const dynamic = "force-dynamic";

/**
 * Consola de operación deportiva completa de un campeonato para ORGANIZADOR / ADMIN_CLIENTE / SUPER_ADMIN.
 */
export default async function OrganizadorEventoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRol("ORGANIZADOR", "ADMIN_CLIENTE", "SUPER_ADMIN");
  const { id } = await params;

  const userClienteId = user.rol === "SUPER_ADMIN" ? null : user.clienteId;
  const evento = await getEventoParaPanel(id, userClienteId);
  if (!evento) {
    notFound();
  }

  const ecIds = evento.eventosCategorias.map((ec) => ec.id);

  const [
    juecesLista,
    inscsLista,
    heatsLista,
    seriesData,
    cronogramaData,
    progresionData,
    podioData,
    juradosDisponibles,
  ] = await Promise.all([
    db
      .select({ id: usuarios.id, nombre: usuarios.nombre })
      .from(usuarios)
      .where(
        and(
          eq(usuarios.clienteId, evento.clienteId),
          inArray(usuarios.rol, ["JUEZ", "ORGANIZADOR", "ADMIN_CLIENTE"]),
          eq(usuarios.activo, true),
          isNull(usuarios.deletedAt)
        )
      )
      .orderBy(asc(usuarios.nombre)),
    db.query.inscripciones.findMany({
      where: eq(inscripciones.eventoId, evento.id),
      with: {
        surfista: {
          with: { club: { columns: { nombre: true } } },
        },
      },
      orderBy: [asc(inscripciones.seed), asc(inscripciones.createdAt)],
    }),
    ecIds.length > 0
      ? db.query.heats.findMany({
          where: inArray(heats.eventoCategoriaId, ecIds),
          orderBy: [asc(heats.ronda), asc(heats.numero)],
          with: {
            eventoCategoria: { with: { categoria: true } },
            surfistas: {
              orderBy: [asc(heatSurfistas.posicionSalida)],
              with: {
                inscripcion: { with: { surfista: true } },
              },
            },
          },
        })
      : Promise.resolve([]),
    getSeriesEvento(evento.id),
    getCronogramaEvento(evento.id),
    getProgresionEvento(evento.id),
    getPodioActual(evento.id),
    listarJuradosParaSelector(),
  ]);

  const suscripcionVigente = esSuscripcionVigente(
    evento.cliente.estadoSuscripcion,
    evento.cliente.suscripcionFinAt
  );
  const puedeOperar =
    user.rol === "SUPER_ADMIN" ||
    (!evento.cliente.esDemo && suscripcionVigente);

  const juecesCombinados = Array.from(
    new Map([
      ...juecesLista.map((j) => [j.id, j] as const),
      ...(evento.juradosEvento ?? []).map((ej) => [
        ej.usuarioId,
        {
          id: ej.usuarioId,
          nombre:
            ej.usuario?.perfilJurado?.nombreCompleto ??
            ej.usuario?.nombre ??
            "Juez asignado",
        },
      ] as const),
    ]).values()
  );

  return (
    <OrganizadorEventoClient
      juradosDisponibles={juradosDisponibles}
      evento={{
        id: evento.id,
        nombre: evento.nombre,
        slug: evento.slug,
        estado: evento.estado,
        publico: evento.publico,
        fechaInicio: evento.fechaInicio,
        fechaFin: evento.fechaFin,
        playaNombre: evento.playa?.nombre ?? null,
        iframeLiveUrl: evento.iframeLiveUrl,
        puedeOperar,
        fechas: evento.fechas.map((f) => ({
          id: f.id,
          fecha: f.fecha,
          nombre: f.nombre,
        })),
        jueces: juecesCombinados,
        juradosAsignadosEvento: (evento.juradosEvento ?? []).map((j) => ({
          usuarioId: j.usuarioId,
          rolEnEvento: j.rolEnEvento,
        })),
        categorias: evento.eventosCategorias.map((ec) => ({
          eventoCategoriaId: ec.id,
          categoriaId: ec.categoriaId,
          codigo: ec.categoria.codigo,
          nombre: ec.categoria.nombre,
          estado: ec.estado,
          inscritos: inscsLista
            .filter((i) => i.categoriaId === ec.categoriaId)
            .map((i) => ({
              inscripcionId: i.id,
              nombreCompleto: `${i.surfista.apellido}, ${i.surfista.nombre}`,
              seed: i.seed,
              dorsal: i.dorsal,
              clubNombre: i.surfista.club?.nombre ?? null,
            })),
        })),
        heats: heatsLista.map((h) => ({
          id: h.id,
          eventoCategoriaId: h.eventoCategoriaId,
          categoriaCodigo: h.eventoCategoria.categoria.codigo,
          categoriaNombre: h.eventoCategoria.categoria.nombre,
          ronda: h.ronda,
          numero: h.numero,
          nombre: h.nombre,
          fechaEventoId: h.fechaEventoId,
          horaInicio: h.horaInicio,
          horaFin: h.horaFin,
          duracionMin: h.duracionMin,
          estado: h.estado,
          juezId: h.juezId,
          surfistas: h.surfistas.map((hs) => ({
            heatSurfistaId: hs.id,
            nombreCompleto: `${hs.inscripcion.surfista.nombre} ${hs.inscripcion.surfista.apellido}`,
            color: hs.color,
            totalPuntaje: hs.totalPuntaje,
            lugarFinal: hs.lugarFinal,
            avanzo: hs.avanzo,
          })),
        })),
        series: seriesData,
        cronograma: cronogramaData,
        progresion: progresionData,
        podio: podioData,
      }}
    />
  );
}
