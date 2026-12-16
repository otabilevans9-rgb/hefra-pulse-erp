"use server";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, compliance, facilities } from "@/db";
import { requireStaff } from "@/lib/auth";
import { logEvent, notifyRole } from "@/lib/server";
import { today } from "@/lib/util";
import type { ActResult } from "@/components/ActForm";

export async function addToSchedule(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireStaff(["COMPLIANCE_OFFICER", "COMPLIANCE_HEAD"]);
  const ids = fd.getAll("ids").map(Number).filter(Boolean); const date = String(fd.get("date") || "");
  if (!ids.length) return { error: "Select at least one facility." };
  if (!date || date < today()) return { error: "Choose a visit date from today onwards." };
  const rows = await db.select().from(facilities).where(inArray(facilities.id, ids));
  for (const f of rows) {
    const reason = f.status === "DENIED" ? "Licence denied – check operation" : f.status === "EXPIRED" ? "Licence expired" : f.status === "SUSPENDED" ? "Suspended – check closure" : "Licence expiring within 90 days";
    await db.insert(compliance).values({ facilityId: f.id, reason, visitDate: date, createdBy: me.name });
    await logEvent(f, me, `Added to compliance schedule for ${date}`, reason);
  }
  revalidatePath("/staff/compliance"); return { ok: `${rows.length} added as draft.` };
}
export async function flagFacility(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireStaff(["COMPLIANCE_OFFICER", "COMPLIANCE_HEAD"]);
  const id = Number(fd.get("facilityId")); const reason = String(fd.get("reason") || "").trim(); const date = String(fd.get("date") || "");
  const [f] = await db.select().from(facilities).where(eq(facilities.id, id));
  if (!f || reason.length < 5 || !date) return { error: "Choose a facility, give a reason and a date." };
  await db.insert(compliance).values({ facilityId: id, reason, visitDate: date, createdBy: me.name });
  await logEvent(f, me, "Flagged for compliance", reason);
  revalidatePath("/staff/compliance"); return { ok: "Flagged." };
}
export async function moveSchedule(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireStaff(["COMPLIANCE_OFFICER", "COMPLIANCE_HEAD"]);
  const op = String(fd.get("op"));
  if (op === "submit") { const r = await db.update(compliance).set({ status: "submitted" }).where(eq(compliance.status, "draft")).returning(); await notifyRole("COMPLIANCE_HEAD", `${r.length} compliance visit(s) submitted for approval`, "/staff/compliance"); await logEvent(null, me, `Submitted compliance schedule (${r.length})`); revalidatePath("/staff/compliance"); return { ok: `${r.length} submitted to Head, Compliance.` }; }
  if (op === "approve" && me.role === "COMPLIANCE_HEAD") { const r = await db.update(compliance).set({ status: "approved" }).where(eq(compliance.status, "submitted")).returning(); await notifyRole("REGISTRAR", `${r.length} compliance visit(s) approved by Head, Compliance`, "/staff/compliance"); await logEvent(null, me, `Approved compliance schedule (${r.length}) and submitted to Registrar`); revalidatePath("/staff/compliance"); return { ok: `${r.length} approved and sent to the Registrar.` }; }
  if (op === "remove") { await db.delete(compliance).where(and(eq(compliance.id, Number(fd.get("id"))), eq(compliance.status, "draft"))); revalidatePath("/staff/compliance"); return { ok: "Removed." }; }
  return { error: "Not allowed." };
}
