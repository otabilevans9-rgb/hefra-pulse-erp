import { asc, sql, and, eq } from "drizzle-orm";
import { db, users } from "@/db";
import { requireStaff } from "@/lib/auth";
import { ROLES, STAFF_ROLES, roleName, REGION_SCOPED, type Role } from "@/lib/roles";
import { REGIONS } from "@/lib/ref";
import { PageHead } from "@/components/ui";
import ActForm from "@/components/ActForm";
import { createUser, userAction } from "./actions";

export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string; role?: string }> }) {
  const me = await requireStaff(["IT_ADMIN", "IT_SUPERADMIN"]);
  const { q = "", role = "" } = await searchParams;
  const rows = await db.select().from(users).where(and(q ? sql`(${users.name} ilike ${"%" + q + "%"} or ${users.username} ilike ${"%" + q + "%"})` : undefined, role ? eq(users.role, role) : undefined)).orderBy(asc(users.role), asc(users.name)).limit(300);
  const sup = me.role === "IT_SUPERADMIN";
  const roles = STAFF_ROLES.filter((r) => sup || r !== "IT_SUPERADMIN");
  return (
    <>
      <PageHead title="User accounts" sub={sup ? "Create, edit, disable and reset every account, including IT accounts." : "Create, edit, disable and reset staff, IT Admin and facility accounts. Superadmin accounts are managed by the IT Superadmin."} />
      <section className="card mb-5">
        <h2 className="text-lg mb-3">Create a staff account</h2>
        <ActForm action={createUser} submit="Create account" resetOnOk>
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="label">Full name<input name="name" className="input" required /></label>
            <label className="label">Username<input name="username" className="input" required placeholder="e.g. k.mensah" /></label>
            <label className="label">Role<select name="role" className="input">{roles.map((r) => <option key={r} value={r}>{ROLES[r]}</option>)}</select></label>
            <label className="label">Region (regional roles)<select name="region" className="input"><option value="">–</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></label>
            <label className="label">Email<input name="email" type="email" className="input" /></label>
            <label className="label">Phone<input name="phone" className="input" /></label>
          </div>
        </ActForm>
      </section>
      <form className="flex flex-wrap gap-2 items-end mb-3">
        <label className="label">Search<input name="q" defaultValue={q} className="input" /></label>
        <label className="label">Role<select name="role" defaultValue={role} className="input"><option value="">All</option>{Object.entries(ROLES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <button className="btn">Filter</button>
      </form>
      <div className="grid gap-2">
        {rows.map((u) => (
          (!sup && u.role === "IT_SUPERADMIN") ? <div key={u.id} className="card !py-3 flex flex-wrap gap-x-4 items-center opacity-80"><b>{u.name}</b><code className="text-sm">{u.username}</code><span className="text-sm">{roleName(u.role)}</span>{!u.active && <span className="badge badge-bad">Disabled</span>}<span className="badge ml-auto">Managed by IT Superadmin</span></div> :
          <details key={u.id} className="card !py-3">
            <summary className="cursor-pointer flex flex-wrap gap-x-4 gap-y-1 items-center">
              <b>{u.name}</b><code className="text-sm">{u.username}</code><span className="text-sm">{roleName(u.role)}{u.region ? ` · ${u.region}` : ""}</span>
              {!u.active && <span className="badge badge-bad">Disabled</span>}{u.mustChangePassword && <span className="badge badge-warn">Must change password</span>}{!u.emailVerified && <span className="badge badge-warn">Email not confirmed</span>}
            </summary>
            <div className="grid lg:grid-cols-[2fr_1fr] gap-4 mt-3">
              <ActForm action={userAction} submit="Save changes" primary={false}>
                <input type="hidden" name="id" value={u.id} /><input type="hidden" name="op" value="update" />
                <div className="grid sm:grid-cols-3 gap-3">
                  {u.role === "FACILITY_MANAGER" ? <label className="label">Username<input name="username" defaultValue={u.username} className="input" /></label> : <>
                    <label className="label">Role<select name="role" defaultValue={u.role} className="input">{roles.map((r) => <option key={r} value={r}>{ROLES[r]}</option>)}</select></label>
                    <label className="label">Region<select name="region" defaultValue={u.region ?? ""} className="input"><option value="">–</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></label></>}
                  <label className="label">Email<input name="email" defaultValue={u.email ?? ""} className="input" /></label>
                </div>
              </ActForm>
              <div className="grid gap-2 content-start">
                <ActForm action={userAction} submit="Reset password" primary={false} confirm={`Reset password for ${u.username}?`}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="op" value="reset" /></ActForm>
                <ActForm action={userAction} submit={u.active ? "Disable account" : "Enable account"} danger={u.active} primary={false}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="op" value="toggle" /></ActForm>
              </div>
            </div>
          </details>
        ))}
      </div>
      <p className="text-sm text-muted mt-3">{REGION_SCOPED.map((r: Role) => ROLES[r]).join(", ")} see only the region set here.</p>
    </>
  );
}
