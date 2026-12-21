import Link from "next/link";
import { portalContext } from "@/lib/portal";
import { readiness, EDITABLE, getLists } from "@/lib/application";
import { feeBreakdown } from "@/lib/server";
import { ownershipTypes } from "@/lib/catalog";
import { gatewayLive } from "@/lib/gateway";
import { needsForeign } from "@/lib/appform";
import { money } from "@/lib/util";
import PortalHead from "@/components/PortalHead";
import ActForm from "@/components/ActForm";
import AppSections from "@/components/AppSections";
import { Empty } from "@/components/ui";
import Icon from "@/components/Icon";
import { saveBasics, payOnline, uploadReceipt, submitApplication } from "./actions";
import { requestExpress } from "../actions";

export const metadata = { title: "Application form" };

export default async function Application({ searchParams }: { searchParams: Promise<{ invoice?: string; pay?: string }> }) {
  const { f } = await portalContext();
  if (!f) return <Empty>No facility yet. <Link href="/register">Register a facility</Link></Empty>;
  const sp = await searchParams;
  const [r, fee, owners, lists] = await Promise.all([readiness(f), feeBreakdown(f), ownershipTypes(), getLists()]);
  const editable = EDITABLE.includes(f.status);
  const hidden = <input type="hidden" name="facilityId" value={f.id} />;
  const payable = ["DRAFT", "SUBMITTED"].includes(f.status) && !r.online && !r.bank;
  if (!editable && f.status !== "SUBMITTED") return (
    <>
      <PortalHead f={f} title="Application form" sub="Submitted. This is the form HeFRA is reviewing." />
      <AppSections form={r.form} lists={lists} allied={r.allied} foreign={needsForeign(r.form)} />
    </>
  );
  return (
    <>
      <PortalHead f={f} title="Application form" sub={f.status === "RETURNED" ? `Returned for correction: ${f.returnReason}` : "Fill every section. Buttons turn green when a section is complete. Submit unlocks when all are green and payment is made."} />
      {sp.pay === "failed" && <p className="note note-bad mb-4">The Ghana.gov payment was not completed. You can try again or pay at the bank.</p>}
      {sp.pay === "ok" && <p className="note note-ok mb-4">Payment received on Ghana.gov.{f.status === "DRAFT" ? " You can now submit once every section is green." : ""}</p>}

      <div className="mb-5">
        <div className="flex justify-between text-sm mb-1"><span className="font-semibold">Form completion</span><span className="font-bold">{r.pct}%</span></div>
        <div className="h-3 rounded-full bg-line overflow-hidden" role="progressbar" aria-valuenow={r.pct} aria-valuemin={0} aria-valuemax={100}><div className={`h-full ${r.pct === 100 ? "bg-ok" : "bg-accent"}`} style={{ width: `${r.pct}%` }} /></div>
        <p className="text-sm text-muted mt-2">Sections in <b className="text-red">red</b> are not filled yet; sections in <b className="text-ok">green</b> are complete. Grey sections do not apply to your facility.</p>
      </div>

      {editable && <section className="card mb-5">
        <h2 className="text-lg mb-3">Facility details</h2>
        <ActForm action={saveBasics} submit="Save" primary={false} resetOnOk={false}>
          {hidden}
          <div className="grid sm:grid-cols-3 gap-3">
            <label className="label">Ownership type *<select name="ownership" defaultValue={f.ownership} className="input">{owners.map((o) => <option key={o}>{o}</option>)}</select><span className="hint">Some required documents are not mandatory for government facilities.</span></label>
            <label className="label">Bed capacity<input type="number" min={0} name="beds" defaultValue={f.beds} className="input" /></label>
            <p className="text-sm self-center"><span className="text-muted block">Facility type</span><b>{f.type}</b><br /><span className="text-muted">{f.town}, {f.district}</span></p>
          </div>
        </ActForm>
      </section>}

      <div className="grid gap-3 mb-6">
        {r.sections.map((s) => {
          const tone = s.state === "done" ? "bg-ok text-white border-ok" : s.state === "na" ? "bg-card text-muted border-line" : "bg-red text-white border-red";
          return (
            <Link key={s.key} href={editable || s.key === "documents" ? (s.key === "documents" ? "/portal/documents" : `/portal/application/${s.key}`) : "#"} className={`rounded-xl border-2 px-5 py-3.5 font-bold uppercase tracking-wide text-center no-underline flex items-center justify-center gap-3 hover:opacity-90 ${tone}`}>
              {s.state === "done" ? <Icon name="check" /> : null}{s.title}{s.state === "na" ? <span className="normal-case font-normal text-sm">(not applicable)</span> : null}
            </Link>
          );
        })}
      </div>

      <section id="payment" className="card mb-5">
        <h2 className="text-lg mb-1">Payment · {money(fee.total)}</h2>
        <p className="text-sm text-muted mb-3">{fee.items.map(([k, v]) => `${k} ${money(v)}`).join(" · ")}</p>
        {f.status === "RETURNED" ? <p className="note note-ok">Payment already confirmed for this application.</p>
          : r.online ? <p className="note note-ok"><b>Paid on Ghana.gov.</b> Transaction {r.online.receiptNo}. Submit is unlocked once every section is green.</p>
          : r.bank ? <p className="note"><b>Bank receipt {r.bank.receiptNo} uploaded.</b> {f.status === "DRAFT" ? "You can submit now. Registration can see your application straight away, and starts work once Finance confirms the payment." : "Finance is confirming it."}</p>
          : payable && (
            <div className="grid lg:grid-cols-2 gap-4">
              <div className="border-2 border-accent rounded-xl p-4">
                <p className="font-bold mb-1">Pay online with Ghana.gov (recommended)</p>
                <p className="text-sm mb-3">Mobile money, card or bank on Ghana.gov. Payment is confirmed automatically and the Submit button unlocks immediately.</p>
                <form action={payOnline}>{hidden}<button className="btn btn-primary">Pay {money(fee.total)} with Ghana.gov</button></form>
                {!gatewayLive() && <p className="hint mt-2">Test mode: Ghana.gov keys are not set, so a practice checkout opens instead. No money moves.</p>}
                {r.awaiting && <p className="hint mt-1">A Ghana.gov payment was started but not finished. Paying again continues it.</p>}
              </div>
              <div className="border border-line rounded-xl p-4">
                <p className="font-bold mb-1">Paid at the bank?</p>
                <p className="text-sm mb-3">Upload the receipt. You can submit, but Registration can only review (not act) until Finance confirms the payment.</p>
                <ActForm action={uploadReceipt} submit="Upload receipt" primary={false}>
                  {hidden}
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="label">Method<select className="input" name="method"><option>Bank deposit</option><option>Bank transfer</option><option>MoMo direct</option></select></label>
                    <label className="label">Bank / network<input className="input" name="bank" placeholder="e.g. GCB, Ecobank" /></label>
                    <label className="label">Receipt / transaction no.<input className="input" name="receiptNo" required /></label>
                    <label className="label">Receipt file<input className="input" type="file" name="file" accept=".pdf,image/*" required /></label>
                  </div>
                </ActForm>
              </div>
            </div>
          )}
        {f.status === "DRAFT" && !f.express && <div className="mt-3"><ActForm action={requestExpress} submit="Add express inspection" primary={false}>{hidden}<span className="text-sm">Want an express inspection? It adds a fee and puts you first in the schedule. Add it before you pay.</span></ActForm></div>}
      </section>

      {editable && <section className="card">
        <h2 className="text-lg mb-2">Submit forms</h2>
        <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-1 mb-4 text-sm">
          {r.checks.map((c) => <li key={c.key} className="flex gap-2"><span className={c.ok ? "text-ok" : "text-red"} aria-hidden>{c.ok ? "✓" : "✗"}</span><span><b>{c.label}</b> – {c.detail}</span></li>)}
        </ul>
        {r.missingExpected.length > 0 && r.canSubmit && <p className="note mb-3">As a {f.ownership} facility you may submit without: {r.missingExpected.map((d) => d.name).join(", ")}. Please upload them when you have them.</p>}
        {r.canSubmit
          ? <ActForm action={submitApplication} submit={f.status === "RETURNED" ? "Resubmit forms" : "Submit forms"} confirm="Submit your application to HeFRA? You cannot change the form after submitting unless Registration returns it.">{hidden}</ActForm>
          : <button className="btn w-full" disabled aria-disabled>Submit forms – complete the items marked ✗</button>}
      </section>}
      {f.status === "SUBMITTED" && <p className="note note-bad mt-4">Your bank receipt was not accepted. Pay on Ghana.gov or upload a valid receipt above; your application continues automatically once payment is confirmed.</p>}
    </>
  );
}
