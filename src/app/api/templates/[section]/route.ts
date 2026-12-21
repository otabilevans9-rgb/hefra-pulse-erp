import { and, eq } from "drizzle-orm";
import { db, facilities } from "@/db";
import { currentUser } from "@/lib/auth";
import { canSee } from "@/lib/access";
import { getForm, getLists } from "@/lib/application";
import { formOpts } from "@/lib/formopts";
import { sectionDef, type Row } from "@/lib/appform";
import { buildTemplate, templateName } from "@/lib/templates";

// Download an Excel template for a list section, pre-filled with the rows already entered
export async function GET(req: Request, { params }: { params: Promise<{ section: string }> }) {
  const u = await currentUser();
  if (!u) return new Response("Sign in first", { status: 401 });
  const { section } = await params;
  const def = sectionDef(section);
  if (!def || def.mode !== "list") return new Response("Unknown form", { status: 404 });
  const id = Number(new URL(req.url).searchParams.get("facility"));
  const [f] = await db.select().from(facilities).where(u.role === "FACILITY_MANAGER" ? and(eq(facilities.id, id), eq(facilities.managerId, u.id)) : eq(facilities.id, id));
  if (!f || (u.role !== "FACILITY_MANAGER" && !(await canSee(u, f)))) return new Response("Not found", { status: 404 });
  const [form, lists] = await Promise.all([getForm(f.id), getLists()]);
  const buf = await buildTemplate(f, section, formOpts(lists), (form[section as "owners"] as Row[]) ?? []);
  return new Response(new Uint8Array(buf), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="${templateName(f, section)}"` } });
}
