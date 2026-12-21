import "server-only";
import { and, eq, isNull, desc, inArray } from "drizzle-orm";
import { db, facilityForms, documents, payments, type Facility } from "@/db";
import { getSetting } from "./server";
import { docTypesFor, needFor, getType } from "./catalog";
import { DEFAULT_LISTS, SECTIONS, sectionState, isAlliedType, scopeFor, type AppForm, type Lists } from "./appform";

export async function getForm(facilityId: number): Promise<AppForm> {
  const [r] = await db.select().from(facilityForms).where(eq(facilityForms.facilityId, facilityId));
  return (r?.data ?? {}) as AppForm;
}
export async function getLists(): Promise<Lists> {
  const out = { ...DEFAULT_LISTS };
  for (const k of Object.keys(DEFAULT_LISTS) as (keyof Lists)[]) {
    try { const v = JSON.parse(await getSetting(`form_${k}`, "")); if (Array.isArray(v) && v.length) (out as Record<string, unknown>)[k] = v; } catch {}
  }
  return out;
}
// Current (not superseded) documents of a facility
export const currentDocs = (facilityId: number) =>
  db.select({ id: documents.id, kind: documents.kind, filename: documents.filename, createdAt: documents.createdAt, expiresAt: documents.expiresAt, issuedAt: documents.issuedAt, version: documents.version, updatedAt: documents.updatedAt, editedAt: documents.editedAt })
    .from(documents).where(and(eq(documents.facilityId, facilityId), isNull(documents.supersededAt))).orderBy(documents.kind);

export const EDITABLE = ["DRAFT", "RETURNED"];

// Everything that decides whether the Submit button is available
export async function readiness(f: Facility) {
  const [form, docs, dts, pays] = await Promise.all([
    getForm(f.id), currentDocs(f.id), docTypesFor(f.type),
    db.select().from(payments).where(and(eq(payments.facilityId, f.id), inArray(payments.status, ["confirmed", "pending", "awaiting"]))).orderBy(desc(payments.id)),
  ]);
  const since = f.renewal ? f.statusAt : null; // renewals need a fresh payment
  const fresh = pays.filter((p) => !since || p.createdAt >= since);
  const online = fresh.find((p) => p.status === "confirmed");
  const bank = fresh.find((p) => p.status === "pending");
  const awaiting = fresh.find((p) => p.status === "awaiting");
  const have = new Set(docs.map((d) => d.kind));
  const docRows = dts.map((d) => ({ name: d.name, need: needFor(d, f.ownership), uploaded: have.has(d.name) }));
  const missingMandatory = docRows.filter((d) => d.need === "mandatory" && !d.uploaded);
  const missingExpected = docRows.filter((d) => d.need === "expected" && !d.uploaded);
  const [t, lists] = await Promise.all([getType(f.type), getLists()]);
  const scope = scopeFor(t?.services ?? [], lists.catalog);
  const allied = isAlliedType(f.type, t?.groupName) || scope.allied.length > 0;
  const docsOk = missingMandatory.length === 0;
  const sections = SECTIONS.map((sec) => ({ key: sec.key, title: sec.title, state: sectionState(form, sec.key, { allied, docsOk, scope }) }));
  const payOk = f.status === "RETURNED" || !!online || !!bank;
  const filled = sections.filter((x) => x.state !== "todo").length;
  const checks = [
    ...sections.filter((x) => x.state !== "na").map((x) => ({ key: x.key, label: x.title, ok: x.state === "done", detail: x.key === "documents" ? (missingMandatory.length ? `Missing: ${missingMandatory.map((d) => d.name).join(", ")}` : missingExpected.length ? `${missingExpected.length} required document(s) not yet uploaded – not mandatory for ${f.ownership}` : "All uploaded") : x.state === "done" ? "Filled" : "Not filled", href: `/portal/application/${x.key}` })),
    { key: "payment", label: "Payment", ok: payOk, detail: f.status === "RETURNED" ? "Already paid" : online ? `Paid on Ghana.gov (${online.receiptNo})` : bank ? `Bank receipt ${bank.receiptNo} uploaded – Finance confirms after you submit` : awaiting ? "Ghana.gov payment started but not completed" : "Pay on Ghana.gov, or upload your bank receipt", href: "/portal/application#payment" },
  ];
  const pct = Math.round((filled / sections.length) * 100);
  return { form, docs, docRows, missingExpected, sections, allied, scope, checks, online, bank, awaiting, pct, canSubmit: checks.every((c) => c.ok) };
}
