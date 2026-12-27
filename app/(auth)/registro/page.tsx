import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obtenerUsuarioSesionSeguro } from "@/lib/queries/eventos";
import { ServicioConfiguracion } from "@/lib/services/ServicioConfiguracion";
import { RegistroForm } from "./RegistroForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Registro de cuentas · Federación, Juez o Surfista",
  description:
    "Elige tu perfil en SISTEMAS JH — Puerto Surf y regístrate con credenciales o Google como Federación, Juez Oficial o Surfista.",
};

/**
 * Página unificada de registro para seleccionar tipo de cuenta:
 * Federación/Club, Juez Oficial o Surfista.
 */
export default async function RegistroPage({
  searchParams,
}: {
  searchParams: Promise<{ tipo?: string }>;
}) {
  const user = await obtenerUsuarioSesionSeguro();
  if (user) {
    redirect(user.passwordDebeCambiar ? "/cambiar-password" : "/panel");
  }

  const sp = await searchParams;
  const tipoRaw = (sp.tipo ?? "FEDERACION").toUpperCase();
  const tipoInicial =
    tipoRaw === "JUEZ"
      ? "JUEZ"
      : tipoRaw === "SURFISTA"
        ? "SURFISTA"
        : "FEDERACION";

  const config = await ServicioConfiguracion.obtenerConfiguracion();

  return (
    <RegistroForm
      consultaGratuitaActiva={config.consultaGratuitaActiva}
      tipoInicial={tipoInicial}
    />
  );
}
