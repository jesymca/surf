import * as React from "react";
import { FooterPublico } from "@/components/shared/FooterPublico";
import { HeaderPublico } from "@/components/shared/HeaderPublico";
import { obtenerUsuarioSesionSeguro } from "@/lib/queries/eventos";

/**
 * Layout institucional del portal público de SISTEMAS JH — Puerto Surf.
 * Carga la sesión actual de forma segura para adaptar la barra de navegación.
 */
export default async function PublicLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await obtenerUsuarioSesionSeguro();
  const usuarioHeader = user
    ? {
        nombre: user.name ?? null,
        email: user.email ?? null,
        rol: user.rol,
        esDemo: user.esDemo,
      }
    : null;

  return (
    <>
      <HeaderPublico usuario={usuarioHeader} />
      <main id="contenido-principal" className="flex-1">
        {children}
      </main>
      <FooterPublico />
    </>
  );
}
