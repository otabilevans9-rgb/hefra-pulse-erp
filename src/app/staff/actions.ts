"use server";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, facilities, payments, assessments, licences, teams, teamMembers, notifications, type Facility, type User } from "@/db";
import { requireStaff } from "@/lib/auth";
import { canSee } from "@/lib/access";
import { ACTIONS } from "@/lib/workflow";
import { overrides } from "@/lib/rights";
import { logEvent, notifyFacility, notifyRole, setStatus } from "@/lib/server";
import { saveFile } from "@/app/portal/actions";
import { addMonths, fmtDate, randomCode, today } from "@/lib/util";
import type { Role } from "@/lib/roles";
import type { ActResult } from "@/components/ActForm";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function runAction(_: ActResult, fd: FormData): Promise<ActResult> {
  const u = await requireStaff();
  const key = str(fd, "action");
  const def = ACTIONS[key];
  const [f] = await db.select().from(facilities).where(eq(facilities.id, Number(fd.get("facilityId"))));
  if (!def || !f) return { error: "Unknown action or facility." };
  if (!def.roles.includes(u.role as Role) && !overrides(u.role)) return { error: "Your role cannot do this." };
  if (!def.from.includes(f.status)) return { error: "The facility has moved on since you opened this page. Refresh to see its current stage." };
  if (!(await canSee(u, f))) return { error: "This facility is outside your region." };
  for (const fl of def.fields ?? []) {
    if (!fl.required) continue;
    if (fl.type === "file") { const file = fd.get(fl.name) as File | null; if (!file || !file.size) return { error: `${fl.label} is required.` }; }
    else if (!str(fd, fl.name)) return { error: `${fl.label} is required.` };
  }
  const reason = str(fd, "reason");
  if (def.fields?.some((x) => x.name === "reason") && reason.length < 10) return { error: "Give a clear reason (at least 10 characters)." };
  const r = await apply(key, u, f, fd);
  if (r?.error) return r;
  if (!def.roles.includes(u.role as Role)) await logEvent(f, u, `${u.role === "IT_ADMIN" ? "IT Admin" : "Superadmin"} override: "${def.label}" performed on behalf of ${def.roles.join(", ")}`);
  redirect(`/staff/facility/${f.id}?done=${encodeURIComponent(r?.ok ?? "Done.")}`);
}

