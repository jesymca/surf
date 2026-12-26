import * as React from "react";
import { FooterPublico } from "@/components/shared/FooterPublico";
import { HeaderPublico } from "@/components/shared/HeaderPublico";
import { obtenerUsuarioSesionSeguro } from "@/lib/queries/eventos";

/**
 * Layout compartido para las vistas de autenticación de SISTEMAS JH — Puerto Surf.
 */
export default async function AuthLayout({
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
      <main
        id="contenido-principal"
        className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-14"
      >
        {children}
      </main>
      <FooterPublico />
    </>
  );
}
