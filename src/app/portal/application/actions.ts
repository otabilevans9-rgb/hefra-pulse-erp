"use server";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, facilities, facilityForms, payments } from "@/db";
import { requireManager } from "@/lib/auth";
import { logEvent, notifyFacility, notifyRole, setStatus, feeBreakdown } from "@/lib/server";
import { getForm, readiness, EDITABLE, getLists } from "@/lib/application";
import { sectionDef, DAYS, normPin, fullName, scopeFor, type AppForm, type Row, type Hours } from "@/lib/appform";
import { ownershipTypes, getType } from "@/lib/catalog";
import { createInvoice } from "@/lib/gateway";
import { RX } from "@/lib/util";
import { saveFile } from "../actions";
import type { ActResult } from "@/components/ActForm";

async function mine(fd: FormData, needEditable = true) {
  const u = await requireManager();
  const [f] = await db.select().from(facilities).where(and(eq(facilities.id, Number(fd.get("facilityId"))), eq(facilities.managerId, u.id)));
  if (!f) throw new Error("Facility not found");
  if (needEditable && !EDITABLE.includes(f.status)) throw new Error("This application has been submitted and can no longer be changed.");
  return { u, f };
}
async function store(facilityId: number, form: AppForm, by: string) {
  await db.insert(facilityForms).values({ facilityId, data: form, updatedBy: by, updatedAt: new Date() })
    .onConflictDoUpdate({ target: facilityForms.facilityId, set: { data: form, updatedBy: by, updatedAt: new Date() } });
}
const done = (msg: string): ActResult => { revalidatePath("/portal", "layout"); return { ok: msg }; };
const wrap = (fn: (fd: FormData) => Promise<ActResult>) => async (_: ActResult, fd: FormData): Promise<ActResult> => {
  try { return await fn(fd); } catch (e) {
    if (String((e as { digest?: string }).digest ?? "").startsWith("NEXT_REDIRECT")) throw e;
    return { error: (e as Error).message };
  }
};

