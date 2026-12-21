import Link from "next/link";
import { and, desc, sql } from "drizzle-orm";
import { db, events, facilities } from "@/db";
import { requireStaff } from "@/lib/auth";
import { scopeWhere } from "@/lib/access";
import { PageHead, Empty } from "@/components/ui";
import { fmtDateTime } from "@/lib/util";

export default async function Activity({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const u = await requireStaff();
  const { q = "", page = "1" } = await searchParams;
  const p = Math.max(1, Number(page) || 1), size = 60;
  const rows = await db.select({ e: events }).from(events).innerJoin(facilities, sql`${events.facilityId} = ${facilities.id}`)
    .where(and(await scopeWhere(u), q ? sql`(${events.action} ilike ${"%" + q + "%"} or ${events.facilityName} ilike ${"%" + q + "%"} or ${events.actorName} ilike ${"%" + q + "%"})` : undefined))
    .orderBy(desc(events.id)).limit(size + 1).offset((p - 1) * size);
  const day = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  let last = "";
  return (
    <>
      <PageHead title="Activity" sub="Everything that happened to the facilities you can see, newest first." />
      <form className="flex flex-wrap gap-2 mb-4"><input name="q" defaultValue={q} placeholder="Filter by action, facility or person" className="input max-w-md" /><button className="btn btn-primary">Filter</button></form>
      {rows.length ? (
        <div className="bg-card rounded-2xl border border-line p-5">
          <ol className="relative border-l-2 border-line ml-2">
            {rows.slice(0, size).map(({ e }) => {
              const d = day(e.createdAt); const head = d !== last; last = d;
              return (
                <li key={e.id} className="pl-5 pb-4 relative">
                  {head && <p className="-ml-5 mb-2 pl-5 text-xs font-bold uppercase tracking-wide text-muted">{d}</p>}
                  <span className="absolute -left-[7px] top-[calc(100%-100%+6px)] w-3 h-3 rounded-full bg-accent ring-4 ring-white" style={{ top: head ? 30 : 6 }} />
                  <p><b>{e.action}</b> · <Link href={`/staff/facility/${e.facilityId}`}>{e.facilityName}</Link></p>
                  {e.note && <p className="text-sm text-muted">{e.note}</p>}
                  <p className="text-xs text-muted">{fmtDateTime(e.createdAt).split(", ")[1]} · {e.actorName} · {e.role}</p>
                </li>
              );
            })}
          </ol>
          <div className="flex gap-2">{p > 1 && <Link className="btn btn-sm" href={`?q=${encodeURIComponent(q)}&page=${p - 1}`}>Newer</Link>}{rows.length > size && <Link className="btn btn-sm" href={`?q=${encodeURIComponent(q)}&page=${p + 1}`}>Older</Link>}</div>
        </div>
      ) : <Empty>No activity found.</Empty>}
    </>
  );
}
