"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import Icon from "./Icon";
export type SideItem = { href: string; label: string; icon: string; group: string; n?: number };

export default function SideNav({ items, exact = [] }: { items: SideItem[]; exact?: string[] }) {
  const p = usePathname();
  useEffect(() => { const t = document.getElementById("navt") as HTMLInputElement | null; if (t) t.checked = false; window.scrollTo(0, 0); }, [p]);
  const groups = [...new Set(items.map((i) => i.group))];
  return (
    <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main">
      {groups.map((g) => (
        <div key={g}>
          <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/45">{g}</p>
          <ul className="space-y-0.5">
            {items.filter((i) => i.group === g).map((i) => {
              const on = exact.includes(i.href) ? p === i.href : p === i.href || p.startsWith(i.href + "/");
              return (
                <li key={i.href}>
                  <Link href={i.href} aria-current={on ? "page" : undefined} className={`group flex items-center gap-3 rounded-lg px-3 py-2 text-[15px] no-underline transition-colors ${on ? "bg-card text-brand font-semibold shadow-sm" : "text-white/80 hover:bg-white/10 hover:text-white"}`}>
                    <Icon name={i.icon} size={19} className={on ? "text-accent" : "text-white/60 group-hover:text-white"} />
                    <span className="flex-1 truncate">{i.label}</span>
                    {!!i.n && <span className={`min-w-6 text-center rounded-full px-1.5 text-xs font-bold ${on ? "bg-red text-white" : "bg-accent text-brand-dark"}`}>{i.n}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
