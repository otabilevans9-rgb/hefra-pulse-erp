// Setup check: open /api/health to see whether the database is connected and set up.
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { DB_URL_SOURCE } from "@/db/url";
export const dynamic = "force-dynamic";
export async function GET() {
  const env = { database: DB_URL_SOURCE ?? "MISSING – connect a database in Vercel → Storage", AUTH_SECRET: !!process.env.AUTH_SECRET, CRON_SECRET: !!process.env.CRON_SECRET, APP_URL: process.env.APP_URL ?? null, SEED_DEMO: process.env.SEED_DEMO ?? null };
  try {
    const r = await db.execute(sql`select (select count(*) from information_schema.tables where table_schema='public')::int as tables`);
    const tables = Number((r as unknown as { tables: number }[])[0]?.tables ?? 0);
    let users = 0, facilities = 0;
    if (tables > 0) { const c = await db.execute(sql`select (select count(*) from users)::int as u, (select count(*) from facilities)::int as f`); const row = (c as unknown as { u: number; f: number }[])[0]; users = row.u; facilities = row.f; }
    const ok = tables >= 14 && users > 0;
    return Response.json({ ok, env, database: { connected: true, tables, users, facilities }, next: ok ? "All good." : tables === 0 ? "Database connected but empty: redeploy so the build creates the tables." : "Tables exist but no users: redeploy so the seed runs." });
  } catch (e) {
    return Response.json({ ok: false, env, database: { connected: false, error: String((e as Error)?.message ?? e).slice(0, 300) }, next: DB_URL_SOURCE ? "Database variable found but connection failed – check the connection string, then redeploy." : "Connect a database (Vercel → Storage → Neon), then redeploy." }, { status: 500 });
  }
}
