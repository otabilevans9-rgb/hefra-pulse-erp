"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createSource, addRows, finishSource, type ImportRow } from "./actions";

type Role = "ignore" | "pin" | "name" | "surname" | "other" | "profession" | "placeOfWork" | "region";
const ROLES: [Role, string][] = [["ignore", "Ignore"], ["pin", "PIN / Reg. no."], ["name", "Full name"], ["surname", "Surname"], ["other", "Other names"], ["profession", "Profession / category"], ["placeOfWork", "Place of work"], ["region", "Region"]];
const PIN_RX = /\b([A-Z]{2,6}[/\-][A-Z0-9]{1,6}(?:[/\-][A-Z0-9]{1,8}){0,2}|[A-Z]{1,4}\d{4,8}|\d{5,9})\b/i;
const COUNCILS = ["Medical and Dental Council", "Nursing and Midwifery Council", "Pharmacy Council", "Allied Health Professions Council", "Traditional and Alternative Medicine Council", "Ghana Psychology Council"];

// Read the PDF in the browser: text items -> lines (by y) -> cells (by gaps) -> columns (by x anchors)
async function readPdf(file: File, onPage: (p: number, n: number) => void) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const doc = await pdfjs.getDocument({ data: await file.arrayBuffer() }).promise;
  const lines: { x: number; t: string }[][] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    onPage(p, doc.numPages);
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const items = (tc.items as { str: string; transform: number[]; width: number }[]).filter((i) => i.str.trim());
    const byY = new Map<number, { x: number; w: number; t: string }[]>();
    for (const it of items) {
      const y = Math.round(it.transform[5] / 3) * 3;
      const k = [...byY.keys()].find((k) => Math.abs(k - y) <= 3) ?? y;
      byY.set(k, [...(byY.get(k) ?? []), { x: it.transform[4], w: it.width, t: it.str }]);
    }
    for (const y of [...byY.keys()].sort((a, b) => b - a)) {
      const its = byY.get(y)!.sort((a, b) => a.x - b.x);
      const cells: { x: number; t: string; end: number }[] = [];
      for (const it of its) {
        const last = cells[cells.length - 1];
        if (last && it.x - last.end < 7) { last.t += (it.x - last.end > 1.5 ? " " : "") + it.t; last.end = it.x + it.w; }
        else cells.push({ x: it.x, t: it.t, end: it.x + it.w });
      }
      lines.push(cells.map((c) => ({ x: c.x, t: c.t.trim() })));
    }
  }
  // column anchors from cell start positions
  const xs = lines.flat().map((c) => c.x).sort((a, b) => a - b);
  const anchors: number[] = [];
  for (const x of xs) if (!anchors.length || x - anchors[anchors.length - 1] > 18) anchors.push(x);
  const counts = anchors.map((a) => xs.filter((x) => Math.abs(x - a) <= 18).length);
  const keep = anchors.filter((_, i) => counts[i] >= Math.max(3, lines.length * 0.15));
  const table = lines.map((cells) => { const row = keep.map(() => ""); for (const c of cells) { let i = keep.findIndex((a, j) => c.x < (keep[j + 1] ?? Infinity) - 9); if (i < 0) i = keep.length - 1; row[i] = (row[i] ? row[i] + " " : "") + c.t; } return row; });
  return { table, text: lines.map((l) => l.map((c) => c.t).join(" ")) };
}
function parseCsv(text: string) {
  const rows: string[][] = []; let row: string[] = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') q = false; else cur += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(cur); cur = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; } else cur += c; }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}
function guess(table: string[][]): Role[] {
  const n = Math.max(...table.slice(0, 200).map((r) => r.length), 0);
  const sample = table.slice(0, 300);
  const roles: Role[] = Array(n).fill("ignore");
  // 1) use the heading row when the gazette has one
  const HEAD: [RegExp, Role][] = [[/^(pin|reg(istration)?\.?\s*(no|number)?\.?|licen[cs]e\s*no\.?|prof\.?\s*pin)$/i, "pin"], [/^surname$/i, "surname"], [/^(other|first)\s*names?$/i, "other"], [/^(full\s*)?names?(\s+of\s+practitioner)?$/i, "name"], [/place|facility|station|work|hospital|employer/i, "placeOfWork"], [/categor|profession|cadre|special|qualif|designation/i, "profession"], [/^region$/i, "region"]];
  for (const r of table.slice(0, 15)) {
    const hits = r.map((c) => HEAD.find(([rx]) => rx.test((c ?? "").trim()))?.[1] ?? null);
    if (hits.filter(Boolean).length >= 2 && hits.includes("pin")) { hits.forEach((h, i) => { if (h) roles[i] = h; }); return roles; }
  }
  const score = (i: number, f: (v: string) => boolean) => sample.filter((r) => r[i] && f(r[i])).length / Math.max(1, sample.filter((r) => r[i]).length);
  const pinCol = [...Array(n).keys()].map((i) => ({ i, s: score(i, (v) => PIN_RX.test(v) && /\d/.test(v) && v.length < 25) })).sort((a, b) => b.s - a.s)[0];
  if (pinCol && pinCol.s > 0.5) roles[pinCol.i] = "pin";
  const textCols = [...Array(n).keys()].filter((i) => roles[i] === "ignore").map((i) => ({ i, s: score(i, (v) => /^[A-Za-z]/.test(v) && (v.match(/[A-Za-z]/g)?.length ?? 0) >= v.length * 0.6 && v.length > 3), len: sample.reduce((a, r) => a + (r[i]?.length ?? 0), 0) }));
  const named = textCols.filter((c) => c.s > 0.6).sort((a, b) => a.i - b.i);
  if (named[0]) roles[named[0].i] = "name";
  if (named[1]) roles[named[1].i] = named[1].len > named[0].len * 1.2 ? "placeOfWork" : "profession";
  if (named[2]) roles[named[2].i] = "placeOfWork";
  return roles;
}

export default function Importer() {
  const router = useRouter();
  const [table, setTable] = useState<string[][] | null>(null);
  const [text, setText] = useState<string[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [mode, setMode] = useState<"columns" | "lines">("columns");
  const [file, setFile] = useState<File | null>(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [council, setCouncil] = useState(COUNCILS[0]);
  const [title, setTitle] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));

  async function load(f: File) {
    setFile(f); setMsg("Reading…"); setTable(null);
    try {
      if (/\.csv$/i.test(f.name)) { const t = parseCsv(await f.text()); setTable(t); setText(t.map((r) => r.join(" "))); setRoles(guess(t)); setMode("columns"); }
      else { const r = await readPdf(f, (p, n) => setMsg(`Reading page ${p} of ${n}…`)); setTable(r.table); setText(r.text); const g = guess(r.table); setRoles(g); setMode(g.includes("pin") ? "columns" : "lines"); }
      if (!title) setTitle(f.name.replace(/\.(pdf|csv)$/i, "").replace(/[_-]+/g, " "));
      setMsg("");
    } catch (e) { setMsg(`Could not read the file: ${(e as Error).message}. If it is a scanned image, ask the council for a text PDF or CSV.`); }
  }
  const rows: ImportRow[] = useMemo(() => {
    if (!table) return [];
    if (mode === "lines") return text.map((l): ImportRow | null => { const m = l.match(PIN_RX); if (!m || !/\d/.test(m[0])) return null; const before = l.slice(0, m.index).replace(/^\s*\d+[.)]?\s+/, "").trim(); const after = l.slice(m.index! + m[0].length).trim(); return { pin: m[0], name: before, placeOfWork: after }; }).filter((r): r is ImportRow => !!r && r.name.length >= 3);
    return table.map((r) => {
      const get = (role: Role) => roles.map((x, i) => (x === role ? r[i] : "")).filter(Boolean).join(" ").trim();
      const name = get("name") || [get("surname") && `${get("surname")},`, get("other")].filter(Boolean).join(" ").trim();
      return { pin: get("pin"), name, profession: get("profession"), placeOfWork: get("placeOfWork"), region: get("region") };
    }).filter((r) => r.pin && /\d/.test(r.pin) && r.name.length >= 3 && !/^(pin|reg|no\.?)$/i.test(r.pin));
  }, [table, text, roles, mode]);

  async function importAll() {
    if (!rows.length) return setMsg("No rows with a PIN and a name were found. Adjust the columns.");
    setBusy(true);
    const s = await createSource(council, title, Number(year) || null, file?.name ?? "");
    if ("error" in s) { setBusy(false); return setMsg(s.error!); }
    for (let i = 0; i < rows.length; i += 1500) { setMsg(`Importing ${Math.min(i + 1500, rows.length)} of ${rows.length}…`); await addRows(s.id!, rows.slice(i, i + 1500)); }
    const done = await finishSource(s.id!);
    setMsg(`Imported ${done.rows} entries. PIN look-ups now use this gazette.`); setBusy(false); setTable(null); router.refresh();
  }
  const cols = table ? Math.max(...table.slice(0, 200).map((r) => r.length), 0) : 0;
  return (
    <section className="card">
      <h2 className="text-lg mb-1">Load a gazette</h2>
      <p className="text-sm text-muted mb-3">Upload the council&apos;s gazette as a PDF (text, not a scan) or CSV. The file is read in your browser, you check the columns, then the entries are imported.</p>
      <div className="grid sm:grid-cols-4 gap-3 mb-3">
        <label className="label">Council<select className="input" value={council} onChange={(e) => setCouncil(e.target.value)}>{COUNCILS.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label className="label sm:col-span-2">Title<input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. MDC Gazette 2026" /></label>
        <label className="label">Year<input className="input" type="number" value={year} onChange={(e) => setYear(e.target.value)} /></label>
        <label className="label sm:col-span-4">File (PDF or CSV)<input type="file" accept=".pdf,.csv" className="input" onChange={(e) => e.target.files?.[0] && load(e.target.files[0])} /></label>
      </div>
      {msg && <p role="status" className="note mb-3">{msg}</p>}
      {table && (
        <>
          <div className="flex flex-wrap gap-4 items-center mb-2">
            <label className="flex items-center gap-2"><input type="radio" checked={mode === "columns"} onChange={() => setMode("columns")} />Table columns</label>
            <label className="flex items-center gap-2"><input type="radio" checked={mode === "lines"} onChange={() => setMode("lines")} />One person per line (name, then PIN, then place of work)</label>
            <span className="text-sm text-muted ml-auto"><b className="text-ink">{rows.length.toLocaleString()}</b> entries found</span>
          </div>
          {mode === "columns" && <div className="scroll max-h-[50vh] border border-line rounded-lg mb-3"><table className="tbl text-xs">
            <thead className="sticky top-0"><tr>{[...Array(cols).keys()].map((i) => <th key={i}><select className="input !min-h-0 !py-1 text-xs" value={roles[i] ?? "ignore"} onChange={(e) => setRoles((r) => { const n = [...r]; n[i] = e.target.value as Role; return n; })} aria-label={`Column ${i + 1}`}>{ROLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></th>)}</tr></thead>
            <tbody>{table.slice(0, 40).map((r, i) => <tr key={i}>{[...Array(cols).keys()].map((j) => <td key={j} className={roles[j] && roles[j] !== "ignore" ? "" : "text-muted"}>{r[j]}</td>)}</tr>)}</tbody>
          </table></div>}
          <p className="text-sm font-semibold mb-1">Preview of what will be imported</p>
          <div className="scroll border border-line rounded-lg mb-3"><table className="tbl text-xs"><thead><tr><th>PIN</th><th>Name</th><th>Profession</th><th>Place of work</th><th>Region</th></tr></thead>
            <tbody>{rows.slice(0, 8).map((r, i) => <tr key={i}><td>{r.pin}</td><td>{r.name}</td><td>{r.profession}</td><td>{r.placeOfWork}</td><td>{r.region}</td></tr>)}</tbody></table></div>
          <button className="btn btn-primary" disabled={busy || !rows.length} onClick={importAll}>{busy ? "Importing…" : `Import ${rows.length.toLocaleString()} entries`}</button>
        </>
      )}
    </section>
  );
}
