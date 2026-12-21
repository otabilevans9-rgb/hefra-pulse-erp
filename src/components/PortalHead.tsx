import type { Facility } from "@/db";
import { StatusBadge } from "./ui";
export default function PortalHead({ f, title, sub, licType }: { f: Facility; title: string; sub?: string; licType?: string | null }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
      <div>
        <p className="text-sm font-semibold text-accent">{f.name} · {f.facilityCode}</p>
        <h1 className="text-3xl">{title}</h1>
        {sub && <p className="text-muted mt-1">{sub}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{f.express && <span className="badge badge-accent">Express inspection</span>}{f.renewal && <span className="badge badge-warn">{f.renewal}</span>}<StatusBadge status={f.status} licType={licType} /></div>
    </div>
  );
}
