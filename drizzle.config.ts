import { config as loadEnv } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Carga variables locales de entorno antes de leer credenciales de BD
loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });

const url = process.env.TURSO_WEB || process.env.TURSO_DATABASE_URL || "";
const authToken = process.env.TURSO_SECRET || process.env.TURSO_AUTH_TOKEN || "";

export default defineConfig({
  schema: "./db/schema/index.ts",
  out: "./db/migrations",
  dialect: "turso",
  dbCredentials: {
    url,
    authToken,
  },
});
