"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
export default function NavLinks({ items }: { items: { href: string; label: string; n?: number }[] }) {
  const p = usePathname();
  return (
    <nav className="flex lg:flex-col gap-1 overflow-x-auto">
      {items.map((i) => {
        const on = i.href === "/staff" ? p === "/staff" : p.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} className={`shrink-0 flex justify-between items-center gap-3 px-3 py-2 rounded-md no-underline font-medium ${on ? "bg-brand text-white" : "text-ink hover:bg-brand-soft"}`}>
            <span>{i.label}</span>{i.n ? <span className={`badge ${on ? "badge-accent" : ""}`}>{i.n}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
