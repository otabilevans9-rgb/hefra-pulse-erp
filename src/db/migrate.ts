// Applies SQL migrations in ./drizzle. Runs automatically during the Vercel build.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { DB_URL, DB_URL_SOURCE } from "./url";

async function main() {
  if (!DB_URL) { console.log("No database connection string found (DATABASE_URL / POSTGRES_URL) – skipping migrations"); return; }
  console.log(`Using database from ${DB_URL_SOURCE}`);
  const sql = postgres(DB_URL, { max: 1, prepare: false, onnotice: () => {} });
  await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });
  await sql.end();
  console.log("Migrations applied");
}
main().catch((e) => { console.error(e); process.exit(1); });
