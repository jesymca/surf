import "./env";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

const url =
  process.env.TURSO_WEB ||
  process.env.TURSO_DATABASE_URL ||
  "file:./local-dev.db";

const authToken = process.env.TURSO_SECRET || process.env.TURSO_AUTH_TOKEN;

/**
 * Cliente único de base de datos libSQL + Drizzle ORM.
 */
const client = createClient(authToken ? { url, authToken } : { url });

export const db = drizzle(client, { schema });
export type DB = typeof db;
