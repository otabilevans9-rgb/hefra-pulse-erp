"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, facilities, facilityChanges } from "@/db";
import { requireStaff } from "@/lib/auth";
import { logEvent, notifyFacility, notifyRole, setStatus } from "@/lib/server";
import type { ActResult } from "@/components/ActForm";

const NAME: Record<string, string> = { upgrade: "Upgrade", downgrade: "Downgrade", pic: "Change of practitioner in charge" };

export async function reviewChange(_: ActResult, fd: FormData): Promise<ActResult> {
  const u = await requireStaff(["REGISTRATION_OFFICER", "REGISTRATION_HEAD"]);
  const id = Number(fd.get("id")), op = String(fd.get("op")), note = String(fd.get("note") || "").trim();
  const [c] = await db.select().from(facilityChanges).where(eq(facilityChanges.id, id));
  if (!c) return { error: "Request not found." };
  const [f] = await db.select().from(facilities).where(eq(facilities.id, c.facilityId));
  const officer = u.role === "REGISTRATION_OFFICER";
  if (officer && c.status !== "pending") return { error: "Already reviewed." };
  if (!officer && !["pending", "validated"].includes(c.status)) return { error: "Already decided." };
  const stamp = { reviewedBy: u.name, reviewedAt: new Date(), reviewNote: note || null };

  if (op === "reject") {
    if (note.length < 10) return { error: "Give the reason (at least 10 characters)." };
    await db.update(facilityChanges).set({ status: "rejected", ...stamp }).where(eq(facilityChanges.id, id));
    await logEvent(f, u, `${NAME[c.kind]} request not approved`, note);
    await notifyFacility(f, `Your ${NAME[c.kind].toLowerCase()} request was not approved: ${note}`);
    revalidatePath("/staff/changes"); return { ok: "Rejected and facility notified." };
  }
  // the officer approves practitioner changes; upgrades/downgrades go on to the Head of Registration
  if (officer && c.kind !== "pic") {
    await db.update(facilityChanges).set({ status: "validated", ...stamp }).where(eq(facilityChanges.id, id));
    await logEvent(f, u, `${NAME[c.kind]} request validated by Registration Officer`, note);
    await notifyRole("REGISTRATION_HEAD", `${NAME[c.kind]} request to approve: ${f.name}`, "/staff/changes");
    revalidatePath("/staff/changes"); return { ok: "Validated and sent to the Head of Registration." };
  }
  await db.update(facilityChanges).set({ status: "approved", ...stamp }).where(eq(facilityChanges.id, id));
  if (c.kind === "pic") {
    await db.update(facilities).set({ picName: c.details.toName, picPin: c.details.toPin }).where(eq(facilities.id, f.id));
    await logEvent(f, u, `Practitioner in charge changed: ${c.details.fromName || "–"} → ${c.details.toName} (${c.details.toPin})`, note);
    await notifyFacility(f, `Change of practitioner in charge approved. ${c.details.toName} (${c.details.toPin}) is now on your record.`);
  } else if (c.kind === "upgrade") {
    await db.update(facilities).set({ type: c.details.toType, renewal: `Upgrade to ${c.details.toType}`, express: false }).where(eq(facilities.id, f.id));
    await setStatus(f, "SUBMITTED");
    await logEvent(f, u, `Upgrade approved: ${c.details.fromType} → ${c.details.toType}. Re-inspection required.`, note);
    await notifyFacility(f, `Your upgrade to ${c.details.toType} was approved. Pay the re-inspection fee on your portal to be scheduled for inspection. Your current licence stays valid until the new one is issued.`);
  } else {
    await db.update(facilities).set({ type: c.details.toType }).where(eq(facilities.id, f.id));
    await logEvent(f, u, `Downgrade approved: ${c.details.fromType} → ${c.details.toType}. Licence amended.`, note);
    await notifyFacility(f, `Your downgrade to ${c.details.toType} was approved and your licence record has been amended.`);
  }
  revalidatePath("/staff/changes"); return { ok: "Approved. The facility record has been updated." };
}
