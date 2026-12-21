"use server";
import { eq, and, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, facilityTypes, documentTypes, fees, facilities, settings, notifications, users } from "@/db";
import { requireRight, requireStaff } from "@/lib/auth";
import { can, isSuper } from "@/lib/rights";
import { logEvent, notifyRole } from "@/lib/server";
import { REGIONS, DISTRICTS } from "@/lib/ref";
import { STATUS } from "@/lib/workflow";
import { STAFF_ROLES } from "@/lib/roles";
import { RX } from "@/lib/util";
import type { ActResult } from "@/components/ActForm";

const g = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const on = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "true";

// ---------- Facility types (IT Superadmin)
export async function saveFacilityType(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireRight("types.manage");
  const id = Number(fd.get("id") || 0), name = g(fd, "name"), groupName = g(fd, "groupName"), feeKey = g(fd, "feeKey"), rank = Math.round(Number(fd.get("rank")));
  if (name.length < 3) return { error: "Enter the facility type name." };
  if (groupName.length < 2) return { error: "Enter the group (e.g. Hospitals, Clinics)." };
  if (!Number.isFinite(rank) || rank < 0 || rank > 10000) return { error: "Level of care must be a number from 0 to 10000." };
  const [fee] = await db.select().from(fees).where(eq(fees.key, feeKey));
  if (!fee) return { error: "Choose the fee line this type is billed on." };
  const [dup] = await db.select({ id: facilityTypes.id }).from(facilityTypes).where(and(sql`lower(${facilityTypes.name}) = ${name.toLowerCase()}`, id ? ne(facilityTypes.id, id) : undefined));
  if (dup) return { error: "A facility type with that name already exists." };
  const active = id ? on(fd, "active") : true;
  if (id) {
    const [old] = await db.select().from(facilityTypes).where(eq(facilityTypes.id, id));
    if (!old) return { error: "Type not found." };
    await db.update(facilityTypes).set({ name, groupName, feeKey, rank, active, feeAssumed: false }).where(eq(facilityTypes.id, id));
    if (old.name !== name) {
      // keep facilities and document rules pointing at the renamed type
      await db.update(facilities).set({ type: name }).where(eq(facilities.type, old.name));
      await db.execute(sql`update document_types set applies_to = (select coalesce(jsonb_agg(case when v = ${old.name} then ${name} else v end), '[]'::jsonb) from jsonb_array_elements_text(applies_to) v) where applies_to ? ${old.name}`);
    }
    await logEvent(null, me, `Updated facility type "${name}"${old.name !== name ? ` (renamed from "${old.name}")` : ""}${old.active !== active ? (active ? " – reactivated" : " – retired") : ""}`);
  } else {
    await db.insert(facilityTypes).values({ name, groupName, feeKey, rank });
    await logEvent(null, me, `Created facility type "${name}" (${groupName}, billed on ${fee.name})`);
  }
  revalidatePath("/staff/admin/types");
  return { ok: id ? "Facility type saved." : `“${name}” created. Facilities can now choose it when registering.` };
}

