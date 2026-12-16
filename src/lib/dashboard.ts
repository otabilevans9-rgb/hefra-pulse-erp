import "server-only";
import { and, eq, sql, type SQL } from "drizzle-orm";
import { db, facilities, type User } from "@/db";
import { scopeWhere } from "./access";
import { STATUS, STAGES } from "./workflow";

export type DashFilter = { region?: string; months: number };
const monthsBack = (n: number) => { const out: string[] = []; const d = new Date(); d.setUTCDate(1); for (let k = n - 1; k >= 0; k--) { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() - k, 1)); out.push(x.toISOString().slice(0, 7)); } return out; };
export const monthLabel = (ym: string) => new Date(ym + "-01T00:00:00Z").toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" });

export async function dashboardData(u: User, f: DashFilter) {
  const scope = and(await scopeWhere(u), f.region ? eq(facilities.region, f.region) : undefined);
  const W = scope ? sql`where ${scope}` : sql``;
  const A = (extra: SQL) => (scope ? sql`where ${scope} and ${extra}` : sql`where ${extra}`);
  const months = monthsBack(f.months);
  const since = months[0] + "-01";
  const q = async <T,>(s: SQL) => (await db.execute(s)) as unknown as T[];

  const [kpi] = await q<Record<string, number>>(sql`select
      count(*)::int total,
      count(*) filter (where status = 'LICENSED')::int licensed,
      count(*) filter (where status in ('SUBMITTED','PAYMENT_UPLOADED'))::int pending_pay,
      count(*) filter (where status in ('SCHEDULED','IN_INSPECTION','REPORT_SUBMITTED'))::int inspection,
      count(*) filter (where status in ('INSPECTION_COMPLETED','LIC_RETURNED','LIC_VALIDATED','LIC_PENDING','AWAITING_SIGNATURE'))::int licensing,
      count(*) filter (where status_at < now() - interval '7 days' and status not in ('LICENSED','DENIED','CLOSED','SUSPENDED','EXPIRED'))::int stalled,
      count(*) filter (where express and status not in ('LICENSED','DENIED','CLOSED','EXPIRED'))::int express
    from facilities ${W}`);
  const [exp] = await q<{ expiring: number; expired: number }>(sql`select
      count(*) filter (where l.status='active' and l.expiry_date <= current_date + 90)::int expiring,
      count(*) filter (where l.status='expired' or (l.status='active' and l.expiry_date < current_date))::int expired
    from licences l join facilities on facilities.id = l.facility_id ${W}`);
  const [avg] = await q<{ d: number | null }>(sql`select round(avg(l.start_date - facilities.submitted_at::date))::int d from licences l join facilities on facilities.id = l.facility_id ${A(sql`l.status in ('active','expired','superseded') and facilities.submitted_at is not null and l.start_date >= facilities.submitted_at::date`)}`);

  const subs = await q<{ m: string; n: number }>(sql`select to_char(submitted_at,'YYYY-MM') m, count(*)::int n from facilities ${A(sql`submitted_at >= ${since}::date`)} group by 1`);
  const lics = await q<{ m: string; n: number }>(sql`select to_char(l.start_date,'YYYY-MM') m, count(*)::int n from licences l join facilities on facilities.id = l.facility_id ${A(sql`l.status in ('active','expired','superseded') and l.start_date >= ${since}::date and l.start_date <= current_date`)} group by 1`);
  const rev = await q<{ m: string; n: number }>(sql`select to_char(p.created_at,'YYYY-MM') m, sum(p.amount)::int n from payments p join facilities on facilities.id = p.facility_id ${A(sql`p.status='confirmed' and p.created_at >= ${since}::date`)} group by 1`);
  const series = (rows: { m: string; n: number }[]) => months.map((m) => rows.find((r) => r.m === m)?.n ?? 0);

  const st = await q<{ status: string; n: number; days: number }>(sql`select status, count(*)::int n, coalesce(round(avg(extract(epoch from now() - status_at)/86400)),0)::int days from facilities ${W} group by status`);
  const stage = STAGES.map((name, i) => { const r = st.filter((x) => STATUS[x.status]?.stage === i); const n = r.reduce((a, x) => a + x.n, 0); return { name, i, n, days: n ? Math.round(r.reduce((a, x) => a + x.days * x.n, 0) / n) : 0 }; });
  const waiting = st.filter((x) => !["LICENSED", "DENIED", "CLOSED", "SUSPENDED", "EXPIRED"].includes(x.status)).map((x) => ({ status: x.status, n: x.n, days: x.days })).sort((a, b) => b.days - a.days);

  const regions = await q<{ region: string; total: number; licensed: number; active: number }>(sql`select region, count(*)::int total, count(*) filter (where status='LICENSED')::int licensed, count(*) filter (where status not in ('LICENSED','DENIED','CLOSED','EXPIRED','SUSPENDED'))::int active from facilities ${W} group by region order by 2 desc`);
  const types = await q<{ type: string; n: number }>(sql`select type, count(*)::int n from facilities ${W} group by type order by 2 desc limit 8`);
  const [mix] = await q<Record<string, number>>(sql`select
      count(*) filter (where status='LICENSED' and exists (select 1 from licences l where l.facility_id=facilities.id and l.status='active' and l.type='Long-Term' and l.expiry_date > current_date + 90))::int lt,
      count(*) filter (where status='LICENSED' and exists (select 1 from licences l where l.facility_id=facilities.id and l.status='active' and l.type='Provisional' and l.expiry_date > current_date + 90))::int pv,
      count(*) filter (where status='LICENSED' and exists (select 1 from licences l where l.facility_id=facilities.id and l.status='active' and l.expiry_date <= current_date + 90))::int soon,
      count(*) filter (where status='EXPIRED')::int expired,
      count(*) filter (where status='DENIED')::int denied,
      count(*) filter (where status not in ('LICENSED','EXPIRED','DENIED','CLOSED','SUSPENDED'))::int inprogress
    from facilities ${W}`);
  const expiring = await q<{ id: number; name: string; region: string; type: string; expiry: string; days: number }>(sql`select facilities.id, facilities.name, facilities.region, l.type, l.expiry_date::text expiry, (l.expiry_date - current_date)::int days from licences l join facilities on facilities.id = l.facility_id ${A(sql`l.status='active' and l.expiry_date <= current_date + 180`)} order by l.expiry_date limit 8`);
  const expMonths = monthsAhead(6);
  const expRows = await q<{ m: string; n: number }>(sql`select to_char(l.expiry_date,'YYYY-MM') m, count(*)::int n from licences l join facilities on facilities.id = l.facility_id ${A(sql`l.status='active' and l.expiry_date >= date_trunc('month', current_date) and l.expiry_date < date_trunc('month', current_date) + interval '6 months'`)} group by 1`);

  return {
    kpi, exp, avgDays: avg?.d ?? null, months, labels: months.map(monthLabel),
    submissions: series(subs), licencesGranted: series(lics), revenue: series(rev),
    stage, waiting, regions, types, mix, expiring,
    expiryMonths: expMonths.map(monthLabel), expiryCounts: expMonths.map((m) => expRows.find((r) => r.m === m)?.n ?? 0),
  };
}
function monthsAhead(n: number) { const out: string[] = []; const d = new Date(); for (let k = 0; k < n; k++) out.push(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k, 1)).toISOString().slice(0, 7)); return out; }