async function apply(key: string, u: User, f: Facility, fd: FormData): Promise<ActResult> {
  const reason = str(fd, "reason");
  switch (key) {
    case "confirm_payment": {
      const [p] = await db.select().from(payments).where(and(eq(payments.facilityId, f.id), eq(payments.status, "pending"))).orderBy(desc(payments.id));
      if (p) await db.update(payments).set({ status: "confirmed", confirmedBy: u.name, confirmedAt: new Date(), headApprovedBy: u.role === "FINANCE_HEAD" ? u.name : null }).where(eq(payments.id, p.id));
      await setStatus(f, "PAID", u.role === "FINANCE_HEAD" ? { financeHeadApproved: true } : {});
      await logEvent(f, u, "Payment confirmed", p ? `${p.receiptNo} · GHS ${p.amount}` : null);
      await notifyFacility(f, "Your payment has been confirmed. Your application is now with Registration for review.");
      await notifyRole("REGISTRATION_OFFICER", `Application ready for validation: ${f.name}`, `/staff/facility/${f.id}`);
      return { ok: "Payment confirmed." };
    }
    case "reject_payment": {
      const [p] = await db.select().from(payments).where(and(eq(payments.facilityId, f.id), eq(payments.status, "pending"))).orderBy(desc(payments.id));
      if (p) await db.update(payments).set({ status: "rejected", rejectReason: reason, confirmedBy: u.name, confirmedAt: new Date() }).where(eq(payments.id, p.id));
      await setStatus(f, "SUBMITTED");
      await logEvent(f, u, "Payment evidence rejected", reason);
      await notifyFacility(f, `Your payment evidence was not accepted: ${reason}. Please upload valid evidence.`);
      return { ok: "Payment evidence rejected and facility notified." };
    }
    case "finance_final":
      await db.update(facilities).set({ financeHeadApproved: true }).where(eq(facilities.id, f.id));
      await db.update(payments).set({ headApprovedBy: u.name }).where(and(eq(payments.facilityId, f.id), eq(payments.status, "confirmed")));
      await logEvent(f, u, "Final payment approval by Head, Finance");
      return { ok: "Final approval recorded." };
    case "reg_validate":
      await setStatus(f, "REG_VALIDATED");
      await logEvent(f, u, "Form validated by Registration Officer and forwarded to Head of Registration");
      await notifyRole("REGISTRATION_HEAD", `Application to approve: ${f.name}`, `/staff/facility/${f.id}`);
      return { ok: "Forwarded to Head of Registration." };
    case "reg_return":
      await setStatus(f, "RETURNED", { returnReason: reason });
      await logEvent(f, u, "Application returned for correction", reason);
      await notifyFacility(f, `Your application was returned for correction: ${reason}`);
      await notifyRole("REGIONAL_OFFICER", `Application returned in your region: ${f.name}`, `/staff/facility/${f.id}`, f.region);
      return { ok: "Returned to the facility." };
    case "reg_approve":
      await setStatus(f, "REG_APPROVED", { returnReason: null });
      await logEvent(f, u, "Application approved by Head of Registration");
      await notifyFacility(f, "Application approved by Head of Registration. Your region will now schedule your inspection.");
      await notifyRole("REGIONAL_COORDINATOR", `Ready for inspection scheduling: ${f.name}`, "/staff/queue/propose", f.region);
      await notifyRole("REGIONAL_OFFICER", `Ready for inspection scheduling: ${f.name}`, "/staff/queue/propose", f.region);
      return { ok: "Approved. Sent to the Inspection and Regional portals." };
    case "propose": return proposeOne(u, f, str(fd, "date"));
    case "review_schedule": return reviewOne(u, f, str(fd, "from"), str(fd, "to"));
    case "endorse": return endorseOne(u, f, Number(str(fd, "team")));
    case "send_back_schedule":
      await setStatus(f, "PROPOSED");
      await logEvent(f, u, "Schedule sent back for rescheduling", reason);
      await notifyRole("INSPECTION_OFFICER", `Schedule sent back: ${f.name} – ${reason}`, `/staff/facility/${f.id}`);
      return { ok: "Sent back to the Inspection Officer." };
    case "registrar_approve": return registrarOne(u, f);
    case "forward_licensing": {
      const summary = str(fd, "summary");
      await db.update(assessments).set({ summary }).where(and(eq(assessments.facilityId, f.id), eq(assessments.status, "submitted")));
      await setStatus(f, "INSPECTION_COMPLETED");
      await logEvent(f, u, "Inspection report approved and forwarded to Licensing", summary.slice(0, 300));
      await notifyFacility(f, "Inspection completed pending licensing review.");
      await notifyRole("LICENSING_OFFICER", `Inspection report to validate: ${f.name}`, `/staff/facility/${f.id}`);
      return { ok: "Forwarded to Licensing." };
    }
    case "return_assessors":
      await db.update(assessments).set({ status: "draft" }).where(eq(assessments.facilityId, f.id));
      await setStatus(f, "IN_INSPECTION");
      await logEvent(f, u, "Report returned to assessors", reason);
      if (f.teamId) { const m = await db.select({ id: teamMembers.userId }).from(teamMembers).where(eq(teamMembers.teamId, f.teamId)); for (const x of m) await db.insert(notifications).values({ userId: x.id, message: `Report returned for ${f.name}: ${reason}`, link: `/staff/inspect/${f.id}` }); }
      return { ok: "Returned to the assessor team." };
    case "lic_validate":
      await setStatus(f, "LIC_VALIDATED");
      await logEvent(f, u, "Inspection report validated by Licensing Officer");
      await notifyRole("LICENSING_HEAD", `Report ready for Licence Review Committee: ${f.name}`, `/staff/facility/${f.id}`);
      return { ok: "Forwarded to Head of Licensing." };
    case "lic_return":
      await setStatus(f, "LIC_RETURNED", { returnReason: reason });
      await logEvent(f, u, "Report returned: facility information inconsistent", reason);
      await notifyFacility(f, `Please correct your facility information and resubmit: ${reason}`);
      return { ok: "Returned to the facility. It stays in Rejected reports until corrected." };
    case "lic_decide": return decide(u, f, fd);
    case "registrar_sign": {
      const [l] = await db.select().from(licences).where(and(eq(licences.facilityId, f.id), eq(licences.status, "awaiting_signature"))).orderBy(desc(licences.id));
      if (!l) return { error: "No licence awaiting signature." };
      if (l.registrarSignedAt) return { error: "Already signed by the Registrar." };
      await db.update(licences).set({ registrarSignedBy: u.name, registrarSignedAt: new Date() }).where(eq(licences.id, l.id));
      await logEvent(f, u, `Licence ${l.number} signed by ${u.role === "DEPUTY_REGISTRAR" ? "Deputy Registrar" : "Registrar"}`);
      if (l.type === "Provisional") return grant(u, f, l.id, "Provisional");
      await notifyRole("BOARD_CHAIR", `Long-term licence to sign: ${f.name}`, `/staff/facility/${f.id}`);
      return { ok: "Signed. Sent to the Board Chair." };
    }
    case "board_sign": {
      const [l] = await db.select().from(licences).where(and(eq(licences.facilityId, f.id), eq(licences.status, "awaiting_signature"))).orderBy(desc(licences.id));
      if (!l || l.type !== "Long-Term") return { error: "No long-term licence awaiting signature." };
      if (!l.registrarSignedAt) return { error: "The Registrar must sign first." };
      await db.update(licences).set({ boardSignedBy: u.name, boardSignedAt: new Date() }).where(eq(licences.id, l.id));
      await logEvent(f, u, `Licence ${l.number} signed by Board Chair`);
      return grant(u, f, l.id, "Long-Term");
    }
    case "upload_signed": {
      const r = await saveFile(f.id, "Signed licence", fd.get("file") as File, u.name);
      if ("error" in r) return { error: r.error };
      const [l] = await db.select().from(licences).where(and(eq(licences.facilityId, f.id), eq(licences.status, "active"))).orderBy(desc(licences.id));
      if (l) await db.update(licences).set({ signedCopyDocId: r.id }).where(eq(licences.id, l.id));
      await logEvent(f, u, "Signed licence copy uploaded");
      await notifyFacility(f, "Your signed licence is available to download on your portal.");
      return { ok: "Uploaded to the facility's portal." };
    }
    case "upload_denial": {
      const r = await saveFile(f.id, "Denial letter", fd.get("file") as File, u.name);
      if ("error" in r) return { error: r.error };
      await logEvent(f, u, "Denial letter uploaded");
      await notifyFacility(f, "A denial letter has been uploaded to your portal. You may apply for re-inspection from your portal.");
      return { ok: "Denial letter uploaded." };
    }
    case "suspend":
      await setStatus(f, "SUSPENDED", { prevStatus: f.status });
      await logEvent(f, u, "Facility suspended (temporary closure)", reason);
      await notifyFacility(f, "Your facility has been suspended for temporary closure.");
      return { ok: "Suspended." };
    case "reinstate":
      await setStatus(f, f.prevStatus || "LICENSED", { prevStatus: null });
      await logEvent(f, u, "Facility reinstated");
      await notifyFacility(f, "Your facility has been reinstated.");
      return { ok: "Reinstated." };
    case "close":
      await setStatus(f, "CLOSED", { prevStatus: f.status });
      await db.update(licences).set({ status: "revoked" }).where(and(eq(licences.facilityId, f.id), eq(licences.status, "active")));
      await logEvent(f, u, "Facility closed permanently", reason);
      return { ok: "Facility closed." };
  }
  return { error: "Not implemented." };
}

