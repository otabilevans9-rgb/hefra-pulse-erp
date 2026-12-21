import { desc, eq } from "drizzle-orm";
import { db, facilityChanges } from "@/db";
import { portalContext } from "@/lib/portal";
import { activeTypes, getType } from "@/lib/catalog";
import PortalHead from "@/components/PortalHead";
import ActForm from "@/components/ActForm";
import { Empty } from "@/components/ui";
import { fmtDate, today } from "@/lib/util";
import { requestTypeChange, requestPicChange } from "./actions";

const KIND: Record<string, string> = { upgrade: "Upgrade", downgrade: "Downgrade", pic: "Change of practitioner in charge" };
const STAT: Record<string, [string, string]> = { pending: ["With Registration Officer", "badge-warn"], validated: ["With Head of Registration", "badge-warn"], approved: ["Approved", "badge-ok"], rejected: ["Not approved", "badge-bad"] };

export default async function Changes() {
  const { f } = await portalContext();
  if (!f) return <Empty>No facility yet.</Empty>;
  const rows = await db.select().from(facilityChanges).where(eq(facilityChanges.facilityId, f.id)).orderBy(desc(facilityChanges.id));
  const types = await activeTypes();
  const rank = (await getType(f.type))?.rank ?? 0;
  const canType = ["LICENSED", "EXPIRED"].includes(f.status);
  const hidden = <input type="hidden" name="facilityId" value={f.id} />;
  return (
    <>
      <PortalHead f={f} title="Upgrade, downgrade & practitioner" sub="Ask HeFRA to change your facility type or your practitioner in charge." />
      <div className="grid gap-5 xl:grid-cols-2">
        <section className="bg-card rounded-2xl border border-line p-5">
          <h2 className="text-lg">Upgrade or downgrade facility type</h2>
          <p className="text-sm text-muted mb-4">Current type: <b className="text-ink">{f.type}</b>. An upgrade needs a re-inspection (you pay the re-inspection fee after approval). A downgrade amends your licence.</p>
          {canType ? (
            <ActForm action={requestTypeChange} submit="Send request">
              {hidden}
              <label className="label">New facility type
                <select name="newType" className="input" defaultValue="">
                  <option value="" disabled>Choose…</option>
                  <optgroup label="Upgrade to">{types.filter((t) => t.rank > rank).map((t) => <option key={t.name}>{t.name}</option>)}</optgroup>
                  <optgroup label="Downgrade to">{types.filter((t) => t.rank < rank).map((t) => <option key={t.name}>{t.name}</option>)}</optgroup>
                </select></label>
              <label className="label">What is changing and why<textarea name="reason" rows={3} className="input" placeholder="e.g. added theatre and 20 beds; now offering surgery and maternity services" /></label>
              <label className="label">Supporting document (optional)<input type="file" name="file" className="input" accept=".pdf,.doc,.docx,image/*" /><span className="hint">e.g. new floor plan, staff list, equipment list</span></label>
            </ActForm>
          ) : <p className="note">Available once your facility is licensed. While your application is in progress, Registration can correct the facility type.</p>}
        </section>
        <section className="bg-card rounded-2xl border border-line p-5">
          <h2 className="text-lg">Change of practitioner in charge</h2>
          <p className="text-sm text-muted mb-4">Current: <b className="text-ink">{f.picName || "not recorded"}</b>{f.picPin ? ` · PIN ${f.picPin}` : ""}</p>
          <ActForm action={requestPicChange} submit="Send request">
            {hidden}
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="label">New practitioner&apos;s full name<input name="picName" className="input" required /></label>
              <label className="label">PIN / licence number<input name="picPin" className="input" required placeholder="e.g. MDC/RN/12345" /></label>
              <label className="label">Profession<select name="profession" className="input"><option>Medical Doctor</option><option>Physician Assistant</option><option>Registered Nurse</option><option>Registered Midwife</option><option>Pharmacist</option><option>Medical Laboratory Scientist</option><option>Radiographer</option><option>Optometrist</option><option>Physiotherapist</option><option>Dentist</option><option>Other</option></select></label>
              <label className="label">Takes effect on<input type="date" name="effective" className="input" defaultValue={today()} required /></label>
            </div>
            <div className="grid sm:grid-cols-2 gap-3"><label className="label">PIN certificate (required)<input type="file" name="file" className="input" required accept=".pdf,image/*" /></label><label className="label">PIN valid until<input type="date" name="pinExpiry" className="input" /></label></div>
            <label className="label">Reason for the change<textarea name="reason" rows={2} className="input" placeholder="e.g. previous practitioner resigned on 30 November" /></label>
          </ActForm>
        </section>
      </div>
      <section className="bg-card rounded-2xl border border-line p-5 mt-5">
        <h2 className="text-lg mb-3">Your requests</h2>
        {rows.length ? <div className="scroll"><table className="tbl"><thead><tr><th>Date</th><th>Request</th><th>Details</th><th>Status</th><th>HeFRA note</th></tr></thead><tbody>
          {rows.map((r) => <tr key={r.id}><td>{fmtDate(r.createdAt)}</td><td className="font-semibold">{KIND[r.kind]}</td>
            <td className="text-sm">{r.kind === "pic" ? <>{r.details.fromName || "–"} → <b>{r.details.toName}</b> ({r.details.toPin}) from {fmtDate(r.details.effective)}</> : <>{r.details.fromType} → <b>{r.details.toType}</b></>}</td>
            <td><span className={`badge ${STAT[r.status]?.[1]}`}>{STAT[r.status]?.[0] ?? r.status}</span></td><td className="text-sm">{r.reviewNote ?? ""}</td></tr>)}
        </tbody></table></div> : <p className="text-muted">No requests yet.</p>}
      </section>
    </>
  );
}
