import { and, eq, sql } from "drizzle-orm";
import { requireStaff } from "@/lib/auth";
import { navFor, roleName, REGION_SCOPED, type Role } from "@/lib/roles";
import { queueCounts } from "@/lib/queues";
import { db, notifications, facilityChanges } from "@/db";
import { inArray } from "drizzle-orm";
import AppShell from "@/components/AppShell";
import SiteBanner from "@/components/SiteBanner";
export const dynamic = "force-dynamic";

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const u = await requireStaff();
  const counts = await queueCounts(u);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(notifications).where(and(eq(notifications.userId, u.id), eq(notifications.read, false)));
  const openSt = u.role === "REGISTRATION_OFFICER" ? ["pending"] : u.role === "REGISTRATION_HEAD" ? ["validated"] : [];
  const [{ ch }] = openSt.length ? await db.select({ ch: sql<number>`count(*)::int` }).from(facilityChanges).where(inArray(facilityChanges.status, openSt)) : [{ ch: 0 }];
  const items = navFor(u.role as Role).map((i) => ({ ...i, n: i.href === "/staff/notifications" ? n : i.href === "/staff/changes" ? ch : counts.find((c) => i.href === `/staff/queue/${c.key}`)?.n }));
  return (
    <AppShell user={u} roleLabel={roleName(u.role) + (REGION_SCOPED.includes(u.role as Role) ? ` · ${u.region}` : "")} items={items} unread={n} notifyHref="/staff/notifications" searchAction="/staff/tracker" searchPlaceholder="Search facilities by name, ID, TIN or username…" exact={["/staff"]}>
      <SiteBanner area="staff" className="-mx-4 lg:-mx-8 -mt-6 mb-5" />
      {children}
    </AppShell>
  );
}
