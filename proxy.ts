import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

/**
 * Proxy de protección de rutas privadas (`/panel/*` y `/cambiar-password`).
 * Evalúa el JWT de sesión sin realizar consultas a base de datos.
 */
export const proxy = auth((req) => {
  const { pathname, search } = req.nextUrl;
  const user = req.auth?.user;

  const esRutaPanel = pathname === "/panel" || pathname.startsWith("/panel/");
  const esCambiarPassword =
    pathname === "/cambiar-password" ||
    pathname.startsWith("/cambiar-password/");

  if (!esRutaPanel && !esCambiarPassword) {
    return NextResponse.next();
  }

  if (!user) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  // Cambio de contraseña obligatorio antes de acceder a cualquier sección del panel
  if (user.passwordDebeCambiar && !esCambiarPassword) {
    return NextResponse.redirect(new URL("/cambiar-password", req.url));
  }

  if (pathname.startsWith("/panel/super-admin") && user.rol !== "SUPER_ADMIN") {
    return NextResponse.redirect(new URL("/panel", req.url));
  }

  if (
    pathname.startsWith("/panel/demo") &&
    user.rol !== "DEMO" &&
    user.rol !== "SUPER_ADMIN"
  ) {
    return NextResponse.redirect(new URL("/panel", req.url));
  }

  if (
    pathname.startsWith("/panel/cliente") &&
    user.rol !== "ADMIN_CLIENTE" &&
    user.rol !== "SUPER_ADMIN"
  ) {
    return NextResponse.redirect(new URL("/panel", req.url));
  }

  if (
    pathname.startsWith("/panel/organizador") &&
    user.rol !== "ORGANIZADOR" &&
    user.rol !== "ADMIN_CLIENTE" &&
    user.rol !== "SUPER_ADMIN"
  ) {
    return NextResponse.redirect(new URL("/panel", req.url));
  }

  if (
    pathname.startsWith("/panel/juez") &&
    user.rol !== "JUEZ" &&
    user.rol !== "ORGANIZADOR" &&
    user.rol !== "ADMIN_CLIENTE" &&
    user.rol !== "SUPER_ADMIN"
  ) {
    return NextResponse.redirect(new URL("/panel", req.url));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/panel",
    "/panel/:path*",
    "/cambiar-password",
    "/cambiar-password/:path*",
  ],
};
