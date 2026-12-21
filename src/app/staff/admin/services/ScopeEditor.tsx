"use client";
import { useMemo, useState, useTransition } from "react";
import { saveScope, saveCatalog } from "../actions";

type Svc = { name: string; category: string; allied: boolean; level: string; pathology: boolean; radiology: boolean };
type T = { id: number; name: string; group: string; services: { name: string; mandatory: boolean }[]; facilities: number };
type State = "m" | "o" | "x";

export default function ScopeEditor({ types, catalog, edit, editCatalog }: { types: T[]; catalog: Svc[]; edit: boolean; editCatalog: boolean }) {
  const [sel, setSel] = useState(types[0]?.id);
  const [all, setAll] = useState(types);
  const t = all.find((x) => x.id === sel)!;
  const [q, setQ] = useState("");
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const [pending, start] = useTransition();
  const [cat, setCat] = useState(catalog);
  const [tab, setTab] = useState<"scope" | "catalog">("scope");
  const state = (n: string): State => { const s = t.services.find((x) => x.name === n); return s ? (s.mandatory ? "m" : "o") : "x"; };
  const set = (names: string[], st: State) => setAll((a) => a.map((x) => x.id !== sel ? x : { ...x, services: [...x.services.filter((s) => !names.includes(s.name)), ...(st === "x" ? [] : names.map((name) => ({ name, mandatory: st === "m" })))] }));
  const cats = useMemo(() => [...new Set(cat.map((c) => c.category))], [cat]);
  const groups = [...new Set(all.map((x) => x.group))];
  const counts = (x: T) => ({ m: x.services.filter((s) => s.mandatory).length, o: x.services.filter((s) => !s.mandatory).length });
  const save = () => start(async () => { const r = await saveScope(t.id, t.services); setMsg(r); });
  const copyFrom = (id: number) => { const src = all.find((x) => x.id === id); if (src) setAll((a) => a.map((x) => x.id === sel ? { ...x, services: src.services.map((s) => ({ ...s })) } : x)); };
  const seg = (n: string) => {
    const st = state(n);
    return (
      <div className="inline-flex rounded-lg border border-line overflow-hidden text-xs font-semibold" role="radiogroup" aria-label={n}>
        {([["m", "Mandatory", "bg-red text-white"], ["o", "Allowed", "bg-ok text-white"], ["x", "Not in scope", "bg-line text-ink"]] as const).map(([k, l, c]) => (
          <button key={k} type="button" role="radio" aria-checked={st === k} disabled={!edit} onClick={() => set([n], k)} className={`px-2.5 py-1.5 ${st === k ? c : "bg-card text-muted hover:bg-bg"}`}>{l}</button>
        ))}
      </div>
    );
  };
  return (
    <div className="grid lg:grid-cols-[300px_1fr] gap-5">
      <aside className="card self-start max-h-[80vh] overflow-auto !p-3">
        {groups.map((g) => <div key={g} className="mb-3"><p className="text-xs uppercase tracking-wide text-muted px-2 mb-1">{g}</p>
          {all.filter((x) => x.group === g).map((x) => { const c = counts(x); return (
            <button key={x.id} onClick={() => { setSel(x.id); setMsg(null); setTab("scope"); }} className={`w-full text-left rounded-lg px-2 py-1.5 flex justify-between gap-2 ${x.id === sel ? "bg-brand text-white" : "hover:bg-bg"}`}>
              <span className="text-sm">{x.name}</span><span className="text-xs whitespace-nowrap">{c.m + c.o ? <><b>{c.m}</b>·{c.o}</> : <span className="text-red font-bold">not set</span>}</span>
            </button>); })}</div>)}
      </aside>
      <div className="min-w-0">
        <div className="flex gap-2 mb-3"><button className={`btn btn-sm ${tab === "scope" ? "btn-primary" : ""}`} onClick={() => setTab("scope")}>Scope for {t.name}</button><button className={`btn btn-sm ${tab === "catalog" ? "btn-primary" : ""}`} onClick={() => setTab("catalog")}>Service catalogue ({cat.length})</button></div>
        {tab === "scope" ? (
          <section className="card">
            <div className="flex flex-wrap gap-3 items-center justify-between mb-3">
              <div><h2 className="text-lg">{t.name}</h2><p className="text-sm text-muted">{t.facilities} facilit{t.facilities === 1 ? "y" : "ies"} of this type · <b className="text-red">{counts(t).m} mandatory</b> · <b className="text-ok">{counts(t).o} allowed add-ons</b></p></div>
              {edit && <div className="flex gap-2 items-center"><select className="input !min-h-9 text-sm" onChange={(e) => e.target.value && copyFrom(Number(e.target.value))} value="" aria-label="Copy scope from"><option value="">Copy scope from…</option>{all.filter((x) => x.id !== sel).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select><button className="btn btn-primary" disabled={pending} onClick={save}>{pending ? "Saving…" : "Save scope"}</button></div>}
            </div>
            {msg && <p role="status" className={`note mb-3 ${msg.error ? "note-bad" : "note-ok"}`}>{msg.error ?? msg.ok}</p>}
            <input className="input mb-3" placeholder="Search services…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search services" />
            {cats.map((c) => { const items = cat.filter((s) => s.category === c && s.name.toLowerCase().includes(q.toLowerCase())); if (!items.length) return null; return (
              <div key={c} className="mb-4">
                <div className="flex flex-wrap items-center gap-2 mb-2"><h3 className="font-semibold">{c}</h3>{edit && <span className="flex gap-1 text-xs">{([["m", "All mandatory"], ["o", "All allowed"], ["x", "None"]] as const).map(([k, l]) => <button key={k} className="underline text-muted" onClick={() => set(items.map((i) => i.name), k)}>{l}</button>)}</span>}</div>
                <ul className="grid xl:grid-cols-2 gap-2">{items.map((s) => <li key={s.name} className={`flex items-center justify-between gap-2 rounded-lg border p-2 ${state(s.name) === "m" ? "border-red bg-red-soft" : state(s.name) === "o" ? "border-ok bg-ok-soft" : "border-line"}`}><span className="text-sm">{s.name}</span>{seg(s.name)}</li>)}</ul>
              </div>); })}
            {edit && <button className="btn btn-primary mt-2" disabled={pending} onClick={save}>{pending ? "Saving…" : "Save scope"}</button>}
          </section>
        ) : (
          <section className="card">
            <p className="text-sm text-muted mb-3">The master list of services. Allied services appear in the allied health section of the form with their pathology / radiology flags.</p>
            <div className="scroll"><table className="tbl text-sm"><thead><tr><th>Service</th><th>Category</th><th>Allied</th><th>Level</th><th>Pathology</th><th>Radiology</th>{editCatalog && <th></th>}</tr></thead>
              <tbody>{cat.map((s, i) => { const up = (p: Partial<Svc>) => setCat((c) => c.map((x, j) => j === i ? { ...x, ...p } : x)); return (
                <tr key={i}><td><input className="input !min-h-9" value={s.name} disabled={!editCatalog} onChange={(e) => up({ name: e.target.value })} aria-label="Service name" /></td>
                  <td><input className="input !min-h-9" list="svc-cats" value={s.category} disabled={!editCatalog} onChange={(e) => up({ category: e.target.value })} aria-label="Category" /></td>
                  <td><input type="checkbox" checked={s.allied} disabled={!editCatalog} onChange={(e) => up({ allied: e.target.checked })} aria-label="Allied" /></td>
                  <td><select className="input !min-h-9" value={s.level} disabled={!editCatalog} onChange={(e) => up({ level: e.target.value })} aria-label="Level"><option>General Services</option><option>Specialized Services</option></select></td>
                  <td><input type="checkbox" checked={s.pathology} disabled={!editCatalog} onChange={(e) => up({ pathology: e.target.checked })} aria-label="Pathology" /></td>
                  <td><input type="checkbox" checked={s.radiology} disabled={!editCatalog} onChange={(e) => up({ radiology: e.target.checked })} aria-label="Radiology" /></td>
                  {editCatalog && <td><button className="text-red underline" onClick={() => setCat((c) => c.filter((_, j) => j !== i))}>Remove</button></td>}</tr>); })}</tbody></table></div>
            <datalist id="svc-cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
            {editCatalog && <div className="flex gap-2 mt-3"><button className="btn" onClick={() => setCat((c) => [...c, { name: "", category: cats[0] ?? "Clinical care", allied: false, level: "General Services", pathology: false, radiology: false }])}>+ Add service</button><button className="btn btn-primary" disabled={pending} onClick={() => start(async () => setMsg(await saveCatalog(cat)))}>Save catalogue</button></div>}
            {msg && <p role="status" className={`note mt-3 ${msg.error ? "note-bad" : "note-ok"}`}>{msg.error ?? msg.ok}</p>}
          </section>
        )}
      </div>
    </div>
  );
}
