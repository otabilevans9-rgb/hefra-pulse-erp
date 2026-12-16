"use client";
// Lightweight interactive SVG charts (no library). Follow the house rules:
// thin marks, 4px rounded data ends on the baseline, 2px gaps, recessive grid, hover tooltip on every mark,
// legends for 2+ series, and a table view on every card.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { SERIES, STATUS_C } from "@/lib/chartColors";
export { SERIES, STATUS_C };
const GRID = "var(--grid)", AXIS = "var(--axis)";
const fmt = (n: number) => n.toLocaleString("en-GB");

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null); const [w, setW] = useState(0);
  useEffect(() => { const el = ref.current; if (!el) return; const ro = new ResizeObserver(([e]) => setW(e.contentRect.width)); ro.observe(el); setW(el.clientWidth); return () => ro.disconnect(); }, []);
  return [ref, w] as const;
}
type Tip = { x: number; y: number; title: string; rows: { name?: string; value: string; color?: string }[] } | null;
function Tooltip({ tip }: { tip: Tip }) {
  if (!tip) return null;
  return (
    <div className="pointer-events-none absolute z-20 rounded-lg bg-card shadow-xl ring-1 ring-black/5 px-3 py-2 text-sm min-w-32" style={{ left: tip.x, top: tip.y, transform: "translate(-50%, calc(-100% - 10px))" }}>
      <p className="text-xs text-muted mb-1 whitespace-nowrap">{tip.title}</p>
      {tip.rows.map((r, i) => (
        <p key={i} className="flex items-center gap-2 whitespace-nowrap">
          {r.color && <span className="inline-block w-3 h-[3px] rounded" style={{ background: r.color }} />}
          <b className="text-ink">{r.value}</b>{r.name && <span className="text-muted">{r.name}</span>}
        </p>
      ))}
    </div>
  );
}
function niceMax(v: number) { if (v <= 4) return 4; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; }
const roundTop = (x: number, y: number, w: number, h: number, r = 4) => { r = Math.min(r, w / 2, h); return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`; };

// ---------- card with title, legend, and a table view toggle
export function ChartCard({ title, sub, legend, table, children, action, className = "" }: {
  title: string; sub?: string; legend?: { name: string; color: string; line?: boolean }[]; table?: { head: string[]; rows: (string | number)[][] }; children: React.ReactNode; action?: React.ReactNode; className?: string;
}) {
  const [showTable, setShowTable] = useState(false);
  return (
    <section className={`bg-card rounded-2xl border border-line p-5 shadow-[0_1px_2px_rgba(15,27,51,.04)] ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
        <div><h2 className="text-[17px] font-bold text-ink">{title}</h2>{sub && <p className="text-sm text-muted">{sub}</p>}</div>
        <div className="flex items-center gap-2">
          {action}
          {table && <button type="button" onClick={() => setShowTable((v) => !v)} className="text-xs font-semibold text-brand rounded-md px-2 py-1 hover:bg-brand-soft">{showTable ? "Chart" : "Table"}</button>}
        </div>
      </div>
      {legend && legend.length > 1 && !showTable && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 mb-2 text-sm text-muted">
          {legend.map((l) => <span key={l.name} className="flex items-center gap-1.5"><span className={l.line ? "w-4 h-[3px] rounded" : "w-3 h-3 rounded-sm"} style={{ background: l.color }} />{l.name}</span>)}
        </div>
      )}
      {showTable && table ? (
        <div className="scroll max-h-80"><table className="tbl text-sm"><thead><tr>{table.head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{typeof c === "number" ? fmt(c) : c}</td>)}</tr>)}</tbody></table></div>
      ) : children}
    </section>
  );
}

