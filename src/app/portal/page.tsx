import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { db, facilities, documents, payments, notifications, licences, assessments } from "@/db";
import { requireManager } from "@/lib/auth";
import TopBar from "@/components/TopBar";
import SiteFooter from "@/components/SiteFooter";
import ActForm from "@/components/ActForm";
import { Stepper, StatusBadge, Empty } from "@/components/ui";
import { feeBreakdown } from "@/lib/server";
import { DOC_KINDS, DISTRICTS, FACILITY_TYPES } from "@/lib/ref";
import { fmtDate, fmtDateTime, money, daysBetween, today } from "@/lib/util";
import { uploadPayment, requestExpress, uploadDocument, resubmit, correctInfo, startRenewal, markRead } from "./actions";

export const metadata = { title: "Facility portal" };
export const dynamic = "force-dynamic";

export default async function Portal({ searchParams }: { searchParams: Promise<{ f?: string; new?: string }> }) {
  const u = await requireManager();
  const sp = await searchParams;
  const mine = await db.select().from(facilities).where(eq(facilities.managerId, u.id)).orderBy(facilities.id);
  const f = mine.find((x) => String(x.id) === sp.f) ?? mine[0];
  const top = <TopBar name={u.name} role={`Facility Manager · ${u.username}`} />;
  if (!f) return <>{top}<main className="max-w-5xl mx-auto px-4 py-8"><Empty>No facility on this account yet. <Link href="/register">Register a facility</Link></Empty></main></>;

  const [docs, pays, notes, lics, ass, fee] = await Promise.all([
    db.select({ id: documents.id, kind: documents.kind, filename: documents.filename, createdAt: documents.createdAt }).from(documents).where(eq(documents.facilityId, f.id)).orderBy(desc(documents.id)),
    db.select().from(payments).where(eq(payments.facilityId, f.id)).orderBy(desc(payments.id)),
    db.select().from(notifications).where(eq(notifications.facilityId, f.id)).orderBy(desc(notifications.id)).limit(15),
    db.select().from(licences).where(eq(licences.facilityId, f.id)).orderBy(desc(licences.id)),
    db.select({ status: assessments.status }).from(assessments).where(and(eq(assessments.facilityId, f.id))),
    feeBreakdown(f),
  ]);
  const lic = lics.find((l) => l.status === "active") ?? null;
  const left = lic ? daysBetween(today(), lic.expiryDate) : null;
  const hidden = <input type="hidden" name="facilityId" value={f.id} />;
  const unread = notes.filter((n) => !n.read).length;

  return (
    <>
      {top}
      <main className="max-w-6xl mx-auto px-4 py-6">
        {sp.new && <p className="note note-ok mb-4">Application submitted. Your Facility ID is <b>{f.facilityCode}</b>. Make full payment below to continue.</p>}
        <div className="flex flex-wrap items-end gap-3 mb-5">
          {mine.length > 1 && (
            <form className="flex gap-2 items-end">
              <label className="label">Facility<select name="f" defaultValue={f.id} className="input">{mine.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
              <button className="btn">Open</button>
            </form>
          )}
          <Link href="/register" className="btn ml-auto">Add a branch or facility</Link>
        </div>

        <section className="card mb-5">
          <div className="flex flex-wrap justify-between gap-2 items-start">
            <div>
              <h1 className="text-2xl">{f.name}</h1>
              <p className="text-muted">{f.facilityCode} · {f.type} · {f.town}, {f.district}, {f.region}</p>
            </div>
            <div className="flex gap-2 flex-wrap">{f.express && <span className="badge badge-accent">Express inspection</span>}{f.renewal && <span className="badge badge-warn">{f.renewal}</span>}<StatusBadge status={f.status} licType={lic?.type} /></div>
          </div>
          <Stepper status={f.status} />
          <div className="mt-4"><NextStep /></div>
        </section>

        <div className="grid lg:grid-cols-[1.4fr_1fr] gap-5">
          <div className="grid gap-5 content-start">
            {lic && (
              <section className="card">
                <h2 className="text-xl mb-2">Licence</h2>
                <p><b>{lic.type}</b> licence <code>{lic.number}</code></p>
                <p>Valid {fmtDate(lic.startDate)} to {fmtDate(lic.expiryDate)} · {left! < 0 ? <span className="badge badge-bad">Expired {-left!} days ago</span> : <span className={`badge ${left! <= 90 ? "badge-warn" : "badge-ok"}`}>{left} days remaining</span>}</p>
                <div className="flex gap-2 mt-3 flex-wrap">
                  <Link className="btn" href={`/portal/licence/${lic.id}`}>View / print licence</Link>
                  {lic.signedCopyDocId && <a className="btn" href={`/api/files/${lic.signedCopyDocId}`}>Download signed copy</a>}
                </div>
              </section>
            )}
            <section className="card">
              <h2 className="text-xl mb-3">Documents</h2>
              <ul className="grid gap-1 mb-4">
                {DOC_KINDS.map((k) => { const d = docs.find((x) => x.kind === k); return <li key={k} className="flex justify-between gap-3"><span>{k}</span>{d ? <a href={`/api/files/${d.id}`} className="badge badge-ok no-underline">Uploaded</a> : <span className="badge badge-bad">Missing</span>}</li>; })}
              </ul>
              <ActForm action={uploadDocument} submit="Upload document" primary={false}>
                {hidden}
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="label">Document<select name="kind" className="input">{[...DOC_KINDS, "Other"].map((k) => <option key={k}>{k}</option>)}</select></label>
                  <label className="label">File (PDF, Word, JPG, PNG · max 4 MB)<input type="file" name="file" className="input" required /></label>
                </div>
              </ActForm>
              {docs.filter((d) => !DOC_KINDS.includes(d.kind as never)).length > 0 && (
                <ul className="mt-4 text-sm grid gap-1">{docs.filter((d) => !DOC_KINDS.includes(d.kind as never)).map((d) => <li key={d.id}><a href={`/api/files/${d.id}`}>{d.kind}: {d.filename}</a> <span className="text-muted">· {fmtDate(d.createdAt)}</span></li>)}</ul>
              )}
            </section>
            <section className="card">
              <h2 className="text-xl mb-3">Payments</h2>
              {pays.length ? <div className="scroll"><table className="tbl"><thead><tr><th>Date</th><th>Purpose</th><th>Amount</th><th>Receipt</th><th>Status</th></tr></thead><tbody>
                {pays.map((p) => <tr key={p.id}><td>{fmtDate(p.createdAt)}</td><td>{p.purpose}</td><td>{money(p.amount)}</td><td>{p.receiptNo}</td><td><span className={`badge ${p.status === "confirmed" ? "badge-ok" : p.status === "rejected" ? "badge-bad" : "badge-warn"}`}>{p.status}</span>{p.rejectReason && <div className="text-sm text-red">{p.rejectReason}</div>}</td></tr>)}
              </tbody></table></div> : <p className="text-muted">No payments yet.</p>}
            </section>
            <section className="card">
              <h2 className="text-xl mb-2">Facility details</h2>
              <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
                {[["TIN", f.tin], ["Business reg. no.", f.brn], ["Digital address", f.digitalAddress], ["Owner", `${f.ownerName} · ${f.ownerPhone}`], ["Practitioner in charge", `${f.picName || "–"} ${f.picPin ? "(" + f.picPin + ")" : ""}`], ["Bed capacity", String(f.beds)]].map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
              </dl>
            </section>
          </div>
          <aside className="card content-start self-start">
            <div className="flex justify-between items-center mb-2"><h2 className="text-xl">Notifications {unread > 0 && <span className="badge badge-accent">{unread} new</span>}</h2>
              {unread > 0 && <form action={markRead}>{hidden}<button className="btn btn-sm">Mark read</button></form>}</div>
            {notes.length ? <ol className="border-l-2 border-line ml-1">{notes.map((n) => (
              <li key={n.id} className="relative pl-4 pb-3"><span className={`absolute -left-[7px] top-1.5 w-3 h-3 rounded-full ${n.read ? "bg-line" : "bg-accent ring-2 ring-brand"}`} />
                <p className={n.read ? "" : "font-semibold"}>{n.message}</p><p className="text-xs text-muted">{fmtDateTime(n.createdAt)}</p></li>
            ))}</ol> : <p className="text-muted">No notifications yet.</p>}
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );

  function NextStep() {
    switch (f.status) {
      case "SUBMITTED": return (
        <div className="grid gap-4">
          <div className="note"><p className="font-semibold">Make full payment of {money(fee.total)}</p><p className="text-sm">{fee.items.map(([k, v]) => `${k} ${money(v)}`).join(" · ")}</p>
            <p className="text-sm mt-1">Pay at any HeFRA-designated bank or by MoMo, then upload the receipt here.</p></div>
          {!f.express && (
            <div className="note"><p className="font-semibold">Would you like to apply for express inspection?</p>
              <ActForm action={requestExpress} submit="Click here for express inspection" primary={false}>{hidden}</ActForm></div>
          )}
          <ActForm action={uploadPayment} submit="Upload payment evidence">
            {hidden}
            <div className="grid sm:grid-cols-3 gap-3">
              <label className="label">Method<select className="input" name="method"><option>Bank deposit</option><option>Bank transfer</option><option>MoMo direct</option></select></label>
              <label className="label">Receipt / transaction no.<input className="input" name="receiptNo" required /></label>
              <label className="label">Receipt file<input className="input" type="file" name="file" accept=".pdf,image/*" required /></label>
            </div>
          </ActForm>
        </div>
      );
      case "PAYMENT_UPLOADED": return <p className="note">Your payment evidence is with Finance for confirmation.</p>;
      case "RETURNED": return (
        <div className="grid gap-3">
          <p className="note note-bad"><b>Returned for correction:</b> {f.returnReason}</p>
          <ActForm action={resubmit} submit="Resubmit application">
            {hidden}
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="label">Corrected document (optional)<select name="kind" className="input">{[...DOC_KINDS, "Other"].map((k) => <option key={k}>{k}</option>)}</select><input type="file" name="file" className="input mt-1" /></label>
              <label className="label">Note to the Registration Officer<textarea name="note" className="input" rows={3} /></label>
            </div>
          </ActForm>
        </div>
      );
      case "LIC_RETURNED": return (
        <div className="grid gap-3">
          <p className="note note-bad"><b>Licensing asks you to correct your facility information:</b> {f.returnReason}</p>
          <ActForm action={correctInfo} submit="Resubmit to Licensing">
            {hidden}
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="label">Facility type<select name="type" defaultValue={f.type} className="input">{FACILITY_TYPES.map((t) => <option key={t.name}>{t.name}</option>)}</select></label>
              <label className="label">Bed capacity<input type="number" name="beds" defaultValue={f.beds} className="input" min={0} /></label>
              <label className="label">District<select name="district" defaultValue={f.district} className="input">{DISTRICTS[f.region].map((d) => <option key={d}>{d}</option>)}</select></label>
              <label className="label">Town<input name="town" defaultValue={f.town} className="input" /></label>
              <label className="label">Digital address<input name="digitalAddress" defaultValue={f.digitalAddress} className="input" /></label>
              <label className="label">Practitioner in charge<input name="picName" defaultValue={f.picName ?? ""} className="input" /></label>
              <label className="label">Practitioner PIN<input name="picPin" defaultValue={f.picPin ?? ""} className="input" /></label>
            </div>
          </ActForm>
        </div>
      );
      case "SCHEDULED": case "IN_INSPECTION": return <p className="note">Inspection scheduled for <b>{fmtDate(f.inspFrom)} – {fmtDate(f.inspTo)}</b>. Have staff licences, records and equipment logs ready.</p>;
      case "DENIED": return (
        <div className="grid gap-3">
          <p className="note note-bad"><b>Your licence application was denied.</b> {f.returnReason} {docs.find((d) => d.kind === "Denial letter") && <a href={`/api/files/${docs.find((d) => d.kind === "Denial letter")!.id}`}>Download denial letter</a>}</p>
          <ActForm action={startRenewal} submit="Apply for re-inspection">{hidden}</ActForm>
        </div>
      );
      case "LICENSED": case "EXPIRED":
        if (left !== null && left > 90) return <p className="note note-ok">Your facility is licensed. The renewal link opens 90 days before expiry.</p>;
        return (
          <div className="grid gap-3">
            <p className="note"><b>{left !== null && left < 0 ? "Your licence has expired." : `Your licence expires in ${left} days.`}</b> Renew now to keep operating legally.</p>
            <ActForm action={startRenewal} submit="Start renewal">
              {hidden}
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="label">Renewal path<select name="path" className="input"><option>Long-Term to Long-Term</option><option>Provisional to Long-Term</option><option>Upgrade facility type</option><option>Downgrade facility type</option></select></label>
                <label className="label">New facility type (upgrade/downgrade only)<select name="type" defaultValue={f.type} className="input">{FACILITY_TYPES.map((t) => <option key={t.name}>{t.name}</option>)}</select></label>
              </div>
            </ActForm>
          </div>
        );
      default: return <p className="note">{ass.length && f.status === "REPORT_SUBMITTED" ? "Your inspection report is being reviewed." : "Your application is with HeFRA. No action is needed from you right now."}</p>;
    }
  }
}
