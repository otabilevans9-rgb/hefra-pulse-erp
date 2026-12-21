"use server";
import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, users } from "@/db";
import { requireStaff } from "@/lib/auth";
import { ROLES, REGION_SCOPED, type Role } from "@/lib/roles";
import { REGIONS } from "@/lib/ref";
import { logEvent } from "@/lib/server";
import { RX } from "@/lib/util";
import type { ActResult } from "@/components/ActForm";

const tempPassword = () => { const c = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"; const a = crypto.getRandomValues(new Uint8Array(12)); return Array.from(a, (v) => c[v % c.length]).join("") + "7"; };

export async function createUser(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireStaff(["IT_ADMIN", "IT_SUPERADMIN"]);
  const g = (k: string) => String(fd.get(k) ?? "").trim();
  const role = g("role") as Role, username = g("username").toLowerCase(), region = g("region") || null;
  if (!ROLES[role] || role === "FACILITY_MANAGER") return { error: "Choose a staff role." };
  if (role === "IT_SUPERADMIN" && me.role !== "IT_SUPERADMIN") return { error: "Only the IT Superadmin can create Superadmin accounts." };
  if (!/^[a-z][a-z0-9._]{2,30}$/.test(username)) return { error: "Username: 3–31 lower-case letters, digits, dot or underscore." };
  if (g("name").length < 3) return { error: "Enter the full name." };
  if (g("email") && !RX.email.test(g("email"))) return { error: "Email is not valid." };
  if (REGION_SCOPED.includes(role) && !REGIONS.includes(region || "")) return { error: "Regional roles need a region." };
  const [dup] = await db.select({ id: users.id }).from(users).where(sql`lower(${users.username}) = ${username}`);
  if (dup) return { error: "Username already exists." };
  const pw = tempPassword();
  await db.insert(users).values({ username, name: g("name"), email: g("email") || null, phone: g("phone") || null, role, region: REGION_SCOPED.includes(role) ? region : null, passwordHash: await bcrypt.hash(pw, 10), emailVerified: true, mustChangePassword: true });
  await logEvent(null, me, `Created user ${username} (${ROLES[role]})`);
  revalidatePath("/staff/users");
  return { ok: `Created. Temporary password: ${pw} — share it securely; they must change it at first sign-in.` };
}

export async function userAction(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireStaff(["IT_ADMIN", "IT_SUPERADMIN"]);
  const id = Number(fd.get("id")), op = String(fd.get("op"));
  const [u] = await db.select().from(users).where(eq(users.id, id));
  if (!u) return { error: "User not found." };
  if (u.role === "IT_SUPERADMIN" && me.role !== "IT_SUPERADMIN") return { error: "Only the IT Superadmin can change Superadmin accounts." };
  if (u.role === "IT_SUPERADMIN" && op === "toggle" && u.active) {
    const [{ c }] = await db.select({ c: sql<number>`count(*)::int` }).from(users).where(sql`${users.role} = 'IT_SUPERADMIN' and ${users.active}`);
    if (c <= 1) return { error: "This is the last active IT Superadmin. Create another before disabling it." };
  }
  if (u.id === me.id && op !== "reset") return { error: "You cannot change your own account here." };
  if (op === "reset") {
    const pw = tempPassword();
    await db.update(users).set({ passwordHash: await bcrypt.hash(pw, 10), mustChangePassword: true, active: true }).where(eq(users.id, id));
    await logEvent(null, me, `Reset password for ${u.username}`);
    revalidatePath("/staff/users");
    return { ok: `New temporary password for ${u.username}: ${pw}` };
  }
  if (op === "toggle") { await db.update(users).set({ active: !u.active }).where(eq(users.id, id)); await logEvent(null, me, `${u.active ? "Disabled" : "Enabled"} user ${u.username}`); }
  if (op === "update") {
    const role = String(fd.get("role")) as Role, region = String(fd.get("region") || "") || null, email = String(fd.get("email") || "").trim(), username = String(fd.get("username") || "").trim();
    if (u.role === "FACILITY_MANAGER") {
      if (username && !/^[A-Za-z]{3,40}$/.test(username)) return { error: "Facility usernames: letters only." };
      await db.update(users).set({ email: email || u.email, username: username ? username.toUpperCase() : u.username, emailVerified: true }).where(eq(users.id, id));
    } else {
      if (!ROLES[role] || role === "FACILITY_MANAGER") return { error: "Choose a staff role." };
      if (role === "IT_SUPERADMIN" && me.role !== "IT_SUPERADMIN") return { error: "Only the IT Superadmin can grant Superadmin." };
      await db.update(users).set({ role, region: REGION_SCOPED.includes(role) ? region : null, email: email || u.email }).where(eq(users.id, id));
    }
    await logEvent(null, me, `Updated user ${u.username}`);
  }
  revalidatePath("/staff/users");
  return { ok: "Saved." };
}
