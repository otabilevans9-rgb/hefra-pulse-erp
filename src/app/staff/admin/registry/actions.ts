"use server";
import { eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, registrySources, registryEntries } from "@/db";
import { requireRight } from "@/lib/auth";
import { logEvent } from "@/lib/server";
import { normPin } from "@/lib/appform";

export type ImportRow = { pin: string; name: string; profession?: string; placeOfWork?: string; region?: string };

export async function createSource(council: string, title: string, year: number | null, filename: string) {
  const me = await requireRight("registry.manage");
  if (council.trim().length < 3 || title.trim().length < 3) return { error: "Enter the council and a title for this gazette." };
  const [s] = await db.insert(registrySources).values({ council: council.trim(), title: title.trim(), year: year && year > 1950 ? year : null, filename: filename.slice(0, 200), uploadedBy: me.name, active: false }).returning({ id: registrySources.id });
  return { id: s.id };
}
// Rows arrive in chunks from the browser (the PDF is read in the browser, so large gazettes are fine)
export async function addRows(sourceId: number, rows: ImportRow[]) {
  await requireRight("registry.manage");
  const clean = rows.slice(0, 2000).map((r) => ({ sourceId, pin: normPin(String(r.pin ?? "")).slice(0, 60), name: String(r.name ?? "").replace(/\s+/g, " ").trim().slice(0, 200), profession: r.profession?.trim().slice(0, 200) || null, placeOfWork: r.placeOfWork?.trim().slice(0, 300) || null, region: r.region?.trim().slice(0, 80) || null }))
    .filter((r) => r.pin.length >= 3 && r.name.length >= 3);
  if (clean.length) await db.insert(registryEntries).values(clean);
  return { added: clean.length };
}
export async function finishSource(sourceId: number) {
  const me = await requireRight("registry.manage");
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(registryEntries).where(eq(registryEntries.sourceId, sourceId));
  const [s] = await db.update(registrySources).set({ rows: n, active: n > 0 }).where(eq(registrySources.id, sourceId)).returning();
  await logEvent(null, me, `Gazette loaded: ${s.title} (${s.council}) – ${n} entries`);
  revalidatePath("/staff/admin/registry");
  return { rows: n };
}
export async function toggleSource(fd: FormData) {
  const me = await requireRight("registry.manage");
  const id = Number(fd.get("id"));
  const [s] = await db.select().from(registrySources).where(eq(registrySources.id, id));
  if (!s) return;
  if (fd.get("op") === "delete") { await db.delete(registrySources).where(eq(registrySources.id, id)); await logEvent(null, me, `Gazette removed: ${s.title}`); }
  else { await db.update(registrySources).set({ active: !s.active }).where(eq(registrySources.id, id)); await logEvent(null, me, `Gazette ${s.active ? "switched off" : "switched on"}: ${s.title}`); }
  revalidatePath("/staff/admin/registry");
}
