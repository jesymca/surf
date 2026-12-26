import type { NextAuthConfig } from "next-auth";
import type { RolUsuario } from "@/types/next-auth";

/**
 * Configuración ligera de Auth.js v5 compatible con Edge Runtime y middleware.
 * No importa adaptadores de base de datos ni dependencias nativas de Node.js.
 */
export const authConfig: NextAuthConfig = {
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7, // 7 días
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
        token.rol = user.rol;
        token.clienteId = user.clienteId;
        token.passwordDebeCambiar = user.passwordDebeCambiar;
        token.esDemo = user.esDemo;
        token.tokenVersion = user.tokenVersion;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.rol = (token.rol ?? "LECTOR") as RolUsuario;
        session.user.clienteId =
          typeof token.clienteId === "string" ? token.clienteId : null;
        session.user.passwordDebeCambiar = Boolean(token.passwordDebeCambiar);
        session.user.esDemo = Boolean(token.esDemo);
        session.user.tokenVersion = Number(token.tokenVersion ?? 1);
      }
      return session;
    },
  },
};
