import { db, fees } from "@/db";
import { requireRight } from "@/lib/auth";
import { can } from "@/lib/rights";
import { allTypes } from "@/lib/catalog";
import { addFeeLine } from "../admin/actions";
import { getSetting } from "@/lib/server";
import { PageHead } from "@/components/ui";
import ActForm from "@/components/ActForm";
import { saveFees } from "./actions";
const COLS = [["registration", "Registration"], ["processing", "Processing"], ["inspection", "Inspection"], ["licence", "Licence"], ["retention", "Annual retention"], ["reinspection", "Re-inspection"], ["extraDept", "Per extra dept."]] as const;
export default async function Fees() {
  const me = await requireRight("fees.view", "fees.edit");
  const edit = can(me.role, "fees.edit");
  const types = await allTypes();
  const rows = await db.select().from(fees).orderBy(fees.name);
  const express = await getSetting("express_fee", "1000");
  return (
    <>
      <PageHead title="Fees and charges (GHS)" sub={edit ? "Set fees by facility type when there is a review. Every change is recorded in the audit trail." : "View only. Finance and the IT Superadmin can change fees."} />
      <fieldset disabled={!edit} className="contents">
      <ActForm action={saveFees} submit="Save fee schedule" resetOnOk={false}>
        <label className="label max-w-xs">Express inspection fee<input name="express_fee" type="number" min={0} defaultValue={express} className="input" /></label>
        <div className="scroll bg-card rounded-lg border border-line"><table className="tbl">
          <thead><tr><th>Fee line</th>{COLS.map(([, l]) => <th key={l}>{l}</th>)}<th>Used by</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.key}><td className="font-semibold">{r.name}</td>{COLS.map(([c]) => <td key={c}><input name={`${r.key}.${c}`} type="number" min={0} defaultValue={r[c]} className="input !min-h-9 w-24" /></td>)}<td className="text-sm text-muted">{types.filter((t) => t.feeKey === r.key).map((t) => t.name + (t.feeAssumed ? "*" : "") + (t.active ? "" : " (retired)")).join(", ") || "–"}</td></tr>)}</tbody>
        </table></div>
        <p className="text-sm text-muted">* No line of its own in the original fee schedule; billed on this line until Finance decides otherwise.</p>
      </ActForm>
      {edit && <section className="card mt-5">
        <h2 className="text-lg mb-1">Add a fee line</h2>
        <p className="text-sm text-muted mb-3">For a new category of facility. After adding it, link facility types to it under Facility types.</p>
        <ActForm action={addFeeLine} submit="Add fee line">
          <div className="grid sm:grid-cols-4 gap-3">
            <label className="label sm:col-span-4">Name<input name="name" className="input" required placeholder="e.g. Fertility Centre" /></label>
            {COLS.map(([c, l]) => <label key={c} className="label">{l}<input name={c} type="number" min={0} defaultValue={0} className="input" /></label>)}
          </div>
        </ActForm>
      </section>}
      </fieldset>
    </>
  );
}
