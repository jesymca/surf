import { config as loadEnv } from "dotenv";

// Solo en ejecución Node fuera de bundler/Next.js asegura carga previa de .env.local
if (!process.env.TURSO_WEB && !process.env.TURSO_DATABASE_URL && typeof window === "undefined") {
  loadEnv({ path: ".env.local" });
  loadEnv({ path: ".env" });
}