async function grant(u: User, f: Facility, licenceId: number, type: string): Promise<ActResult> {
  await db.update(licences).set({ status: "superseded" }).where(and(eq(licences.facilityId, f.id), eq(licences.status, "active")));
  await db.update(licences).set({ status: "active" }).where(eq(licences.id, licenceId));
  await setStatus(f, "LICENSED", { renewal: null, returnReason: null });
  await logEvent(f, null, `${type} licence granted`);
  await notifyFacility(f, `${type === "Provisional" ? "Provisional License granted" : "Long-Term license granted"}. You can view and print your licence on your portal.`);
  await notifyRole("LICENSING_HEAD", `Licence signed and active: ${f.name}. Upload the signed copy when it returns.`, `/staff/facility/${f.id}`);
  return { ok: `${type} licence granted.` };
}

async function decide(u: User, f: Facility, fd: FormData): Promise<ActResult> {
  const d = str(fd, "decision"), comment = str(fd, "comment");
  if (d.startsWith("Deny")) {
    if (comment.length < 10) return { error: "Give the reason for denial in the comment." };
    const file = fd.get("letter") as File | null;
    if (file && file.size) { const r = await saveFile(f.id, "Denial letter", file, u.name); if ("error" in r) return { error: r.error }; }
    await setStatus(f, "DENIED", { returnReason: comment });
    await logEvent(f, u, "Licence DENIED by Head of Licensing", comment);
    await notifyFacility(f, `Your licence application was DECLINED: ${comment}. ${file && file.size ? "The denial letter is on your portal. " : ""}You may apply for re-inspection from your portal.`);
    return { ok: "Denial recorded and facility notified." };
  }
  if (d === "Pending") {
    if (comment.length < 5) return { error: "Say why the decision is pending." };
    await setStatus(f, "LIC_PENDING", { returnReason: comment });
    await logEvent(f, u, "Licence decision PENDING", comment);
    await notifyFacility(f, `Your licence decision is PENDING: ${comment}`);
    return { ok: "Marked pending." };
  }
  const start = str(fd, "start") || today();
  const lt = d.startsWith("Long");
  const expiry = addMonths(start, lt ? 36 : 6);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(licences).where(eq(licences.facilityId, f.id));
  const number = `LIC-${(f.facilityCode || "X").replace("HeFRA-", "")}-${start.slice(2, 4)}${String(n + 1).padStart(2, "0")}`;
  await db.insert(licences).values({ facilityId: f.id, type: lt ? "Long-Term" : "Provisional", startDate: start, expiryDate: expiry, number, verifyCode: randomCode(6), decidedBy: u.name, notes: comment || null });
  await setStatus(f, "AWAITING_SIGNATURE", { returnReason: null });
  await logEvent(f, u, `Licence APPROVED: ${lt ? "Long-Term" : "Provisional"}, ${fmtDate(start)} to ${fmtDate(expiry)}`, comment);
  await notifyFacility(f, `Your licence application has been APPROVED (${lt ? "Long-Term, 3 years" : "Provisional, 6 months"}). The licence is being signed.`);
  await notifyRole("REGISTRAR", `Licence to sign: ${f.name} (${lt ? "Long-Term" : "Provisional"})`, `/staff/facility/${f.id}`);
  await notifyRole("DEPUTY_REGISTRAR", `Licence to sign: ${f.name}`, `/staff/facility/${f.id}`);
  return { ok: "Decision recorded. Licence sent for signature." };
}

