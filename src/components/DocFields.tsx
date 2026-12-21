"use client";
import { useState } from "react";

export type DocRule = { name: string; description: string | null; askIssue: boolean; issueMandatory: boolean; askExpiry: boolean; expiryMandatory: boolean };

// Document picker that shows issue / expiry date fields according to the rules IT set for that document
export default function DocFields({ rules, pre, other = true, lock, current }: { rules: DocRule[]; pre?: string; other?: boolean; lock?: boolean; current?: { issuedAt?: string | null; expiresAt?: string | null } }) {
  const all = [...rules, ...(other ? [{ name: "Other", description: "A document that is not on the list", askIssue: false, issueMandatory: false, askExpiry: true, expiryMandatory: false }] : [])];
  const [kind, setKind] = useState(all.some((r) => r.name === pre) ? pre! : all[0].name);
  const r = all.find((x) => x.name === kind)!;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      {lock ? <input type="hidden" name="kind" value={kind} /> : <label className="label">Document<select name="kind" className="input" value={kind} onChange={(e) => setKind(e.target.value)}>{all.map((k) => <option key={k.name}>{k.name}</option>)}</select>{r.description && <span className="hint">{r.description}</span>}</label>}
      {kind === "Other" && !lock && <label className="label">Document name<input name="title" className="input" required placeholder="e.g. Lease agreement" /></label>}
      {(r.askIssue || r.askExpiry) && <div className="grid sm:grid-cols-2 gap-3">
        {r.askIssue && <label className="label">Issue date{r.issueMandatory ? " *" : " (optional)"}<input key={kind + "i"} type="date" name="issuedAt" className="input" max={today} required={r.issueMandatory} defaultValue={current?.issuedAt ?? undefined} /></label>}
        {r.askExpiry && <label className="label">Expiry date{r.expiryMandatory ? " *" : " (optional)"}<input key={kind + "e"} type="date" name="expiresAt" className="input" required={r.expiryMandatory} defaultValue={current?.expiresAt ?? undefined} /></label>}
      </div>}
      {r.askExpiry && <p className="hint -mt-1">We remind you 60, 30 and 7 days before it expires.</p>}
    </>
  );
}
