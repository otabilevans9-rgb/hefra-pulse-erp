import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, notifications } from "@/db";
import { requireStaff } from "@/lib/auth";
import { PageHead, Empty } from "@/components/ui";
import { fmtDateTime } from "@/lib/util";
import { markAllRead } from "../actions";
import Icon from "@/components/Icon";

export default async function Notifications() {
  const u = await requireStaff();
  const rows = await db.select().from(notifications).where(eq(notifications.userId, u.id)).orderBy(desc(notifications.id)).limit(200);
  const unread = rows.filter((r) => !r.read).length;
  return (
    <>
      <PageHead title="Notifications" sub={unread ? `${unread} unread` : "You're all caught up"}>{unread > 0 && <form action={markAllRead}><button className="btn">Mark all as read</button></form>}</PageHead>
      {rows.length ? (
        <ul className="bg-card rounded-2xl border border-line divide-y divide-line">
          {rows.map((n) => (
            <li key={n.id} className={`flex gap-4 items-start p-4 ${n.read ? "" : "bg-accent-soft/60"}`}>
              <span className={`mt-0.5 grid place-items-center w-9 h-9 rounded-full ${n.read ? "bg-bg text-muted" : "bg-brand text-white"}`}><Icon name="bell" size={17} /></span>
              <div className="flex-1 min-w-0">
                <p className={n.read ? "" : "font-semibold"}>{n.message}</p>
                <p className="text-xs text-muted mt-0.5">{fmtDateTime(n.createdAt)}</p>
              </div>
              {n.link && <Link href={n.link} className="btn btn-sm">Open</Link>}
            </li>
          ))}
        </ul>
      ) : <Empty>No notifications yet.</Empty>}
    </>
  );
}