// ---------- Document requirements (Superadmin full, IT Admin limited)
export async function saveDocType(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireRight("docs.edit", "docs.manage");
  const full = can(me.role, "docs.manage");
  const id = Number(fd.get("id") || 0), name = g(fd, "name"), description = g(fd, "description") || null;
  if (name.length < 3) return { error: "Enter the document name." };
  const [dup] = await db.select({ id: documentTypes.id }).from(documentTypes).where(and(sql`lower(${documentTypes.name}) = ${name.toLowerCase()}`, id ? ne(documentTypes.id, id) : undefined));
  if (dup) return { error: "A document with that name already exists." };
  const askIssue = on(fd, "askIssue"), askExpiry = on(fd, "askExpiry");
  const v = {
    name, description,
    askIssue, issueMandatory: askIssue && on(fd, "issueMandatory"),
    askExpiry, expiryMandatory: askExpiry && on(fd, "expiryMandatory"),
    sort: Math.round(Number(fd.get("sort") || 100)) || 100,
  };
  const scope = { required: on(fd, "required"), active: id ? on(fd, "active") : true, appliesTo: fd.getAll("appliesTo").map(String).filter(Boolean), exemptOwnership: on(fd, "required") ? fd.getAll("exemptOwnership").map(String).filter(Boolean) : [] };
  const [old] = id ? await db.select().from(documentTypes).where(eq(documentTypes.id, id)) : [];
  if (id && !old) return { error: "Document not found." };
  if (!full) {
    // IT Admin: may add optional documents and edit wording/date rules; cannot make required, retire or re-scope
    if (!id && scope.required) return { error: "Only the IT Superadmin can make a document required. Add it as optional, then ask them." };
    if (old && (scope.required !== old.required || scope.active !== old.active || JSON.stringify([...scope.appliesTo].sort()) !== JSON.stringify([...old.appliesTo].sort())))
      return { error: "Only the IT Superadmin can change whether a document is required, which facility types it applies to, or retire it." };
    if (!id) scope.appliesTo = scope.appliesTo; // IT Admin can set scope when adding an optional document
  }
  if (id) {
    await db.update(documentTypes).set({ ...v, ...scope }).where(eq(documentTypes.id, id));
    if (old.name !== name) await db.execute(sql`update documents set kind = ${name} where kind = ${old.name}`);
    await logEvent(null, me, `Updated document requirement "${name}"`, describe({ ...v, ...scope }));
  } else {
    await db.insert(documentTypes).values({ ...v, ...scope });
    await logEvent(null, me, `Added document requirement "${name}"`, describe({ ...v, ...scope }));
  }
  revalidatePath("/staff/admin/documents");
  return { ok: "Saved. Facilities see the change on their next upload." };
}
function describe(d: { required: boolean; askIssue: boolean; issueMandatory: boolean; askExpiry: boolean; expiryMandatory: boolean; appliesTo: string[]; exemptOwnership: string[]; active: boolean }) {
  return [d.required ? `required${d.exemptOwnership.length ? ` (not mandatory for ${d.exemptOwnership.join(", ")})` : ", mandatory for all"}` : "optional", d.askIssue ? `issue date ${d.issueMandatory ? "mandatory" : "optional"}` : "no issue date", d.askExpiry ? `expiry date ${d.expiryMandatory ? "mandatory" : "optional"}` : "no expiry date", d.appliesTo.length ? `applies to ${d.appliesTo.length} type(s)` : "applies to all types", d.active ? "" : "retired"].filter(Boolean).join(" · ");
}

// ---------- Fee lines (Superadmin can add lines; Finance + Superadmin edit amounts on /staff/fees)
export async function addFeeLine(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireRight("fees.edit");
  const name = g(fd, "name");
  const key = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40);
  if (name.length < 3 || !key) return { error: "Enter a name for the fee line." };
  const [dup] = await db.select({ k: fees.key }).from(fees).where(eq(fees.key, key));
  if (dup) return { error: "A fee line with that name already exists." };
  const n = (k: string) => Math.max(0, Math.round(Number(fd.get(k) || 0)) || 0);
  await db.insert(fees).values({ key, name, registration: n("registration"), processing: n("processing"), inspection: n("inspection"), licence: n("licence"), retention: n("retention"), reinspection: n("reinspection"), extraDept: n("extraDept") });
  await logEvent(null, me, `Added fee line "${name}"`);
  revalidatePath("/staff/fees");
  return { ok: `Fee line “${name}” added. Link facility types to it under Facility types.` };
}

// ---------- Facility record editing
export async function editFacility(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireRight("facility.contact", "facility.edit");
  const full = can(me.role, "facility.edit");
  const [f] = await db.select().from(facilities).where(eq(facilities.id, Number(fd.get("facilityId"))));
  if (!f) return { error: "Facility not found." };
  const reason = g(fd, "reason");
  if (reason.length < 10) return { error: "Give the reason or reference for this correction (at least 10 characters)." };
  const ch: Partial<typeof f> = {};
  const txt = (k: "name" | "town" | "digitalAddress" | "gps" | "ownerName" | "ownerPhone" | "ownerEmail" | "picName" | "picPin") => { if (fd.has(k)) { const v = g(fd, k); if ((f[k] ?? "") !== v) (ch as Record<string, unknown>)[k] = v || null; } };
  (["town", "digitalAddress", "gps", "ownerName", "ownerPhone", "ownerEmail"] as const).forEach(txt);
  if (ch.ownerPhone !== undefined && ch.ownerPhone && !RX.phone.test(ch.ownerPhone)) return { error: "Owner phone is not valid." };
  if (ch.ownerEmail && !RX.email.test(ch.ownerEmail)) return { error: "Owner email is not valid." };
  if (ch.ownerName === null || ch.ownerPhone === null || ch.town === null || ch.digitalAddress === null) return { error: "Town, digital address, owner name and phone cannot be blank." };
  if (full) {
    (["name", "picName", "picPin"] as const).forEach(txt);
    if (ch.name === null) return { error: "Facility name cannot be blank." };
    const type = g(fd, "type"), region = g(fd, "region"), district = g(fd, "district"), status = g(fd, "status");
    if (type && type !== f.type) { const [t] = await db.select().from(facilityTypes).where(eq(facilityTypes.name, type)); if (!t) return { error: "Unknown facility type." }; ch.type = type; }
    if (region && region !== f.region) { if (!REGIONS.includes(region)) return { error: "Unknown region." }; ch.region = region; }
    if (ch.region && (district || f.district) === f.district && !(DISTRICTS[ch.region] ?? []).includes(f.district)) return { error: `Choose a district in ${ch.region}.` };
    if (district && district !== f.district) { if (!(DISTRICTS[region || f.region] ?? []).includes(district)) return { error: "That district is not in the region." }; ch.district = district; }
    if (status && status !== f.status) { if (!STATUS[status]) return { error: "Unknown status." }; ch.status = status; ch.prevStatus = f.status; ch.statusAt = new Date(); }
    const beds = fd.get("beds"), depts = fd.get("extraDepts");
    if (beds !== null && Number(beds) !== f.beds) { const b = Math.round(Number(beds)); if (!(b >= 0)) return { error: "Beds must be 0 or more." }; ch.beds = b; }
    if (depts !== null && Number(depts) !== f.extraDepts) { const d = Math.round(Number(depts)); if (!(d >= 0)) return { error: "Extra departments must be 0 or more." }; ch.extraDepts = d; }
  }
  const keys = Object.keys(ch).filter((k) => k !== "prevStatus" && k !== "statusAt");
  if (!keys.length) return { error: "Nothing changed." };
  await db.update(facilities).set(ch).where(eq(facilities.id, f.id));
  await logEvent(f, me, `Record corrected by ${isSuper(me.role) ? "IT Superadmin" : "IT Admin"}: ${keys.map((k) => `${k} “${String((f as Record<string, unknown>)[k] ?? "–")}” → “${String((ch as Record<string, unknown>)[k] ?? "–")}”`).join("; ")}`, reason);
  revalidatePath(`/staff/facility/${f.id}`);
  return { ok: `Saved ${keys.length} change(s). The correction is in the audit trail.` };
}

