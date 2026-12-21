"use server";
import { and, eq, desc, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { db, facilities, payments, documents, notifications, licences } from "@/db";
import { requireManager } from "@/lib/auth";
import { feeBreakdown, logEvent, notifyFacility, notifyRole, setStatus } from "@/lib/server";
import { DISTRICTS } from "@/lib/ref";
import { activeTypes, docTypesFor } from "@/lib/catalog";
import { RX } from "@/lib/util";
import type { ActResult } from "@/components/ActForm";

const MAX = 4 * 1024 * 1024;
const OK_MIME = ["application/pdf", "image/jpeg", "image/png", "image/webp", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

async function owned(fd: FormData) {
  const u = await requireManager();
  const id = Number(fd.get("facilityId"));
  const [f] = await db.select().from(facilities).where(and(eq(facilities.id, id), eq(facilities.managerId, u.id)));
  if (!f) throw new Error("Facility not found");
  return { u, f };
}
export async function saveFile(facilityId: number, kind: string, file: File, by: string, expiresAt?: string | null, issuedAt?: string | null) {
  if (!file || file.size === 0) return { error: "Choose a file." } as const;
  if (file.size > MAX) return { error: "File is larger than 4 MB." } as const;
  if (!OK_MIME.includes(file.type)) return { error: "Use PDF, Word, JPG or PNG." } as const;
  const [d] = await db.insert(documents).values({ facilityId, kind, filename: file.name.slice(0, 200), mime: file.type, size: file.size, data: Buffer.from(await file.arrayBuffer()), uploadedBy: by, expiresAt: expiresAt || null, issuedAt: issuedAt || null }).returning({ id: documents.id });
  return { id: d.id } as const;
}

export async function uploadPayment(_: ActResult, fd: FormData): Promise<ActResult> {
  const { u, f } = await owned(fd);
  if (f.status !== "SUBMITTED") return { error: "No payment is due right now." };
  const receiptNo = String(fd.get("receiptNo") || "").trim().toUpperCase();
  const method = String(fd.get("method") || "");
  if (receiptNo.length < 4) return { error: "Enter the receipt or transaction number." };
  const [dup] = await db.select({ id: payments.id }).from(payments).where(eq(payments.receiptNo, receiptNo));
  if (dup) return { error: "This receipt number has already been used. Check the number or contact Finance." };
  const file = await saveFile(f.id, "Payment receipt", fd.get("file") as File, u.name);
  if ("error" in file) return { error: file.error };
  const fee = await feeBreakdown(f);
  await db.insert(payments).values({ facilityId: f.id, purpose: f.renewal ? "renewal/re-inspection" : "application", amount: fee.total, breakdown: fee.items, method, receiptNo, documentId: file.id, status: "pending" });
  await setStatus(f, "PAYMENT_UPLOADED");
  await logEvent(f, u, `Payment evidence uploaded (${method}, ${receiptNo})`);
  await notifyRole("FINANCE_OFFICER", `Payment evidence to confirm: ${f.name}${f.express ? " (express)" : ""}`, `/staff/facility/${f.id}`);
  revalidatePath("/portal", "layout");
  return { ok: "Receipt uploaded. Finance will confirm it." };
}

export async function requestExpress(_: ActResult, fd: FormData): Promise<ActResult> {
  const { u, f } = await owned(fd);
  if (!["DRAFT", "SUBMITTED"].includes(f.status)) return { error: "Express inspection can be requested before payment." };
  await db.update(facilities).set({ express: true }).where(eq(facilities.id, f.id));
  await logEvent(f, u, "Applied for express inspection");
  revalidatePath("/portal", "layout");
  return { ok: "Express inspection added. Your fee has been updated." };
}

// Shared date checks for an uploaded document, following the rules IT set for its type
async function docDates(f: { type: string }, kind: string, fd: FormData) {
  const exp = String(fd.get("expiresAt") || ""), iss = String(fd.get("issuedAt") || "");
  const dt = (await docTypesFor(f.type)).find((d) => d.name === kind);
  if (exp && !/^\d{4}-\d{2}-\d{2}$/.test(exp)) return { error: "Enter a valid expiry date." };
  if (iss && !/^\d{4}-\d{2}-\d{2}$/.test(iss)) return { error: "Enter a valid issue date." };
  if (dt?.issueMandatory && !iss) return { error: `Enter the date the ${kind} was issued.` };
  if (dt?.expiryMandatory && !exp) return { error: `${kind} has an expiry date. Enter it so we can remind you before it lapses.` };
  if (iss && iss > new Date().toISOString().slice(0, 10)) return { error: "The issue date cannot be in the future." };
  if (iss && exp && exp <= iss) return { error: "The expiry date must be after the issue date." };
  return { exp: dt && !dt.askExpiry && kind !== "Other" ? null : exp || null, iss: dt && !dt.askIssue ? null : iss || null };
}
async function currentDoc(facilityId: number, kind: string) {
  const [d] = await db.select({ id: documents.id }).from(documents).where(and(eq(documents.facilityId, facilityId), eq(documents.kind, kind), isNull(documents.supersededAt)));
  return d;
}

// New document. Each document type can be uploaded once; afterwards use Update (renewed copy) or Edit (fix a mistake).
export async function uploadDocument(_: ActResult, fd: FormData): Promise<ActResult> {
  const { u, f } = await owned(fd);
  let kind = String(fd.get("kind") || "");
  const dts = await docTypesFor(f.type);
  if (kind === "Other") {
    const title = String(fd.get("title") || "").trim();
    if (title.length < 3) return { error: "Give the document a name." };
    if (dts.some((d) => d.name.toLowerCase() === title.toLowerCase())) return { error: `${title} is in the document list – choose it from the list instead.` };
    kind = `Other – ${title.slice(0, 80)}`;
  } else if (!dts.some((d) => d.name === kind)) return { error: "Choose a document from the list." };
  if (await currentDoc(f.id, kind)) return { error: `${kind} is already uploaded. Use Update to upload a renewed copy, or Edit to correct it.` };
  const dd = await docDates(f, kind.startsWith("Other – ") ? "Other" : kind, fd);
  if ("error" in dd) return { error: dd.error };
  const r = await saveFile(f.id, kind, fd.get("file") as File, u.name, dd.exp, dd.iss);
  if ("error" in r) return { error: r.error };
  await logEvent(f, u, `Document uploaded: ${kind}${dd.exp ? ` (expires ${dd.exp})` : ""}`);
  revalidatePath("/portal", "layout");
  return { ok: `${kind} uploaded.` };
}

// Update: a renewed copy. The old file is kept as history and the new one is marked "Updated".
export async function updateDocument(_: ActResult, fd: FormData): Promise<ActResult> {
  const { u, f } = await owned(fd);
  const [old] = await db.select().from(documents).where(and(eq(documents.id, Number(fd.get("docId"))), eq(documents.facilityId, f.id), isNull(documents.supersededAt)));
  if (!old) return { error: "Document not found." };
  const dd = await docDates(f, old.kind.startsWith("Other – ") ? "Other" : old.kind, fd);
  if ("error" in dd) return { error: dd.error };
  const file = fd.get("file") as File;
  if (!file || !file.size) return { error: "Choose the renewed document." };
  const r = await saveFile(f.id, old.kind, file, u.name, dd.exp, dd.iss);
  if ("error" in r) return { error: r.error };
  await db.update(documents).set({ version: old.version + 1, updatedAt: new Date() }).where(eq(documents.id, r.id));
  await db.update(documents).set({ supersededAt: new Date() }).where(eq(documents.id, old.id));
  await logEvent(f, u, `Document updated: ${old.kind} (version ${old.version + 1})${dd.exp ? `, expires ${dd.exp}` : ""}`);
  revalidatePath("/portal", "layout");
  return { ok: `${old.kind} updated. The previous copy is kept in its history.` };
}

// Edit: correct a mistake (wrong file or wrong dates) while the application can still be changed.
export async function editDocument(_: ActResult, fd: FormData): Promise<ActResult> {
  const { u, f } = await owned(fd);
  if (!["DRAFT", "RETURNED"].includes(f.status)) return { error: "After submitting, use Update to send a corrected or renewed copy." };
  const [old] = await db.select().from(documents).where(and(eq(documents.id, Number(fd.get("docId"))), eq(documents.facilityId, f.id), isNull(documents.supersededAt)));
  if (!old) return { error: "Document not found." };
  const dd = await docDates(f, old.kind.startsWith("Other – ") ? "Other" : old.kind, fd);
  if ("error" in dd) return { error: dd.error };
  const file = fd.get("file") as File | null;
  const set: Partial<typeof old> = { issuedAt: dd.iss, expiresAt: dd.exp, editedAt: new Date() };
  if (dd.exp !== old.expiresAt) set.remindersSent = [];
  if (file && file.size) {
    const r = await saveFile(f.id, "__tmp", file, u.name);
    if ("error" in r) return { error: r.error };
    const [n] = await db.select().from(documents).where(eq(documents.id, r.id));
    Object.assign(set, { filename: n.filename, mime: n.mime, size: n.size, data: n.data });
    await db.delete(documents).where(eq(documents.id, r.id));
  }
  await db.update(documents).set(set).where(eq(documents.id, old.id));
  await logEvent(f, u, `Document edited: ${old.kind}${file && file.size ? " (file replaced)" : " (dates corrected)"}`);
  revalidatePath("/portal", "layout");
  return { ok: `${old.kind} corrected.` };
}

export async function resubmit(_: ActResult, fd: FormData): Promise<ActResult> {
  const { u, f } = await owned(fd);
  if (f.status !== "RETURNED") return { error: "Nothing to resubmit." };
  const note = String(fd.get("note") || "").trim();
  const file = fd.get("file") as File | null;
  if (file && file.size) { const r = await saveFile(f.id, String(fd.get("kind") || "Corrected document"), file, u.name); if ("error" in r) return { error: r.error }; }
  await setStatus(f, "PAID", { returnReason: null });
  await logEvent(f, u, "Corrected application resubmitted", note);
  await notifyRole("REGISTRATION_OFFICER", `Corrected application resubmitted: ${f.name}`, `/staff/facility/${f.id}`);
  revalidatePath("/portal", "layout");
  return { ok: "Resubmitted to the Registration Officer." };
}

export async function correctInfo(_: ActResult, fd: FormData): Promise<ActResult> {
  const { u, f } = await owned(fd);
  if (f.status !== "LIC_RETURNED") return { error: "No correction requested." };
  const type = String(fd.get("type")), district = String(fd.get("district")), town = String(fd.get("town")).trim(), addr = String(fd.get("digitalAddress")).trim().toUpperCase();
  const beds = Number(fd.get("beds") || 0);
  if (!(await activeTypes()).some((t) => t.name === type)) return { error: "Choose a facility type." };
  if (!DISTRICTS[f.region].includes(district)) return { error: "Choose a district." };
  if (!RX.digitalAddress.test(addr)) return { error: "Digital address format: GA-123-4567." };
  const changes = [type !== f.type && `type ${f.type} → ${type}`, beds !== f.beds && `beds ${f.beds} → ${beds}`, district !== f.district && `district → ${district}`, town !== f.town && `town → ${town}`, addr !== f.digitalAddress && `address → ${addr}`].filter(Boolean).join("; ");
  await db.update(facilities).set({ type, district, town, digitalAddress: addr, beds, picName: String(fd.get("picName") || f.picName), picPin: String(fd.get("picPin") || f.picPin), corrected: true }).where(eq(facilities.id, f.id));
  await setStatus(f, "INSPECTION_COMPLETED", { returnReason: null });
  await logEvent(f, u, "Facility information corrected and resubmitted to Licensing", changes || "No field changed");
  await notifyRole("LICENSING_OFFICER", `Corrected information resubmitted: ${f.name}`, `/staff/facility/${f.id}`);
  revalidatePath("/portal", "layout");
  return { ok: "Resubmitted to Licensing." };
}

export async function startRenewal(_: ActResult, fd: FormData): Promise<ActResult> {
  const { u, f } = await owned(fd);
  if (!["LICENSED", "EXPIRED", "DENIED"].includes(f.status)) return { error: "Renewal is not open for this facility." };
  const path = f.status === "DENIED" ? "Re-inspection after denial" : String(fd.get("path"));
  const newType = String(fd.get("type") || f.type);
  if (f.status !== "DENIED") {
    const [l] = await db.select().from(licences).where(and(eq(licences.facilityId, f.id), eq(licences.status, "active"))).orderBy(desc(licences.id));
    if (l && f.status === "LICENSED") {
      const left = Math.round((Date.parse(l.expiryDate) - Date.now()) / 864e5);
      if (left > 90) return { error: `Renewal opens 90 days before expiry (${left} days left).` };
    }
  }
  if (/grade/i.test(path) && !(await activeTypes()).some((t) => t.name === newType)) return { error: "Choose the new facility type." };
  await db.update(facilities).set({ renewal: path, type: /grade/i.test(path) ? newType : f.type, express: false, corrected: false }).where(eq(facilities.id, f.id));
  await setStatus(f, "DRAFT");
  await logEvent(f, u, `Renewal started: ${path}`);
  await notifyFacility(f, `${path} started. Review your application form, pay the re-inspection fee and submit.`);
  revalidatePath("/portal", "layout");
  return { ok: "Renewal started. Review the application form, pay and submit." };
}

export async function markRead(fd: FormData) {
  const { f } = await owned(fd);
  await db.update(notifications).set({ read: true }).where(eq(notifications.facilityId, f.id));
  revalidatePath("/portal", "layout");
}


export async function switchFacility(fd: FormData) {
  const u = await requireManager();
  const id = Number(fd.get("f"));
  const [f] = await db.select({ id: facilities.id }).from(facilities).where(and(eq(facilities.id, id), eq(facilities.managerId, u.id)));
  if (f) (await cookies()).set("pulse_fac", String(f.id), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
  revalidatePath("/portal", "layout");
}
