import { eq } from "drizzle-orm";
import { db, teams, teamMembers, users } from "@/db";
import { requireStaff } from "@/lib/auth";
import { PageHead, Empty } from "@/components/ui";
import ActForm from "@/components/ActForm";
import { createTeam, teamMember } from "./actions";

export default async function Teams() {
  await requireStaff(["INSPECTION_HEAD", "IT_ADMIN", "IT_SUPERADMIN"]);
  const [all, members, assessors] = await Promise.all([
    db.select().from(teams).orderBy(teams.name),
    db.select({ teamId: teamMembers.teamId, userId: users.id, name: users.name, r: teamMembers.roleInTeam }).from(teamMembers).innerJoin(users, eq(users.id, teamMembers.userId)),
    db.select().from(users).where(eq(users.role, "ASSESSOR")).orderBy(users.name),
  ]);
  return (
    <>
      <PageHead title="Inspection teams" sub="Assessor accounts are created by IT under User accounts, then grouped into teams here. Head, Inspection assigns a team when endorsing a schedule." />
      <section className="card mb-5">
        <h2 className="text-lg mb-3">New team</h2>
        {assessors.length ? <ActForm action={createTeam} submit="Create team"><div className="grid sm:grid-cols-2 gap-3">
          <label className="label">Team name<input name="name" className="input" required placeholder="Team B – Northern sector" /></label>
          <label className="label">Team leader<select name="leader" className="input">{assessors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        </div></ActForm> : <p className="text-muted">Create Assessor accounts first.</p>}
      </section>
      {all.length ? all.map((t) => (
        <section key={t.id} className="card mb-3">
          <div className="flex flex-wrap justify-between gap-2 items-center"><h2 className="text-lg">{t.name} {!t.active && <span className="badge badge-bad">Inactive</span>}</h2>
            <ActForm action={teamMember} submit={t.active ? "Deactivate" : "Activate"} primary={false}><input type="hidden" name="teamId" value={t.id} /><input type="hidden" name="op" value="toggle" /></ActForm></div>
          <ul className="grid gap-2 my-3">{members.filter((m) => m.teamId === t.id).map((m) => (
            <li key={m.userId} className="flex flex-wrap items-center gap-3"><span><b>{m.name}</b> · {m.r}</span>
              {m.userId !== t.leaderId && <ActForm action={teamMember} submit="Remove" danger primary={false}><input type="hidden" name="teamId" value={t.id} /><input type="hidden" name="userId" value={m.userId} /><input type="hidden" name="op" value="remove" /></ActForm>}</li>))}</ul>
          <ActForm action={teamMember} submit="Add member" primary={false}><input type="hidden" name="teamId" value={t.id} /><input type="hidden" name="op" value="add" />
            <div className="grid sm:grid-cols-2 gap-3"><label className="label">Assessor<select name="userId" className="input">{assessors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label><label className="label">Role in team<input name="roleInTeam" className="input" defaultValue="Assessor" /></label></div></ActForm>
        </section>
      )) : <Empty>No teams yet.</Empty>}
    </>
  );
}
