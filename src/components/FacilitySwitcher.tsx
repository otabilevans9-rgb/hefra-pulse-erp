"use client";
import { switchFacility } from "@/app/portal/actions";
export default function FacilitySwitcher({ items, current }: { items: { id: number; name: string; code: string | null }[]; current?: number }) {
  if (items.length < 2) return null;
  return (
    <form action={switchFacility} className="mt-3">
      <label className="block text-[11px] font-semibold uppercase tracking-wider text-white/50 mb-1">Facility</label>
      <select name="f" defaultValue={current} onChange={(e) => e.currentTarget.form?.requestSubmit()} className="w-full rounded-lg bg-white/10 text-white border border-white/15 px-2.5 py-2 text-sm">
        {items.map((i) => <option key={i.id} value={i.id} className="text-ink">{i.name}</option>)}
      </select>
    </form>
  );
}
