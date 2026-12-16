import Link from "next/link";
import { and, desc, gte, lte, sql } from "drizzle-orm";
import { db, events } from "@/db";
import { requireStaff } from "@/lib/auth";
import { PageHead } from "@/components/ui";
import { fmtDateTime } from "@/lib/util";

export default async function Audit({ searchParams }: { searchParams: Promise<{ q?: string; from?: string; to?: string; page?: string }> }) {
  await requireStaff(["AUDITOR", "IT_SUPERADMIN"]);
  const { q = "", from = "", to = "", page = "1" } = await searchParams;
  const p = Math.max(1, Number(page) || 1), size = 100;
  const w = and(q ? sql`(${events.action} ilike ${"%" + q + "%"} or ${events.actorName} ilike ${"%" + q + "%"} or ${events.facilityName} ilike ${"%" + q + "%"} or ${events.role} ilike ${"%" + q + "%"})` : undefined,
    from ? gte(events.createdAt, new Date(from + "T00:00:00Z")) : undefined, to ? lte(events.createdAt, new Date(to + "T23:59:59Z")) : undefined);
  const rows = await db.select().from(events).where(w).orderBy(desc(events.id)).limit(size + 1).offset((p - 1) * size);
  const qs = (n: number) => "?" + new URLSearchParams({ q, from, to, page: String(n) }).toString();
  return (
    <>
      <PageHead title="Audit trail" sub="Every action, by whom, in which role, and when." />
      <form className="card flex flex-wrap gap-3 items-end mb-4">
        <label className="label grow">Search<input name="q" defaultValue={q} className="input" placeholder="Action, person, role or facility" /></label>
        <label className="label">From<input type="date" name="from" defaultValue={from} className="input" /></label>
        <label className="label">To<input type="date" name="to" defaultValue={to} className="input" /></label>
        <button className="btn btn-primary">Filter</button>
      </form>
      <div className="scroll bg-white rounded-lg border border-line"><table className="tbl text-sm">
        <thead><tr><th>When</th><th>Who</th><th>Role</th><th>Facility</th><th>Action</th></tr></thead>
        <tbody>{rows.slice(0, size).map((e) => <tr key={e.id}><td className="whitespace-nowrap">{fmtDateTime(e.createdAt)}</td><td>{e.actorName}</td><td>{e.role}</td><td>{e.facilityId ? <Link href={`/staff/facility/${e.facilityId}`}>{e.facilityName}</Link> : e.facilityName ?? "–"}</td><td>{e.action}{e.note && <div className="text-muted">{e.note}</div>}</td></tr>)}</tbody>
      </table></div>
      <div className="flex gap-2 mt-3">{p > 1 && <Link className="btn btn-sm" href={qs(p - 1)}>Newer</Link>}{rows.length > size && <Link className="btn btn-sm" href={qs(p + 1)}>Older</Link>}</div>
    </>
  );
}
