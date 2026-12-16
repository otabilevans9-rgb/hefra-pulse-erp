"use client";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
// One row of filters above the charts; every change re-renders the whole dashboard.
export default function AutoFilter({ regions, showRegion }: { regions: string[]; showRegion: boolean }) {
  const r = useRouter(), sp = useSearchParams(), path = usePathname();
  const set = (k: string, v: string) => { const p = new URLSearchParams(sp.toString()); if (v) p.set(k, v); else p.delete(k); r.push(`${path}?${p.toString()}`, { scroll: false }); };
  const months = sp.get("months") ?? "12";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="inline-flex rounded-lg border border-line bg-card p-0.5" role="group" aria-label="Period">
        {[["6", "6 months"], ["12", "12 months"], ["24", "24 months"], ["36", "3 years"]].map(([v, l]) => (
          <button key={v} type="button" onClick={() => set("months", v === "12" ? "" : v)} className={`px-3 py-1.5 text-sm rounded-md font-medium ${months === v ? "bg-brand text-white" : "text-ink hover:bg-bg"}`}>{l}</button>
        ))}
      </div>
      {showRegion && (
        <select value={sp.get("region") ?? ""} onChange={(e) => set("region", e.target.value)} className="h-9 rounded-lg border border-line bg-card px-3 text-sm font-medium">
          <option value="">All regions</option>{regions.map((x) => <option key={x}>{x}</option>)}
        </select>
      )}
    </div>
  );
}
