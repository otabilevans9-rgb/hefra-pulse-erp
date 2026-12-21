import "server-only";
import { asc } from "drizzle-orm";
import { cache } from "react";
import { db, facilityTypes, documentTypes, type FacilityType, type DocumentType } from "@/db";
import { defaultScope } from "./appform";
import { FACILITY_TYPES, DEFAULT_DOC_TYPES, DEFAULT_OWNERSHIP, DEFAULT_EXEMPT } from "./ref";
import { getSetting } from "./server";

// Facility types and document requirements live in the database so IT Superadmin can change them.
// If the tables are empty (first deploy before seeding) the built-in defaults are used.
export const allTypes = cache(async (): Promise<FacilityType[]> => {
  try {
    const rows = await db.select().from(facilityTypes).orderBy(asc(facilityTypes.rank));
    if (rows.length) return rows;
  } catch {}
  return FACILITY_TYPES.map((t, i) => ({ id: -(i + 1), name: t.name, groupName: t.group, feeKey: t.feeKey, rank: t.rank * 10, active: true, feeAssumed: !!t.assumed, services: defaultScope(t.name, t.group) }));
});
export const activeTypes = async () => (await allTypes()).filter((t) => t.active);
export async function getType(name: string) { return (await allTypes()).find((t) => t.name === name) ?? null; }

export const allDocTypes = cache(async (): Promise<DocumentType[]> => {
  try {
    const rows = await db.select().from(documentTypes).orderBy(asc(documentTypes.sort), asc(documentTypes.name));
    if (rows.length) return rows;
  } catch {}
  return DEFAULT_DOC_TYPES.map((d, i) => ({ id: -(i + 1), description: d.description ?? null, appliesTo: d.appliesTo ?? [], exemptOwnership: d.required ? DEFAULT_EXEMPT : [], active: true, ...d }));
});
// Document types that apply to a facility type (active only)
export async function docTypesFor(typeName: string) {
  return (await allDocTypes()).filter((d) => d.active && (!d.appliesTo.length || d.appliesTo.includes(typeName)));
}
export async function requiredDocsFor(typeName: string) { return (await docTypesFor(typeName)).filter((d) => d.required); }
export const typeOptions = (types: FacilityType[]) => types.map((t) => ({ name: t.name, group: t.groupName, feeKey: t.feeKey, rank: t.rank, assumed: t.feeAssumed }));

export const ownershipTypes = cache(async (): Promise<string[]> => {
  try { const v = JSON.parse(await getSetting("ownership_types", "")); if (Array.isArray(v) && v.length) return v.map(String); } catch {}
  return DEFAULT_OWNERSHIP;
});

// How strongly a document is needed for a given ownership type:
// mandatory = blocks submission; expected = required but this ownership type may submit without it; optional
export type Need = "mandatory" | "expected" | "optional";
export function needFor(d: Pick<DocumentType, "required" | "exemptOwnership">, ownership: string): Need {
  if (!d.required) return "optional";
  return d.exemptOwnership.includes(ownership) ? "expected" : "mandatory";
}
