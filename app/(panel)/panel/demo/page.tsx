import { requireRol } from "@/lib/permissions";
import { listarEventosDemoExclusivos } from "@/lib/queries/eventos";
import { getPodioActual } from "@/lib/queries/podio";
import {
  getCronogramaEvento,
  getProgresionEvento,
  getPuntajesEvento,
  getSeriesEvento,
} from "@/lib/queries/progresion";
import {
  DemoWorkspaceClient,
  type EventoDemoItem,
} from "@/components/panel/DemoWorkspaceClient";

export const dynamic = "force-dynamic";

/**
 * Espacio exclusivo de demostración en solo lectura (`/panel/demo`).
 * Muestra los campeonatos marcados con `soloDemo = true` inaccesibles desde el portal público.
 */
export default async function DemoPage() {
  await requireRol("DEMO", "SUPER_ADMIN");

  const eventosRaw = await listarEventosDemoExclusivos();

  const eventosCompletos: EventoDemoItem[] = await Promise.all(
    eventosRaw.map(async (ev) => {
      const [podio, cronograma, series, progresion, puntajes] =
        await Promise.all([
          getPodioActual(ev.id),
          getCronogramaEvento(ev.id),
          getSeriesEvento(ev.id),
          getProgresionEvento(ev.id),
          getPuntajesEvento(ev.id),
        ]);

      return {
        id: ev.id,
        nombre: ev.nombre,
        slug: ev.slug,
        descripcion: ev.descripcion,
        estado: ev.estado,
        fechaInicio: ev.fechaInicio,
        fechaFin: ev.fechaFin,
        playaNombre: ev.playa?.nombre ?? null,
        playaRegion: ev.playa?.region ?? null,
        podio,
        cronograma,
        series,
        progresion,
        puntajes,
      };
    })
  );

  return <DemoWorkspaceClient eventos={eventosCompletos} />;
}