// ---------- vertical columns (1–3 series, grouped)
export function ColumnChart({ labels, series, height = 240, hrefs }: { labels: string[]; series: { name: string; color: string; values: number[] }[]; height?: number; hrefs?: (string | null)[] }) {
  const [ref, w] = useWidth<HTMLDivElement>(); const [tip, setTip] = useState<Tip>(null); const [hi, setHi] = useState(-1); const router = useRouter();
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const pad = { l: 14 + fmt(max).length * 7, r: 8, t: 10, b: 26 };
  const iw = Math.max(0, w - pad.l - pad.r), ih = height - pad.t - pad.b;
  const band = labels.length ? iw / labels.length : 0;
  const gw = band * 0.7, bw = Math.max(2, (gw - (series.length - 1) * 2) / series.length);
  const every = Math.ceil(labels.length / Math.max(1, Math.floor(iw / 44)));
  return (
    <div ref={ref} className="relative" onMouseLeave={() => { setTip(null); setHi(-1); }}>
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label="Column chart">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => { const y = pad.t + ih - f * ih; return <g key={f}><line x1={pad.l} x2={w - pad.r} y1={y} y2={y} stroke={GRID} /><text x={pad.l - 6} y={y + 4} textAnchor="end" fontSize="11" fill={AXIS}>{fmt(Math.round(max * f))}</text></g>; })}
          {labels.map((lab, i) => {
            const x0 = pad.l + i * band + (band - gw) / 2;
            const show = () => { setHi(i); setTip({ x: pad.l + i * band + band / 2, y: pad.t + ih - (Math.max(...series.map((s) => s.values[i])) / max) * ih, title: lab, rows: series.map((s) => ({ name: series.length > 1 ? s.name : undefined, value: fmt(s.values[i]), color: s.color })) }); };
            return (
              <g key={lab + i} onMouseEnter={show} onFocus={show} tabIndex={0} onClick={() => hrefs?.[i] && router.push(hrefs[i]!)} style={{ cursor: hrefs?.[i] ? "pointer" : "default", outline: "none" }}>
                <rect x={pad.l + i * band} y={pad.t} width={band} height={ih} fill={hi === i ? "var(--accent-soft)" : "transparent"} opacity={0.6} />
                {series.map((s, k) => { const v = s.values[i]; const h = (v / max) * ih; return v > 0 ? <path key={k} d={roundTop(x0 + k * (bw + 2), pad.t + ih - h, bw, h)} fill={s.color} opacity={hi === -1 || hi === i ? 1 : 0.55} /> : null; })}
                {i % every === 0 && <text x={pad.l + i * band + band / 2} y={height - 8} textAnchor="middle" fontSize="11" fill={AXIS}>{lab}</text>}
              </g>
            );
          })}
          <line x1={pad.l} x2={w - pad.r} y1={pad.t + ih} y2={pad.t + ih} stroke="var(--baseline)" />
        </svg>
      )}
      <Tooltip tip={tip} />
    </div>
  );
}

// ---------- lines with crosshair
export function LineChart({ labels, series, height = 240 }: { labels: string[]; series: { name: string; color: string; values: number[] }[]; height?: number }) {
  const [ref, w] = useWidth<HTMLDivElement>(); const [i, setI] = useState<number | null>(null);
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const pad = { l: 14 + fmt(max).length * 7, r: 92, t: 12, b: 26 };
  const iw = Math.max(0, w - pad.l - pad.r), ih = height - pad.t - pad.b;
  const X = (k: number) => pad.l + (labels.length > 1 ? (k / (labels.length - 1)) * iw : iw / 2), Y = (v: number) => pad.t + ih - (v / max) * ih;
  const every = Math.ceil(labels.length / Math.max(1, Math.floor(iw / 48)));
  const ends = series.map((s) => ({ s, y: Y(s.values[s.values.length - 1] ?? 0) })).sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 14) ends[k].y = ends[k - 1].y + 14;
  const move = (e: React.PointerEvent) => { const r = (e.currentTarget as SVGElement).getBoundingClientRect(); const x = e.clientX - r.left; const k = Math.round(((x - pad.l) / iw) * (labels.length - 1)); setI(Math.max(0, Math.min(labels.length - 1, k))); };
  return (
    <div ref={ref} className="relative">
      {w > 0 && (
        <svg width={w} height={height} onPointerMove={move} onPointerLeave={() => setI(null)} role="img" aria-label="Line chart">
          {[0, 0.25, 0.5, 0.75, 1].map((f) => { const y = pad.t + ih - f * ih; return <g key={f}><line x1={pad.l} x2={pad.l + iw} y1={y} y2={y} stroke={GRID} /><text x={pad.l - 6} y={y + 4} textAnchor="end" fontSize="11" fill={AXIS}>{fmt(Math.round(max * f))}</text></g>; })}
          {series[0] && <path d={`M${X(0)},${Y(0)} ` + series[0].values.map((v, k) => `L${X(k)},${Y(v)}`).join(" ") + ` L${X(labels.length - 1)},${Y(0)} Z`} fill={series[0].color} opacity=".08" />}
          {series.map((s) => <path key={s.name} d={s.values.map((v, k) => `${k ? "L" : "M"}${X(k)},${Y(v)}`).join(" ")} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />)}
          {ends.map(({ s, y }) => <text key={s.name} x={pad.l + iw + 8} y={y + 4} fontSize="12" fill="var(--ink)" fontWeight="600">{s.name}</text>)}
          {labels.map((l, k) => k % every === 0 && <text key={l + k} x={X(k)} y={height - 8} textAnchor="middle" fontSize="11" fill={AXIS}>{l}</text>)}
          {i !== null && <g><line x1={X(i)} x2={X(i)} y1={pad.t} y2={pad.t + ih} stroke="var(--axis)" strokeDasharray="3 3" />{series.map((s) => <circle key={s.name} cx={X(i)} cy={Y(s.values[i])} r="4.5" fill={s.color} stroke="var(--card)" strokeWidth="2" />)}</g>}
          <rect x={pad.l} y={pad.t} width={iw} height={ih} fill="transparent" />
        </svg>
      )}
      {i !== null && <Tooltip tip={{ x: X(i), y: Math.min(...series.map((s) => Y(s.values[i]))), title: labels[i], rows: series.map((s) => ({ name: s.name, value: fmt(s.values[i]), color: s.color })) }} />}
    </div>
  );
}

