import Link from "next/link";
import { requireRight } from "@/lib/auth";
import { DATASETS, OPS, AGGS, datasetsFor, parseParams, runExplorer } from "@/lib/explorer";
import { PageHead } from "@/components/ui";
import { BarList, ChartCard, ColumnChart, LineChart, Donut, StatTile } from "@/components/charts";
import { SERIES, STATUS_C } from "@/lib/chartColors";
import { statusLabel } from "@/lib/workflow";
import Icon from "@/components/Icon";
import Builder from "./Builder";

export const metadata = { title: "Data explorer" };

// One-click questions. Each opens a ready-made query that can then be refined.
const INSIGHTS: { group: string; icon: string; title: string; q: string }[] = [
  { group: "Pipeline", icon: "layers", title: "Facilities by stage", q: "ds=facilities&g=status" },
  { group: "Pipeline", icon: "map", title: "Facilities by region and stage", q: "ds=facilities&g=region&g2=status" },
  { group: "Pipeline", icon: "clock", title: "Stuck more than 14 days", q: "ds=facilities&f0c=days_in_stage&f0o=gt&f0v=14&s=days_in_stage" },
  { group: "Pipeline", icon: "calendar", title: "New applications per month", q: "ds=facilities&g=created&gb=month" },
  { group: "Pipeline", icon: "users", title: "Facilities by type", q: "ds=facilities&g=type" },
  { group: "Pipeline", icon: "award", title: "Ownership mix by region", q: "ds=facilities&g=region&g2=ownership" },
  { group: "Money", icon: "card", title: "Revenue by month (GHS)", q: "ds=payments&g=confirmed_on&gb=month&a=sum&ac=amount&f0c=pay_status&f0o=eq&f0v=confirmed" },
  { group: "Money", icon: "card", title: "Revenue by region (GHS)", q: "ds=payments&g=region&a=sum&ac=amount&f0c=pay_status&f0o=eq&f0v=confirmed" },
  { group: "Money", icon: "card", title: "Ghana.gov vs bank", q: "ds=payments&g=method&a=sum&ac=amount&f0c=pay_status&f0o=eq&f0v=confirmed" },
  { group: "Money", icon: "alert", title: "Receipts awaiting Finance", q: "ds=payments&f0c=pay_status&f0o=eq&f0v=pending&s=paid_on&d=asc" },
  { group: "Compliance", icon: "award", title: "Licences expiring in 90 days", q: "ds=licences&f0c=days_left&f0o=lte&f0v=90&f1c=lic_status&f1o=eq&f1v=active&s=days_left&d=asc" },
  { group: "Compliance", icon: "doc", title: "Documents expiring in 60 days", q: "ds=documents&f0c=expires&f0o=next&f0v=60&s=expires&d=asc" },
  { group: "Compliance", icon: "doc", title: "Expired documents by type", q: "ds=documents&f0c=days_left&f0o=lt&f0v=0&g=kind" },
  { group: "Compliance", icon: "check", title: "Average inspection score by type", q: "ds=assessments&g=type&a=avg&ac=score" },
  { group: "Compliance", icon: "undo", title: "Change requests by kind and status", q: "ds=changes&g=kind&g2=ch_status" },
  { group: "Activity", icon: "list", title: "Staff actions this month", q: "ds=events&f0c=when&f0o=last&f0v=30&g=actor" },
];

