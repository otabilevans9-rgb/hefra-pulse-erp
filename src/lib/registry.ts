import "server-only";
import { and, desc, eq, sql } from "drizzle-orm";
import { db, registryEntries, registrySources, facilities } from "@/db";
import { normPin } from "./appform";

export type RegistryHit = { pin: string; name: string; profession: string | null; placeOfWork: string | null; region: string | null; council: string; source: string; year: number | null };
// Exact match first, then the PIN with common prefixes/zeros stripped (e.g. "MDC/RN/1234" vs "1234")
export async function lookupPin(pinRaw: string): Promise<RegistryHit | null> {
  const pin = normPin(pinRaw);
  if (pin.length < 3) return null;
  const tail = pin.replace(/^.*[/\\-]/, "").replace(/^0+/, "");
  const rows = await db.select({ pin: registryEntries.pin, name: registryEntries.name, profession: registryEntries.profession, placeOfWork: registryEntries.placeOfWork, region: registryEntries.region, council: registrySources.council, source: registrySources.title, year: registrySources.year })
    .from(registryEntries).innerJoin(registrySources, eq(registrySources.id, registryEntries.sourceId))
    .where(and(eq(registrySources.active, true), sql`(${registryEntries.pin} = ${pin} or (length(${tail}) >= 4 and regexp_replace(regexp_replace(${registryEntries.pin}, '^.*[/\\\\-]', ''), '^0+', '') = ${tail}))`))
    .orderBy(sql`(${registryEntries.pin} = ${pin}) desc`, desc(registrySources.year), desc(registrySources.id)).limit(1);
  return rows[0] ?? null;
}
// Other facilities that already list this PIN as practitioner-in-charge
export async function picElsewhere(pinRaw: string, exceptFacilityId?: number) {
  const pin = normPin(pinRaw);
  const rows = await db.select({ id: facilities.id, name: facilities.name, status: facilities.status }).from(facilities).where(sql`upper(replace(${facilities.picPin}, ' ', '')) = ${pin} and ${facilities.status} not in ('CLOSED','DENIED')`);
  return rows.filter((r) => r.id !== exceptFacilityId);
}