// ---------- Announcements
export async function saveBanner(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireRight("announce");
  const text = g(fd, "banner").slice(0, 300), tone = ["info", "warn", "bad", "ok"].includes(g(fd, "tone")) ? g(fd, "tone") : "info", where = ["all", "public", "staff", "portal"].includes(g(fd, "where")) ? g(fd, "where") : "all", until = g(fd, "until");
  for (const [k, v] of [["site_banner", text], ["site_banner_tone", tone], ["site_banner_where", where], ["site_banner_until", until]] as const)
    await db.insert(settings).values({ key: k, value: v }).onConflictDoUpdate({ target: settings.key, set: { value: v } });
  await logEvent(null, me, text ? `Posted site banner: ${text}` : "Removed site banner");
  revalidatePath("/", "layout");
  return { ok: text ? "Banner is live." : "Banner removed." };
}
export async function broadcast(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireRight("announce");
  const msg = g(fd, "message"), to = g(fd, "to"), region = g(fd, "region");
  if (msg.length < 5) return { error: "Write the message." };
  let n = 0;
  if (to === "facilities" || to === "licensed") {
    const rows = await db.select({ id: facilities.id }).from(facilities).where(and(to === "licensed" ? eq(facilities.status, "LICENSED") : undefined, region ? eq(facilities.region, region) : undefined));
    if (rows.length) await db.insert(notifications).values(rows.map((r) => ({ facilityId: r.id, message: msg })));
    n = rows.length;
  } else if (to === "staff") {
    const roles = STAFF_ROLES;
    for (const r of roles) await notifyRole(r, msg, undefined, region || undefined);
    const [{ c }] = await db.select({ c: sql<number>`count(*)::int` }).from(users).where(and(ne(users.role, "FACILITY_MANAGER"), eq(users.active, true)));
    n = c;
  } else if (STAFF_ROLES.includes(to as never)) {
    await notifyRole(to, msg, undefined, region || undefined); n = 1;
  } else return { error: "Choose who receives it." };
  await logEvent(null, me, `Broadcast to ${to}${region ? ` (${region})` : ""}: ${msg}`);
  return { ok: to.startsWith("fac") || to === "licensed" ? `Sent to ${n} facilit${n === 1 ? "y" : "ies"}.` : "Sent." };
}

