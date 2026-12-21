"use server";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, users } from "@/db";
import { startSession, endSession, currentUser } from "@/lib/auth";
import { logEvent } from "@/lib/server";

export async function login(_: unknown, fd: FormData) {
  const username = String(fd.get("username") || "").trim();
  const password = String(fd.get("password") || "");
  const [u] = await db.select().from(users).where(sql`lower(${users.username}) = ${username.toLowerCase()}`);
  if (!u || !(await bcrypt.compare(password, u.passwordHash))) return { error: "Username or password is incorrect." };
  if (!u.active) return { error: "This account is disabled. Contact HeFRA IT." };
  if (!u.emailVerified) return { error: "Confirm your email first. Check your inbox for the confirmation link." };
  await startSession(u);
  await logEvent(null, u, "Signed in");
  const next = String(fd.get("next") || "");
  redirect(u.mustChangePassword ? "/account/password" : next.startsWith("/") ? next : u.role === "FACILITY_MANAGER" ? "/portal" : "/staff");
}
export async function logout() { await endSession(); redirect("/login"); }

export async function changePassword(_: unknown, fd: FormData) {
  const u = await currentUser();
  if (!u) redirect("/login");
  const cur = String(fd.get("current") || ""), p = String(fd.get("password") || ""), p2 = String(fd.get("confirm") || "");
  if (!(await bcrypt.compare(cur, u.passwordHash))) return { error: "Current password is incorrect." };
  if (p.length < 10 || !/[A-Za-z]/.test(p) || !/\d/.test(p)) return { error: "Use at least 10 characters with letters and numbers." };
  if (p !== p2) return { error: "The two new passwords do not match." };
  await db.update(users).set({ passwordHash: await bcrypt.hash(p, 10), mustChangePassword: false }).where(eq(users.id, u.id));
  await logEvent(null, u, "Changed password");
  redirect(u.role === "FACILITY_MANAGER" ? "/portal" : "/staff");
}
