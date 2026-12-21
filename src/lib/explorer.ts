import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { can } from "./rights";

// Data explorer: a whitelisted query builder. Identifiers come only from this list; values are parameterised.
type Kind = "text" | "num" | "date" | "bool";
type Col = { key: string; label: string; expr: string; kind: Kind };
type Dataset = { label: string; from: string; cols: Col[]; right?: "explorer.users" };
const F = (k: string, l: string, e: string, kind: Kind = "text"): Col => ({ key: k, label: l, expr: e, kind });
const FAC = [F("facility_code", "Facility ID", "f.facility_code"), F("facility", "Facility name", "f.name"), F("type", "Facility type", "f.type"), F("region", "Region", "f.region"), F("district", "District", "f.district")];
export const DATASETS: Record<string, Dataset> = {
  facilities: { label: "Facilities", from: "facilities f", cols: [
    F("facility_code", "Facility ID", "f.facility_code"), F("name", "Name", "f.name"), F("type", "Facility type", "f.type"), F("region", "Region", "f.region"), F("district", "District", "f.district"), F("town", "Town", "f.town"),
    F("status", "Status", "f.status"), F("ownership", "Ownership", "f.ownership"), F("owner", "Owner", "f.owner_name"), F("owner_phone", "Owner phone", "f.owner_phone"), F("pic", "Practitioner in charge", "f.pic_name"),
    F("beds", "Beds", "f.beds", "num"), F("extra_depts", "Extra departments", "f.extra_depts", "num"), F("express", "Express", "f.express", "bool"), F("renewal", "Renewal type", "f.renewal"),
    F("submitted", "Submitted", "f.submitted_at::date", "date"), F("created", "Created", "f.created_at::date", "date"), F("days_in_stage", "Days in current stage", "(current_date - f.status_at::date)", "num")] },
  payments: { label: "Payments", from: "payments p join facilities f on f.id = p.facility_id", cols: [...FAC,
    F("purpose", "Purpose", "p.purpose"), F("amount", "Amount (GHS)", "p.amount", "num"), F("method", "Method", "p.method"), F("receipt", "Receipt no.", "p.receipt_no"), F("pay_status", "Payment status", "p.status"),
    F("confirmed_by", "Confirmed by", "p.confirmed_by"), F("paid_on", "Created", "p.created_at::date", "date"), F("confirmed_on", "Confirmed", "p.confirmed_at::date", "date")] },
  licences: { label: "Licences", from: "licences l join facilities f on f.id = l.facility_id", cols: [...FAC,
    F("number", "Licence number", "l.number"), F("lic_type", "Licence type", "l.type"), F("lic_status", "Licence status", "l.status"), F("start", "Start", "l.start_date", "date"), F("expiry", "Expiry", "l.expiry_date", "date"),
    F("days_left", "Days to expiry", "(l.expiry_date - current_date)", "num"), F("registrar", "Signed by Registrar", "l.registrar_signed_by"), F("board", "Signed by Board Chair", "l.board_signed_by")] },
  documents: { label: "Documents (current versions)", from: "documents d join facilities f on f.id = d.facility_id and d.superseded_at is null", cols: [...FAC,
    F("kind", "Document", "d.kind"), F("filename", "File name", "d.filename"), F("issued", "Issue date", "d.issued_at", "date"), F("expires", "Expiry date", "d.expires_at", "date"),
    F("days_left", "Days to expiry", "(d.expires_at - current_date)", "num"), F("uploaded_by", "Uploaded by", "d.uploaded_by"), F("uploaded", "Uploaded", "d.created_at::date", "date"), F("size_kb", "Size (KB)", "(d.size / 1024)", "num"), F("version", "Version", "d.version", "num"), F("updated", "Updated (renewed)", "d.updated_at::date", "date")] },
  assessments: { label: "Inspection assessments", from: "assessments a join facilities f on f.id = a.facility_id", cols: [...FAC,
    F("score", "Score %", "a.pct", "num"), F("recommendation", "Recommendation", "a.recommendation"), F("ass_status", "Status", "a.status"), F("submitted_by", "Submitted by", "a.submitted_by"), F("submitted", "Submitted", "a.submitted_at::date", "date")] },
  changes: { label: "Change requests", from: "facility_changes c join facilities f on f.id = c.facility_id", cols: [...FAC,
    F("kind", "Kind", "c.kind"), F("ch_status", "Status", "c.status"), F("reason", "Reason", "c.reason"), F("reviewed_by", "Reviewed by", "c.reviewed_by"), F("created", "Requested", "c.created_at::date", "date")] },
  compliance: { label: "Compliance visits", from: "compliance c join facilities f on f.id = c.facility_id", cols: [...FAC,
    F("reason", "Reason", "c.reason"), F("visit", "Visit date", "c.visit_date", "date"), F("c_status", "Status", "c.status"), F("created_by", "Created by", "c.created_by")] },
  events: { label: "Audit trail", from: "events e", cols: [
    F("when", "Date", "e.created_at::date", "date"), F("time", "Time", "to_char(e.created_at, 'HH24:MI')"), F("actor", "Done by", "e.actor_name"), F("role", "Role", "e.role"), F("facility", "Facility", "e.facility_name"), F("action", "Action", "e.action"), F("note", "Note", "e.note")] },
  users: { label: "User accounts", right: "explorer.users", from: "users u", cols: [
    F("username", "Username", "u.username"), F("name", "Name", "u.name"), F("role", "Role", "u.role"), F("region", "Region", "u.region"), F("email", "Email", "u.email"), F("phone", "Phone", "u.phone"),
    F("active", "Active", "u.active", "bool"), F("must_change", "Must change password", "u.must_change_password", "bool"), F("created", "Created", "u.created_at::date", "date")] },
};
export const OPS: Record<Kind, [string, string][]> = {
  text: [["contains", "contains"], ["eq", "is"], ["ne", "is not"], ["starts", "starts with"], ["empty", "is empty"], ["notempty", "is not empty"]],
  num: [["eq", "="], ["ne", "≠"], ["gt", ">"], ["gte", "≥"], ["lt", "<"], ["lte", "≤"], ["empty", "is empty"]],
  date: [["eq", "on"], ["gte", "on or after"], ["lte", "on or before"], ["last", "in the last N days"], ["next", "in the next N days"], ["empty", "is empty"], ["notempty", "is not empty"]],
  bool: [["true", "is yes"], ["false", "is no"]],
};
export const AGGS = [["count", "Count of rows"], ["sum", "Sum of"], ["avg", "Average of"], ["min", "Minimum of"], ["max", "Maximum of"]] as const;
export function datasetsFor(role: string) { return Object.entries(DATASETS).filter(([, d]) => !d.right || can(role, d.right)); }