// ---------- Read-only SQL console (IT Superadmin)
export type SqlResult = { cols?: string[]; rows?: unknown[][]; error?: string; ms?: number; truncated?: boolean; q?: string };
const BLOCK = /\b(insert|update|delete|drop|alter|create|truncate|grant|revoke|copy|vacuum|reindex|cluster|comment|lock|call|do|set|reset|listen|notify|prepare|execute|refresh|import|security|pg_sleep|pg_read|pg_write|lo_|dblink)\b/i;
export async function runSql(_: SqlResult, fd: FormData): Promise<SqlResult> {
  const me = await requireStaff();
  if (!can(me.role, "sql")) return { error: "Only the IT Superadmin can run SQL." };
  const q = g(fd, "q").replace(/;\s*$/, "");
  if (!/^(select|with|explain)\b/i.test(q)) return { error: "Only SELECT, WITH or EXPLAIN queries are allowed.", q };
  if (q.includes(";")) return { error: "Run one statement at a time.", q };
  if (BLOCK.test(q)) return { error: "That query uses a word that is not allowed in the read-only console.", q };
  if (/password_hash/i.test(q)) return { error: "Password hashes cannot be queried.", q };
  const t = Date.now();
  try {
    const rows = await db.transaction(async (tx) => {
      await tx.execute(sql`set transaction read only`);
      await tx.execute(sql`set local statement_timeout = 8000`);
      return (await tx.execute(sql.raw(`select * from (${q}) as _q limit 1001`))) as unknown as Record<string, unknown>[];
    });
    const cols = rows.length ? Object.keys(rows[0]) : [];
    await logEvent(null, me, "Ran SQL query", q.slice(0, 500));
    return { q, cols, rows: rows.slice(0, 1000).map((r) => cols.map((c) => fmtCell(r[c]))), truncated: rows.length > 1000, ms: Date.now() - t };
  } catch (e) {
    return { q, error: (e as Error).message.replace(/^.*?error: /i, "") };
  }
}
function fmtCell(v: unknown) { return v instanceof Date ? v.toISOString() : v !== null && typeof v === "object" ? JSON.stringify(v) : v; }

// ---------- Service catalogue and per-type scopes (IT Superadmin)
export async function saveScope(typeId: number, scope: { name: string; mandatory: boolean }[]) {
  const me = await requireRight("types.manage");
  const [t] = await db.select().from(facilityTypes).where(eq(facilityTypes.id, typeId));
  if (!t) return { error: "Facility type not found." };
  const clean = scope.filter((x, i, a) => x.name && a.findIndex((y) => y.name === x.name) === i).map((x) => ({ name: String(x.name).slice(0, 120), mandatory: !!x.mandatory }));
  await db.update(facilityTypes).set({ services: clean }).where(eq(facilityTypes.id, typeId));
  await logEvent(null, me, `Service scope set for ${t.name}`, `${clean.filter((x) => x.mandatory).length} mandatory, ${clean.filter((x) => !x.mandatory).length} optional`);
  revalidatePath("/staff/admin/services");
  return { ok: `${t.name}: ${clean.filter((x) => x.mandatory).length} mandatory and ${clean.filter((x) => !x.mandatory).length} optional services saved.` };
}
export async function saveCatalog(items: { name: string; category: string; allied: boolean; level: string; pathology: boolean; radiology: boolean }[]) {
  const me = await requireRight("form.lists");
  const clean = items.map((i) => ({ name: String(i.name).trim().slice(0, 120), category: String(i.category || "Other").trim().slice(0, 60), allied: !!i.allied, level: i.level === "Specialized Services" ? "Specialized Services" : "General Services", pathology: !!i.pathology, radiology: !!i.radiology }))
    .filter((i, k, a) => i.name.length >= 2 && a.findIndex((x) => x.name.toLowerCase() === i.name.toLowerCase()) === k);
  if (!clean.length) return { error: "The catalogue cannot be empty." };
  await db.insert(settings).values({ key: "form_catalog", value: JSON.stringify(clean) }).onConflictDoUpdate({ target: settings.key, set: { value: JSON.stringify(clean) } });
  // a removed service also leaves every facility type's scope
  const names = new Set(clean.map((c) => c.name));
  for (const t of await db.select().from(facilityTypes)) { const kept = t.services.filter((x) => names.has(x.name)); if (kept.length !== t.services.length) await db.update(facilityTypes).set({ services: kept }).where(eq(facilityTypes.id, t.id)); }
  await logEvent(null, me, `Service catalogue saved (${clean.length} services)`);
  revalidatePath("/staff/admin/services");
  return { ok: `Catalogue saved: ${clean.length} services.` };
}
export async function saveFormLists(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireRight("form.lists");
  const keys = ["ownership_types", "form_equipment", "form_cadres", "form_positions", "form_condition", "form_profTypes", "form_entity"];
  for (const k of keys) {
    const lines = String(fd.get(k) ?? "").split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    const uniq = [...new Set(lines)].slice(0, 500);
    if (!uniq.length) return { error: "Lists cannot be empty." };
    await db.insert(settings).values({ key: k, value: JSON.stringify(uniq) }).onConflictDoUpdate({ target: settings.key, set: { value: JSON.stringify(uniq) } });
  }
  await logEvent(null, me, "Application form lists updated");
  revalidatePath("/", "layout");
  return { ok: "Lists saved." };
}
