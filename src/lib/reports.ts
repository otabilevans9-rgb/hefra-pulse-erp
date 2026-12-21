import "server-only";
import { and, eq, gte, inArray, lte, sql, type SQL } from "drizzle-orm";
import { db, facilities, type User } from "@/db";
import { scopeWhere } from "./access";
import { REPORT_ACCESS, type Role } from "./roles";

const lic = (type: string) => sql`exists (select 1 from licences l where l.facility_id = ${facilities.id} and l.status = 'active' and l.type = ${type})`;
export const REPORT_WHERE: Record<string, SQL> = {
  registered: inArray(facilities.status, ["REG_APPROVED", "PROPOSED", "REVIEWED", "SCHEDULED", "IN_INSPECTION", "REPORT_SUBMITTED", "INSPECTION_COMPLETED", "LIC_RETURNED", "LIC_VALIDATED", "LIC_PENDING", "AWAITING_SIGNATURE", "LICENSED", "DENIED", "EXPIRED", "SUSPENDED"]),
  scheduled: inArray(facilities.status, ["SCHEDULED", "IN_INSPECTION"]),
  inspected: inArray(facilities.status, ["REPORT_SUBMITTED", "INSPECTION_COMPLETED", "LIC_RETURNED", "LIC_VALIDATED", "LIC_PENDING", "AWAITING_SIGNATURE", "LICENSED", "DENIED", "EXPIRED"]),
  longterm: and(eq(facilities.status, "LICENSED"), lic("Long-Term"))!,
  provisional: and(eq(facilities.status, "LICENSED"), lic("Provisional"))!,
  denied: eq(facilities.status, "DENIED"),
  pendinglic: inArray(facilities.status, ["INSPECTION_COMPLETED", "LIC_RETURNED", "LIC_VALIDATED", "LIC_PENDING", "AWAITING_SIGNATURE"]),
  compliance: sql`(${facilities.status} in ('EXPIRED','DENIED','SUSPENDED') or exists (select 1 from compliance c where c.facility_id = ${facilities.id}) or (${facilities.status}='LICENSED' and exists (select 1 from licences l where l.facility_id = ${facilities.id} and l.status='active' and l.expiry_date <= current_date + 90)))`,
  pendingpay: inArray(facilities.status, ["SUBMITTED", "PAYMENT_UPLOADED"]),
  paid: sql`exists (select 1 from payments p where p.facility_id = ${facilities.id} and p.status = 'confirmed')`,
};

export type ReportQuery = { list?: string; region?: string; type?: string; from?: string; to?: string; q?: string };
export async function reportRows(u: User, p: ReportQuery) {
  const allowed = REPORT_ACCESS[u.role as Role];
  const list = p.list && allowed.includes(p.list) ? p.list : allowed[0];
  if (!list) return { list: null, rows: [] };
  const w = and(REPORT_WHERE[list], await scopeWhere(u),
    p.region ? eq(facilities.region, p.region) : undefined,
    p.type ? eq(facilities.type, p.type) : undefined,
    p.from ? gte(facilities.submittedAt, new Date(p.from + "T00:00:00Z")) : undefined,
    p.to ? lte(facilities.submittedAt, new Date(p.to + "T23:59:59Z")) : undefined,
    p.q ? sql`(${facilities.name} ilike ${"%" + p.q + "%"} or ${facilities.facilityCode} ilike ${"%" + p.q + "%"})` : undefined);
  const rows = await db.select({
    f: facilities,
    licType: sql<string | null>`(select l.type from licences l where l.facility_id = ${facilities.id} and l.status='active' order by l.id desc limit 1)`,
    expiry: sql<string | null>`(select l.expiry_date::text from licences l where l.facility_id = ${facilities.id} and l.status='active' order by l.id desc limit 1)`,
    paidAmount: sql<number>`coalesce((select sum(p.amount) from payments p where p.facility_id = ${facilities.id} and p.status='confirmed'),0)::int`,
  }).from(facilities).where(w).orderBy(facilities.region, facilities.name).limit(5000);
  return { list, rows };
}
