import { eq } from "drizzle-orm";
import { db, documents, facilities } from "@/db";
import { currentUser } from "@/lib/auth";
import { canSee } from "@/lib/access";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!u) return new Response("Sign in required", { status: 401 });
  const [d] = await db.select().from(documents).where(eq(documents.id, Number((await params).id)));
  if (!d) return new Response("Not found", { status: 404 });
  const [f] = await db.select().from(facilities).where(eq(facilities.id, d.facilityId));
  if (!f || !(await canSee(u, f))) return new Response("Not allowed", { status: 403 });
  return new Response(new Uint8Array(d.data), { headers: { "Content-Type": d.mime, "Content-Disposition": `inline; filename="${d.filename.replace(/[^\w.\- ]/g, "_")}"`, "Cache-Control": "private, no-store" } });
}
