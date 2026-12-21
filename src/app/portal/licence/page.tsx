import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, licences, documents } from "@/db";
import { portalContext } from "@/lib/portal";
import PortalHead from "@/components/PortalHead";
import ActForm from "@/components/ActForm";
import { Empty } from "@/components/ui";
import { activeTypes } from "@/lib/catalog";
import { daysBetween, fmtDate, today } from "@/lib/util";
import { startRenewal } from "../actions";

export default async function Licence() {
  const { f } = await portalContext();
  if (!f) return <Empty>No facility yet.</Empty>;
  const lics = await db.select().from(licences).where(eq(licences.facilityId, f.id)).orderBy(desc(licences.id));
  const denial = (await db.select({ id: documents.id }).from(documents).where(eq(documents.facilityId, f.id)).orderBy(desc(documents.id))).length ? (await db.select({ id: documents.id, kind: documents.kind }).from(documents).where(eq(documents.facilityId, f.id))).find((d) => d.kind === "Denial letter") : undefined;
  const lic = lics.find((l) => l.status === "active");
  const left = lic ? daysBetween(today(), lic.expiryDate) : null;
  const total = lic ? daysBetween(lic.startDate, lic.expiryDate) : 1;
  const used = lic ? Math.min(100, Math.max(0, Math.round(((total - left!) / total) * 100))) : 0;
  const canRenew = (f.status === "LICENSED" && left !== null && left <= 90) || f.status === "EXPIRED";
  return (
    <>
      <PortalHead f={f} title="Licence" sub="Your current licence, renewal and history." licType={lic?.type} />
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        {lic ? (
          <section className="bg-card rounded-2xl border border-line p-6 relative overflow-hidden">
            <img src="/hefra-mark.png" alt="" aria-hidden className="absolute right-4 top-4 w-24 opacity-10" />
            <p className="text-sm text-muted">Licence No. {lic.number}</p>
            <h2 className="text-3xl text-brand">{lic.type} licence</h2>
            <p className="mt-1">Valid {fmtDate(lic.startDate)} to <b>{fmtDate(lic.expiryDate)}</b></p>
            <div className="mt-5">
              <div className="flex justify-between text-sm mb-1"><span className="text-muted">Time used</span><b className={left! <= 90 ? "text-red" : "text-ok"}>{left! < 0 ? `Expired ${-left!} days ago` : `${left} days left`}</b></div>
              <div className="h-3 rounded-full bg-bg overflow-hidden"><div className={`h-full rounded-full ${left! <= 90 ? "bg-red" : "bg-ok"}`} style={{ width: `${used}%` }} /></div>
            </div>
            <div className="flex flex-wrap gap-2 mt-5">
              <Link className="btn btn-primary" href={`/licence/${lic.id}`}>View / print licence</Link>
              {lic.signedCopyDocId && <a className="btn" href={`/api/files/${lic.signedCopyDocId}`}>Download signed copy</a>}
            </div>
            <p className="text-xs text-muted mt-4">Anyone can confirm this licence on the public licence status page with your Facility ID or licence number.</p>
          </section>
        ) : (
          <section className="bg-card rounded-2xl border border-line p-6">
            <h2 className="text-xl mb-2">{f.status === "DENIED" ? "Licence denied" : f.status === "AWAITING_SIGNATURE" ? "Licence approved – being signed" : "No licence yet"}</h2>
            <p className="text-muted">{f.status === "DENIED" ? f.returnReason : "Your licence will appear here once the Licence Review Committee approves it and it is signed."}</p>
            {f.status === "DENIED" && <div className="flex gap-2 mt-4">{denial && <a className="btn" href={`/api/files/${denial.id}`}>Download denial letter</a>}<ActForm action={startRenewal} submit="Apply for re-inspection"><input type="hidden" name="facilityId" value={f.id} /></ActForm></div>}
          </section>
        )}
        <section className="bg-card rounded-2xl border border-line p-5 self-start">
          <h2 className="text-lg mb-2">Renewal</h2>
          {canRenew ? (
            <ActForm action={startRenewal} submit="Start renewal">
              <input type="hidden" name="facilityId" value={f.id} />
              <label className="label">Renewal path<select name="path" className="input"><option>Long-Term to Long-Term</option><option>Provisional to Long-Term</option><option>Upgrade facility type</option><option>Downgrade facility type</option></select></label>
              <label className="label">New facility type (upgrade or downgrade only)<select name="type" defaultValue={f.type} className="input">{(await activeTypes()).map((t) => <option key={t.name}>{t.name}</option>)}</select></label>
            </ActForm>
          ) : <p className="text-muted">{lic ? `The renewal link opens 90 days before expiry (${fmtDate(lic.expiryDate)}).` : "Renewal is available once you hold a licence."}</p>}
        </section>
      </div>
      {lics.length > 0 && (
        <section className="bg-card rounded-2xl border border-line p-5 mt-5">
          <h2 className="text-lg mb-3">Licence history</h2>
          <div className="scroll"><table className="tbl"><thead><tr><th>Number</th><th>Type</th><th>Valid</th><th>Status</th><th /></tr></thead><tbody>
            {lics.map((l) => <tr key={l.id}><td>{l.number}</td><td>{l.type}</td><td>{fmtDate(l.startDate)} – {fmtDate(l.expiryDate)}</td><td><span className="badge">{l.status.replace("_", " ")}</span></td><td><Link href={`/licence/${l.id}`}>View</Link></td></tr>)}
          </tbody></table></div>
        </section>
      )}
    </>
  );
}
