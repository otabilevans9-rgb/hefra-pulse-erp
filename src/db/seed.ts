// Idempotent seed: fee schedule, settings, first superadmin, and (optionally) demo data.
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import bcrypt from "bcryptjs";
import { eq, sql as dsql } from "drizzle-orm";
import * as s from "./schema";
import { DEFAULT_FEES, FACILITY_TYPES, DEFAULT_DOC_TYPES, DEFAULT_EXEMPT } from "../lib/ref";
import { defaultScope } from "../lib/appform";
import { seedDemo, DEMO_PASSWORD } from "./demo";
import { DB_URL } from "./url";

async function main() {
  if (!DB_URL) { console.log("No database connection string – skipping seed"); return; }
  const sql = postgres(DB_URL, { max: 1, prepare: false, onnotice: () => {} });
  const db = drizzle(sql, { schema: s });

  await db.insert(s.fees).values(DEFAULT_FEES).onConflictDoNothing();
  const [{ nt }] = await db.select({ nt: dsql<number>`count(*)::int` }).from(s.facilityTypes);
  if (!nt) await db.insert(s.facilityTypes).values(FACILITY_TYPES.map((t) => ({ name: t.name, groupName: t.group, feeKey: t.feeKey, rank: t.rank * 10, feeAssumed: !!t.assumed })));
  // give every facility type a starting service scope (only where none is set yet)
  for (const t of await db.select().from(s.facilityTypes)) if (!t.services?.length) await db.update(s.facilityTypes).set({ services: defaultScope(t.name, t.groupName) }).where(eq(s.facilityTypes.id, t.id));
  const [{ nd }] = await db.select({ nd: dsql<number>`count(*)::int` }).from(s.documentTypes);
  if (!nd) await db.insert(s.documentTypes).values(DEFAULT_DOC_TYPES.map((d) => ({ ...d, appliesTo: d.appliesTo ?? [], exemptOwnership: d.required ? DEFAULT_EXEMPT : [] })));
  await db.insert(s.settings).values([
    { key: "express_fee", value: "1000" },
    { key: "registrar_auto_hours", value: "48" },
    { key: "reminder_days", value: "90,60,30" },
  ]).onConflictDoNothing();

  const admins = await db.select().from(s.users).where(eq(s.users.role, "IT_SUPERADMIN"));
  if (!admins.length) {
    const u = process.env.SEED_ADMIN_USERNAME || "superadmin";
    const p = process.env.SEED_ADMIN_PASSWORD || "ChangeMe!2026";
    await db.insert(s.users).values({ username: u, name: "System Superadmin", role: "IT_SUPERADMIN", passwordHash: await bcrypt.hash(p, 10), emailVerified: true, mustChangePassword: true });
    console.log(`Created superadmin "${u}" – change the password at first sign-in.`);
  }

  if (process.env.SEED_DEMO === "true") {
    const [{ n }] = await db.select({ n: dsql<number>`count(*)::int` }).from(s.facilities);
    if (n === 0) { const r = await seedDemo(db); console.log(`Demo data created: ${r.facilities} facilities, ${r.licences} licences. All demo passwords: ${DEMO_PASSWORD}`); }
  }
  await sql.end();
  console.log("Seed complete");
}

main().catch((e) => { console.error(e); process.exit(1); });
