"use client";
import { useEffect, useState } from "react";
type T = "light" | "dark" | "auto";
const I: Record<T, string> = {
  light: "M12 4V2M12 22v-2M4.9 4.9 3.5 3.5M20.5 20.5l-1.4-1.4M4 12H2M22 12h-2M4.9 19.1l-1.4 1.4M20.5 3.5l-1.4 1.4M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10",
  dark: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z",
  auto: "M3 4h18v12H3zM8 20h8M12 16v4",
};
const L: Record<T, string> = { light: "Light", dark: "Dark", auto: "Auto (device)" };
// Light / Dark / Auto switch. Saved in a cookie so the server renders the right theme on the next visit.
export default function ThemeToggle({ initial, compact }: { initial: T; compact?: boolean }) {
  const [t, setT] = useState<T>(initial);
  useEffect(() => setT((document.documentElement.dataset.theme as T) || initial), [initial]);
  const set = (v: T) => { setT(v); document.documentElement.dataset.theme = v; document.cookie = `pulse_theme=${v}; path=/; max-age=31536000; samesite=lax`; };
  return (
    <div className="inline-flex rounded-lg border border-line bg-card p-0.5" role="group" aria-label="Colour theme">
      {(["light", "dark", "auto"] as T[]).map((v) => (
        <button key={v} type="button" onClick={() => set(v)} title={L[v]} aria-pressed={t === v} className={`grid place-items-center ${compact ? "w-8 h-8" : "w-9 h-9"} rounded-md ${t === v ? "bg-brand text-white" : "text-muted hover:text-ink"}`}>
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={I[v]} /></svg>
          <span className="sr-only">{L[v]}</span>
        </button>
      ))}
    </div>
  );
}
