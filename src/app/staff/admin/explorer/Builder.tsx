"use client";
import { useState } from "react";

type Col = { key: string; label: string; kind: "text" | "num" | "date" | "bool" };
type Props = { datasets: { key: string; label: string; cols: Col[] }[]; ops: Record<string, [string, string][]>; aggs: readonly (readonly [string, string])[]; init: { ds: string; cols: string[]; f: { col: string; op: string; v: string }[]; group: string; group2: string; bucket: string; agg: string; aggCol: string; sort: string; dir: string; limit: string } };

// Query builder form (submits as GET so every query has a shareable URL)
export default function Builder({ datasets, ops, aggs, init }: Props) {
  const [ds, setDs] = useState(init.ds);
  const [mode, setMode] = useState(init.group ? "group" : "list");
  const [filters, setFilters] = useState(init.f.length ? init.f : [{ col: "", op: "", v: "" }]);
  const [agg, setAgg] = useState(init.agg || "count");
  const d = datasets.find((x) => x.key === ds) ?? datasets[0];
  const same = ds === init.ds;
  const kindOf = (k: string) => d.cols.find((c) => c.key === k)?.kind ?? "text";
  const nums = d.cols.filter((c) => c.kind === "num");
  const setF = (i: number, patch: Partial<(typeof filters)[number]>) => setFilters((fs) => fs.map((f, j) => (j === i ? { ...f, ...patch } : f)));
  return (
    <form className="card mb-5 grid gap-4" method="get">
      <div className="grid sm:grid-cols-[1fr_auto] gap-3 items-end">
        <label className="label">Dataset<select name="ds" className="input" value={ds} onChange={(e) => { setDs(e.target.value); setFilters([{ col: "", op: "", v: "" }]); }}>{datasets.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</select></label>
        <div className="flex rounded-lg border border-line overflow-hidden" role="tablist">
          {[["list", "List rows"], ["group", "Group & count"]].map(([k, l]) => <button key={k} type="button" onClick={() => setMode(k)} className={`px-4 min-h-11 font-semibold ${mode === k ? "bg-brand-dark text-white" : "bg-card"}`}>{l}</button>)}
        </div>
      </div>

      <fieldset className="grid gap-2"><legend className="text-sm font-semibold mb-1">Filters</legend>
        {filters.map((f, i) => (
          <div key={ds + i} className="grid sm:grid-cols-[1fr_1fr_1fr_auto] gap-2">
            <select name={`f${i}c`} className="input" value={f.col} onChange={(e) => setF(i, { col: e.target.value, op: ops[kindOf(e.target.value)][0][0] })}><option value="">Field…</option>{d.cols.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select>
            <select name={`f${i}o`} className="input" value={f.op} onChange={(e) => setF(i, { op: e.target.value })} disabled={!f.col}>{(ops[kindOf(f.col)] ?? []).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
            <input name={`f${i}v`} className="input" value={f.v} onChange={(e) => setF(i, { v: e.target.value })} type={kindOf(f.col) === "date" && !["last", "next"].includes(f.op) ? "date" : kindOf(f.col) === "num" || ["last", "next"].includes(f.op) ? "number" : "text"} disabled={!f.col || ["empty", "notempty", "true", "false"].includes(f.op)} placeholder="Value" />
            <button type="button" className="btn btn-sm" onClick={() => setFilters((fs) => fs.length > 1 ? fs.filter((_, j) => j !== i) : [{ col: "", op: "", v: "" }])} aria-label="Remove filter">✕</button>
          </div>
        ))}
        {filters.length < 4 && <button type="button" className="btn btn-sm justify-self-start" onClick={() => setFilters((fs) => [...fs, { col: "", op: "", v: "" }])}>+ Add filter</button>}
      </fieldset>

      {mode === "group" ? (
        <div className="grid sm:grid-cols-3 xl:grid-cols-6 gap-3">
          <label className="label">Group by<select name="g" className="input" defaultValue={same ? init.group : ""} key={ds + "g"} required>{d.cols.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select></label>
          <label className="label">Then by (optional)<select name="g2" className="input" defaultValue={same ? init.group2 : ""} key={ds + "g2"}><option value="">—</option>{d.cols.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select></label>
          <label className="label">Dates by<select name="gb" className="input" defaultValue={init.bucket || "month"}><option value="month">Month</option><option value="year">Year</option><option value="day">Day</option></select></label>
          <label className="label">Measure<select name="a" className="input" value={agg} onChange={(e) => setAgg(e.target.value)}>{aggs.filter(([k]) => k === "count" || nums.length).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
          {agg !== "count" && <label className="label">Field<select name="ac" className="input" defaultValue={same ? init.aggCol : ""} key={ds + "ac"}>{nums.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select></label>}
          <label className="label">Sort<select name="s" className="input" defaultValue={same ? init.sort : ""}><option value="">By measure</option><option value="group">By group name</option></select></label>
        </div>
      ) : (
        <>
          <details open={same && init.cols.length > 0}>
            <summary className="cursor-pointer text-sm font-semibold">Columns ({same && init.cols.length ? init.cols.length : "first 8"} shown) – tick to choose</summary>
            <div className="grid sm:grid-cols-3 xl:grid-cols-5 gap-x-4 gap-y-1 mt-2">{d.cols.map((c) => <label key={ds + c.key} className="flex items-center gap-2 text-sm"><input type="checkbox" name="c" value={c.key} defaultChecked={same && init.cols.includes(c.key)} />{c.label}</label>)}</div>
          </details>
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="label">Sort by<select name="s" className="input" defaultValue={same ? init.sort : ""} key={ds + "s"}><option value="">Default</option>{d.cols.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}</select></label>
            <label className="label">Direction<select name="d" className="input" defaultValue={init.dir}><option value="desc">Highest / newest first</option><option value="asc">Lowest / oldest first</option></select></label>
            <label className="label">Rows<select name="l" className="input" defaultValue={init.limit}>{["50", "200", "1000", "5000"].map((n) => <option key={n}>{n}</option>)}</select></label>
          </div>
        </>
      )}
      {mode === "group" && <input type="hidden" name="d" value="desc" />}
      <div className="flex gap-2"><button className="btn btn-primary">Run query</button><a className="btn" href="?">Clear</a></div>
    </form>
  );
}
