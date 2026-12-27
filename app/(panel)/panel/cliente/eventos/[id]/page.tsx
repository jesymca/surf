import { and, asc, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db/client";
import {
  categorias,
  disciplinas,
  inscripciones,
  playas,
  surfistas,
} from "@/db/schema";
import { requireRol } from "@/lib/permissions";
import { esSuscripcionVigente } from "@/lib/utils";
import { getEventoParaPanel } from "@/lib/queries/eventos";
import { listarJuradosParaSelector } from "@/lib/queries/jurados";
import { ClienteEventoDetalleClient } from "@/components/panel/ClienteEventoDetalleClient";

export const dynamic = "force-dynamic";

/**
 * Página de detalle y configuración de un campeonato para ADMIN_CLIENTE.
 */
export default async function ClienteEventoDetallePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRol("ADMIN_CLIENTE", "SUPER_ADMIN");
  const { id } = await params;

  const userClienteId = user.rol === "SUPER_ADMIN" ? null : user.clienteId;
  const evento = await getEventoParaPanel(id, userClienteId);
  if (!evento) {
    notFound();
  }

  const [
    playasLista,
    categoriasLista,
    disciplinasLista,
    surfistasLista,
    inscsLista,
    juradosIniciales,
  ] = await Promise.all([
    db
      .select({ id: playas.id, nombre: playas.nombre })
      .from(playas)
      .where(
        and(eq(playas.clienteId, evento.clienteId), isNull(playas.deletedAt))
      )
      .orderBy(asc(playas.nombre)),
    db.query.categorias.findMany({
      where: eq(categorias.clienteId, evento.clienteId),
      with: { disciplina: true },
      orderBy: [asc(categorias.nombre)],
    }),
    db.select().from(disciplinas).orderBy(asc(disciplinas.codigo)),
    db
      .select({
        id: surfistas.id,
        nombre: surfistas.nombre,
        apellido: surfistas.apellido,
      })
      .from(surfistas)
      .where(
        and(
          eq(surfistas.clienteId, evento.clienteId),
          isNull(surfistas.deletedAt)
        )
      )
      .orderBy(asc(surfistas.apellido), asc(surfistas.nombre)),
    db.query.inscripciones.findMany({
      where: eq(inscripciones.eventoId, evento.id),
      with: {
        surfista: true,
        categoria: true,
      },
      orderBy: [asc(inscripciones.seed), asc(inscripciones.createdAt)],
    }),
    listarJuradosParaSelector(),
  ]);

  const suscripcionVigente = esSuscripcionVigente(
    evento.cliente.estadoSuscripcion,
    evento.cliente.suscripcionFinAt
  );
  const puedeGestionarEventos =
    user.rol === "SUPER_ADMIN" ||
    (!evento.cliente.esDemo && suscripcionVigente);

  return (
    <ClienteEventoDetalleClient
      puedeGestionarEventos={puedeGestionarEventos}
      playas={playasLista}
      categoriasCliente={categoriasLista.map((c) => ({
        id: c.id,
        codigo: c.codigo,
        nombre: c.nombre,
        disciplinaCodigo: c.disciplina.codigo,
      }))}
      disciplinas={disciplinasLista}
      surfistasCliente={surfistasLista.map((s) => ({
        id: s.id,
        nombreCompleto: `${s.apellido}, ${s.nombre}`,
      }))}
      juradosIniciales={juradosIniciales}
      evento={{
        id: evento.id,
        clienteId: evento.clienteId,
        nombre: evento.nombre,
        slug: evento.slug,
        descripcion: evento.descripcion,
        estado: evento.estado,
        fechaInicio: evento.fechaInicio,
        fechaFin: evento.fechaFin,
        playaId: evento.playaId,
        zonaHoraria: evento.zonaHoraria,
        publico: evento.publico,
        formato: evento.formato,
        surfistasPorHeat: evento.surfistasPorHeat,
        avanzanPorHeat: evento.avanzanPorHeat,
        mejoresOlas: evento.mejoresOlas,
        escalaMaxima: evento.escalaMaxima,
        duracionHeatMin: evento.duracionHeatMin,
        iframeLiveUrl: evento.iframeLiveUrl,
        flyerUrl: evento.flyerUrl,
        flyerKey: evento.flyerKey,
        transmisiones: (evento.transmisiones ?? []).map((t) => ({
          id: t.id,
          plataforma: t.plataforma,
          titulo: t.titulo ?? "",
          url: t.url,
          activa: t.activa,
        })),
        juradosAsignados: (evento.juradosEvento ?? []).map((j) => ({
          usuarioId: j.usuarioId,
          rolEnEvento: j.rolEnEvento,
        })),
        fechas: evento.fechas,
        categoriasEvento: evento.eventosCategorias.map((ec) => ({
          eventoCategoriaId: ec.id,
          categoriaId: ec.categoriaId,
          codigo: ec.categoria.codigo,
          nombre: ec.categoria.nombre,
          disciplinaCodigo: ec.categoria.disciplina.codigo,
          estado: ec.estado,
        })),
        inscripciones: inscsLista.map((i) => ({
          id: i.id,
          categoriaId: i.categoriaId,
          categoriaNombre: i.categoria.nombre,
          surfistaId: i.surfistaId,
          surfistaNombre: `${i.surfista.apellido}, ${i.surfista.nombre}`,
          seed: i.seed,
          dorsal: i.dorsal,
          estado: i.estado,
        })),
      }}
    />
  );
}
