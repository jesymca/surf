import NextAuth from "next-auth";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

const authMiddleware = auth((req) => {
  const { pathname, search } = req.nextUrl;
  const user = req.auth?.user;

  const esCambiarPassword =
    pathname === "/cambiar-password" ||
    pathname.startsWith("/cambiar-password/");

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

  if (
    pathname.startsWith("/panel/surfista") &&
    user.rol !== "SURFISTA" &&
    user.rol !== "JUEZ" &&
    user.rol !== "SUPER_ADMIN"
  ) {
    return NextResponse.redirect(new URL("/panel", req.url));
  }

  return NextResponse.next();
});

/**
 * Proxy de protección de rutas privadas (`/panel/*` y `/cambiar-password`).
 * Evita invocar Auth.js en `/api/*` y rutas públicas para no pisar cookies de sesión.
 */
export function proxy(req: NextRequest, event: NextFetchEvent) {
  const { pathname } = req.nextUrl;
  const esRutaPanel = pathname === "/panel" || pathname.startsWith("/panel/");
  const esCambiarPassword =
    pathname === "/cambiar-password" ||
    pathname.startsWith("/cambiar-password/");

  if (!esRutaPanel && !esCambiarPassword) {
    return NextResponse.next();
  }

  return (
    authMiddleware as unknown as (
      r: NextRequest,
      e: NextFetchEvent
    ) => Promise<Response>
  )(req, event);
}

export const config = {
  matcher: [
    "/panel",
    "/panel/:path*",
    "/cambiar-password",
    "/cambiar-password/:path*",
  ],
};
