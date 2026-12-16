import { desc, eq } from "drizzle-orm";
import { db, assessments, teams } from "@/db";
import { portalContext } from "@/lib/portal";
import { INSPECTION_SECTIONS, scoreAssessment } from "@/lib/ref";
import { STATUS } from "@/lib/workflow";
import PortalHead from "@/components/PortalHead";
import { Empty } from "@/components/ui";
import { fmtDate } from "@/lib/util";
import { ChartCard, BarList } from "@/components/charts";
import { SERIES, STATUS_C } from "@/lib/chartColors";

export default async function Inspection() {
  const { f } = await portalContext();
  if (!f) return <Empty>No facility yet.</Empty>;
  const [a] = await db.select().from(assessments).where(eq(assessments.facilityId, f.id)).orderBy(desc(assessments.id)).limit(1);
  const [t] = f.teamId ? await db.select().from(teams).where(eq(teams.id, f.teamId)) : [];
  const stage = STATUS[f.status]?.stage ?? 0;
  const released = a && a.status === "submitted" && stage >= 5;
  const s = released ? scoreAssessment(a.scores) : null;
  return (
    <>
      <PortalHead f={f} title="Inspection" sub="Your inspection date and, once Licensing has reviewed it, your results." />
      <div className="grid gap-5 xl:grid-cols-3">
        <section className="bg-card rounded-2xl border border-line p-5">
          <h2 className="text-lg mb-3">Schedule</h2>
          <dl className="grid gap-3">
            <div><dt className="text-sm text-muted">Proposed date</dt><dd className="font-semibold">{fmtDate(f.proposedDate)}</dd></div>
            <div><dt className="text-sm text-muted">Inspection window</dt><dd className="font-semibold">{f.inspFrom ? `${fmtDate(f.inspFrom)} – ${fmtDate(f.inspTo)}` : "Not scheduled yet"}</dd></div>
            <div><dt className="text-sm text-muted">Team</dt><dd className="font-semibold">{t?.name ?? "–"}</dd></div>
            <div><dt className="text-sm text-muted">Express</dt><dd className="font-semibold">{f.express ? "Yes" : "No"}</dd></div>
          </dl>
          {f.status === "SCHEDULED" && <p className="note mt-4">Have staff licences, patient records, waste contracts and equipment logs ready for the assessors.</p>}
        </section>
        {s ? (
          <ChartCard className="xl:col-span-2" title={`Inspection score: ${s.pct}%`} sub="By section. Sections under 60% are shown in red." table={{ head: ["Section", "Score"], rows: s.perSection.map((p) => [p.name, `${p.pct}%`]) }}>
            <BarList unit="%" max={100} rows={s.perSection.map((p) => ({ label: p.name, value: p.pct, color: p.pct < 60 ? STATUS_C.bad : SERIES[0] }))} />
            {s.critical.length > 0 && <p className="note note-bad mt-4">Critical items not met: {s.critical.join("; ")}</p>}
          </ChartCard>
        ) : (
          <section className="xl:col-span-2 bg-card rounded-2xl border border-line p-5">
            <h2 className="text-lg mb-2">Results</h2>
            <p className="text-muted">Your inspection results appear here after the inspection report has been reviewed.</p>
            <h3 className="font-semibold mt-5 mb-2">What assessors check</h3>
            <ul className="grid sm:grid-cols-2 gap-2">{INSPECTION_SECTIONS.map((x) => <li key={x.name} className="rounded-lg bg-bg px-3 py-2"><b>{x.name}</b><span className="block text-xs text-muted">{x.items.length} items</span></li>)}</ul>
          </section>
        )}
      </div>
    </>
  );
}
