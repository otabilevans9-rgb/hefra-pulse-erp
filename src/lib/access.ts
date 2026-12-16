import "server-only";
import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db, facilities, teamMembers, type User, type Facility } from "@/db";
import { REGION_SCOPED, type Role } from "./roles";

export async function myTeamIds(u: User) {
  const r = await db.select({ t: teamMembers.teamId }).from(teamMembers).where(eq(teamMembers.userId, u.id));
  return r.map((x) => x.t);
}
// WHERE clause restricting facilities to what this user may see
export async function scopeWhere(u: User): Promise<SQL | undefined> {
  if (u.role === "FACILITY_MANAGER") return eq(facilities.managerId, u.id);
  if (REGION_SCOPED.includes(u.role as Role)) return eq(facilities.region, u.region || "__none__");
  if (u.role === "ASSESSOR") { const t = await myTeamIds(u); return t.length ? inArray(facilities.teamId, t) : sql`false`; }
  return undefined;
}
export async function canSee(u: User, f: Facility) {
  const w = await scopeWhere(u);
  if (!w) return true;
  const [r] = await db.select({ id: facilities.id }).from(facilities).where(and(eq(facilities.id, f.id), w));
  return !!r;
}
