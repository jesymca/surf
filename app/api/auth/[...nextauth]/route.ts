import { handlers } from "@/lib/auth";

export const runtime = "nodejs";

/**
 * Manejadores de autenticación Auth.js v5 (Credentials y Google OAuth).
 */
export const { GET, POST } = handlers;
