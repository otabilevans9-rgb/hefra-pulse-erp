import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export type ExpiryItem = { kind: "licence" | "document"; name: string; date: string; days: number; facilityId: number; facilityName: string; docId?: number };

// Latest licence and latest document of each kind whose expiry falls within `within` days (or has passed)
export async function expiringItems(facilityIds: number[] | null, within = 90): Promise<ExpiryItem[]> {
  const scope = facilityIds ? (facilityIds.length ? sql`and f.id in ${facilityIds}` : sql`and false`) : sql``;
  const docs = (await db.execute(sql`
    select distinct on (d.facility_id, d.kind) d.id, d.kind, d.expires_at::text as date, (d.expires_at - current_date)::int as days, f.id as fid, f.name as fname
    from documents d join facilities f on f.id = d.facility_id
    where d.expires_at is not null and d.superseded_at is null ${scope} and f.status not in ('CLOSED')
    order by d.facility_id, d.kind, d.created_at desc`)) as unknown as { id: number; kind: string; date: string; days: number; fid: number; fname: string }[];
  const lics = (await db.execute(sql`
    select l.type, l.number, l.expiry_date::text as date, (l.expiry_date - current_date)::int as days, f.id as fid, f.name as fname
    from licences l join facilities f on f.id = l.facility_id
    where l.status in ('active','expired') and not exists (select 1 from licences n where n.facility_id = l.facility_id and n.id > l.id and n.status in ('active','expired')) ${scope}`)) as unknown as { type: string; number: string; date: string; days: number; fid: number; fname: string }[];
  return [
    ...lics.filter((l) => l.days <= within).map((l) => ({ kind: "licence" as const, name: `${l.type} licence ${l.number}`, date: l.date, days: l.days, facilityId: l.fid, facilityName: l.fname })),
    ...docs.filter((d) => d.days <= within).map((d) => ({ kind: "document" as const, name: d.kind, date: d.date, days: d.days, facilityId: d.fid, facilityName: d.fname, docId: d.id })),
  ].sort((a, b) => a.days - b.days);
}
