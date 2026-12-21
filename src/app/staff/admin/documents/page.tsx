import { asc, sql } from "drizzle-orm";
import { db, documentTypes } from "@/db";
import { requireRight } from "@/lib/auth";
import { can } from "@/lib/rights";
import { allTypes, ownershipTypes } from "@/lib/catalog";
import { PageHead } from "@/components/ui";
import ActForm from "@/components/ActForm";
import { saveDocType } from "../actions";
import type { DocumentType, FacilityType } from "@/db";

export const metadata = { title: "Required documents" };

export default async function Docs() {
  const me = await requireRight("docs.view", "docs.edit", "docs.manage");
  const full = can(me.role, "docs.manage"), edit = can(me.role, "docs.edit");
  const owners = await ownershipTypes();
  const [rows, types, used] = await Promise.all([
    db.select().from(documentTypes).orderBy(asc(documentTypes.sort), asc(documentTypes.name)),
    allTypes(),
    db.execute(sql`select kind, count(*)::int n from documents group by kind`) as unknown as Promise<{ kind: string; n: number }[]>,
  ]);
  const count = Object.fromEntries(used.map((u) => [u.kind, u.n]));
  return (
    <>
      <PageHead title="Required documents" sub={full ? "Decide which documents facilities upload, whether each is required, which facility types it applies to, and whether the issue date and expiry date must be entered." : "View only. Only the IT Superadmin can add or change document requirements."} />
      {edit && <section className="card mb-5">
        <h2 className="text-lg mb-3">Add a document</h2>
        <ActForm action={saveDocType} submit="Add document"><DocForm types={types} full={full} owners={owners} /></ActForm>
      </section>}
      <div className="scroll bg-card rounded-lg border border-line mb-5"><table className="tbl">
        <thead><tr><th>Document</th><th>Required</th><th>Not mandatory for</th><th>Issue date</th><th>Expiry date</th><th>Applies to</th><th>Uploaded</th></tr></thead>
        <tbody>{rows.map((d) => (
          <tr key={d.id} className={d.active ? "" : "opacity-60"}>
            <td className="font-semibold">{d.name}{!d.active && <span className="badge badge-bad ml-2">Retired</span>}</td>
            <td>{d.required ? <span className="badge badge-ok">Required</span> : <span className="badge">Optional</span>}</td>
            <td className="text-sm">{d.required ? (d.exemptOwnership.length ? d.exemptOwnership.join(", ") : "Mandatory for all") : "–"}</td>
            <td>{d.askIssue ? d.issueMandatory ? <span className="badge badge-warn">Mandatory</span> : "Optional" : "–"}</td>
            <td>{d.askExpiry ? d.expiryMandatory ? <span className="badge badge-warn">Mandatory</span> : "Optional" : "–"}</td>
            <td className="text-sm">{d.appliesTo.length ? `${d.appliesTo.length} type(s)` : "All types"}</td>
            <td>{count[d.name] ?? 0}</td>
          </tr>))}
        </tbody>
      </table></div>
      {edit && <>
      <h2 className="text-lg mb-2">Edit a document</h2>
      <div className="grid gap-2">
        {rows.map((d) => (
          <details key={d.id} className="card !py-3">
            <summary className="cursor-pointer"><b>{d.name}</b></summary>
            <div className="mt-3"><ActForm action={saveDocType} submit="Save" primary={false} resetOnOk={false}><input type="hidden" name="id" value={d.id} /><DocForm d={d} types={types} full={full} owners={owners} /></ActForm></div>
          </details>
        ))}
      </div>
      </>}
    </>
  );
}

function DocForm({ d, types, full, owners }: { d?: DocumentType; types: FacilityType[]; full: boolean; owners: string[] }) {
  const groups = [...new Set(types.map((t) => t.groupName))];
  const lockScope = !full && !!d; // IT Admin cannot change scope of existing documents
  const box = (name: string, label: string, checked?: boolean, disabled?: boolean) => (
    <label className="flex items-center gap-2"><input type="checkbox" name={name} defaultChecked={checked} disabled={disabled} className="w-5 h-5" />{label}{disabled && checked && <input type="hidden" name={name} value="on" />}</label>
  );
  return (
    <div className="grid gap-3">
      <div className="grid sm:grid-cols-4 gap-3">
        <label className="label sm:col-span-2">Document name<input name="name" defaultValue={d?.name} className="input" required /></label>
        <label className="label">Display order<input name="sort" type="number" defaultValue={d?.sort ?? 100} className="input" /></label>
        <div className="grid gap-2 content-end pb-1">
          {box("required", "Required to submit", d?.required, !full)}
          {d && box("active", "Active", d.active, !full)}
        </div>
        <label className="label sm:col-span-4">Help text shown to facilities (optional)<input name="description" defaultValue={d?.description ?? ""} className="input" placeholder="e.g. Must be signed by the practitioner in charge" /></label>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <fieldset className="border border-line rounded-lg p-3 grid gap-2"><legend className="px-1 text-sm font-semibold">Issue date</legend>
          {box("askIssue", "Ask for the issue date", d?.askIssue)}{box("issueMandatory", "Issue date is mandatory", d?.issueMandatory)}
        </fieldset>
        <fieldset className="border border-line rounded-lg p-3 grid gap-2"><legend className="px-1 text-sm font-semibold">Expiry date</legend>
          {box("askExpiry", "Ask for the expiry date (enables reminders)", d?.askExpiry)}{box("expiryMandatory", "Expiry date is mandatory", d?.expiryMandatory)}
        </fieldset>
      </div>
      <fieldset className="border border-line rounded-lg p-3"><legend className="px-1 text-sm font-semibold">Required but not mandatory for these ownership types</legend>
        <p className="text-xs text-muted mb-2">When the document is required, these facilities are still asked for it but can submit without it (e.g. government facilities). Everyone else must upload it before submitting.</p>
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-x-4 gap-y-1">{owners.map((o) => <label key={o} className="flex items-center gap-2 text-sm"><input type="checkbox" name="exemptOwnership" value={o} defaultChecked={d ? d.exemptOwnership.includes(o) : ["Government (GHS)", "Teaching Hospital", "Security Services (Military / Police)"].includes(o)} disabled={!full} />{o}</label>)}</div>
      </fieldset>
      <details className="border border-line rounded-lg p-3" open={!!d?.appliesTo.length}>
        <summary className="cursor-pointer text-sm font-semibold">Applies to {d?.appliesTo.length ? `${d.appliesTo.length} facility type(s)` : "all facility types"}{lockScope ? " (Superadmin only)" : " – tick to limit"}</summary>
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-1 mt-2">
          {groups.map((g) => <div key={g} className="mb-2"><p className="text-xs uppercase tracking-wide text-muted mt-1">{g}</p>
            {types.filter((t) => t.groupName === g).map((t) => (
              <label key={t.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="appliesTo" value={t.name} defaultChecked={d?.appliesTo.includes(t.name)} disabled={lockScope} />{t.name}{lockScope && d?.appliesTo.includes(t.name) && <input type="hidden" name="appliesTo" value={t.name} />}</label>
            ))}</div>)}
        </div>
      </details>
    </div>
  );
}
