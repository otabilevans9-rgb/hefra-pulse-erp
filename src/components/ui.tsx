import Link from "next/link";
import { SantaHat } from "./Festive";
import { STATUS, STAGES, statusLabel } from "@/lib/workflow";

// Official HeFRA logo: /public/hefra-logo.png (full) and /public/hefra-mark.png (emblem only).
export function Brand({ sub = "Enterprise Resource Planning", hat = false }: { sub?: string; hat?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-3 no-underline text-brand">
      <span className="relative shrink-0 logo-plate"><img src="/hefra-logo.png" alt="HeFRA – Health Facilities Regulatory Agency" className="h-10 sm:h-12 w-auto" />{hat && <SantaHat />}</span>
      <span className="hidden sm:block leading-tight border-l-2 border-line pl-3">
        <span className="block font-bold text-lg tracking-tight">Pulse ERP</span>
        <span className="block text-xs text-muted">{sub}</span>
      </span>
    </Link>
  );
}

export function StatusBadge({ status, licType }: { status: string; licType?: string | null }) {
  const t = STATUS[status]?.tone;
  const label = status === "LICENSED" && licType ? `${licType} licence granted` : statusLabel(status);
  return <span className={`badge ${t === "ok" ? "badge-ok" : t === "bad" ? "badge-bad" : t === "warn" ? "badge-warn" : ""}`}>{label}</span>;
}

export function Stepper({ status }: { status: string }) {
  const cur = STATUS[status]?.stage ?? 0;
  return (
    <ol className="grid grid-cols-4 sm:grid-cols-8 gap-1 my-3 text-xs">
      {STAGES.map((s, i) => (
        <li key={s} className={`pt-1.5 border-t-[5px] ${i < cur ? "border-brand" : i === cur ? "border-accent font-bold" : "border-line text-muted"}`}>{s}</li>
      ))}
    </ol>
  );
}

export function DaysBadge({ since }: { since: Date }) {
  const d = Math.floor((Date.now() - since.getTime()) / 864e5);
  return <span className={`badge ${d > 7 ? "badge-bad" : d > 3 ? "badge-warn" : ""}`}>{d} d</span>;
}

export function PageHead({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-5 pb-4 border-b border-line">
      <div><h1 className="text-2xl sm:text-3xl">{title}</h1>{sub && <p className="text-muted mt-1">{sub}</p>}</div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg bg-card border border-dashed border-line p-6 text-center text-muted">{children}</div>;
}

export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return <label className="label">{label}{children}{hint && <span className="hint">{hint}</span>}{error && <span className="err">{error}</span>}</label>;
}
