import { desc, eq } from "drizzle-orm";
import { db, notifications } from "@/db";
import { portalContext } from "@/lib/portal";
import PortalHead from "@/components/PortalHead";
import Icon from "@/components/Icon";
import { Empty } from "@/components/ui";
import { fmtDateTime } from "@/lib/util";
import { markRead } from "../actions";

export default async function Notes() {
  const { f } = await portalContext();
  if (!f) return <Empty>No facility yet.</Empty>;
  const rows = await db.select().from(notifications).where(eq(notifications.facilityId, f.id)).orderBy(desc(notifications.id)).limit(200);
  const unread = rows.filter((r) => !r.read).length;
  return (
    <>
      <PortalHead f={f} title="Notifications" sub={unread ? `${unread} unread` : "You're all caught up"} />
      {unread > 0 && <form action={markRead} className="mb-4"><input type="hidden" name="facilityId" value={f.id} /><button className="btn">Mark all as read</button></form>}
      {rows.length ? (
        <ul className="bg-card rounded-2xl border border-line divide-y divide-line">
          {rows.map((n) => (
            <li key={n.id} className={`flex gap-4 items-start p-4 ${n.read ? "" : "bg-accent-soft/60"}`}>
              <span className={`mt-0.5 grid place-items-center w-9 h-9 rounded-full ${n.read ? "bg-bg text-muted" : "bg-brand text-white"}`}><Icon name="bell" size={17} /></span>
              <div><p className={n.read ? "" : "font-semibold"}>{n.message}</p><p className="text-xs text-muted mt-0.5">{fmtDateTime(n.createdAt)}</p></div>
            </li>
          ))}
        </ul>
      ) : <Empty>No notifications yet.</Empty>}
    </>
  );
}
