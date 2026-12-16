import { and, eq, sql } from "drizzle-orm";
import { requireStaff } from "@/lib/auth";
import { navFor, roleName, REGION_SCOPED, type Role } from "@/lib/roles";
import { queueCounts } from "@/lib/queues";
import { db, notifications } from "@/db";
import TopBar from "@/components/TopBar";
import NavLinks from "@/components/NavLinks";
export const dynamic = "force-dynamic";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const u = await requireStaff();
  const counts = await queueCounts(u);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(notifications).where(and(eq(notifications.userId, u.id), eq(notifications.read, false)));
  const items = navFor(u.role as Role).map((i) => ({ ...i, n: i.href === "/staff" ? n : counts.find((c) => i.href === `/staff/queue/${c.key}`)?.n }));
  return (
    <>
      <TopBar name={u.name} role={roleName(u.role) + (REGION_SCOPED.includes(u.role as Role) ? ` · ${u.region}` : "")} />
      <div className="max-w-7xl mx-auto px-4 py-5 lg:grid lg:grid-cols-[230px_1fr] gap-6">
        <aside className="no-print mb-4 lg:mb-0"><div className="lg:sticky lg:top-4"><NavLinks items={items} /></div></aside>
        <main className="min-w-0">{children}</main>
      </div>
    </>
  );
}
