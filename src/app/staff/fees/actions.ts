"use server";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, fees, settings } from "@/db";
import { requireStaff } from "@/lib/auth";
import { logEvent } from "@/lib/server";
import type { ActResult } from "@/components/ActForm";
const COLS = ["registration", "processing", "inspection", "licence", "retention", "reinspection", "extraDept"] as const;
export async function saveFees(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireStaff(["FINANCE_OFFICER", "FINANCE_HEAD"]);
  const rows = await db.select().from(fees);
  let changed = 0;
  for (const r of rows) {
    const v = Object.fromEntries(COLS.map((c) => [c, Math.round(Number(fd.get(`${r.key}.${c}`)))]));
    if (Object.values(v).some((x) => !Number.isFinite(x) || x < 0)) return { error: `Check the amounts for ${r.name}.` };
    if (COLS.some((c) => v[c] !== r[c])) { await db.update(fees).set(v).where(eq(fees.key, r.key)); changed++; }
  }
  const ex = Math.round(Number(fd.get("express_fee")));
  if (Number.isFinite(ex) && ex >= 0) await db.insert(settings).values({ key: "express_fee", value: String(ex) }).onConflictDoUpdate({ target: settings.key, set: { value: String(ex) } });
  await logEvent(null, me, `Updated fee schedule (${changed} lines)`);
  revalidatePath("/staff/fees");
  return { ok: `Saved. ${changed} fee line(s) changed. New fees apply to payments made from now on.` };
}
