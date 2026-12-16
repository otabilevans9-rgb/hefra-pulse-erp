import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, teams } from "@/db";
import { requireStaff } from "@/lib/auth";
import { queueRows } from "@/lib/queues";
import { QUEUES } from "@/lib/workflow";
import { PageHead, Empty } from "@/components/ui";
import FacilityTable, { type Col } from "@/components/FacilityTable";
import ActForm from "@/components/ActForm";
import SelectAll from "@/components/SelectAll";
import { bulk } from "../../actions";
import { addDays, today } from "@/lib/util";
import { facilities } from "@/db";

const COLS: Record<string, Col[]> = {
  scheduled: ["name", "type", "town", "district", "region", "owner", "address", "dates"],
  propose: ["code", "name", "district", "town", "days"],
  "review-schedule": ["name", "region", "district", "proposed", "dates", "days"],
  endorse: ["name", "region", "dates", "days"],
  returned: ["name", "region", "owner", "reason", "days"],
  "lic-rejected": ["name", "region", "reason", "days"],
  denied: ["name", "region", "reason", "days"],
  "my-inspections": ["name", "town", "district", "dates", "status"],
  "registrar-schedules": ["name", "region", "dates", "status"],
};

export default async function Queue({ params, searchParams }: { params: Promise<{ key: string }>; searchParams: Promise<{ type?: string }> }) {
  const u = await requireStaff();
  const { key } = await params;
  const { type } = await searchParams;
  const q = QUEUES[key];
  if (!q) notFound();
  const extra = key === "payments" && type ? eq(facilities.express, type === "express") : undefined;
  const rows = await queueRows(u, key, extra);
  if (!rows) return <Empty>This list is not available to your role.</Empty>;
  const cols = COLS[key] ?? ["code", "name", "region", "status", "days"];
  const teamList = q.bulk === "endorse" ? await db.select().from(teams).where(eq(teams.active, true)) : [];

  const table = rows.length ? <FacilityTable rows={rows} cols={cols} select={!!q.bulk} /> : <Empty>Nothing waiting here.</Empty>;
  return (
    <>
      <PageHead title={q.title} sub={q.note} />
      {key === "payments" && (
        <div className="flex gap-2 mb-4">
          {[["", "All"], ["regular", "Regular inspection"], ["express", "Express inspection"]].map(([v, l]) => <Link key={v} href={`?type=${v}`} className={`btn btn-sm ${(type ?? "") === v ? "btn-primary" : ""}`}>{l}</Link>)}
        </div>
      )}
      {key === "my-inspections" && rows.length > 0 && <p className="note mb-4">Open a facility to start or continue the inspection tool. Entries are saved on this device and sync when you are online.</p>}
      {q.bulk && rows.length > 0 ? (
        <ActForm action={bulk} submit={{ propose: "Propose date for selected", review: "Approve selected and submit to Head", endorse: "Endorse selected", registrarApprove: "Approve selected" }[q.bulk]}>
          <input type="hidden" name="bulk" value={q.bulk} />
          <div className="card flex flex-wrap gap-4 items-end">
            <SelectAll />
            {q.bulk === "propose" && <label className="label">Proposed inspection date<input type="date" name="date" min={today()} defaultValue={addDays(today(), 14)} className="input" required /></label>}
            {q.bulk === "review" && <><label className="label">From<input type="date" name="from" min={today()} defaultValue={addDays(today(), 14)} className="input" required /></label><label className="label">To<input type="date" name="to" min={today()} defaultValue={addDays(today(), 16)} className="input" required /></label></>}
            {q.bulk === "endorse" && <label className="label">Inspection team<select name="team" className="input" required>{teamList.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>{!teamList.length && <span className="err">No teams yet – create one under Inspection teams.</span>}</label>}
          </div>
          {table}
        </ActForm>
      ) : table}
      {key === "my-inspections" && rows.length > 0 && (
        <div className="grid sm:grid-cols-2 gap-3 mt-4">{rows.map((f) => <Link key={f.id} href={`/staff/inspect/${f.id}`} className="btn btn-primary">Inspection tool: {f.name}</Link>)}</div>
      )}
    </>
  );
}
