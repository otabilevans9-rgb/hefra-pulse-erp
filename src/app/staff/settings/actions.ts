"use server";
import { revalidatePath } from "next/cache";
import { db, settings } from "@/db";
import { requireStaff } from "@/lib/auth";
import { logEvent } from "@/lib/server";
import { runDaily } from "@/lib/daily";
import { SEASON_OPTIONS } from "@/lib/season";
import { CONTACT_DEFAULTS } from "@/lib/contact";
import type { ActResult } from "@/components/ActForm";
export async function saveSettings(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireStaff(["IT_SUPERADMIN", "IT_ADMIN"]);
  const h = Number(fd.get("registrar_auto_hours")); const r = String(fd.get("reminder_days") || "");
  if (!(h >= 1 && h <= 720)) return { error: "Hours must be between 1 and 720." };
  if (!/^\d+(,\d+)*$/.test(r.replace(/\s/g, ""))) return { error: "Reminder days: numbers separated by commas, e.g. 90,60,30." };
  const season = String(fd.get("season_mode") || "auto");
  if (!SEASON_OPTIONS.includes(season)) return { error: "Unknown seasonal theme." };
  for (const [key, value] of [["registrar_auto_hours", String(h)], ["reminder_days", r.replace(/\s/g, "")], ["season_mode", season], ["custom_holidays", String(fd.get("custom_holidays") ?? "").slice(0, 4000)]]) await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
  await logEvent(null, me, "Updated system settings");
  revalidatePath("/", "layout"); return { ok: "Saved." };
}
export async function saveContact(_: ActResult, fd: FormData): Promise<ActResult> {
  const me = await requireStaff(["IT_SUPERADMIN", "IT_ADMIN"]);
  for (const key of Object.keys(CONTACT_DEFAULTS)) {
    const value = String(fd.get(key) ?? "").trim().slice(0, 200);
    if (key === "contact_website" && value && !/^https?:\/\//.test(value)) return { error: "Website must start with https://" };
    await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
  }
  await logEvent(null, me, "Updated public contact details");
  revalidatePath("/", "layout"); return { ok: "Contact details saved." };
}
export async function runNow(_: ActResult): Promise<ActResult> {
  const me = await requireStaff(["IT_SUPERADMIN", "IT_ADMIN"]);
  const r = await runDaily();
  await logEvent(null, me, "Ran daily checks manually", JSON.stringify(r));
  return { ok: `Done: ${r.autoApproved} auto-approved, ${r.reminders} licence reminders, ${r.documentReminders} document reminders, ${r.expired} expired.` };
}

export async function resetDemo(_: ActResult): Promise<ActResult> {
  const me = await requireStaff(["IT_SUPERADMIN", "IT_ADMIN"]);
  if (process.env.SEED_DEMO !== "true") return { error: "Demo mode is off (SEED_DEMO is not true)." };
  const { clearDemo, seedDemo } = await import("@/db/demo");
  await clearDemo(db as never, me.id);
  const r = await seedDemo(db as never);
  await logEvent(null, me, "Reset demo data");
  revalidatePath("/", "layout");
  return { ok: `Demo data reloaded: ${r.facilities} facilities, ${r.licences} licences. Password for all demo accounts: Demo!2026` };
}
