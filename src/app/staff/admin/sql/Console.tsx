"use client";
import { useActionState, useState } from "react";
import { runSql, type SqlResult } from "../actions";

const SAMPLES: [string, string][] = [
  ["Facilities per region and stage", "select region, status, count(*) as facilities\nfrom facilities\ngroup by region, status\norder by region, facilities desc"],
  ["Revenue by month", "select to_char(confirmed_at, 'YYYY-MM') as month, sum(amount) as ghs, count(*) as payments\nfrom payments where status = 'confirmed'\ngroup by 1 order by 1"],
  ["Licences expiring in 90 days", "select f.facility_code, f.name, l.number, l.type, l.expiry_date\nfrom licences l join facilities f on f.id = l.facility_id\nwhere l.status = 'active' and l.expiry_date <= current_date + 90\norder by l.expiry_date"],
  ["Missing required documents", "select f.facility_code, f.name, dt.name as missing\nfrom facilities f\njoin document_types dt on dt.required and dt.active and (jsonb_array_length(dt.applies_to) = 0 or dt.applies_to ? f.type)\nwhere f.status not in ('DRAFT','CLOSED')\n  and not exists (select 1 from documents d where d.facility_id = f.id and d.kind = dt.name)\norder by f.name"],
  ["Staff activity this week", "select actor_name, role, count(*) as actions\nfrom events where created_at > now() - interval '7 days'\ngroup by 1, 2 order by actions desc"],
];

export default function Console({ tables }: { tables: { name: string; cols: string }[] }) {
  const [q, setQ] = useState(SAMPLES[0][1]);
  const [res, act, pending] = useActionState<SqlResult, FormData>(runSql, {});
  const csv = () => {
    if (!res.cols) return;
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const blob = new Blob(["﻿" + [res.cols.map(esc).join(","), ...(res.rows ?? []).map((r) => r.map(esc).join(","))].join("\r\n")], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `query_${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  };
  return (
    <div className="grid xl:grid-cols-[1fr_300px] gap-5">
      <div className="min-w-0">
        <form action={act} className="card grid gap-3">
          <div className="flex flex-wrap gap-2">{SAMPLES.map(([l, s]) => <button key={l} type="button" className="btn btn-sm" onClick={() => setQ(s)}>{l}</button>)}</div>
          <textarea name="q" value={q} onChange={(e) => setQ(e.target.value)} rows={8} spellCheck={false} className="input font-mono text-sm" onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") (e.currentTarget.form as HTMLFormElement).requestSubmit(); }} />
          <div className="flex flex-wrap items-center gap-3"><button className="btn btn-primary" disabled={pending}>{pending ? "Running…" : "Run query"}</button><span className="text-sm text-muted">Ctrl + Enter · read-only · max 1,000 rows · 8-second limit · logged</span></div>
        </form>
        {res.error && <p className="card mt-4 text-red font-mono text-sm whitespace-pre-wrap">{res.error}</p>}
        {res.cols && (
          <section className="mt-4">
            <div className="flex items-center justify-between mb-2"><p className="text-sm text-muted">{res.rows?.length} row(s){res.truncated ? " (first 1,000)" : ""} in {res.ms} ms</p>{!!res.rows?.length && <button type="button" className="btn btn-sm" onClick={csv}>Download CSV</button>}</div>
            <div className="scroll bg-card rounded-lg border border-line max-h-[65vh]"><table className="tbl text-sm">
              <thead className="sticky top-0"><tr>{res.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>{res.rows?.map((r, i) => <tr key={i}>{r.map((v, j) => <td key={j} className={typeof v === "number" ? "text-right tabular-nums" : ""}>{v === null ? <span className="text-muted">null</span> : String(v)}</td>)}</tr>)}</tbody>
            </table></div>
          </section>
        )}
      </div>
      <aside className="card self-start max-h-[80vh] overflow-auto">
        <h2 className="text-base mb-2">Tables</h2>
        <ul className="grid gap-2 text-sm">{tables.map((t) => <li key={t.name}><button type="button" className="font-mono font-semibold text-left" onClick={() => setQ(`select * from ${t.name}\nlimit 100`)}>{t.name}</button><p className="text-xs text-muted font-mono break-words">{t.cols}</p></li>)}</ul>
      </aside>
    </div>
  );
}
