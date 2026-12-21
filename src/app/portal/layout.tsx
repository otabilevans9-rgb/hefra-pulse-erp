import { and, eq, sql } from "drizzle-orm";
import { db, notifications } from "@/db";
import { portalContext } from "@/lib/portal";
import AppShell from "@/components/AppShell";
import SiteBanner from "@/components/SiteBanner";
import FacilitySwitcher from "@/components/FacilitySwitcher";
import SiteFooter from "@/components/SiteFooter";
export const dynamic = "force-dynamic";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const { u, mine, f } = await portalContext();
  const [{ n }] = f ? await db.select({ n: sql<number>`count(*)::int` }).from(notifications).where(and(eq(notifications.facilityId, f.id), eq(notifications.read, false))) : [{ n: 0 }];
  const items = [
    { href: "/portal", label: "Overview", icon: "home", group: "My facility" },
    { href: "/portal/payments", label: "Payments", icon: "card", group: "My facility" },
    { href: "/portal/application", label: "Application form", icon: "list", group: "My facility" },
    { href: "/portal/documents", label: "Documents", icon: "folder", group: "My facility" },
    { href: "/portal/inspection", label: "Inspection", icon: "clip", group: "My facility" },
    { href: "/portal/licence", label: "Licence", icon: "award", group: "My facility" },
    { href: "/portal/notifications", label: "Notifications", icon: "bell", group: "My facility", n },
    { href: "/portal/changes", label: "Upgrade & practitioner", icon: "undo", group: "Account" },
    { href: "/portal/details", label: "Facility details", icon: "building", group: "Account" },
    { href: "/register", label: "Add a branch or facility", icon: "plus", group: "Account" },
    { href: "/verify", label: "Licence status search", icon: "search", group: "Account" },
  ];
  return (
    <AppShell user={u} roleLabel={`Facility Manager · ${u.username}`} items={items} unread={n} notifyHref="/portal/notifications" exact={["/portal"]}
      sidebarTop={<FacilitySwitcher items={mine.map((m) => ({ id: m.id, name: m.name, code: m.facilityCode }))} current={f?.id} />}>
      <SiteBanner area="portal" className="-mx-4 lg:-mx-8 -mt-6 mb-5" />
      {children}
      <div className="-mx-4 lg:-mx-8 -mb-6 mt-10"><SiteFooter /></div>
    </AppShell>
  );
}
