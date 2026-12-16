// Applies SQL migrations in ./drizzle. Runs automatically during the Vercel build.
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

async function main() {
  if (!process.env.DATABASE_URL) { console.log("DATABASE_URL not set – skipping migrations"); return; }
  const sql = postgres(process.env.DATABASE_URL, { max: 1, prepare: false });
  await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });
  await sql.end();
  console.log("Migrations applied");
}
main().catch((e) => { console.error(e); process.exit(1); });