// ---------- horizontal bars, each row clickable
export function BarList({ rows, color = SERIES[0], unit = "", max: maxIn }: { rows: { label: string; value: number; href?: string; sub?: string; color?: string }[]; color?: string; unit?: string; max?: number }) {
  const [tip, setTip] = useState<{ i: number } | null>(null);
  const max = maxIn ?? Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-1.5">
      {rows.map((r, i) => {
        const inner = (
          <>
            <span className="w-36 sm:w-44 shrink-0 truncate text-sm text-ink" title={r.label}>{r.label}</span>
            <span className="flex-1 h-6 flex items-center">
              <span className="h-4 rounded-r-[4px] transition-opacity" style={{ width: `${Math.max(0.8, (r.value / max) * 100)}%`, background: r.color ?? color, opacity: tip && tip.i !== i ? 0.55 : 1 }} />
            </span>
            <span className="w-14 text-right text-sm font-semibold tabular-nums text-ink">{fmt(r.value)}{unit}</span>
          </>
        );
        const cls = "flex items-center gap-3 rounded-md px-1.5 py-0.5 -mx-1.5 no-underline transition-colors hover:bg-bg focus:bg-bg outline-none";
        return (
          <li key={r.label} onMouseEnter={() => setTip({ i })} onMouseLeave={() => setTip(null)} title={r.sub ? `${r.label}: ${r.sub}` : undefined}>
            {r.href ? <Link href={r.href} className={cls}>{inner}</Link> : <div className={cls}>{inner}</div>}
          </li>
        );
      })}
    </ul>
  );
}

