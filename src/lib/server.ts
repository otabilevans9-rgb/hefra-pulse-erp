import "server-only";
import { eq, sql } from "drizzle-orm";
import { db, events, notifications, facilities, fees, regionSeq, settings, users, type User, type Facility } from "@/db";
import { REGION_CODES, ID_DIGITS, typeInfo } from "./ref";
import { getType } from "./catalog";
import { roleName } from "./roles";
import { sendEmail } from "./email";

export async function logEvent(f: { id: number; name: string } | null, actor: Pick<User, "id" | "name" | "role"> | null, action: string, note?: string | null) {
  await db.insert(events).values({ facilityId: f?.id ?? null, facilityName: f?.name ?? null, actorId: actor?.id ?? null, actorName: actor?.name ?? "System", role: actor ? roleName(actor.role) : "System", action, note: note ?? null });
}

export async function notifyFacility(f: Facility, message: string) {
  await db.insert(notifications).values({ facilityId: f.id, userId: f.managerId, message, link: "/portal" });
  if (f.managerId) {
    const [m] = await db.select().from(users).where(eq(users.id, f.managerId));
    const to = m?.email || f.ownerEmail;
    if (to) await sendEmail(to, `HeFRA Pulse ERP: ${f.name} – application update`, `${message}\n\nSign in to your facility portal for details: ${process.env.APP_URL || ""}/portal`);
  }
}
export async function notifyRole(role: string, message: string, link?: string, region?: string) {
  const rows = await db.select({ id: users.id, region: users.region }).from(users).where(eq(users.role, role));
  const ids = rows.filter((r) => !region || !r.region || r.region === region).map((r) => r.id);
  if (ids.length) await db.insert(notifications).values(ids.map((userId) => ({ userId, message, link })));
}

export async function setStatus(f: Facility, status: string, extra: Partial<Facility> = {}) {
  await db.update(facilities).set({ status, statusAt: new Date(), ...extra }).where(eq(facilities.id, f.id));
}

// Atomic per-region sequence: HeFRA-AR-001
export async function nextFacilityCode(region: string) {
  const [r] = await db.insert(regionSeq).values({ region, last: 1 }).onConflictDoUpdate({ target: regionSeq.region, set: { last: sql`${regionSeq.last} + 1` } }).returning();
  return `HeFRA-${REGION_CODES[region]}-${String(r.last).padStart(ID_DIGITS, "0")}`;
}

export async function getSetting(key: string, fallback: string) {
  const [s] = await db.select().from(settings).where(eq(settings.key, key));
  return s?.value ?? fallback;
}

export async function feeBreakdown(f: Pick<Facility, "type" | "extraDepts" | "express" | "renewal">) {
  const t = (await getType(f.type)) ?? { feeKey: typeInfo(f.type).feeKey };
  const [line] = await db.select().from(fees).where(eq(fees.key, t.feeKey));
  if (!line) return { items: [] as [string, number][], total: 0, line: null };
  const add = (line.extraDept || 0) * (f.extraDepts || 0);
  const items: [string, number][] = f.renewal
    ? [["Re-inspection", line.reinspection + add], ["Licence", line.licence]]
    : [["Registration", line.registration], ["Processing", line.processing], ["Inspection", line.inspection + add], ["Licence", line.licence]];
  if (f.express) items.push(["Express inspection", Number(await getSetting("express_fee", "1000"))]);
  const clean = items.filter((x) => x[1] > 0);
  return { items: clean, total: clean.reduce((a, b) => a + b[1], 0), line };
}
