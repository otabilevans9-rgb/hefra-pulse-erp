"use client";
export default function SelectAll() {
  return <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="w-5 h-5" onChange={(e) => e.currentTarget.closest("form")?.querySelectorAll<HTMLInputElement>('input[name="ids"]').forEach((c) => (c.checked = e.currentTarget.checked))} />Select all</label>;
}
