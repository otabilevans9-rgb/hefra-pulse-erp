"use client";
import { useMemo, useState } from "react";
import ActForm, { type ActResult } from "@/components/ActForm";

type Item = { name: string; category: string; mandatory: boolean; level: string; pathology: boolean; radiology: boolean; on: boolean };

// Interactive service picker: mandatory services are locked on; add-ons only from the facility type's scope
export default function ServicePicker({ action, facilityId, section, items, cats, allied }: { action: (p: ActResult, fd: FormData) => Promise<ActResult>; facilityId: number; section: string; items: Item[]; cats: string[]; allied: boolean }) {
  const [on, setOn] = useState(() => new Set(items.filter((i) => i.on).map((i) => i.name)));
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("All");
  const shown = useMemo(() => items.filter((i) => (cat === "All" || i.category === cat) && i.name.toLowerCase().includes(q.toLowerCase())), [items, q, cat]);
  const must = items.filter((i) => i.mandatory).length, extra = [...on].length - must;
  const toggle = (n: string) => setOn((s) => { const x = new Set(s); x.has(n) ? x.delete(n) : x.add(n); return x; });
  return (
    <ActForm action={action} submit="Submit selected services" resetOnOk={false}>
      <input type="hidden" name="facilityId" value={facilityId} /><input type="hidden" name="section" value={section} />
      {[...on].map((n) => <input key={n} type="hidden" name="item" value={n} />)}
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="rounded-xl bg-red-soft p-3"><p className="text-xs uppercase tracking-wide text-red font-bold">Mandatory</p><p className="text-2xl font-bold">{must}</p><p className="text-xs">Required for your facility type</p></div>
        <div className="rounded-xl bg-accent-soft p-3"><p className="text-xs uppercase tracking-wide text-brand font-bold">Add-ons chosen</p><p className="text-2xl font-bold">{extra}</p><p className="text-xs">of {items.length - must} allowed</p></div>
        <div className="rounded-xl bg-ok-soft p-3"><p className="text-xs uppercase tracking-wide text-ok font-bold">Total services</p><p className="text-2xl font-bold">{on.size}</p><div className="h-1.5 bg-card rounded-full mt-2 overflow-hidden"><div className="h-full bg-ok" style={{ width: `${(on.size / items.length) * 100}%` }} /></div></div>
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <input className="input flex-1 min-w-48" placeholder="Search services…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search services" />
        {["All", ...cats].map((c) => <button type="button" key={c} onClick={() => setCat(c)} className={`btn btn-sm ${cat === c ? "btn-primary" : ""}`}>{c}</button>)}
      </div>
      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2">
        {shown.map((i) => {
          const sel = on.has(i.name);
          return (
            <button type="button" key={i.name} disabled={i.mandatory} onClick={() => toggle(i.name)} aria-pressed={sel}
              className={`text-left rounded-xl border-2 p-3 transition flex gap-3 items-start ${i.mandatory ? "border-red bg-red-soft cursor-default" : sel ? "border-ok bg-ok-soft" : "border-line bg-card hover:border-accent"}`}>
              <span className={`mt-0.5 grid place-items-center w-5 h-5 rounded border-2 shrink-0 text-xs font-bold ${sel ? "bg-ok border-ok text-white" : "border-muted"}`}>{sel ? "✓" : ""}</span>
              <span className="min-w-0"><span className="block font-semibold">{i.name}</span>
                <span className="text-xs text-muted">{i.category}{allied ? ` · ${i.level}${i.pathology ? " · Pathology" : ""}${i.radiology ? " · Radiology" : ""}` : ""}</span>
                {i.mandatory && <span className="block text-xs font-bold text-red mt-0.5">Mandatory for your facility type</span>}</span>
            </button>
          );
        })}
        {!shown.length && <p className="text-muted text-sm">No service matches.</p>}
      </div>
    </ActForm>
  );
}
