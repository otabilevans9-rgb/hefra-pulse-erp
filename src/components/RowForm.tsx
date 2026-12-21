"use client";
import { useRef, useState } from "react";
import ActForm, { type ActResult } from "./ActForm";
import type { FieldDef, Row } from "@/lib/appform";

type Opts = Record<string, string[]>;
type Props = { action: (p: ActResult, fd: FormData) => Promise<ActResult>; fields: FieldDef[]; row?: Row; opts: Opts; hidden: Record<string, string | number>; submit: string; facilityId: number; pic?: boolean; resetOnOk?: boolean };

// Generic form for one section row, with gazette PIN look-up that fills the name fields
export default function RowForm({ action, fields, row = {}, opts, hidden, submit, facilityId, pic, resetOnOk = true }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [look, setLook] = useState<{ tone: string; text: string } | null>(row.verified ? { tone: "ok", text: `Verified: ${row.verified}` } : null);
  const [verified, setVerified] = useState(String(row.verified ?? ""));
  async function lookup(pin: string) {
    if (pin.trim().length < 3) return;
    setLook({ tone: "", text: "Looking up…" });
    const r = await fetch(`/api/registry?pin=${encodeURIComponent(pin)}${pic ? `&pic=1&facility=${facilityId}` : ""}`).then((x) => x.json()).catch(() => null);
    const form = box.current?.closest("form");
    if (!r?.hit) { setVerified(""); setLook({ tone: "warn", text: "Not found in the uploaded gazettes. Enter the details yourself; Registration will verify them." }); return; }
    const h = r.hit as { name: string; profession: string | null; placeOfWork: string | null; region: string | null; council: string; source: string };
    const set = (k: string, v: string | null) => { const el = form?.elements.namedItem(k) as HTMLInputElement | HTMLSelectElement | null; if (el && v) { if (el instanceof HTMLSelectElement && ![...el.options].some((o) => o.value === v)) return; el.value = v; } };
    // Gazette names are usually "SURNAME, Other Names" or "Other Names SURNAME"
    const parts = h.name.includes(",") ? h.name.split(",").map((s) => s.trim()) : (() => { const w = h.name.trim().split(/\s+/); const t = w[0].replace(/\.$/, "").toUpperCase(); const titles = ["DR", "MR", "MRS", "MS", "MISS", "PROF", "REV"]; const ws = titles.includes(t) ? w.slice(1) : w; const surname = ws.find((x) => x === x.toUpperCase() && x.length > 1) ?? ws[ws.length - 1]; return [surname, ws.filter((x) => x !== surname).join(" ")]; })();
    set("surname", parts[0]?.toUpperCase()); set("otherNames", (parts[1] ?? "").toUpperCase());
    set("profStatus", h.profession); set("specialty", h.profession); set("placeOfWork", h.placeOfWork);
    const council = ["council", "body", "profBody"].map((k) => form?.elements.namedItem(k) as HTMLSelectElement | null).find(Boolean);
    if (council) { const m = [...council.options].filter((o) => o.value).find((o) => h.council.toLowerCase().includes(o.value.toLowerCase().split(" ")[0]) || o.value.toLowerCase().includes(h.council.toLowerCase())); if (m) council.value = m.value; }
    const label = `${h.source}${h.placeOfWork ? ` · ${h.placeOfWork}` : ""}`;
    setVerified(label);
    setLook({ tone: r.others?.length ? "warn" : "ok", text: `Found in ${h.source}: ${h.name}${h.profession ? `, ${h.profession}` : ""}${h.placeOfWork ? ` – ${h.placeOfWork}` : ""}.${r.others?.length ? ` Note: already practitioner-in-charge at ${r.others.join(", ")}.` : ""}` });
  }
  const input = (f: FieldDef) => {
    const v = row[f.key];
    const common = { name: f.key, required: f.required && f.type !== "file" ? true : undefined, className: "input" };
    switch (f.type) {
      case "select": return <select {...common} defaultValue={v !== undefined && v !== null ? String(v) : f.options === "nationalities" ? "GHANA" : ""}><option value="">Select…</option>{(opts[f.options!] ?? []).map((o) => <option key={o}>{o}</option>)}</select>;
      case "checkbox": return <input type="checkbox" name={f.key} defaultChecked={!!v} className="w-5 h-5" />;
      case "textarea": return <textarea {...common} rows={2} defaultValue={String(v ?? "")} />;
      case "file": return <><input type="file" name={f.key} accept=".pdf,image/*" className="input" required={f.required && !v ? true : undefined} />{v ? <a href={`/api/files/${v}`} target="_blank" className="text-sm">Current file</a> : null}</>;
      case "pin": return <input {...common} defaultValue={String(v ?? "")} autoComplete="off" onBlur={(e) => lookup(e.target.value)} placeholder="e.g. MDC/RN/12345" />;
      case "year": return <input {...common} type="number" min={1950} max={new Date().getFullYear()} defaultValue={v !== undefined ? String(v) : ""} />;
      default: return <input {...common} type={f.type === "tel" ? "tel" : f.type} min={f.type === "number" ? 0 : undefined} defaultValue={v !== undefined && v !== null ? String(v) : ""} list={f.list ? `dl-${f.list}` : undefined} />;
    }
  };
  return (
    <ActForm action={action} submit={submit} resetOnOk={resetOnOk}>
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <input type="hidden" name="verified" value={verified} />
      {[...new Set(fields.map((f) => f.list).filter(Boolean))].map((l) => <datalist key={l} id={`dl-${l}`}>{(opts[l!] ?? []).map((o) => <option key={o} value={o} />)}</datalist>)}
      <div ref={box} className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {fields.map((f) => (
          <label key={f.key} className={`label ${f.full ? "sm:col-span-2 xl:col-span-3" : ""} ${f.type === "checkbox" ? "flex-row items-center gap-2 self-end pb-2" : ""}`}>
            <span>{f.label}{f.required ? " *" : ""}</span>{input(f)}{f.hint && <span className="hint">{f.hint}</span>}
            {f.type === "pin" && look && <span role="status" className={`text-sm font-semibold ${look.tone === "ok" ? "text-ok" : look.tone === "warn" ? "text-warn" : "text-muted"}`}>{look.text}</span>}
          </label>
        ))}
      </div>
    </ActForm>
  );
}
