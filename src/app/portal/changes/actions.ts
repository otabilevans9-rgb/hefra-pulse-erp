"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, facilities, facilityChanges } from "@/db";
import { requireManager } from "@/lib/auth";
import { activeTypes, getType } from "@/lib/catalog";
import { logEvent, notifyRole } from "@/lib/server";
import { saveFile } from "../actions";
import type { ActResult } from "@/components/ActForm";

async function owned(fd: FormData) {
  const u = await requireManager();
  const [f] = await db.select().from(facilities).where(and(eq(facilities.id, Number(fd.get("facilityId"))), eq(facilities.managerId, u.id)));
  if (!f) throw new Error("Facility not found");
  return { u, f };
}
async function hasPending(fid: number, kinds: string[]) {
  const r = await db.select({ k: facilityChanges.kind, s: facilityChanges.status }).from(facilityChanges).where(eq(facilityChanges.facilityId, fid));
  return r.some((x) => kinds.includes(x.k) && ["pending", "validated"].includes(x.s));
}

export async function requestTypeChange(_: ActResult, fd: FormData): Promise<ActResult> {
  const { u, f } = await owned(fd);
  if (!["LICENSED", "EXPIRED"].includes(f.status)) return { error: "Upgrades and downgrades are for licensed facilities. While your application is in progress, ask Registration to correct the facility type." };
  const newType = String(fd.get("newType") || ""); const reason = String(fd.get("reason") || "").trim();
  const t = (await activeTypes()).find((x) => x.name === newType);
  if (!t || newType === f.type) return { error: "Choose a different facility type." };
  const kind = t.rank > ((await getType(f.type))?.rank ?? 0) ? "upgrade" : "downgrade";
  if (reason.length < 15) return { error: "Explain the change (services added or removed, staffing, equipment) in at least 15 characters." };
  if (await hasPending(f.id, ["upgrade", "downgrade"])) return { error: "You already have an upgrade or downgrade request under review." };
  let documentId: number | null = null;
  const file = fd.get("file") as File | null;
  if (file && file.size) { const r = await saveFile(f.id, `Supporting document (${kind})`, file, u.name); if ("error" in r) return { error: r.error }; documentId = r.id; }
  await db.insert(facilityChanges).values({ facilityId: f.id, kind, details: { fromType: f.type, toType: newType }, reason, documentId, createdBy: u.name });
  await logEvent(f, u, `${kind === "upgrade" ? "Upgrade" : "Downgrade"} requested: ${f.type} → ${newType}`, reason);
  await notifyRole("REGISTRATION_OFFICER", `${kind === "upgrade" ? "Upgrade" : "Downgrade"} request: ${f.name} (${f.type} → ${newType})`, "/staff/changes");
  revalidatePath("/portal", "layout");
  return { ok: `${kind === "upgrade" ? "Upgrade" : "Downgrade"} request sent to Registration.` };
}

export async function requestPicChange(_: ActResult, fd: FormData): Promise<ActResult> {
  const { u, f } = await owned(fd);
  if (["CLOSED", "SUSPENDED"].includes(f.status)) return { error: "This facility is closed or suspended." };
  const name = String(fd.get("picName") || "").trim(), pin = String(fd.get("picPin") || "").trim().toUpperCase();
  const profession = String(fd.get("profession") || "").trim(), effective = String(fd.get("effective") || ""), reason = String(fd.get("reason") || "").trim();
  if (name.length < 5) return { error: "Enter the new practitioner's full name." };
  if (pin.length < 4) return { error: "Enter the practitioner's PIN / professional licence number." };
  if (!effective) return { error: "Choose the date the change takes effect." };
  if (await hasPending(f.id, ["pic"])) return { error: "A change of practitioner in charge is already under review." };
  const file = fd.get("file") as File | null;
  if (!file || !file.size) return { error: "Upload the new practitioner's PIN certificate." };
  const r = await saveFile(f.id, "Practitioner in charge PIN certificate", file, u.name, String(fd.get("pinExpiry") || "") || null); if ("error" in r) return { error: r.error };
  await db.insert(facilityChanges).values({ facilityId: f.id, kind: "pic", details: { fromName: f.picName ?? "", fromPin: f.picPin ?? "", toName: name, toPin: pin, profession, effective }, reason, documentId: r.id, createdBy: u.name });
  await logEvent(f, u, `Change of practitioner in charge requested: ${name} (${pin})`, reason);
  await notifyRole("REGISTRATION_OFFICER", `Change of practitioner in charge: ${f.name}`, "/staff/changes");
  revalidatePath("/portal", "layout");
  return { ok: "Request sent to Registration. The new practitioner shows on your record once approved." };
}
