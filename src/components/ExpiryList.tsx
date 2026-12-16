import Link from "next/link";
import Icon from "./Icon";
import { fmtDate } from "@/lib/util";
import type { ExpiryItem } from "@/lib/expiry";

// List of licences and documents that expire soon (or already have), with name, date and countdown
export default function ExpiryList({ items, hrefFor, showFacility, empty }: { items: ExpiryItem[]; hrefFor: (i: ExpiryItem) => string; showFacility?: boolean; empty?: string }) {
  if (!items.length) return <p className="text-muted">{empty ?? "Nothing expires in the next 90 days."}</p>;
  return (
    <ul className="divide-y divide-line">
      {items.map((e, k) => (
        <li key={k}>
          <Link href={hrefFor(e)} className="flex items-center gap-3 py-2.5 no-underline text-ink hover:bg-bg -mx-2 px-2 rounded-lg">
            <span className={`grid place-items-center w-12 h-12 shrink-0 rounded-xl text-center leading-none font-bold ${e.days < 0 ? "bg-red text-white" : e.days <= 30 ? "bg-red-soft text-red" : "bg-warn-soft text-warn"}`}>
              {e.days < 0 ? <span className="text-[11px] px-1">Expired</span> : <span>{e.days}<span className="block text-[10px] font-semibold">days</span></span>}
            </span>
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-1.5 font-semibold truncate"><Icon name={e.kind === "licence" ? "award" : "doc"} size={15} className="text-muted" />{e.name}</span>
              <span className="block text-xs text-muted">{showFacility ? `${e.facilityName} · ` : ""}{e.days < 0 ? "expired" : "expires"} {fmtDate(e.date)}</span>
            </span>
            <Icon name="arrow" size={16} className="text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
