import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, facilities, notifications, events } from "@/db";
import { requireStaff } from "@/lib/auth";
import { queueCounts } from "@/lib/queues";
import { scopeWhere } from "@/lib/access";
import { roleName } from "@/lib/roles";
import { STAGES, STATUS } from "@/lib/workflow";
import { PageHead } from "@/components/ui";
import { fmtDateTime } from "@/lib/util";
import { markAllRead } from "./actions";
import { getSeason } from "@/lib/season";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const u = await requireStaff();
  const sp = await searchParams;
  const season = await getSeason();
  const scope = await scopeWhere(u);
  const counts = await queueCounts(u);
  const byStatus = await db.select({ s: facilities.status, n: sql<number>`count(*)::int` }).from(facilities).where(scope).groupBy(facilities.status);
  const stage = STAGES.map((_, i) => byStatus.filter((r) => STATUS[r.s]?.stage === i).reduce((a, r) => a + r.n, 0));
  const max = Math.max(1, ...stage);
  const stuck = await db.select({ n: sql<number>`count(*)::int` }).from(facilities).where(and(scope, sql`${facilities.statusAt} < now() - interval '7 days'`, sql`${facilities.status} not in ('LICENSED','DENIED','CLOSED','SUSPENDED','EXPIRED')`));
  const notes = await db.select().from(notifications).where(eq(notifications.userId, u.id)).orderBy(desc(notifications.id)).limit(10);
  const recent = await db.select({ e: events }).from(events).leftJoin(facilities, eq(events.facilityId, facilities.id)).where(and(sql`${events.facilityId} is not null`, scope)).orderBy(desc(events.id)).limit(12);
  const total = byStatus.reduce((a, r) => a + r.n, 0);
  const lic = byStatus.find((r) => r.s === "LICENSED")?.n ?? 0;

  return (
    <>
      {sp.denied && <p className="note note-bad mb-4">That page is not available to your role.</p>}
      <PageHead title={`${season ? season.title + ", " : "Welcome, "}${u.name.split(" ")[0]}${season ? "!" : ""}`} sub={`${roleName(u.role)}${u.region ? " · " + u.region : ""}`} />
      {counts.length > 0 && (
        <section className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3 mb-6">
          {counts.map((c) => (
            <Link key={c.key} href={`/staff/queue/${c.key}`} className={`card no-underline text-ink hover:border-brand ${c.n ? "border-l-4 !border-l-accent" : ""}`}>
              <span className="block text-3xl font-bold text-brand">{c.n}</span><span className="font-semibold">{c.title}</span>
            </Link>
          ))}
        </section>
      )}
      <div className="grid xl:grid-cols-[1.3fr_1fr] gap-5">
        <section className="card">
          <div className="flex flex-wrap gap-6 mb-4">
            <div><span className="block text-3xl font-bold">{total}</span><span className="text-muted text-sm">Facilities{u.region ? ` in ${u.region}` : ""}</span></div>
            <div><span className="block text-3xl font-bold">{lic}</span><span className="text-muted text-sm">Licensed</span></div>
            <div><span className="block text-3xl font-bold text-red">{stuck[0].n}</span><span className="text-muted text-sm">Over 7 days in one stage</span></div>
          </div>
          <h2 className="text-lg mb-2">Where facilities are</h2>
          <div className="grid gap-1.5">
            {STAGES.map((s, i) => (
              <div key={s} className="grid grid-cols-[150px_1fr_40px] gap-2 items-center text-sm"><span>{s}</span><span className="h-4 bg-brand rounded-sm" style={{ width: `${(stage[i] / max) * 100}%`, minWidth: 2 }} /><span className="font-semibold">{stage[i]}</span></div>
            ))}
          </div>
        </section>
        <section className="card">
          <div className="flex justify-between items-center mb-2"><h2 className="text-lg">Notifications</h2>{notes.some((n) => !n.read) && <form action={markAllRead}><button className="btn btn-sm">Mark all read</button></form>}</div>
          {notes.length ? <ul className="grid gap-2">{notes.map((n) => <li key={n.id} className={n.read ? "" : "font-semibold"}>{n.link ? <Link href={n.link}>{n.message}</Link> : n.message}<div className="text-xs text-muted font-normal">{fmtDateTime(n.createdAt)}</div></li>)}</ul> : <p className="text-muted">Nothing new.</p>}
        </section>
      </div>
      <section className="card mt-5">
        <h2 className="text-lg mb-2">Recent activity</h2>
        <div className="scroll"><table className="tbl"><tbody>{recent.map(({ e }) => <tr key={e.id}><td className="whitespace-nowrap text-muted text-sm">{fmtDateTime(e.createdAt)}</td><td>{e.facilityId ? <Link href={`/staff/facility/${e.facilityId}`}>{e.facilityName}</Link> : "–"}</td><td>{e.action}</td><td className="text-sm text-muted">{e.actorName} · {e.role}</td></tr>)}</tbody></table></div>
      </section>
    </>
  );
}
