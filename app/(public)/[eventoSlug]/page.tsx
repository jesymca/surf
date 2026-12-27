import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EventoEnVivoMonitorClient } from "@/components/public/EventoEnVivoMonitorClient";
import { getEstadoEventoVivo } from "@/lib/queries/podio";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ eventoSlug: string }>;
}): Promise<Metadata> {
  const { eventoSlug } = await params;
  const estado = await getEstadoEventoVivo(eventoSlug);
  if (!estado) {
    return {
      title: "Campeonato no disponible",
      robots: { index: false, follow: false },
    };
  }
  return {
    title: `${estado.evento.nombre} · En Vivo`,
    description:
      estado.evento.descripcion ||
      `Transmisión en vivo y tablatura de puntajes en tiempo real de ${estado.evento.nombre}.`,
    robots: estado.evento.soloDemo ? { index: false, follow: false } : undefined,
    openGraph: estado.evento.flyerUrl
      ? { images: [estado.evento.flyerUrl] }
      : undefined,
  };
}

/**
 * Ruta directa por evento (`https://puertosurf.vercel.app/[EVENTO]`) para proyección
 * en monitor/TV y seguimiento público en tiempo real.
 */
export default async function EventoDirectoMonitorPage({
  params,
}: {
  params: Promise<{ eventoSlug: string }>;
}) {
  const { eventoSlug } = await params;
  const estado = await getEstadoEventoVivo(eventoSlug);

  if (!estado) {
    notFound();
  }

  return <EventoEnVivoMonitorClient estadoInicial={estado} />;
}
