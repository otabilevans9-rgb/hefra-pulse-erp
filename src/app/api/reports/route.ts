import { currentUser } from "@/lib/auth";
import { reportRows } from "@/lib/reports";
import { REPORTS } from "@/lib/roles";
import { statusLabel } from "@/lib/workflow";

export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || u.role === "FACILITY_MANAGER") return new Response("Not allowed", { status: 403 });
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const { list, rows } = await reportRows(u, sp);
  const head = ["Facility ID", "Name of facility", "Type of facility", "Town", "District", "Region", "Owner", "Owner contact", "Digital address", "Bed capacity", "Status", "Licence type", "Licence expiry", "Paid (GHS)", "Submitted"];
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [head.map(esc).join(","), ...rows.map(({ f, licType, expiry, paidAmount }) => [f.facilityCode, f.name, f.type, f.town, f.district, f.region, f.ownerName, f.ownerPhone, f.digitalAddress, f.beds, statusLabel(f.status), licType, expiry, paidAmount, f.submittedAt?.toISOString().slice(0, 10)].map(esc).join(","))].join("\r\n");
  const name = (REPORTS.find((r) => r.key === list)?.name ?? "report").replace(/\W+/g, "_");
  return new Response("﻿" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}_${new Date().toISOString().slice(0, 10)}.csv"` } });
}
