import { currentUser } from "@/lib/auth";
import { can } from "@/lib/rights";
import { parseParams, runExplorer } from "@/lib/explorer";
import { logEvent } from "@/lib/server";

export async function GET(req: Request) {
  const u = await currentUser();
  if (!u || !can(u.role, "explorer")) return new Response("Not allowed", { status: 403 });
  const qs = new URL(req.url).searchParams;
  const res = await runExplorer(u.role, { ...parseParams(qs), limit: "5000" });
  if ("error" in res) return new Response(res.error, { status: 400 });
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [res.cols.map(esc).join(","), ...res.rows.map((r) => r.map(esc).join(","))].join("\r\n");
  await logEvent(null, u, `Exported ${res.dsLabel} from the data explorer (${res.rows.length} rows)`);
  return new Response("﻿" + csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${res.dsLabel.replace(/\W+/g, "_")}_${new Date().toISOString().slice(0, 10)}.csv"` } });
}
