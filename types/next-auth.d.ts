import type { DefaultSession } from "next-auth";

export type RolUsuario =
  | "SUPER_ADMIN"
  | "ADMIN_CLIENTE"
  | "ORGANIZADOR"
  | "JUEZ"
  | "SURFISTA"
  | "LECTOR"
  | "DEMO";

declare module "next-auth" {
  interface User {
    rol: RolUsuario;
    clienteId: string | null;
    passwordDebeCambiar: boolean;
    esDemo: boolean;
    tokenVersion: number;
  }

  interface Session {
    user: {
      id: string;
      rol: RolUsuario;
      clienteId: string | null;
      passwordDebeCambiar: boolean;
      esDemo: boolean;
      tokenVersion: number;
    } & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    rol?: RolUsuario;
    clienteId?: string | null;
    passwordDebeCambiar?: boolean;
    esDemo?: boolean;
    tokenVersion?: number;
  }
}
