import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JuradoEventoPortalClient } from "@/components/public/JuradoEventoPortalClient";
import { obtenerUsuarioSesionSeguro } from "@/lib/queries/eventos";
import { obtenerContextoJuradoEvento } from "@/lib/queries/jurados";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ eventoSlug: string }>;
}): Promise<Metadata> {
  const { eventoSlug } = await params;
  const ctx = await obtenerContextoJuradoEvento(eventoSlug, null);
  if (!ctx) {
    return {
      title: "Portal de Jurados — Evento no encontrado",
      robots: { index: false, follow: false },
    };
  }
  return {
    title: `Jurados · ${ctx.evento.nombre}`,
    description: `Conexión de jurados, registro y captura de puntuación en tiempo real para ${ctx.evento.nombre}.`,
  };
}

/**
 * Portal de acceso, registro y puntuación en tiempo real de jueces para un evento:
 * `https://puertosurf.vercel.app/jurado/[EVENTO]`.
 */
export default async function JuradoEventoPage({
  params,
}: {
  params: Promise<{ eventoSlug: string }>;
}) {
  const [{ eventoSlug }, user] = await Promise.all([
    params,
    obtenerUsuarioSesionSeguro(),
  ]);

  const contexto = await obtenerContextoJuradoEvento(
    eventoSlug,
    user ? { id: user.id, rol: user.rol, clienteId: user.clienteId } : null
  );

  if (!contexto) {
    notFound();
  }

  const googleHabilitado = Boolean(
    (process.env.GOOGLE_ID || process.env.AUTH_GOOGLE_ID) &&
      (process.env.GOOGLE_OAUTH || process.env.AUTH_GOOGLE_SECRET)
  );

  return (
    <JuradoEventoPortalClient
      contextoInicial={contexto}
      usuarioActual={
        user
          ? {
              id: user.id,
              nombre: user.name ?? user.email ?? "Juez",
              email: user.email ?? "",
              rol: user.rol,
              esDemo: Boolean(user.esDemo),
            }
          : null
      }
      googleHabilitado={googleHabilitado}
    />
  );
}