// ---- list rows and single-record sections (owners, PIC, staff, equipment, ...)
export const saveRow = wrap(async (fd) => {
  const { u, f } = await mine(fd);
  const key = String(fd.get("section")), def = sectionDef(key);
  if (!def?.fields) return { error: "Unknown section." };
  const form = await getForm(f.id);
  const idx = Number(fd.get("index") ?? -1);
  const list = def.mode === "list" ? [...((form[key as "owners"] as Row[] | undefined) ?? [])] : [];
  const old: Row = def.mode === "single" ? ((form[key as "pic"] as Row) ?? {}) : idx >= 0 ? list[idx] ?? {} : {};
  const row: Row = {};
  const yr = new Date().getFullYear();
  for (const fdef of def.fields) {
    const raw = fd.get(fdef.key);
    if (fdef.type === "checkbox") { row[fdef.key] = raw === "on"; continue; }
    if (fdef.type === "file") {
      const file = raw as File | null;
      if (file && file.size) {
        const r = await saveFile(f.id, `${fdef.label.replace(/ file$/i, "")} (${String(fd.get("nationality") || "applicant")})`, file, u.name);
        if ("error" in r) return { error: `${fdef.label}: ${r.error}` };
        row[fdef.key] = r.id;
      } else row[fdef.key] = old[fdef.key] ?? null;
      if (fdef.required && !row[fdef.key]) return { error: `Attach the ${fdef.label.toLowerCase()}.` };
      continue;
    }
    let v = String(raw ?? "").trim();
    if (fdef.type === "pin") v = normPin(v);
    if (["surname", "otherNames", "title", "nationality", "town", "district", "region"].includes(fdef.key)) v = v.toUpperCase();
    if (!v) { if (fdef.required) return { error: `${fdef.label} is required.` }; row[fdef.key] = ""; continue; }
    if (fdef.type === "tel" && !RX.phone.test(v)) return { error: `${fdef.label}: enter a 10-digit Ghana number, e.g. 0244123456.` };
    if (fdef.type === "email" && !RX.email.test(v)) return { error: `${fdef.label}: enter a valid email address.` };
    if (fdef.type === "year") { const n = Number(v); if (!(n >= 1950 && n <= yr)) return { error: `${fdef.label}: enter a year between 1950 and ${yr}.` }; row[fdef.key] = n; continue; }
    if (fdef.type === "number") { const n = Number(v); if (!(n >= 0) || !Number.isInteger(n)) return { error: `${fdef.label}: enter a whole number.` }; row[fdef.key] = n; continue; }
    if (fdef.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return { error: `${fdef.label}: enter a valid date.` };
    row[fdef.key] = v.slice(0, 1000);
  }
  if (row.issueDate && row.expiryDate && String(row.expiryDate) <= String(row.issueDate)) return { error: "The expiry date must be after the issue date." };
  if (key === "staff" && row.qualYear && row.regYear && Number(row.regYear) < Number(row.qualYear)) return { error: "Registration year cannot be before the qualification year." };
  row.verified = (fd.get("verified") as string) || null;
  if (key === "staff" && list.some((r, i) => i !== idx && r.regNo === row.regNo)) return { error: `${row.regNo} is already on your staff list.` };
  if (def.mode === "single") {
    (form as Record<string, unknown>)[key] = row;
    if (key === "pic") await db.update(facilities).set({ picName: fullName(row), picPin: String(row.pin) }).where(eq(facilities.id, f.id));
  } else {
    if (idx >= 0 && idx < list.length) list[idx] = row; else list.push(row);
    (form as Record<string, unknown>)[key] = list;
  }
  await store(f.id, form, u.name);
  return done(def.mode === "single" ? "Saved." : idx >= 0 ? "Row updated." : "Added.");
});

export async function deleteRow(fd: FormData) {
  const { u, f } = await mine(fd);
  const key = String(fd.get("section")), idx = Number(fd.get("index"));
  const form = await getForm(f.id);
  const list = [...((form[key as "owners"] as Row[] | undefined) ?? [])];
  list.splice(idx, 1);
  (form as Record<string, unknown>)[key] = list;
  await store(f.id, form, u.name);
  revalidatePath("/portal", "layout");
}

export const saveHours = wrap(async (fd) => {
  const { u, f } = await mine(fd);
  const days: Hours["days"] = {};
  for (const d of DAYS) {
    const allDay = fd.get(`${d}_24`) === "on", closed = fd.get(`${d}_closed`) === "on";
    const open = String(fd.get(`${d}_open`) || ""), close = String(fd.get(`${d}_close`) || "");
    if (!closed && !allDay && (!/^\d{2}:\d{2}$/.test(open) || !/^\d{2}:\d{2}$/.test(close))) return { error: `${d}: enter opening and closing times, or tick Closed or 24 hours.` };
    days[d] = { open: allDay ? "00:00" : open, close: allDay ? "23:59" : close, closed, allDay };
  }
  if (DAYS.every((d) => days[d].closed)) return { error: "The facility must open on at least one day." };
  const form = await getForm(f.id);
  form.hours = { days, publicHolidays: fd.get("publicHolidays") === "on" };
  await store(f.id, form, u.name);
  return done("Business hours saved.");
});

// Services: only those in the facility type's scope; mandatory ones are always included
export const saveChecklist = wrap(async (fd) => {
  const { u, f } = await mine(fd);
  const key = String(fd.get("section")) as "allied" | "services";
  if (!["allied", "services"].includes(key)) return { error: "Unknown section." };
  const [lists, t] = await Promise.all([getLists(), getType(f.type)]);
  const scope = scopeFor(t?.services ?? [], lists.catalog)[key];
  if (!scope.length) return { error: "HeFRA has not set the services for your facility type yet. Contact HeFRA." };
  const allowed = new Set(scope.map((x) => x.name));
  const picked = new Set(fd.getAll("item").map(String).filter((x) => allowed.has(x)));
  scope.filter((x) => x.mandatory).forEach((x) => picked.add(x.name));
  const form = await getForm(f.id);
  form[key] = scope.map((x) => x.name).filter((n) => picked.has(n));
  await store(f.id, form, u.name);
  const extra = form[key]!.length - scope.filter((x) => x.mandatory).length;
  return done(`Saved: ${scope.filter((x) => x.mandatory).length} mandatory service(s)${extra ? ` and ${extra} additional` : ""}.`);
});

export const fillCounts = wrap(async (fd) => {
  const { u, f } = await mine(fd);
  const form = await getForm(f.id);
  const m = new Map<string, { ft: number; pt: number }>();
  for (const s of form.staff ?? []) { const k = String(s.specialty || "Other"); const c = m.get(k) ?? { ft: 0, pt: 0 }; s.fullTime ? c.ft++ : c.pt++; m.set(k, c); }
  if (!m.size) return { error: "Add your professional staff first." };
  const others = (form.counts ?? []).filter((r) => !m.has(String(r.cadre)));
  form.counts = [...[...m].map(([cadre, c]) => ({ cadre, specify: c.pt ? `${c.ft} full time, ${c.pt} part time` : "", profType: "Health Professional Employees", count: c.ft + c.pt })), ...others];
  await store(f.id, form, u.name);
  return done(`Counted ${m.size} staff type(s) from your staff list.`);
});

export const saveBasics = wrap(async (fd) => {
  const { u, f } = await mine(fd);
  const ownership = String(fd.get("ownership") || "");
  if (!(await ownershipTypes()).includes(ownership)) return { error: "Choose the ownership type." };
  const beds = Number(fd.get("beds") || 0);
  if (!Number.isInteger(beds) || beds < 0) return { error: "Bed capacity must be 0 or more." };
  await db.update(facilities).set({ ownership, beds }).where(eq(facilities.id, f.id));
  if (ownership !== f.ownership) await logEvent(f, u, `Ownership type set to ${ownership}`);
  return done("Saved.");
});

// ---- payment
export async function payOnline(fd: FormData) {
  const { u, f } = await mine(fd, false);
  if (!["DRAFT", "SUBMITTED"].includes(f.status)) redirect("/portal/application");
  const r = await createInvoice(f, u);
  redirect(r.url);
}
export const uploadReceipt = wrap(async (fd) => {
  const { u, f } = await mine(fd, false);
  if (!["DRAFT", "SUBMITTED"].includes(f.status)) return { error: "No payment is due right now." };
  const receiptNo = String(fd.get("receiptNo") || "").trim().toUpperCase(), method = String(fd.get("method") || "Bank deposit"), bank = String(fd.get("bank") || "").trim();
  if (receiptNo.length < 4) return { error: "Enter the receipt or transaction number." };
  const [dup] = await db.select({ id: payments.id }).from(payments).where(eq(payments.receiptNo, receiptNo));
  if (dup) return { error: "This receipt number has already been used. Check the number or contact Finance." };
  const [open] = await db.select({ id: payments.id }).from(payments).where(and(eq(payments.facilityId, f.id), eq(payments.status, "pending")));
  if (open) return { error: "A bank receipt is already waiting for Finance. Wait for it to be confirmed or rejected." };
  const file = await saveFile(f.id, "Payment receipt", fd.get("file") as File, u.name);
  if ("error" in file) return { error: file.error };
  const fee = await feeBreakdown(f);
  await db.insert(payments).values({ facilityId: f.id, purpose: f.renewal ? "renewal/re-inspection" : "application", amount: fee.total, breakdown: fee.items, method: bank ? `${method} – ${bank}` : method, receiptNo, documentId: file.id, status: "pending" });
  await logEvent(f, u, `Bank payment receipt uploaded (${method}, ${receiptNo})`);
  if (f.status === "SUBMITTED") {
    await setStatus(f, "PAYMENT_UPLOADED");
    await notifyRole("FINANCE_OFFICER", `Payment evidence to confirm: ${f.name}${f.express ? " (express)" : ""}`, `/staff/facility/${f.id}`);
    return done("Receipt uploaded. Finance will confirm it.");
  }
  return done("Receipt uploaded. You can now submit your application; Finance confirms the payment after you submit.");
});

// ---- submit
export const submitApplication = wrap(async (fd) => {
  const { u, f } = await mine(fd);
  const r = await readiness(f);
  if (!r.canSubmit) return { error: `Complete these first: ${r.checks.filter((c) => !c.ok).map((c) => c.label).join(", ")}.` };
  const wasReturned = f.status === "RETURNED";
  const next = wasReturned || r.online ? "PAID" : "PAYMENT_UPLOADED";
  await setStatus(f, next, { returnReason: null, submittedAt: new Date() });
  await logEvent(f, u, wasReturned ? "Corrected application resubmitted" : `Application submitted (${r.online ? "paid on Ghana.gov" : "bank receipt awaiting Finance"})`, r.missingExpected.length ? `Not uploaded (not mandatory for ${f.ownership}): ${r.missingExpected.map((d) => d.name).join(", ")}` : null);
  if (next === "PAID") {
    await notifyRole("REGISTRATION_OFFICER", `${wasReturned ? "Corrected application" : "New paid application"} ready for validation: ${f.name}`, `/staff/facility/${f.id}`);
    await notifyFacility(f, wasReturned ? "Your corrected application is back with Registration." : "Application submitted. Payment was received on Ghana.gov, so Registration can begin review.");
  } else {
    await notifyRole("FINANCE_OFFICER", `Payment evidence to confirm: ${f.name}${f.express ? " (express)" : ""}`, `/staff/facility/${f.id}`);
    await notifyRole("REGISTRATION_OFFICER", `New application (view only until Finance confirms payment): ${f.name}`, `/staff/facility/${f.id}`);
    await notifyFacility(f, "Application submitted. Registration can see it now and will begin review as soon as Finance confirms your bank payment.");
  }
  redirect("/portal?submitted=1");
});

// Bulk entry: upload the filled Excel template for a list section
export const importRows = wrap(async (fd) => {
  const { u, f } = await mine(fd);
  const key = String(fd.get("section")), def = sectionDef(key);
  if (!def || def.mode !== "list") return { error: "Unknown form." };
  const file = fd.get("file") as File | null;
  if (!file || !file.size) return { error: "Choose the filled Excel template." };
  if (file.size > 5 * 1024 * 1024) return { error: "The file is larger than 5 MB." };
  if (!/\.xlsx$/i.test(file.name)) return { error: "Upload the .xlsx template (Excel workbook)." };
  const { readTemplate } = await import("@/lib/templates");
  const { formOpts } = await import("@/lib/formopts");
  const r = await readTemplate(await file.arrayBuffer(), key, formOpts(await getLists()), { id: f.id, code: f.facilityCode });
  if ("error" in r) return { error: r.error };
  if (r.errors.length) return { error: `Nothing was imported. Fix these rows and upload again: ${r.errors.slice(0, 8).join("; ")}${r.errors.length > 8 ? ` … and ${r.errors.length - 8} more` : ""}.` };
  if (!r.rows.length) return { error: "The template has no rows filled in." };
  const form = await getForm(f.id);
  const replace = fd.get("mode") === "replace";
  const existing = replace ? [] : ((form[key as "owners"] as Row[] | undefined) ?? []);
  if (key === "staff") {
    const seen = new Set(existing.map((x) => x.regNo));
    const dup = r.rows.filter((x) => { const d = seen.has(x.regNo); seen.add(x.regNo); return d; });
    if (dup.length) return { error: `Duplicate registration number(s): ${dup.map((d) => d.regNo).join(", ")}. Each staff member can appear once.` };
  }
  // look PINs up in the gazettes so imported staff show as verified
  const pinKey = def.fields!.find((x) => x.type === "pin")?.key;
  if (pinKey) { const { lookupPin } = await import("@/lib/registry"); for (const row of r.rows) { const h = row[pinKey] ? await lookupPin(String(row[pinKey])) : null; row.verified = h ? `${h.source}${h.placeOfWork ? ` · ${h.placeOfWork}` : ""}` : null; } }
  (form as Record<string, unknown>)[key] = [...existing, ...r.rows];
  await store(f.id, form, u.name);
  await logEvent(f, u, `${def.title}: ${r.rows.length} row(s) imported from Excel${replace ? " (replaced the list)" : ""}`);
  return done(`${r.rows.length} row(s) imported${replace ? "; the previous list was replaced" : ""}.${def.fields!.some((x) => x.type === "file") ? " Open each row with Edit to attach its files." : ""}`);
});
