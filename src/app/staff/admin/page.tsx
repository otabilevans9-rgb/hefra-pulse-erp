import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { requireStaff } from "@/lib/auth";
import { RIGHTS, can, type Right } from "@/lib/rights";
import { roleName } from "@/lib/roles";
import { PageHead } from "@/components/ui";
import Icon from "@/components/Icon";
import { redirect } from "next/navigation";

export const metadata = { title: "Admin centre" };

export default async function Admin() {
  const me = await requireStaff();
  if (me.role !== "IT_SUPERADMIN" && me.role !== "IT_ADMIN") redirect("/staff?denied=1");
  const [c] = (await db.execute(sql`select
    (select count(*) from users where role <> 'FACILITY_MANAGER')::int staff,
    (select count(*) from users where not active)::int disabled,
    (select count(*) from users where role = 'FACILITY_MANAGER')::int managers,
    (select count(*) from facility_types where active)::int types,
    (select count(*) from document_types where active)::int docs,
    (select count(*) from document_types where active and required)::int req,
    (select count(*) from fees)::int fees,
    (select count(*) from events where created_at > now() - interval '24 hours')::int events`)) as unknown as Record<string, number>[];
  const tiles: { href: string; icon: string; title: string; sub: string; right: Right }[] = [
    { href: "/staff/users", icon: "users", title: "User accounts", sub: `${c.staff} staff · ${c.managers} facility managers · ${c.disabled} disabled`, right: "users.staff" },
    { href: "/staff/admin/types", icon: "layers", title: "Facility types", sub: `${c.types} active types, with level of care and fee line`, right: "types.view" },
    { href: "/staff/admin/documents", icon: "doc", title: "Required documents", sub: `${c.docs} documents · ${c.req} required · issue and expiry date rules`, right: "docs.view" },
    { href: "/staff/admin/services", icon: "layers", title: "Service scopes", sub: "Mandatory and allowed services for each facility type", right: "types.view" },
    { href: "/staff/admin/registry", icon: "award", title: "Gazette register", sub: "Council gazettes for PIN look-up", right: "registry.view" },
    { href: "/staff/admin/form-lists", icon: "list", title: "Form lists", sub: "Ownership types, equipment, staff types", right: "docs.view" },
    { href: "/staff/fees", icon: "tag", title: "Fees & charges", sub: `${c.fees} fee lines`, right: "fees.view" },
    { href: "/staff/admin/explorer", icon: "db", title: "Data explorer", sub: "Pick a dataset, filter, group, count and export", right: "explorer" },
    { href: "/staff/admin/sql", icon: "code", title: "SQL console", sub: "Read-only queries with an 8-second limit", right: "sql" },
    { href: "/staff/admin/announce", icon: "megaphone", title: "Announcements", sub: "Site banner and notices to staff or facilities", right: "announce" },
    { href: "/staff/teams", icon: "team", title: "Inspection teams", sub: "Team leads and assessors", right: "teams.manage" },
    { href: "/staff/audit", icon: "list", title: "Audit trail", sub: `${c.events} actions in the last 24 hours`, right: "audit" },
    { href: "/staff/settings", icon: "gear", title: "System settings", sub: "Reminders, seasonal themes, holidays, contacts", right: "settings.view" },
  ];
  const mine = tiles.filter((t) => can(me.role, t.right));
  return (
    <>
      <PageHead title="Admin centre" sub={me.role === "IT_SUPERADMIN" ? "You hold every right in HeFRA Pulse ERP, including acting at any workflow stage. Every action is recorded in the audit trail." : "You hold every right except changing fees, facility types and document requirements, and managing Superadmin accounts. Every action is recorded in the audit trail."} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 mb-6">
        {mine.map((t) => (
          <Link key={t.href} href={t.href} className="card !no-underline hover:border-accent transition-colors flex gap-3 items-start text-ink">
            <span className="grid place-items-center w-10 h-10 rounded-xl bg-brand-soft text-brand-dark shrink-0"><Icon name={t.icon} /></span>
            <span><b className="block">{t.title}</b><span className="text-sm text-muted">{t.sub}</span></span>
          </Link>
        ))}
      </div>
      <section className="card">
        <h2 className="text-lg mb-1">Rights by IT role</h2>
        <p className="text-sm text-muted mb-3">You are signed in as {roleName(me.role)}.</p>
        <div className="scroll"><table className="tbl">
          <thead><tr><th>Right</th><th>IT Superadmin</th><th>IT Admin</th></tr></thead>
          <tbody>{(Object.keys(RIGHTS) as Right[]).map((r) => (
            <tr key={r}><td>{RIGHTS[r].label}</td><td><span className="badge badge-ok">Yes</span></td><td>{can("IT_ADMIN", r) ? <span className="badge badge-ok">Yes</span> : <span className="badge">Superadmin only</span>}</td></tr>
          ))}
          </tbody>
        </table></div>
      </section>
    </>
  );
}