async function proposeOne(u: User, f: Facility, date: string): Promise<ActResult> {
  if (!date || date < today()) return { error: "Choose a date from today onwards." };
  await setStatus(f, "PROPOSED", { proposedDate: date });
  await logEvent(f, u, `Inspection date proposed: ${fmtDate(date)}`);
  return { ok: "Proposed." };
}
async function reviewOne(u: User, f: Facility, from: string, to: string): Promise<ActResult> {
  if (!from || !to || to < from) return { error: "Choose a valid date range." };
  await setStatus(f, "REVIEWED", { inspFrom: from, inspTo: to });
  await logEvent(f, u, `Schedule approved by Inspection Officer: ${fmtDate(from)} – ${fmtDate(to)}`);
  return { ok: "Submitted to Head, Inspection." };
}
async function endorseOne(u: User, f: Facility, teamId: number): Promise<ActResult> {
  const [t] = await db.select().from(teams).where(eq(teams.id, teamId));
  if (!t) return { error: "Choose an inspection team." };
  await setStatus(f, "SCHEDULED", { teamId });
  await logEvent(f, u, `Schedule endorsed by Head, Inspection · ${t.name}`);
  await notifyFacility(f, `Your inspection has been scheduled for ${fmtDate(f.inspFrom)} – ${fmtDate(f.inspTo)}.`);
  const m = await db.select({ id: teamMembers.userId }).from(teamMembers).where(eq(teamMembers.teamId, teamId));
  if (m.length) await db.insert(notifications).values(m.map((x) => ({ userId: x.id, message: `New inspection: ${f.name}, ${fmtDate(f.inspFrom)}`, link: `/staff/inspect/${f.id}` })));
  return { ok: "Endorsed." };
}
async function registrarOne(u: User, f: Facility): Promise<ActResult> {
  await db.update(facilities).set({ registrarApprovedBy: u.name, registrarApprovedAt: new Date() }).where(eq(facilities.id, f.id));
  await logEvent(f, u, `Inspection schedule approved by ${u.role === "DEPUTY_REGISTRAR" ? "Deputy Registrar" : "Registrar"}`);
  return { ok: "Approved." };
}