// ---------- donut with hover + legend (identity never by colour alone)
export function Donut({ segments, centerLabel, size = 190 }: { segments: { label: string; value: number; color: string; href?: string }[]; centerLabel: string; size?: number }) {
  const [hi, setHi] = useState(-1); const router = useRouter();
  const total = segments.reduce((a, s) => a + s.value, 0) || 1;
  const r = size / 2 - 6, R = r, rIn = r * 0.64, cx = size / 2, cy = size / 2;
  let a0 = -Math.PI / 2;
  const arcs = segments.map((s) => {
    const a1 = a0 + (s.value / total) * Math.PI * 2; const gap = s.value / total < 0.999 ? 0.012 : 0;
    const p = (a: number, rr: number) => `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const d = s.value ? `M${p(a0 + gap, R)} A${R},${R} 0 ${large} 1 ${p(a1 - gap, R)} L${p(a1 - gap, rIn)} A${rIn},${rIn} 0 ${large} 0 ${p(a0 + gap, rIn)} Z` : "";
    a0 = a1; return d;
  });
  const cur = hi >= 0 ? segments[hi] : null;
  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg width={size} height={size} role="img" aria-label={centerLabel} onMouseLeave={() => setHi(-1)}>
        {arcs.map((d, i) => d && <path key={i} d={d} fill={segments[i].color} opacity={hi === -1 || hi === i ? 1 : 0.4} onMouseEnter={() => setHi(i)} onClick={() => segments[i].href && router.push(segments[i].href!)} style={{ cursor: segments[i].href ? "pointer" : "default", transition: "opacity .15s" }} />)}
        <text x={cx} y={cy - 2} textAnchor="middle" fontSize="28" fontWeight="700" fill="var(--ink)">{fmt(cur ? cur.value : total === 1 && !segments.some((s) => s.value) ? 0 : segments.reduce((a, s) => a + s.value, 0))}</text>
        <text x={cx} y={cy + 18} textAnchor="middle" fontSize="12" fill={AXIS}>{cur ? cur.label : centerLabel}</text>
      </svg>
      <ul className="space-y-1.5 text-sm flex-1 min-w-40">
        {segments.map((s, i) => (
          <li key={s.label} onMouseEnter={() => setHi(i)} onMouseLeave={() => setHi(-1)}>
            {(() => { const inner = <><span className="w-3 h-3 rounded-sm shrink-0" style={{ background: s.color }} /><span className="flex-1">{s.label}</span><b className="tabular-nums">{fmt(s.value)}</b><span className="w-10 text-right text-muted tabular-nums">{Math.round((s.value / total) * 100)}%</span></>; const c = `flex items-center gap-2 rounded px-1.5 py-1 no-underline text-ink ${hi === i ? "bg-bg" : ""}`; return s.href ? <Link href={s.href} className={c}>{inner}</Link> : <div className={c}>{inner}</div>; })()}
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- tiny trend line for stat tiles
export function Sparkline({ values, color = SERIES[0], width = 110, height = 34 }: { values: number[]; color?: string; width?: number; height?: number }) {
  const [i, setI] = useState<number | null>(null);
  if (!values.length) return null;
  const max = Math.max(1, ...values), X = (k: number) => 2 + (k / Math.max(1, values.length - 1)) * (width - 4), Y = (v: number) => height - 3 - (v / max) * (height - 8);
  return (
    <svg width={width} height={height} onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setI(Math.max(0, Math.min(values.length - 1, Math.round(((e.clientX - r.left - 2) / (width - 4)) * (values.length - 1))))); }} onPointerLeave={() => setI(null)} aria-hidden>
      <path d={`M${X(0)},${height} ` + values.map((v, k) => `L${X(k)},${Y(v)}`).join(" ") + ` L${X(values.length - 1)},${height}Z`} fill={color} opacity=".1" />
      <path d={values.map((v, k) => `${k ? "L" : "M"}${X(k)},${Y(v)}`).join(" ")} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={X(i ?? values.length - 1)} cy={Y(values[i ?? values.length - 1])} r="3" fill={color} />
      {i !== null && <text x={Math.min(width - 2, Math.max(10, X(i)))} y="9" textAnchor="middle" fontSize="10" fill="var(--ink)" fontWeight="700">{values[i]}</text>}
    </svg>
  );
}

// ---------- KPI tile
export function StatTile({ label, value, sub, trend, color = SERIES[0], href, tone }: { label: string; value: string | number; sub?: string; trend?: number[]; color?: string; href?: string; tone?: "good" | "bad" | "warn" }) {
  const body = (
    <div className="flex items-end justify-between gap-2">
      <div className="min-w-0">
        <p className="text-sm text-muted truncate">{label}</p>
        <p className={`text-3xl font-bold tabular-nums leading-tight ${tone === "bad" ? "text-red" : tone === "good" ? "text-ok" : "text-ink"}`}>{typeof value === "number" ? fmt(value) : value}</p>
        {sub && <p className="text-xs text-muted mt-0.5 truncate">{sub}</p>}
      </div>
      {trend && <Sparkline values={trend} color={color} />}
    </div>
  );
  const cls = "block bg-card rounded-2xl border border-line p-4 no-underline shadow-[0_1px_2px_rgba(15,27,51,.04)] transition hover:border-accent hover:shadow-md";
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}
