// Read-only rendering of a facility's application form (used in the portal after submission and by staff)
import { SECTIONS, DAYS, fullName, type AppForm, type Row, type Lists } from "@/lib/appform";

const LABELS: Record<string, string> = { title: "Title", surname: "Surname", otherNames: "Other names", profStatus: "Prof. status", district: "District", region: "Region", phone: "Phone", email: "Email", nationality: "Nationality", issueDate: "Issue date", expiryDate: "Expiry date", profBody: "Prof. body", pin: "PIN", partnership: "GH partnership", partnershipDetails: "Partnership details", specialty: "Specialty", qualYear: "Qual. yr", regYear: "Prof. reg. yr", regNo: "Prof. reg. no", body: "Accr. prof. body", fullTime: "Full time", name: "Name", make: "Make", model: "Model", qty: "Qty", spec: "Specification", condition: "Status", inventoryNo: "Inventory no.", year: "Yr. manufactured", location: "Location", specify: "Specify type", profType: "Professional type", count: "Count", position: "Position", qualification: "Qualification", cadre: "Staff type", partTime: "Part time" };
export const colLabel = (k: string) => LABELS[k] ?? k;
export const cell = (v: Row[string]) => (v === true ? "Yes" : v === false ? "No" : v === null || v === undefined || v === "" ? "–" : String(v));

export function RowsTable({ rows, columns, actions }: { rows: Row[]; columns: string[]; actions?: (r: Row, i: number) => React.ReactNode }) {
  return (
    <div className="scroll bg-card rounded-lg border border-line"><table className="tbl text-sm">
      <thead><tr><th>S/N</th>{columns.map((c) => <th key={c}>{colLabel(c)}</th>)}<th>Verified</th>{actions && <th>Action</th>}</tr></thead>
      <tbody>{rows.length ? rows.map((r, i) => (
        <tr key={i}><td>{i + 1}</td>{columns.map((c) => <td key={c}>{cell(r[c])}</td>)}<td>{r.verified ? <span className="badge badge-ok" title={String(r.verified)}>Gazette</span> : columns.some((c) => ["pin", "regNo"].includes(c)) ? <span className="badge">Not verified</span> : "–"}</td>{actions && <td className="whitespace-nowrap">{actions(r, i)}</td>}</tr>
      )) : <tr><td colSpan={columns.length + 3} className="text-muted">No data yet.</td></tr>}</tbody>
    </table></div>
  );
}

export default function AppSections({ form, lists, allied, foreign }: { form: AppForm; lists: Lists; allied: boolean; foreign: boolean }) {
  return (
    <div className="grid gap-5">
      {SECTIONS.filter((s) => s.mode !== "documents" && !(s.when === "allied" && !allied) && !(s.when === "foreign" && !foreign)).map((s) => (
        <section key={s.key}>
          <h3 className="text-lg mb-2">{s.title}</h3>
          {s.mode === "hours" && (form.hours ? <div className="scroll bg-card rounded-lg border border-line"><table className="tbl text-sm"><thead><tr>{DAYS.map((d) => <th key={d}>{d}</th>)}<th>Public holidays</th></tr></thead><tbody><tr>{DAYS.map((d) => { const h = form.hours!.days[d]; return <td key={d}>{h?.closed ? "Closed" : h?.allDay ? "24 hours" : `${h?.open} – ${h?.close}`}</td>; })}<td>{form.hours.publicHolidays ? "Open" : "Closed"}</td></tr></tbody></table></div> : <p className="text-muted text-sm">Not filled.</p>)}
          {s.mode === "single" && (form.pic ? <div className="bg-card rounded-lg border border-line p-4 grid sm:grid-cols-3 gap-x-6 gap-y-2 text-sm">{s.fields!.filter((f) => f.type !== "file").map((f) => <p key={f.key}><span className="text-muted block text-xs">{f.label}</span>{cell(form.pic![f.key])}</p>)}<p><span className="text-muted block text-xs">Gazette check</span>{form.pic.verified ? <span className="text-ok font-semibold">{String(form.pic.verified)}</span> : <span className="text-warn font-semibold">Not found in gazettes</span>}</p></div> : <p className="text-muted text-sm">Not filled.</p>)}
          {s.mode === "list" && <RowsTable rows={(form[s.key as "owners"] as Row[]) ?? []} columns={s.columns!} />}
          {s.mode === "checklist" && (() => {
            const items = form[s.key as "allied" | "services"] ?? [];
            return items.length ? <ul className="flex flex-wrap gap-2">{items.map((x) => <li key={x} className="badge badge-accent">{x}</li>)}</ul> : <p className="text-muted text-sm">None selected.</p>;
          })()}
        </section>
      ))}
      <p className="text-xs text-muted">Owners: {(form.owners ?? []).map(fullName).join("; ") || "–"}</p>
    </div>
  );
}
