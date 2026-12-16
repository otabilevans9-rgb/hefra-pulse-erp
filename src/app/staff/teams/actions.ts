"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, teams, teamMembers, users } from "@/db";
import { requireStaff } from "@/lib/auth";
import { logEvent } from "@/lib/server";
import type { ActResult } from "@/components/ActForm";
const R = ["INSPECTION_HEAD", "IT_ADMIN", "IT_SUPERADMIN"] as const;

export async function createTeam(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireStaff([...R]);
  const name = String(fd.get("name") || "").trim(); const leader = Number(fd.get("leader"));
  if (name.length < 3) return { error: "Enter a team name." };
  const [l] = await db.select().from(users).where(and(eq(users.id, leader), eq(users.role, "ASSESSOR")));
  if (!l) return { error: "Choose a team leader (Assessor account)." };
  const [t] = await db.insert(teams).values({ name, leaderId: leader }).returning();
  await db.insert(teamMembers).values({ teamId: t.id, userId: leader, roleInTeam: "Team leader" });
  await logEvent(null, me, `Created inspection team ${name}`);
  revalidatePath("/staff/teams"); return { ok: "Team created." };
}
export async function teamMember(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireStaff([...R]);
  const teamId = Number(fd.get("teamId")), userId = Number(fd.get("userId")), op = String(fd.get("op"));
  if (op === "add") {
    const [a] = await db.select().from(users).where(and(eq(users.id, userId), eq(users.role, "ASSESSOR")));
    if (!a) return { error: "Choose an assessor." };
    await db.insert(teamMembers).values({ teamId, userId, roleInTeam: String(fd.get("roleInTeam") || "Assessor") }).onConflictDoNothing();
  } else if (op === "remove") await db.delete(teamMembers).where(and(eq(teamMembers.teamId, teamId), eq(teamMembers.userId, userId)));
  else if (op === "toggle") { const [t] = await db.select().from(teams).where(eq(teams.id, teamId)); await db.update(teams).set({ active: !t.active }).where(eq(teams.id, teamId)); }
  await logEvent(null, me, `Team ${teamId}: ${op} ${userId || ""}`);
  revalidatePath("/staff/teams"); return { ok: "Saved." };
}