// Bulk actions from queue pages
export async function bulk(_: ActResult, fd: FormData): Promise<ActResult> {
  const u = await requireStaff();
  const kind = str(fd, "bulk");
  const ids = fd.getAll("ids").map(Number).filter(Boolean);
  if (!ids.length) return { error: "Select at least one facility." };
  const map: Record<string, { action: string; from: string }> = { propose: { action: "propose", from: "REG_APPROVED" }, review: { action: "review_schedule", from: "PROPOSED" }, endorse: { action: "endorse", from: "REVIEWED" }, registrarApprove: { action: "registrar_approve", from: "" } };
  const m = map[kind];
  if (!m || (!ACTIONS[m.action].roles.includes(u.role as Role) && !overrides(u.role))) return { error: "Your role cannot do this." };
  const rows = await db.select().from(facilities).where(inArray(facilities.id, ids));
  let done = 0; const errs: string[] = [];
  if (kind === "propose") {
    const date = str(fd, "date");
    const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(facilities).where(and(eq(facilities.proposedDate, date), eq(facilities.region, u.region || "")));
    if (n + ids.length > 6) errs.push(`Capacity warning: ${n + ids.length} visits proposed in ${u.region} on ${fmtDate(date)}.`);
  }
  for (const f of rows) {
    if (!(await canSee(u, f)) || (m.from && f.status !== m.from) || !ACTIONS[m.action].from.includes(f.status)) { errs.push(`${f.name} skipped`); continue; }
    const r = kind === "propose" ? await proposeOne(u, f, str(fd, "date"))
      : kind === "review" ? await reviewOne(u, f, str(fd, "from"), str(fd, "to"))
      : kind === "endorse" ? await endorseOne(u, f, Number(str(fd, "team")))
      : await registrarOne(u, f);
    if (r?.error) return { error: r.error };
    done++;
  }
  if (done && kind === "propose") await notifyRole("INSPECTION_OFFICER", `${done} proposed inspection date(s) from ${u.region}`, "/staff/queue/review-schedule");
  if (done && kind === "review") await notifyRole("INSPECTION_HEAD", `${done} schedule(s) to endorse`, "/staff/queue/endorse");
  if (done && kind === "endorse") { await notifyRole("REGISTRAR", `${done} inspection schedule(s) endorsed – approval runs in parallel`, "/staff/queue/registrar-schedules"); await notifyRole("REGIONAL_HEAD", `${done} inspection(s) scheduled`, "/staff/queue/scheduled"); }
  revalidatePath("/staff", "layout");
  return { ok: `${done} updated.${errs.length ? " " + errs.join("; ") : ""}` };
}

export async function markAllRead() {
  const u = await requireStaff();
  await db.update(notifications).set({ read: true }).where(eq(notifications.userId, u.id));
  revalidatePath("/staff", "layout");
}