export type ExplorerParams = { ds?: string; cols?: string[]; f?: { col: string; op: string; v: string }[]; group?: string; group2?: string; bucket?: string; agg?: string; aggCol?: string; sort?: string; dir?: string; limit?: string };
export function parseParams(sp: URLSearchParams): ExplorerParams {
  const f = [0, 1, 2, 3].map((i) => ({ col: sp.get(`f${i}c`) ?? "", op: sp.get(`f${i}o`) ?? "", v: sp.get(`f${i}v`) ?? "" })).filter((x) => x.col && x.op);
  return { ds: sp.get("ds") ?? "facilities", cols: sp.getAll("c"), f, group: sp.get("g") ?? "", group2: sp.get("g2") ?? "", bucket: sp.get("gb") ?? "month", agg: sp.get("a") ?? "count", aggCol: sp.get("ac") ?? "", sort: sp.get("s") ?? "", dir: sp.get("d") ?? "desc", limit: sp.get("l") ?? "200" };
}

export async function runExplorer(role: string, p: ExplorerParams) {
  const ds = DATASETS[p.ds ?? ""];
  if (!ds || (ds.right && !can(role, ds.right))) return { error: "Choose a dataset." } as const;
  const col = (k?: string) => ds.cols.find((c) => c.key === k);
  const where: SQL[] = [];
  for (const fl of p.f ?? []) {
    const c = col(fl.col); if (!c) continue;
    const e = sql.raw(c.expr), v = fl.v.trim(), n = Number(v);
    const numOk = Number.isFinite(n) && v !== "";
    const dateOk = /^\d{4}-\d{2}-\d{2}$/.test(v);
    switch (fl.op) {
      case "contains": where.push(sql`${e}::text ilike ${"%" + v + "%"}`); break;
      case "starts": where.push(sql`${e}::text ilike ${v + "%"}`); break;
      case "eq": if (c.kind === "num" && numOk) where.push(sql`${e} = ${n}`); else if (c.kind === "date" && dateOk) where.push(sql`${e} = ${v}::date`); else if (c.kind === "text") where.push(sql`lower(${e}) = lower(${v})`); break;
      case "ne": if (c.kind === "num" && numOk) where.push(sql`${e} <> ${n}`); else if (c.kind === "text") where.push(sql`coalesce(lower(${e}), '') <> lower(${v})`); break;
      case "gt": if (numOk) where.push(sql`${e} > ${n}`); break;
      case "lt": if (numOk) where.push(sql`${e} < ${n}`); break;
      case "gte": if (c.kind === "date" && dateOk) where.push(sql`${e} >= ${v}::date`); else if (numOk) where.push(sql`${e} >= ${n}`); break;
      case "lte": if (c.kind === "date" && dateOk) where.push(sql`${e} <= ${v}::date`); else if (numOk) where.push(sql`${e} <= ${n}`); break;
      case "last": if (numOk) where.push(sql`${e} between current_date - ${Math.round(n)}::int and current_date`); break;
      case "next": if (numOk) where.push(sql`${e} between current_date and current_date + ${Math.round(n)}::int`); break;
      case "empty": where.push(sql`(${e} is null or ${e}::text = '')`); break;
      case "notempty": where.push(sql`(${e} is not null and ${e}::text <> '')`); break;
      case "true": where.push(sql`${e} = true`); break;
      case "false": where.push(sql`${e} = false`); break;
    }
  }
  const w = where.length ? sql` where ${sql.join(where, sql` and `)}` : sql``;
  const limit = Math.min(5000, Math.max(1, Number(p.limit) || 200));
  const dir = p.dir === "asc" ? sql.raw("asc") : sql.raw("desc");
  const from = sql.raw(ds.from);
  const [{ total }] = (await db.execute(sql`select count(*)::int total from ${from}${w}`)) as unknown as { total: number }[];
  const g = col(p.group);
  if (g) {
    const ac = col(p.aggCol);
    const fn = AGGS.find(([k]) => k === p.agg)?.[0] ?? "count";
    const aggExpr = fn === "count" || !ac || ac.kind !== "num" ? sql`count(*)` : sql`round(${sql.raw(fn)}(${sql.raw(ac.expr)})::numeric, 2)`;
    const aggLabel = fn === "count" || !ac || ac.kind !== "num" ? "Count" : `${AGGS.find(([k]) => k === fn)![1]} ${ac.label}`;
    // dates are grouped into months (or years / days) so trends read as a time series
    const fmt = p.bucket === "year" ? "YYYY" : p.bucket === "day" ? "YYYY-MM-DD" : "YYYY-MM";
    const gx = (c: Col) => (c.kind === "date" ? sql`to_char(${sql.raw(c.expr)}, ${fmt})` : sql`${sql.raw(c.expr)}::text`);
    const time = g.kind === "date";
    const order = time || p.sort === "group" ? sql`1 ${time ? sql.raw("asc") : dir}` : sql`2 ${dir}`;
    const rows = (await db.execute(sql`select coalesce(${gx(g)}, '(blank)') as k, ${aggExpr}::float as v from ${from}${w} group by 1 order by ${order} limit ${limit}`)) as unknown as { k: string; v: number }[];
    const g2 = col(p.group2);
    let pivot: { cols: string[]; rows: { k: string; cells: number[] }[] } | null = null;
    if (g2 && g2.key !== g.key) {
      const pr = (await db.execute(sql`select coalesce(${gx(g)}, '(blank)') as a, coalesce(${gx(g2)}, '(blank)') as b, ${aggExpr}::float as v from ${from}${w} group by 1, 2`)) as unknown as { a: string; b: string; v: number }[];
      const tot = new Map<string, number>(); pr.forEach((r) => tot.set(r.b, (tot.get(r.b) ?? 0) + r.v));
      const cols = [...tot].sort((x, y) => y[1] - x[1]).slice(0, 12).map(([b]) => b);
      pivot = { cols, rows: rows.map((r) => ({ k: r.k, cells: cols.map((c) => pr.find((x) => x.a === r.k && x.b === c)?.v ?? 0) })) };
    }
    return { total, grouped: true as const, time, groupKey: g.key, groupKind: g.kind, group2Label: g2?.label, pivot, cols: [g.label, aggLabel], rows: rows.map((r) => [r.k, r.v] as [string, number]), dsLabel: ds.label };
  }
  const chosen = (p.cols?.length ? p.cols.map(col).filter(Boolean) : ds.cols.slice(0, 8)) as Col[];
  const s = col(p.sort) ?? null;
  const sel = sql.join(chosen.map((c, i) => sql`${sql.raw(c.expr)} as ${sql.raw(`c${i}`)}`), sql`, `);
  const rows = (await db.execute(sql`select ${sel} from ${from}${w}${s ? sql` order by ${sql.raw(s.expr)} ${dir} nulls last` : sql``} limit ${limit}`)) as unknown as Record<string, unknown>[];
  return { total, grouped: false as const, cols: chosen.map((c) => c.label), rows: rows.map((r) => chosen.map((_, i) => { const v = r[`c${i}`]; return v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === "boolean" ? (v ? "Yes" : "No") : (v as string | number | null); })), dsLabel: ds.label };
}
