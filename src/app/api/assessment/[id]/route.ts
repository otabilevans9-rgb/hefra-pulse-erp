import { and, desc, eq } from "drizzle-orm";
import { db, facilities, assessments } from "@/db";
import { currentUser } from "@/lib/auth";
import { canSee } from "@/lib/access";
import { scoreAssessment, TOTAL_ITEMS, coverSummary } from "@/lib/ref";
import { logEvent, notifyFacility, notifyRole, setStatus } from "@/lib/server";

// Assessor tool sync endpoint. Body: { scores, comments, gps, submit }
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!u || u.role !== "ASSESSOR") return Response.json({ error: "Assessors only" }, { status: 403 });
  const [f] = await db.select().from(facilities).where(eq(facilities.id, Number((await params).id)));
  if (!f || !(await canSee(u, f))) return Response.json({ error: "Not your team's facility" }, { status: 403 });
  if (!["SCHEDULED", "IN_INSPECTION"].includes(f.status)) return Response.json({ error: "This inspection is closed (" + f.status + ")" }, { status: 409 });
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return Response.json({ error: "Bad data" }, { status: 400 });
  const scores: Record<string, number> = {}; const comments: Record<string, string> = {};
  for (const [k, v] of Object.entries(body.scores ?? {})) if (/^\d+-\d+$/.test(k) && [-1, 0, 1, 2].includes(Number(v))) scores[k] = Number(v);
  for (const [k, v] of Object.entries(body.comments ?? {})) if (/^\d+-\d+$/.test(k)) comments[k] = String(v).slice(0, 2000);
  const gps = typeof body.gps === "string" ? body.gps.slice(0, 60) : null;

  const [cur] = await db.select().from(assessments).where(and(eq(assessments.facilityId, f.id))).orderBy(desc(assessments.id)).limit(1);
  const submit = body.submit === true;
  if (submit && Object.keys(scores).length < TOTAL_ITEMS) return Response.json({ error: `Score every item before submitting (${Object.keys(scores).length} of ${TOTAL_ITEMS}).` }, { status: 400 });
  const r = scoreAssessment(scores);
  const values = { scores, comments, gps, teamId: f.teamId, updatedAt: new Date(), pct: r.pct, recommendation: r.recommendation, ...(submit ? { status: "submitted", submittedBy: u.name, submittedAt: new Date(), summary: coverSummary(f, scores, comments) } : {}) };
  if (cur) await db.update(assessments).set(values).where(eq(assessments.id, cur.id));
  else await db.insert(assessments).values({ facilityId: f.id, ...values });
  if (gps && gps !== f.gps) await db.update(facilities).set({ gps }).where(eq(facilities.id, f.id));
  if (f.status === "SCHEDULED") { await setStatus(f, "IN_INSPECTION"); await logEvent(f, u, "Inspection started"); }
  if (submit) {
    await setStatus(f, "REPORT_SUBMITTED");
    await logEvent(f, u, `Assessment report submitted (${r.pct}%, ${r.recommendation})`);
    await notifyRole("INSPECTION_HEAD", `Assessment report received: ${f.name} (${r.pct}%)`, `/staff/facility/${f.id}`);
    await notifyFacility(f, "Your inspection is complete. The report is being reviewed.");
  }
  return Response.json({ ok: true, pct: r.pct, submitted: submit });
}
