import Link from "next/link";
import { sql } from "drizzle-orm";
import { db, facilities } from "@/db";
import { requireStaff } from "@/lib/auth";
import { reportRows } from "@/lib/reports";
import { scopeWhere } from "@/lib/access";
import { REPORTS, REPORT_ACCESS, REGION_SCOPED, type Role } from "@/lib/roles";
import { REGIONS } from "@/lib/ref";
import { allTypes } from "@/lib/catalog";
import { PageHead, StatusBadge, Empty } from "@/components/ui";
import { daysBetween, fmtDate, money, today } from "@/lib/util";

export default async function Reports({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const u = await requireStaff();
  const sp = await searchParams;
  const allowed = REPORT_ACCESS[u.role as Role];
  if (!allowed.length) return <Empty>No reports for your role.</Empty>;
  const { list, rows } = await reportRows(u, sp);
  const scope = await scopeWhere(u);
  const [k] = await db.select({
    total: sql<number>`count(*)::int`,
    inspected: sql<number>`count(*) filter (where ${facilities.status} in ('INSPECTION_COMPLETED','LIC_RETURNED','LIC_VALIDATED','LIC_PENDING','AWAITING_SIGNATURE','LICENSED','DENIED','EXPIRED'))::int`,
    licensed: sql<number>`count(*) filter (where ${facilities.status} = 'LICENSED')::int`,
    pendingPay: sql<number>`count(*) filter (where ${facilities.status} in ('SUBMITTED','PAYMENT_UPLOADED'))::int`,
    beds: sql<number>`coalesce(sum(${facilities.beds}),0)::int`,
  }).from(facilities).where(scope);
  const byRegion = await db.select({ r: facilities.region, n: sql<number>`count(*)::int`, l: sql<number>`count(*) filter (where ${facilities.status}='LICENSED')::int` }).from(facilities).where(scope).groupBy(facilities.region).orderBy(sql`2 desc`);
  const max = Math.max(1, ...byRegion.map((r) => r.n));
  const qs = new URLSearchParams(Object.entries({ ...sp, list: list ?? "" }).filter(([, v]) => v)).toString();
  const regional = REGION_SCOPED.includes(u.role as Role);

  return (
    <>
      <PageHead title="Reports" sub={regional ? `Limited to ${u.region}` : "All regions"}><a className="btn btn-primary" href={`/api/reports?${qs}`}>Download CSV (Excel)</a></PageHead>
      <section className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-5">
        {[[k.total, "Facilities"], [k.pendingPay, "Pending payment"], [k.inspected, "Inspected"], [k.licensed, "Licensed"], [`${k.inspected ? Math.round((k.licensed / k.inspected) * 100) : 0}%`, "Inspected that are licensed"]].map(([v, l]) => <div key={String(l)} className="card"><span className="block text-3xl font-bold text-brand">{v}</span><span className="text-sm text-muted">{l}</span></div>)}
      </section>
      {!regional && (
        <section className="card mb-5">
          <h2 className="text-lg mb-2">By region <span className="text-sm text-muted font-normal">(dark = licensed)</span></h2>
          <div className="grid gap-1.5">{byRegion.map((r) => <div key={r.r} className="grid grid-cols-[130px_1fr_70px] gap-2 items-center text-sm"><span>{r.r}</span><span className="h-4 bg-brand-soft rounded-sm relative" style={{ width: `${(r.n / max) * 100}%`, minWidth: 2 }}><span className="absolute inset-y-0 left-0 bg-brand rounded-sm" style={{ width: `${(r.l / r.n) * 100}%` }} /></span><span>{r.l} / {r.n}</span></div>)}</div>
        </section>
      )}
      <form className="card grid sm:grid-cols-3 lg:grid-cols-6 gap-3 items-end mb-4">
        <label className="label sm:col-span-2">Report<select name="list" defaultValue={list ?? ""} className="input">{REPORTS.filter((r) => allowed.includes(r.key)).map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}</select></label>
        {!regional && <label className="label">Region<select name="region" defaultValue={sp.region ?? ""} className="input"><option value="">All</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></label>}
        <label className="label">Facility type<select name="type" defaultValue={sp.type ?? ""} className="input"><option value="">All</option>{(await allTypes()).map((t) => <option key={t.name}>{t.name}</option>)}</select></label>
        <label className="label">Submitted from<input type="date" name="from" defaultValue={sp.from} className="input" /></label>
        <label className="label">to<input type="date" name="to" defaultValue={sp.to} className="input" /></label>
        <label className="label sm:col-span-2">Search<input name="q" defaultValue={sp.q} className="input" placeholder="Name or ID" /></label>
        <button className="btn btn-primary">Apply</button><Link href="/staff/reports" className="btn">Clear</Link>
      </form>
      <p className="text-muted mb-2">{rows.length} facilities</p>
      {rows.length ? (
        <div className="scroll bg-card rounded-lg border border-line"><table className="tbl">
          <thead><tr><th>ID</th><th>Name of facility</th><th>Type</th><th>Town</th><th>District</th><th>Region</th><th>Owner contact</th><th>Digital address</th><th>Status</th><th>Licence</th><th>Paid</th></tr></thead>
          <tbody>{rows.map(({ f, licType, expiry, paidAmount }) => { const left = expiry ? daysBetween(today(), expiry) : null; return (
            <tr key={f.id}><td><code className="text-sm">{f.facilityCode}</code></td><td><Link href={`/staff/facility/${f.id}`}>{f.name}</Link></td><td className="text-sm">{f.type}</td><td>{f.town}</td><td className="text-sm">{f.district}</td><td>{f.region}</td><td className="text-sm">{f.ownerName}<br />{f.ownerPhone}</td><td>{f.digitalAddress}</td><td><StatusBadge status={f.status} /></td>
              <td className="text-sm">{licType ? <>{licType}<br />{fmtDate(expiry)} <span className={`badge ${left! < 0 ? "badge-bad" : left! <= 90 ? "badge-warn" : "badge-ok"}`}>{left! < 0 ? "expired" : `${left} d`}</span></> : "–"}</td><td className="text-sm">{paidAmount ? money(paidAmount) : "–"}</td></tr>); })}</tbody>
        </table></div>
      ) : <Empty>No facilities match.</Empty>}
    </>
  );
}
