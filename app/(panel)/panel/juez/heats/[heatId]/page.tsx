import { and, asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/db/client";
import { eventoJurados, heatSurfistas, heats, olas } from "@/db/schema";
import { assertTenantMatch, requireRol } from "@/lib/permissions";
import { usuarioParticipaEnHeat } from "@/lib/services/ServicioPuntuacionVivo";
import { JuezCapturaClient } from "@/components/panel/JuezCapturaClient";

export const dynamic = "force-dynamic";

/**
 * Pantalla móvil de captura de puntajes por ola para JUEZ / ORGANIZADOR / ADMIN.
 */
export default async function JuezHeatCapturaPage({
  params,
}: {
  params: Promise<{ heatId: string }>;
}) {
  const user = await requireRol(
    "JUEZ",
    "ORGANIZADOR",
    "ADMIN_CLIENTE",
    "SUPER_ADMIN"
  );
  const { heatId } = await params;

  const heat = await db.query.heats.findFirst({
    where: eq(heats.id, heatId),
    with: {
      eventoCategoria: {
        with: {
          categoria: { with: { disciplina: true } },
          evento: true,
        },
      },
      surfistas: {
        orderBy: [asc(heatSurfistas.posicionSalida)],
        with: {
          olas: { orderBy: [asc(olas.numero)] },
          inscripcion: {
            with: {
              surfista: {
                with: { club: { columns: { abreviatura: true } } },
              },
            },
          },
        },
      },
    },
  });

  if (!heat || heat.eventoCategoria.evento.deletedAt) {
    notFound();
  }

  const evento = heat.eventoCategoria.evento;
  const asignacionEvento = await db.query.eventoJurados.findFirst({
    where: and(
      eq(eventoJurados.eventoId, evento.id),
      eq(eventoJurados.usuarioId, user.id),
      eq(eventoJurados.activo, true)
    ),
  });

  if (!asignacionEvento) {
    assertTenantMatch(
      user.rol === "SUPER_ADMIN" ? null : user.clienteId,
      evento.clienteId
    );
  }

  const conflictoPropioParticipante = await usuarioParticipaEnHeat(
    user.id,
    heatId
  );

  const bloqueadoParaUsuario =
    conflictoPropioParticipante ||
    user.rol === "DEMO" ||
    evento.soloDemo ||
    (heat.estado === "FINALIZADO" && user.rol === "JUEZ") ||
    (user.rol === "JUEZ" &&
      !asignacionEvento &&
      Boolean(heat.juezId) &&
      heat.juezId !== user.id);

  return (
    <JuezCapturaClient
      heat={{
        id: heat.id,
        nombre: heat.nombre,
        ronda: heat.ronda,
        numero: heat.numero,
        estado: heat.estado,
        duracionMin: heat.duracionMin ?? evento.duracionHeatMin,
        horaInicio: heat.horaInicio,
        horaFin: heat.horaFin,
        eventoId: evento.id,
        eventoNombre: evento.nombre,
        categoriaNombre: heat.eventoCategoria.categoria.nombre,
        disciplinaCodigo: heat.eventoCategoria.categoria.disciplina.codigo,
        mejoresOlas: evento.mejoresOlas,
        avanzanPorHeat: evento.avanzanPorHeat,
        escalaMaxima: evento.escalaMaxima,
        bloqueadoParaUsuario,
        conflictoPropioParticipante,
        surfistas: heat.surfistas.map((hs) => ({
          heatSurfistaId: hs.id,
          inscripcionId: hs.inscripcionId,
          nombreCompleto: `${hs.inscripcion.surfista.nombre} ${hs.inscripcion.surfista.apellido}`,
          dorsal: hs.inscripcion.dorsal,
          clubAbreviatura: hs.inscripcion.surfista.club?.abreviatura ?? null,
          color: hs.color,
          posicionSalida: hs.posicionSalida,
          lugarFinal: hs.lugarFinal,
          totalPuntaje: hs.totalPuntaje,
          avanzo: hs.avanzo,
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
      }}
    />
  );
}
