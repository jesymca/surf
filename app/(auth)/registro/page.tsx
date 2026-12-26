import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { obtenerUsuarioSesionSeguro } from "@/lib/queries/eventos";
import { ServicioConfiguracion } from "@/lib/services/ServicioConfiguracion";
import { RegistroForm } from "./RegistroForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Registro gratuito para federaciones",
  description:
    "Registra tu federación, club u organizador de surf en modalidad Consulta Gratuita dentro de SISTEMAS JH — Puerto Surf.",
};

/**
 * Página de registro gratuito de federaciones y clubes.
 */
export default async function RegistroPage() {
  const user = await obtenerUsuarioSesionSeguro();
  if (user) {
    redirect(user.passwordDebeCambiar ? "/cambiar-password" : "/panel");
  }

  const config = await ServicioConfiguracion.obtenerConfiguracion();

  return (
    <RegistroForm consultaGratuitaActiva={config.consultaGratuitaActiva} />
  );
}
