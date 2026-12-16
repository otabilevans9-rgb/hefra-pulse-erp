import Link from "next/link";
import { and, desc, sql } from "drizzle-orm";
import { db, facilities } from "@/db";
import { requireStaff } from "@/lib/auth";
import { scopeWhere } from "@/lib/access";
import { STATUS, STAGES } from "@/lib/workflow";
import { PageHead, StatusBadge, Empty } from "@/components/ui";

const mark = (ok: boolean | null, label: string) => <span className={`badge ${ok === true ? "badge-ok" : ok === false ? "badge-bad" : ""}`}>{label}</span>;

export default async function Tracker({ searchParams }: { searchParams: Promise<{ q?: string; stage?: string }> }) {
  const u = await requireStaff();
  const { q = "", stage = "" } = await searchParams;
  const like = "%" + q.trim() + "%";
  const stageStatuses = stage !== "" ? Object.entries(STATUS).filter(([, v]) => v.stage === Number(stage)).map(([k]) => k) : null;
  const rows = await db.select({ f: facilities, paid: sql<boolean>`exists (select 1 from payments p where p.facility_id=${facilities.id} and p.status='confirmed')`, lic: sql<string | null>`(select l.type from licences l where l.facility_id=${facilities.id} and l.status='active' limit 1)` })
    .from(facilities).where(and(await scopeWhere(u), q ? sql`(${facilities.name} ilike ${like} or ${facilities.facilityCode} ilike ${like} or ${facilities.tin} ilike ${like} or exists (select 1 from users m where m.id=${facilities.managerId} and m.username ilike ${like}))` : undefined, stageStatuses ? sql`${facilities.status} in ${stageStatuses}` : undefined))
    .orderBy(desc(facilities.statusAt)).limit(200);
  return (
    <>
      <PageHead title="Facility tracker" sub="Where is each facility in the operational process?" />
      <form className="card flex flex-wrap gap-3 items-end mb-4">
        <label className="label grow">Search<input name="q" defaultValue={q} className="input" placeholder="Name, Facility ID, TIN or username" /></label>
        <label className="label">Stage<select name="stage" defaultValue={stage} className="input"><option value="">All stages</option>{STAGES.map((s, i) => <option key={s} value={i}>{s}</option>)}</select></label>
        <button className="btn btn-primary">Search</button>
      </form>
      {rows.length ? (
        <div className="scroll bg-white rounded-lg border border-line"><table className="tbl">
          <thead><tr><th>Facility</th><th>Region</th><th>Payment</th><th>Registration</th><th>Inspection</th><th>Licensing</th><th>Current status</th></tr></thead>
          <tbody>{rows.map(({ f, paid, lic }) => { const s = STATUS[f.status]?.stage ?? 0; return (
            <tr key={f.id}>
              <td><Link href={`/staff/facility/${f.id}`} className="font-semibold">{f.name}</Link><div className="text-sm text-muted">{f.facilityCode}</div></td>
              <td>{f.region}</td>
              <td>{paid ? mark(true, "Paid") : mark(null, f.status === "PAYMENT_UPLOADED" ? "Evidence uploaded" : "Pending")}</td>
              <td>{f.status === "RETURNED" ? mark(false, "Returned") : s >= 3 ? mark(true, "Approved") : mark(null, s === 2 ? "In review" : "–")}</td>
              <td>{s >= 5 ? mark(true, "Completed") : { PROPOSED: "Proposed", REVIEWED: "Under review", SCHEDULED: "Pending inspection", IN_INSPECTION: "Ongoing", REPORT_SUBMITTED: "Report submitted" }[f.status] ? mark(null, { PROPOSED: "Proposed", REVIEWED: "Under review", SCHEDULED: "Pending inspection", IN_INSPECTION: "Ongoing", REPORT_SUBMITTED: "Report submitted" }[f.status]!) : "–"}</td>
              <td>{lic ? mark(true, lic) : f.status === "DENIED" ? mark(false, "Denied") : s >= 5 ? mark(null, "Pending") : "–"}</td>
              <td><StatusBadge status={f.status} /></td>
            </tr>); })}</tbody>
        </table></div>
      ) : <Empty>No facilities found.</Empty>}
    </>
  );
}