export default async function Explorer({ searchParams }: { searchParams: Promise<Record<string, string | string[]>> }) {
  const me = await requireRight("explorer");
  const raw = await searchParams;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) (Array.isArray(v) ? v : [v]).forEach((x) => qs.append(k, x));
  const p = parseParams(qs);
  const view = String(raw.v ?? "");
  const ran = qs.has("ds");
  const res = ran ? await runExplorer(me.role, p) : null;
  const datasets = datasetsFor(me.role).map(([key, d]) => ({ key, label: d.label, cols: d.cols.map(({ key, label, kind }) => ({ key, label, kind })) }));
  const withV = (v: string) => { const q = new URLSearchParams(qs); q.set("v", v); return `?${q}`; };
  // drill-down: clicking a group adds it as a filter and lists the rows behind it
  const drill = (k: string) => {
    if (!res || "error" in res || !res.grouped || res.groupKind === "date" || k === "(blank)") return undefined;
    const q = new URLSearchParams(); q.set("ds", p.ds!); let i = 0;
    for (const f of p.f ?? []) { q.set(`f${i}c`, f.col); q.set(`f${i}o`, f.op); q.set(`f${i}v`, f.v); i++; }
    if (i < 4) { q.set(`f${i}c`, res.groupKey); q.set(`f${i}o`, "eq"); q.set(`f${i}v`, k); }
    return `?${q}`;
  };
  const nice = (k: string) => (p.group === "status" || p.group === "ch_status" ? statusLabel(k) : k);
  const grouped = res && !("error" in res) && res.grouped ? res : null;
  const sum = grouped ? grouped.rows.reduce((a, r) => a + Number(r[1]), 0) : 0;
  const top = grouped?.rows.length ? [...grouped.rows].sort((a, b) => Number(b[1]) - Number(a[1]))[0] : null;
  const isAvg = grouped && /^Average|^Minimum|^Maximum/.test(grouped.cols[1]);
  const fmtV = (v: number) => v.toLocaleString(undefined, { maximumFractionDigits: 2 });
  const v = view || (grouped?.time ? "trend" : grouped && grouped.rows.length <= 4 ? "donut" : "bars");
  return (
    <>
      <PageHead title="Data explorer" sub="Ask the system anything: click a ready-made question, or build your own with the options below. Click any bar to see the facilities behind it." />
      <section className="mb-5">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {INSIGHTS.map((i) => (
            <Link key={i.title} href={`?${i.q}`} className={`card !py-3 !px-4 no-underline text-ink flex gap-3 items-center hover:border-accent hover:shadow-md transition ${qs.toString().startsWith(i.q) ? "!border-accent ring-2 ring-accent/30" : ""}`}>
              <span className="grid place-items-center w-9 h-9 rounded-lg bg-brand-soft text-brand-dark shrink-0"><Icon name={i.icon} /></span>
              <span><span className="block text-xs text-muted">{i.group}</span><span className="font-semibold text-sm">{i.title}</span></span>
            </Link>
          ))}
        </div>
      </section>
      <details className="mb-5" open={ran && !INSIGHTS.some((i) => qs.toString().startsWith(i.q))}>
        <summary className="cursor-pointer font-semibold text-brand mb-3">Build your own query</summary>
        <Builder datasets={datasets} ops={OPS} aggs={AGGS} init={{ ds: p.ds && DATASETS[p.ds] ? p.ds : "facilities", cols: p.cols ?? [], f: p.f ?? [], group: p.group ?? "", group2: p.group2 ?? "", bucket: p.bucket ?? "month", agg: p.agg ?? "count", aggCol: p.aggCol ?? "", sort: p.sort ?? "", dir: p.dir ?? "desc", limit: p.limit ?? "200" }} />
      </details>
      {res && "error" in res && <p className="card text-red">{res.error}</p>}
      {res && !("error" in res) && (
        <section className="space-y-4">
          <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
            <StatTile label={`${res.dsLabel} matching`} value={res.total.toLocaleString()} sub={(p.f ?? []).length ? `${p.f!.length} filter(s) applied` : "No filters"} />
            {grouped ? <>
              <StatTile label="Groups" value={grouped.rows.length} sub={`by ${grouped.cols[0]}${grouped.group2Label ? ` then ${grouped.group2Label}` : ""}`} color={SERIES[1]} />
              <StatTile label={isAvg ? "Highest" : "Largest group"} value={top ? nice(String(top[0])) : "–"} sub={top ? `${fmtV(Number(top[1]))}${!isAvg && sum ? ` · ${Math.round((Number(top[1]) / sum) * 100)}% of total` : ""}` : ""} color={SERIES[2]} />
              <StatTile label={isAvg ? "Average of groups" : grouped.cols[1] === "Count" ? "Total" : `Total ${grouped.cols[1].replace(/^Sum of /, "")}`} value={fmtV(isAvg ? sum / Math.max(1, grouped.rows.length) : sum)} />
            </> : <StatTile label="Shown" value={res.rows.length.toLocaleString()} sub={res.rows.length < res.total ? "Raise the row limit to see more" : "All rows"} color={SERIES[1]} />}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {grouped ? <div className="flex rounded-lg border border-line overflow-hidden" role="tablist" aria-label="Chart type">
              {[["bars", "Bars"], ["columns", "Columns"], ...(grouped.time ? [["trend", "Trend"]] : []), ...(grouped.rows.length <= 4 ? [["donut", "Donut"]] : []), ["table", "Table"]].map(([k, l]) => <Link key={k} href={withV(k)} role="tab" aria-selected={v === k} className={`px-4 py-2 text-sm font-semibold no-underline ${v === k ? "bg-brand-dark text-white" : "bg-card text-ink"}`}>{l}</Link>)}
            </div> : <span />}
            <a className="btn btn-sm" href={`/api/explorer?${qs.toString()}`}>Download CSV</a>
          </div>
          {grouped && grouped.rows.length > 0 && v !== "table" && (
            <ChartCard title={`${grouped.cols[1]} by ${grouped.cols[0]}`} sub={grouped.time ? "Over time" : grouped.groupKind === "date" ? "" : "Click a bar to list the records behind it"} table={{ head: grouped.cols, rows: grouped.rows.map(([k, x]) => [nice(String(k)), x]) }}>
              {v === "trend" ? <LineChart labels={grouped.rows.map((r) => String(r[0]))} series={[{ name: grouped.cols[1], color: SERIES[0], values: grouped.rows.map((r) => Number(r[1])) }]} height={300} />
                : v === "columns" ? <ColumnChart labels={grouped.rows.slice(0, 40).map((r) => nice(String(r[0])))} series={[{ name: grouped.cols[1], color: SERIES[0], values: grouped.rows.slice(0, 40).map((r) => Number(r[1])) }]} hrefs={grouped.rows.slice(0, 40).map((r) => drill(String(r[0])) ?? null)} height={300} />
                : v === "donut" ? <div className="flex flex-wrap items-center gap-6"><Donut segments={grouped.rows.map((r, i) => ({ label: nice(String(r[0])), value: Number(r[1]), color: [SERIES[0], SERIES[1], SERIES[2], STATUS_C.muted][i], href: drill(String(r[0])) }))} centerLabel={fmtV(sum)} /><ul className="grid gap-1 text-sm">{grouped.rows.map((r, i) => <li key={String(r[0])} className="flex items-center gap-2"><span className="w-3 h-3 rounded-sm" style={{ background: [SERIES[0], SERIES[1], SERIES[2], STATUS_C.muted][i] }} />{nice(String(r[0]))}: <b>{fmtV(Number(r[1]))}</b> ({Math.round((Number(r[1]) / (sum || 1)) * 100)}%)</li>)}</ul></div>
                : <BarList rows={grouped.rows.slice(0, 60).map(([k, x]) => ({ label: nice(String(k)), value: Number(x), href: drill(String(k)), sub: !isAvg && sum ? `${Math.round((Number(x) / sum) * 100)}%` : undefined }))} />}
            </ChartCard>
          )}
          {grouped?.pivot && (
            <ChartCard title={`${grouped.cols[0]} × ${grouped.group2Label}`} sub="Darker cells are higher. Totals on the right.">
              <div className="scroll"><table className="tbl text-sm">
                <thead><tr><th>{grouped.cols[0]}</th>{grouped.pivot.cols.map((c) => <th key={c} className="text-right">{p.group2 === "status" || p.group2 === "ch_status" ? statusLabel(c) : c}</th>)}<th className="text-right">Total</th></tr></thead>
                <tbody>{(() => { const mx = Math.max(1, ...grouped.pivot.rows.flatMap((r) => r.cells)); return grouped.pivot.rows.map((r) => (
                  <tr key={r.k}><td className="font-semibold">{nice(r.k)}</td>{r.cells.map((c, i) => <td key={i} className="text-right tabular-nums" style={{ background: c ? `color-mix(in srgb, var(--s1) ${Math.round(8 + (c / mx) * 60)}%, transparent)` : undefined }}>{c ? fmtV(c) : ""}</td>)}<td className="text-right font-bold tabular-nums">{fmtV(r.cells.reduce((a, b) => a + b, 0))}</td></tr>
                )); })()}</tbody>
              </table></div>
            </ChartCard>
          )}
          {(!grouped || v === "table") && (
            <div className="scroll bg-card rounded-lg border border-line max-h-[70vh]"><table className="tbl">
              <thead className="sticky top-0"><tr>{res.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>{res.rows.length ? res.rows.map((r, i) => <tr key={i}>{r.map((x, j) => <td key={j} className={typeof x === "number" ? "text-right tabular-nums" : ""}>{grouped && j === 0 && drill(String(x)) ? <Link href={drill(String(x))!}>{nice(String(x))}</Link> : x === null || x === "" ? <span className="text-muted">–</span> : typeof x === "number" ? x.toLocaleString() : String(x)}</td>)}</tr>) : <tr><td colSpan={res.cols.length} className="text-muted">No rows match.</td></tr>}</tbody>
            </table></div>
          )}
        </section>
      )}
    </>
  );
}
