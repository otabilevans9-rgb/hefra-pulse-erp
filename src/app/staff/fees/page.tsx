import { db, fees } from "@/db";
import { requireStaff } from "@/lib/auth";
import { getSetting } from "@/lib/server";
import { FACILITY_TYPES } from "@/lib/ref";
import { PageHead } from "@/components/ui";
import ActForm from "@/components/ActForm";
import { saveFees } from "./actions";
const COLS = [["registration", "Registration"], ["processing", "Processing"], ["inspection", "Inspection"], ["licence", "Licence"], ["retention", "Annual retention"], ["reinspection", "Re-inspection"], ["extraDept", "Per extra dept."]] as const;
export default async function Fees() {
  await requireStaff(["FINANCE_OFFICER", "FINANCE_HEAD"]);
  const rows = await db.select().from(fees).orderBy(fees.name);
  const express = await getSetting("express_fee", "1000");
  return (
    <>
      <PageHead title="Fees and charges (GHS)" sub="Set fees by facility type when there is a review." />
      <ActForm action={saveFees} submit="Save fee schedule" resetOnOk={false}>
        <label className="label max-w-xs">Express inspection fee<input name="express_fee" type="number" min={0} defaultValue={express} className="input" /></label>
        <div className="scroll bg-white rounded-lg border border-line"><table className="tbl">
          <thead><tr><th>Fee line</th>{COLS.map(([, l]) => <th key={l}>{l}</th>)}<th>Used by</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.key}><td className="font-semibold">{r.name}</td>{COLS.map(([c]) => <td key={c}><input name={`${r.key}.${c}`} type="number" min={0} defaultValue={r[c]} className="input !min-h-9 w-24" /></td>)}<td className="text-sm text-muted">{FACILITY_TYPES.filter((t) => t.feeKey === r.key).map((t) => t.name + (t.assumed ? "*" : "")).join(", ") || "–"}</td></tr>)}</tbody>
        </table></div>
        <p className="text-sm text-muted">* No line of its own in the original fee schedule; billed on this line until Finance decides otherwise.</p>
      </ActForm>
    </>
  );
}
