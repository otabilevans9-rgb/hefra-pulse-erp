import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db, facilities, assessments, teams, teamMembers, users } from "@/db";
import { requireStaff } from "@/lib/auth";
import { canSee } from "@/lib/access";
import { PageHead, StatusBadge } from "@/components/ui";
import { fmtDate } from "@/lib/util";
import Tool from "./Tool";

export default async function Inspect({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireStaff(["ASSESSOR"]);
  const [f] = await db.select().from(facilities).where(eq(facilities.id, Number((await params).id)));
  if (!f || !(await canSee(u, f))) notFound();
  const [a] = await db.select().from(assessments).where(eq(assessments.facilityId, f.id)).orderBy(desc(assessments.id)).limit(1);
  const [t] = f.teamId ? await db.select().from(teams).where(eq(teams.id, f.teamId)) : [];
  const members = f.teamId ? await db.select({ name: users.name, r: teamMembers.roleInTeam, id: users.id }).from(teamMembers).innerJoin(users, eq(users.id, teamMembers.userId)).where(eq(teamMembers.teamId, f.teamId)) : [];
  const isLeader = t?.leaderId === u.id;
  const open = ["SCHEDULED", "IN_INSPECTION"].includes(f.status);
  return (
    <>
      <PageHead title={`Inspection: ${f.name}`} sub={`${f.type} · ${f.town}, ${f.district} · ${fmtDate(f.inspFrom)} – ${fmtDate(f.inspTo)}`}><StatusBadge status={f.status} /></PageHead>
      <section className="card mb-4">
        <h2 className="text-lg mb-1">{t?.name ?? "Team"}</h2>
        <ul className="flex flex-wrap gap-2">{members.map((m) => <li key={m.id} className="badge">{m.name} · {m.r}</li>)}</ul>
      </section>
      {open ? <Tool facilityId={f.id} initial={{ scores: a?.status === "draft" || !a ? a?.scores ?? {} : a.scores, comments: a?.comments ?? {}, gps: a?.gps ?? f.gps ?? "" }} canGps={isLeader} />
        : <p className="note">This inspection is closed. Status: {f.status}.</p>}
    </>
  );
}
