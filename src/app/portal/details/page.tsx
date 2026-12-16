import { desc, eq } from "drizzle-orm";
import { db, events } from "@/db";
import { portalContext } from "@/lib/portal";
import PortalHead from "@/components/PortalHead";
import { Empty } from "@/components/ui";
import { fmtDateTime } from "@/lib/util";

export default async function Details() {
  const { f } = await portalContext();
  if (!f) return <Empty>No facility yet.</Empty>;
  const ev = await db.select().from(events).where(eq(events.facilityId, f.id)).orderBy(desc(events.id));
  const rows: [string, string][] = [["Facility ID", f.facilityCode ?? "–"], ["Facility type", f.type], ["Region", f.region], ["District", f.district], ["Town", f.town], ["Digital address", f.digitalAddress], ["GPS", f.gps ?? "Captured at inspection"], ["TIN", f.tin], ["Business reg. no.", f.brn], ["Owner", f.ownerName], ["Owner phone", f.ownerPhone], ["Owner email", f.ownerEmail ?? "–"], ["Practitioner in charge", f.picName ?? "–"], ["Practitioner PIN", f.picPin ?? "–"], ["Bed capacity", String(f.beds)], ["Extra departments", String(f.extraDepts)]];
  return (
    <>
      <PortalHead f={f} title="Facility details" sub="To change these details, contact HeFRA or correct them when asked during review." />
      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <section className="bg-card rounded-2xl border border-line p-5">
          <dl className="grid sm:grid-cols-2 gap-x-8 gap-y-3">{rows.map(([k, v]) => <div key={k} className="border-b border-line pb-2"><dt className="text-sm text-muted">{k}</dt><dd className="font-semibold break-words">{v}</dd></div>)}</dl>
        </section>
        <section className="bg-card rounded-2xl border border-line p-5">
          <h2 className="text-lg mb-3">History</h2>
          <ol className="border-l-2 border-line ml-1">{ev.map((e) => <li key={e.id} className="relative pl-4 pb-3"><span className="absolute -left-[7px] top-1.5 w-3 h-3 rounded-full bg-brand" /><p className="font-semibold">{e.action}</p>{e.note && <p className="text-sm">{e.note}</p>}<p className="text-xs text-muted">{fmtDateTime(e.createdAt)} · {e.role}</p></li>)}</ol>
        </section>
      </div>
    </>
  );
}
