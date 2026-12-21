import type { Facility } from "@/db";
import { STATUS } from "@/lib/workflow";
import { REGIONS, DISTRICTS } from "@/lib/ref";
import { activeTypes } from "@/lib/catalog";
import ActForm from "@/components/ActForm";
import { editFacility } from "../../admin/actions";

// Record correction for IT. Superadmin: every field incl. status. IT Admin: contact details only.
export default async function EditRecord({ f, full }: { f: Facility; full: boolean }) {
  const types = await activeTypes();
  const t = (name: keyof Facility, label: string, extra?: React.InputHTMLAttributes<HTMLInputElement>) => <label className="label">{label}<input name={name} defaultValue={String(f[name] ?? "")} className="input" {...extra} /></label>;
  return (
    <details className="card my-4 border-l-4 !border-l-warn">
      <summary className="cursor-pointer text-lg font-semibold">Correct this record {full ? "(IT)" : "(contact details)"}</summary>
      <div className="mt-3">
        <ActForm action={editFacility} submit="Save correction" primary={false} resetOnOk={false} confirm="Save these corrections to the facility record?">
          <input type="hidden" name="facilityId" value={f.id} />
          <div className="grid sm:grid-cols-3 gap-3">
            {full && t("name", "Facility name")}
            {t("town", "Town")}{t("digitalAddress", "Digital address")}{t("gps", "GPS")}
            {t("ownerName", "Owner name")}{t("ownerPhone", "Owner phone")}{t("ownerEmail", "Owner email", { type: "email" })}
            {full && <>
              {t("picName", "Practitioner in charge")}{t("picPin", "PIC PIN number")}
              <label className="label">Facility type<select name="type" defaultValue={f.type} className="input">{!types.some((x) => x.name === f.type) && <option>{f.type}</option>}{types.map((x) => <option key={x.id}>{x.name}</option>)}</select></label>
              <label className="label">Region<select name="region" defaultValue={f.region} className="input">{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></label>
              <label className="label">District<input name="district" defaultValue={f.district} list="all-districts" className="input" /><datalist id="all-districts">{Object.entries(DISTRICTS).flatMap(([r, ds]) => ds.map((d) => <option key={r + d} value={d}>{r}</option>))}</datalist><span className="hint">Must be in the chosen region.</span></label>
              <label className="label">Status (override)<select name="status" defaultValue={f.status} className="input">{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select><span className="hint">Moves the facility without running the normal step. Use only to fix errors.</span></label>
              {t("beds", "Beds", { type: "number", min: 0 })}{t("extraDepts", "Extra departments", { type: "number", min: 0 })}
            </>}
          </div>
          <label className="label">Reason or reference *<input name="reason" className="input" required minLength={10} placeholder="e.g. Ticket IT-2291: owner changed phone number" /></label>
        </ActForm>
      </div>
    </details>
  );
}
