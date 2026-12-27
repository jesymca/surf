import type { Metadata } from "next";
import { obtenerUsuarioSesionSeguro } from "@/lib/queries/eventos";
import { listarSurfistasPublicos } from "@/lib/queries/surfistas";
import { SurfistasDirectorioClient } from "@/components/public/SurfistasDirectorioClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Surfistas registrados · Directorio oficial",
  description:
    "Lista pública de surfistas registrados en SISTEMAS JH — Puerto Surf con procedencia, fecha de nacimiento y campeonatos participados.",
};

/**
 * Directorio público de atletas en `/surfistas`.
 */
export default async function SurfistasPublicoPage() {
  const [surfistas, user] = await Promise.all([
    listarSurfistasPublicos(),
    obtenerUsuarioSesionSeguro(),
  ]);

  return (
    <SurfistasDirectorioClient
      surfistas={surfistas}
      usuarioEsSurfista={user?.rol === "SURFISTA"}
    />
  );
}
