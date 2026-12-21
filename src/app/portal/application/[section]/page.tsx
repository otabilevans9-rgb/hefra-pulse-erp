import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { portalContext } from "@/lib/portal";
import { getForm, getLists, EDITABLE } from "@/lib/application";
import { getType } from "@/lib/catalog";
import { sectionDef, isAlliedType, needsForeign, scopeFor, type Row } from "@/lib/appform";
import ServicePicker from "./ServicePicker";
import { formOpts } from "@/lib/formopts";
import PortalHead from "@/components/PortalHead";
import RowForm from "@/components/RowForm";
import ActForm from "@/components/ActForm";
import { RowsTable } from "@/components/AppSections";
import HoursForm from "./Hours";
import { saveRow, deleteRow, saveHours, saveChecklist, fillCounts, importRows } from "../actions";
import { templateName } from "@/lib/templates";

export default async function Section({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<{ edit?: string }> }) {
  const { section } = await params;
  const { edit } = await searchParams;
  const def = sectionDef(section);
  if (!def) notFound();
  if (def.mode === "documents") redirect("/portal/documents");
  const { f } = await portalContext();
  if (!f) redirect("/portal");
  if (!EDITABLE.includes(f.status)) redirect("/portal/application");
  const [form, lists, t] = await Promise.all([getForm(f.id), getLists(), getType(f.type)]);
  const opts = formOpts(lists);
  const back = <Link href="/portal/application" className="btn btn-sm mb-4">‹ Back to other forms</Link>;
  const na = (def.when === "allied" && !isAlliedType(f.type, t?.groupName) && !scopeFor(t?.services ?? [], lists.catalog).allied.length) || (def.when === "foreign" && !needsForeign(form));
  const hidden = { facilityId: f.id, section: def.key };
  let body: React.ReactNode = null;
  if (def.mode === "hours") body = <section className="card"><HoursForm action={saveHours} hours={form.hours} facilityId={f.id} /></section>;
  if (def.mode === "single") body = <section className="card"><RowForm action={saveRow} fields={def.fields!} row={(form.pic as Row) ?? {}} opts={opts} hidden={{ ...hidden, index: -1 }} submit="Save" facilityId={f.id} pic resetOnOk={false} /></section>;
  if (def.mode === "checklist") {
    const scope = scopeFor(t?.services ?? [], lists.catalog)[def.key as "allied" | "services"];
    const picked = new Set(form[def.key as "allied" | "services"] ?? []);
    const allied = def.key === "allied";
    const cats = [...new Set(scope.map((x) => x.category))];
    body = !scope.length ? <p className="note">HeFRA has not set {allied ? "allied health" : ""} services for {f.type} yet. Contact HeFRA; you can fill the other sections meanwhile.</p> : (
      <section className="card">
        <ServicePicker action={saveChecklist} facilityId={f.id} section={def.key} allied={allied} cats={cats} items={scope.map((x) => ({ name: x.name, category: x.category, mandatory: x.mandatory, level: x.level, pathology: x.pathology, radiology: x.radiology, on: x.mandatory || picked.has(x.name) }))} />
        <p className="text-xs text-muted mt-3">Only services HeFRA allows for a {f.type} are listed. If you offer a service that is not here, contact HeFRA; it may need a different facility type.</p>
      </section>
    );
  }
  if (def.mode === "list") {
    const rows = (form[def.key as "owners"] as Row[] | undefined) ?? [];
    const ei = edit !== undefined ? Number(edit) : -1;
    const editing = ei >= 0 && ei < rows.length;
    body = (
      <>
        {def.key === "counts" && <ActForm action={fillCounts} submit="Fill from staff list" primary={false} resetOnOk={false} className="mb-3">{Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}</ActForm>}
        <section className="card mb-5 border-l-4 !border-l-accent">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl"><h2 className="text-lg mb-1">Fill it in Excel</h2><p className="text-sm text-muted">Download the template ({templateName(f, def.key)}), fill one row per entry, then upload it here. Rows you already entered are included in the download.</p></div>
            <a className="btn" href={`/api/templates/${def.key}?facility=${f.id}`} download>Download Excel template</a>
          </div>
          <ActForm action={importRows} submit="Upload filled template" primary={false} className="mt-3">
            {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
            <div className="grid sm:grid-cols-[1fr_auto] gap-3 items-end">
              <label className="label">Filled template (.xlsx)<input type="file" name="file" accept=".xlsx" className="input" required /></label>
              <fieldset className="flex gap-4 pb-2"><legend className="sr-only">Import mode</legend><label className="flex items-center gap-2"><input type="radio" name="mode" value="append" defaultChecked />Add to the list</label><label className="flex items-center gap-2"><input type="radio" name="mode" value="replace" />Replace the list</label></fieldset>
            </div>
          </ActForm>
        </section>
        <RowsTable rows={rows} columns={def.columns!} actions={(_, i) => (
          <span className="flex gap-3"><Link href={`?edit=${i}#form`}>Edit</Link>
            <form action={deleteRow}><input type="hidden" name="facilityId" value={f.id} /><input type="hidden" name="section" value={def.key} /><input type="hidden" name="index" value={i} /><button className="text-red underline">Delete</button></form></span>
        )} />
        <section id="form" className="card mt-5">
          <h2 className="text-lg mb-3">{editing ? `Edit row ${ei + 1}` : `Add ${def.title.toLowerCase().replace(/^(list of |data on )/, "")}`}</h2>
          <RowForm key={editing ? `e${ei}` : "new"} action={saveRow} fields={def.fields!} row={editing ? rows[ei] : {}} opts={opts} hidden={{ ...hidden, index: editing ? ei : -1 }} submit={editing ? "Save changes" : "Save"} facilityId={f.id} />
          {editing && <Link href="?" className="text-sm mt-2 inline-block">Cancel edit, add a new row instead</Link>}
        </section>
      </>
    );
  }
  return (
    <>
      <PortalHead f={f} title={def.title} sub={def.blurb} />
      {back}
      {na ? <p className="note">This section does not apply to your facility.{def.when === "foreign" ? " It becomes required if an owner or the practitioner-in-charge has a nationality other than Ghana." : ""}</p> : body}
    </>
  );
}
