import "server-only";
import { and, eq, inArray, isNull, lt } from "drizzle-orm";
import { db, facilities, licences } from "@/db";
import { getSetting, logEvent, notifyFacility, notifyRole, setStatus } from "./server";
import { daysBetween, today } from "./util";

// Daily housekeeping: registrar auto-approval, licence expiry reminders, expiries.
export async function runDaily() {
  const out = { autoApproved: 0, reminders: 0, expired: 0 };
  const hours = Number(await getSetting("registrar_auto_hours", "48"));
  const cutoff = new Date(Date.now() - hours * 3600e3);
  const pend = await db.select().from(facilities).where(and(inArray(facilities.status, ["SCHEDULED", "IN_INSPECTION", "REPORT_SUBMITTED"]), isNull(facilities.registrarApprovedAt), lt(facilities.statusAt, cutoff)));
  for (const f of pend) {
    await db.update(facilities).set({ registrarApprovedBy: `System (no action within ${hours}h)`, registrarApprovedAt: new Date() }).where(eq(facilities.id, f.id));
    await logEvent(f, null, `Registrar approval recorded by default after ${hours} hours`);
    out.autoApproved++;
  }
  if (out.autoApproved) await notifyRole("DEPUTY_REGISTRAR", `${out.autoApproved} inspection schedule(s) were approved by default after ${hours} hours without Registrar action.`, "/staff/queue/scheduled");

  const marks = (await getSetting("reminder_days", "90,60,30")).split(",").map(Number).filter(Boolean).sort((a, b) => b - a);
  const active = await db.select({ l: licences, f: facilities }).from(licences).innerJoin(facilities, eq(licences.facilityId, facilities.id)).where(eq(licences.status, "active"));
  const t = today();
  for (const { l, f } of active) {
    const left = daysBetween(t, l.expiryDate);
    if (left < 0) {
      await db.update(licences).set({ status: "expired" }).where(eq(licences.id, l.id));
      if (f.status === "LICENSED") await setStatus(f, "EXPIRED");
      await logEvent(f, null, `Licence ${l.number} expired`);
      await notifyFacility(f, `Your licence ${l.number} expired on ${l.expiryDate}. Renew now from your portal.`);
      await notifyRole("COMPLIANCE_OFFICER", `Licence expired: ${f.name} (${f.region})`, `/staff/facility/${f.id}`);
      out.expired++;
      continue;
    }
    const due = marks.find((m) => left <= m && !l.remindersSent.includes(m));
    if (due !== undefined) {
      await db.update(licences).set({ remindersSent: [...l.remindersSent, ...marks.filter((m) => m >= due)] }).where(eq(licences.id, l.id));
      await notifyFacility(f, `Your ${l.type} licence expires in ${left} days (${l.expiryDate}). Use the renewal link on your portal to pay for re-inspection.`);
      await notifyRole("COMPLIANCE_OFFICER", `Licence expiring in ${left} days: ${f.name} (${f.region})`, `/staff/facility/${f.id}`);
      out.reminders++;
    }
  }
  return out;
}
