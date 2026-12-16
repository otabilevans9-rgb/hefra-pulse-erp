import Link from "next/link";
import { desc, eq, inArray, sql } from "drizzle-orm";
import { db, compliance, facilities } from "@/db";
import { requireStaff } from "@/lib/auth";
import { queueRows } from "@/lib/queues";
import { PageHead, Empty } from "@/components/ui";
import FacilityTable from "@/components/FacilityTable";
import ActForm from "@/components/ActForm";
import SelectAll from "@/components/SelectAll";
import { addToSchedule, moveSchedule, flagFacility } from "./actions";
import { addDays, fmtDate, today } from "@/lib/util";

export default async function Compliance() {
  const u = await requireStaff(["COMPLIANCE_OFFICER", "COMPLIANCE_HEAD", "REGISTRAR", "DEPUTY_REGISTRAR"]);
  const isComp = u.role.startsWith("COMPLIANCE");
  const flagged = isComp ? (await queueRows(u, "expiring")) ?? [] : [];
  const sched = await db.select({ c: compliance, name: facilities.name, region: facilities.region, code: facilities.facilityCode }).from(compliance).innerJoin(facilities, eq(facilities.id, compliance.facilityId))
    .where(isComp ? sql`true` : inArray(compliance.status, ["approved"])).orderBy(desc(compliance.id)).limit(300);
  const all = isComp ? await db.select({ id: facilities.id, name: facilities.name, code: facilities.facilityCode }).from(facilities).orderBy(facilities.name).limit(2000) : [];
  const st = (s: string) => ({ draft: "Draft", submitted: "With Head, Compliance", approved: "With Registrar" }[s] ?? s);
  return (
    <>
      <PageHead title="Compliance" sub={isComp ? "Flag expired, expiring and unlicensed facilities, build a visit schedule, submit to Head, then Registrar." : "Compliance schedules approved by Head, Compliance."} />
      {isComp && (
        <>
          <h2 className="text-lg mb-2">Flagged facilities</h2>
          {flagged.length ? (
            <ActForm action={addToSchedule} submit="Add selected to schedule">
              <div className="card flex flex-wrap gap-4 items-end"><SelectAll /><label className="label">Visit date<input type="date" name="date" className="input" min={today()} defaultValue={addDays(today(), 14)} /></label></div>
              <FacilityTable rows={flagged} cols={["name", "region", "status", "days"]} select />
            </ActForm>
          ) : <Empty>No expiring, expired or denied facilities.</Empty>}
          <section className="card my-5">
            <h2 className="text-lg mb-2">Flag another facility</h2>
            <ActForm action={flagFacility} submit="Flag">
              <div className="grid sm:grid-cols-3 gap-3">
                <label className="label">Facility<select name="facilityId" className="input">{all.map((f) => <option key={f.id} value={f.id}>{f.name} ({f.code})</option>)}</select></label>
                <label className="label">Reason<input name="reason" className="input" placeholder="Operating outside licensed services" /></label>
                <label className="label">Visit date<input type="date" name="date" className="input" min={today()} /></label>
              </div>
            </ActForm>
          </section>
        </>
      )}
      <section className="card">
        <div className="flex flex-wrap justify-between gap-2 items-center mb-3"><h2 className="text-lg">Compliance schedule</h2>
          <div className="flex gap-2">
            {u.role === "COMPLIANCE_OFFICER" && <ActForm action={moveSchedule} submit="Submit drafts to Head"><input type="hidden" name="op" value="submit" /></ActForm>}
            {u.role === "COMPLIANCE_HEAD" && <><ActForm action={moveSchedule} submit="Submit drafts" primary={false}><input type="hidden" name="op" value="submit" /></ActForm><ActForm action={moveSchedule} submit="Approve and submit to Registrar"><input type="hidden" name="op" value="approve" /></ActForm></>}
          </div></div>
        {sched.length ? <div className="scroll"><table className="tbl"><thead><tr><th>Facility</th><th>Region</th><th>Reason</th><th>Visit</th><th>Status</th><th /></tr></thead><tbody>
          {sched.map(({ c, name, region, code }) => <tr key={c.id}><td><Link href={`/staff/facility/${c.facilityId}`}>{name}</Link><div className="text-xs text-muted">{code}</div></td><td>{region}</td><td>{c.reason}</td><td>{fmtDate(c.visitDate)}</td><td><span className="badge">{st(c.status)}</span></td>
            <td>{isComp && c.status === "draft" && <ActForm action={moveSchedule} submit="Remove" danger primary={false}><input type="hidden" name="op" value="remove" /><input type="hidden" name="id" value={c.id} /></ActForm>}</td></tr>)}
        </tbody></table></div> : <Empty>Nothing on the schedule.</Empty>}
      </section>
    </>
  );
}
