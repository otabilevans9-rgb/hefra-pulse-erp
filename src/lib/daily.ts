import "server-only";
import { and, eq, inArray, isNull, lt } from "drizzle-orm";
import { db, facilities, licences, documents } from "@/db";
import { sql } from "drizzle-orm";
import { DOC_REMINDER_DAYS } from "./ref";
import { getSetting, logEvent, notifyFacility, notifyRole, setStatus } from "./server";
import { daysBetween, today } from "./util";

// Daily housekeeping: registrar auto-approval, licence expiry reminders, expiries.
export async function runDaily() {
  const out = { autoApproved: 0, reminders: 0, expired: 0, documentReminders: 0 };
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

  // documents with expiry dates: remind 60, 30 and 7 days before, and on expiry (latest document of each kind only)
  const docs = (await db.execute(sql`select distinct on (d.facility_id, d.kind) d.id, d.kind, d.expires_at::text as exp, d.reminders_sent as sent, (d.expires_at - current_date)::int as days, d.facility_id as fid
    from documents d join facilities f on f.id = d.facility_id where d.expires_at is not null and d.superseded_at is null and f.status not in ('CLOSED') order by d.facility_id, d.kind, d.created_at desc`)) as unknown as { id: number; kind: string; exp: string; sent: number[]; days: number; fid: number }[];
  for (const d of docs) {
    const marks = [...DOC_REMINDER_DAYS, 0];
    const due = d.days < 0 ? (d.sent.includes(0) ? undefined : 0) : marks.find((m) => d.days <= m && m > 0 && !d.sent.includes(m));
    if (due === undefined || d.days < -30) continue;
    const [f] = await db.select().from(facilities).where(eq(facilities.id, d.fid));
    if (!f) continue;
    await db.update(documents).set({ remindersSent: [...d.sent, ...marks.filter((m) => m >= (due === 0 ? 0 : due))] }).where(eq(documents.id, d.id));
    await notifyFacility(f, d.days < 0 ? `Your ${d.kind} expired on ${d.exp}. Upload the renewed document on your portal.` : `Your ${d.kind} expires on ${d.exp} (in ${d.days} day${d.days === 1 ? "" : "s"}). Upload the renewed document on your portal before then.`);
    if (d.days < 0) await notifyRole("COMPLIANCE_OFFICER", `${f.name}: ${d.kind} expired on ${d.exp}`, `/staff/facility/${f.id}`);
    out.documentReminders++;
  }
  return out;
}
