import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, users, type User } from "@/db";
import { COOKIE, readSession, signSession } from "./session";
import type { Role } from "./roles";
import { can, type Right } from "./rights";
import { cache } from "react";

export const currentUser = cache(async (): Promise<User | null> => {
  const s = await readSession((await cookies()).get(COOKIE)?.value);
  if (!s) return null;
  const [u] = await db.select().from(users).where(eq(users.id, s.uid));
  return u && u.active ? u : null;
});

export async function startSession(u: User) {
  const token = await signSession({ uid: u.id, role: u.role });
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 12 });
}
export async function endSession() { (await cookies()).delete(COOKIE); }

export async function requireStaff(roles?: Role[]) {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (u.role === "FACILITY_MANAGER") redirect("/portal");
  if (u.mustChangePassword) redirect("/account/password");
  // IT Superadmin and IT Admin can open any role's page (workflow override). Fees, types and documents use requireRight.
  if (roles && !roles.includes(u.role as Role) && !can(u.role, "workflow.override")) redirect("/staff?denied=1");
  return u;
}
// Require a system right (IT Superadmin always passes)
export async function requireRight(...rights: Right[]) {
  const u = await requireStaff();
  if (!rights.some((r) => can(u.role, r))) redirect("/staff?denied=1");
  return u;
}
export async function requireManager() {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (u.role !== "FACILITY_MANAGER") redirect("/staff");
  return u;
}
