import "server-only";
import { overrides } from "./rights";
import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db, facilities, type User } from "@/db";
import { QUEUES } from "./workflow";
import { scopeWhere } from "./access";
import type { Role } from "./roles";

const POST_PAY = ["PAID", "RETURNED", "REG_VALIDATED", "REG_APPROVED", "PROPOSED", "REVIEWED", "SCHEDULED", "IN_INSPECTION", "REPORT_SUBMITTED", "INSPECTION_COMPLETED", "LIC_RETURNED", "LIC_VALIDATED", "LIC_PENDING", "AWAITING_SIGNATURE", "LICENSED", "DENIED"];

function specialWhere(s: string): SQL {
  switch (s) {
    case "financeFinal": return and(eq(facilities.financeHeadApproved, false), inArray(facilities.status, POST_PAY))!;
    case "registrarSchedules": return and(inArray(facilities.status, ["SCHEDULED", "IN_INSPECTION", "REPORT_SUBMITTED"]), sql`${facilities.registrarApprovedAt} is null`)!;
    case "regSign": return and(eq(facilities.status, "AWAITING_SIGNATURE"), sql`exists (select 1 from licences l where l.facility_id = ${facilities.id} and l.status = 'awaiting_signature' and l.registrar_signed_at is null)`)!;
    case "boardSign": return and(eq(facilities.status, "AWAITING_SIGNATURE"), sql`exists (select 1 from licences l where l.facility_id = ${facilities.id} and l.status = 'awaiting_signature' and l.type = 'Long-Term' and l.registrar_signed_at is not null and l.board_signed_at is null)`)!;
    case "expiring": return sql`(${facilities.status} in ('EXPIRED','DENIED') or (${facilities.status} = 'LICENSED' and exists (select 1 from licences l where l.facility_id = ${facilities.id} and l.status = 'active' and l.expiry_date <= current_date + 90)))`;
    case "myInspections": return inArray(facilities.status, ["SCHEDULED", "IN_INSPECTION", "REPORT_SUBMITTED"]);
    case "signedCopy": return and(eq(facilities.status, "LICENSED"), sql`exists (select 1 from licences l where l.facility_id = ${facilities.id} and l.status = 'active' and l.signed_copy_doc_id is null)`)!;
  }
  return sql`true`;
}

export async function queueWhere(u: User, key: string, extra?: SQL) {
  const q = QUEUES[key];
  if (!q || (!q.roles.includes(u.role as Role) && !overrides(u.role))) return null;
  const parts: (SQL | undefined)[] = [q.statuses ? inArray(facilities.status, q.statuses) : undefined, q.special ? specialWhere(q.special) : undefined, await scopeWhere(u), extra];
  return and(...parts.filter(Boolean));
}
export async function queueRows(u: User, key: string, extra?: SQL) {
  const w = await queueWhere(u, key, extra);
  if (!w) return null;
  return db.select().from(facilities).where(w).orderBy(desc(facilities.express), asc(facilities.statusAt)).limit(500);
}
export async function queueCounts(u: User) {
  const keys = Object.keys(QUEUES).filter((k) => QUEUES[k].roles.includes(u.role as Role));
  const out: { key: string; title: string; n: number; oldest: number }[] = [];
  for (const k of keys) {
    const w = (await queueWhere(u, k)) ?? undefined;
    const [{ n, oldest }] = await db.select({ n: sql<number>`count(*)::int`, oldest: sql<number>`coalesce(floor(extract(epoch from now() - min(${facilities.statusAt}))/86400),0)::int` }).from(facilities).where(w);
    out.push({ key: k, title: QUEUES[k].title, n, oldest });
  }
  return out;
}
