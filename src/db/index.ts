import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import { DB_URL } from "./url";

const g = globalThis as unknown as { _sql?: ReturnType<typeof postgres> };
const sql = g._sql ?? postgres(DB_URL || "postgres://missing-database-url/none", { max: process.env.VERCEL ? 1 : 5, prepare: false, onnotice: () => {} });
if (process.env.NODE_ENV !== "production") g._sql = sql;

export const db = drizzle(sql, { schema });
export * from "./schema";
