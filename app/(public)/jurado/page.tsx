import type { Metadata } from "next";
import { JuradoDirectorioClient } from "@/components/public/JuradoDirectorioClient";
import { obtenerUsuarioSesionSeguro } from "@/lib/queries/eventos";
import { listarJuradosPublicos } from "@/lib/queries/jurados";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Jurados Oficiales de Surf",
  description:
    "Directorio oficial de jurados acreditados de SISTEMAS JH — Puerto Surf con trayectoria, certificaciones y campeonatos asignados.",
};

/**
 * Directorio público de jurados en `https://puertosurf.vercel.app/jurado`.
 */
export default async function DirectorioJuradosPage() {
  const [jurados, user] = await Promise.all([
    listarJuradosPublicos(),
    obtenerUsuarioSesionSeguro(),
  ]);

  return (
    <JuradoDirectorioClient
      jurados={jurados}
      usuarioEsJuez={user?.rol === "JUEZ"}
    />
  );
}
