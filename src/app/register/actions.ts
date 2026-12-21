"use server";
import bcrypt from "bcryptjs";
import { eq, sql, and } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { db, users, facilities } from "@/db";
import { currentUser, startSession } from "@/lib/auth";
import { REGIONS, DISTRICTS } from "@/lib/ref";
import { activeTypes, ownershipTypes } from "@/lib/catalog";
import { RX, randomCode } from "@/lib/util";
import { logEvent, nextFacilityCode, notifyFacility } from "@/lib/server";
import { sendEmail, emailEnabled } from "@/lib/email";

export type CheckResult = { path: "new" | "branch" | "update" | "error"; message: string; parentName?: string };

export async function checkRecords(name: string, tin: string, brn: string): Promise<CheckResult> {
  tin = tin.trim().toUpperCase(); brn = brn.trim().toUpperCase(); name = name.trim();
  if (name.length < 3) return { path: "error", message: "Enter the intended facility name." };
  if (!RX.tin.test(tin)) return { path: "error", message: "Enter a valid TIN: one letter followed by 10 digits (e.g. P0012345678)." };
  if (brn.length < 4) return { path: "error", message: "Enter the business registration number." };
  const same = await db.select().from(facilities).where(eq(facilities.tin, tin));
  const exact = same.find((f) => f.name.toLowerCase() === name.toLowerCase());
  if (exact) return { path: "update", message: `${exact.name} (${exact.facilityCode}) is already registered with this TIN. Sign in with that facility's username to continue or update its application. If you no longer have access, HeFRA IT can reset it on official request.` };
  if (same.length) return { path: "branch", parentName: same[0].name, message: `This TIN belongs to ${same[0].name}. You are adding a new branch, which will be linked to the existing TIN.` };
  const [dupName] = await db.select({ n: facilities.name, r: facilities.region }).from(facilities).where(sql`lower(${facilities.name}) = ${name.toLowerCase()}`);
  if (dupName) return { path: "new", message: `Note: a facility called ${dupName.n} already exists in ${dupName.r} under a different TIN. If this is the same facility, stop and contact HeFRA to avoid a duplicate.` };
  return { path: "new", message: "No existing record found. Continue with the registration form for a new facility." };
}

export async function usernameFree(u: string) {
  const [x] = await db.select({ id: users.id }).from(users).where(sql`lower(${users.username}) = ${u.toLowerCase()}`);
  return !x;
}

export async function register(_: unknown, fd: FormData) {
  const g = (k: string) => String(fd.get(k) ?? "").trim();
  const me = await currentUser();
  const asBranchOfMe = me?.role === "FACILITY_MANAGER";
  const errors: Record<string, string> = {};
  const name = g("name"), tin = g("tin").toUpperCase(), brn = g("brn").toUpperCase();
  const username = g("username").toUpperCase(), password = g("password"), email = g("email").toLowerCase();
  const type = g("type"), region = g("region"), district = g("district"), town = g("town");
  const addr = g("digitalAddress").toUpperCase(), phone = g("phone"), owner = g("ownerName");
  const check = await checkRecords(name, tin, brn);
  if (check.path === "error") errors.form = check.message;
  if (check.path === "update") errors.form = check.message;
  if (!asBranchOfMe) {
    if (/\d/.test(username)) errors.username = "Numbers are not allowed in the username.";
    else if (!RX.username.test(username)) errors.username = "Letters only, no spaces, at least 3 characters.";
    else if (!(await usernameFree(username))) errors.username = "This username is taken." + (check.path === "branch" ? " Add the town or an abbreviation, e.g. " + username + town.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3) : "");
    if (password.length < 10 || !/\d/.test(password) || !/[A-Za-z]/.test(password)) errors.password = "At least 10 characters with letters and numbers.";
    if (password !== g("confirm")) errors.confirm = "Passwords do not match.";
    if (!RX.email.test(email)) errors.email = "Enter a valid email address.";
  }
  if (!(await activeTypes()).some((t) => t.name === type)) errors.type = "Choose a facility type.";
  if (!REGIONS.includes(region)) errors.region = "Choose a region.";
  else if (!DISTRICTS[region]?.includes(district)) errors.district = "Choose a district in " + region + ".";
  if (town.length < 2) errors.town = "Enter the town.";
  if (!RX.digitalAddress.test(addr)) errors.digitalAddress = "Use GhanaPostGPS format, e.g. GA-123-4567.";
  if (!RX.phone.test(phone)) errors.phone = "Enter a 10-digit Ghana number, e.g. 0244123456.";
  if (owner.length < 3) errors.ownerName = "Enter the owner's name.";
  const beds = Number(g("beds") || 0), extra = Number(g("extraDepts") || 0);
  if (!Number.isInteger(beds) || beds < 0) errors.beds = "Enter bed capacity (0 if none).";
  const ownership = g("ownership") || "Private";
  if (!(await ownershipTypes()).includes(ownership)) errors.ownership = "Choose the ownership type.";
  if (g("declare") !== "on") errors.declare = "Confirm the declaration.";
  if (Object.keys(errors).length) { const values = Object.fromEntries([...fd.entries()].filter(([k]) => !["password", "confirm"].includes(k)).map(([k, x]) => [k, String(x)])); return { errors, values }; }

  let managerId = me?.id;
  let verifyNeeded = false;
  if (!asBranchOfMe) {
    const token = randomCode(24);
    verifyNeeded = emailEnabled();
    const [u] = await db.insert(users).values({ username, name: owner, email, phone, role: "FACILITY_MANAGER", passwordHash: await bcrypt.hash(password, 10), emailVerified: !verifyNeeded, verifyToken: verifyNeeded ? token : null }).returning();
    managerId = u.id;
    if (verifyNeeded) await sendEmail(email, "Confirm your HeFRA Pulse ERP facility account", `Confirm your account for ${name}:\n${process.env.APP_URL}/verify-email?token=${token}\n\nUsername: ${username}`);
  }
  const parent = check.path === "branch" ? (await db.select().from(facilities).where(and(eq(facilities.tin, tin))))[0] : null;
  const code = await nextFacilityCode(region);
  const [f] = await db.insert(facilities).values({
    facilityCode: code, name, managerId, tin, brn, type, region, district, town, digitalAddress: addr, ownerName: owner, ownerPhone: phone,
    ownerEmail: email || me?.email, ownership, beds, extraDepts: Number.isInteger(extra) && extra > 0 ? extra : 0,
    branchOfId: parent?.id ?? null, status: "DRAFT",
  }).returning();
  const actor = { id: managerId!, name: owner, role: "FACILITY_MANAGER" };
  await logEvent(f, actor, check.path === "branch" ? `Branch account created (branch of ${parent?.name})` : "Account created");
  await logEvent(f, actor, `Application started · Facility ID ${code} issued`);
  await notifyFacility(f, `Your Facility ID is ${code}. Next: complete the application form, upload your documents and pay, then submit.`);

  (await cookies()).set("pulse_fac", String(f.id), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  if (asBranchOfMe) redirect(`/portal`);
  if (!verifyNeeded) { const [u] = await db.select().from(users).where(eq(users.id, managerId!)); await startSession(u); redirect(`/portal/application`); }
  redirect("/login?registered=email");
}
