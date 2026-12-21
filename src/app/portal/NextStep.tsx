import ActForm from "@/components/ActForm";
import { DISTRICTS } from "@/lib/ref";
import { fmtDate, money } from "@/lib/util";
import type { Facility } from "@/db";
import { correctInfo, startRenewal } from "./actions";

type Props = { f: Facility; fee: { items: [string, number][]; total: number }; docs: { id: number; kind: string }[]; left: number | null; hidden: React.ReactNode; assCount: number; typeNames: string[]; docKinds: string[] };

export default function NextStep({ f, fee, docs, left, hidden, assCount, typeNames, docKinds }: Props) {
    switch (f.status) {
      case "DRAFT": return (
        <div className="grid gap-3">
          <p className="note"><b>Complete your application form.</b> Fill every section, upload your documents, then pay {money(fee.total)} on Ghana.gov (or upload a bank receipt). The Submit button unlocks when everything is done.</p>
          <a href="/portal/application" className="btn btn-primary justify-self-start">Continue the application form</a>
        </div>
      );
      case "SUBMITTED": return (
        <div className="grid gap-3">
          <p className="note note-bad"><b>Payment needed.</b> Your application is submitted but payment has not been confirmed. Registration can view it but cannot act until you pay.</p>
          <a href="/portal/application#payment" className="btn btn-primary justify-self-start">Pay {money(fee.total)}</a>
        </div>
      );
      case "PAYMENT_UPLOADED": return <p className="note">Your payment evidence is with Finance for confirmation.</p>;
      case "RETURNED": return (
        <div className="grid gap-3">
          <p className="note note-bad"><b>Returned for correction:</b> {f.returnReason}</p>
          <a href="/portal/application" className="btn btn-primary justify-self-start">Correct the form and resubmit</a>
        </div>
      );
      case "LIC_RETURNED": return (
        <div className="grid gap-3">
          <p className="note note-bad"><b>Licensing asks you to correct your facility information:</b> {f.returnReason}</p>
          <ActForm action={correctInfo} submit="Resubmit to Licensing">
            {hidden}
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="label">Facility type<select name="type" defaultValue={f.type} className="input">{typeNames.map((t) => <option key={t}>{t}</option>)}</select></label>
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
                <label className="label">New facility type (upgrade/downgrade only)<select name="type" defaultValue={f.type} className="input">{typeNames.map((t) => <option key={t}>{t}</option>)}</select></label>
              </div>
            </ActForm>
          </div>
        );
      default: return <p className="note">{assCount && f.status === "REPORT_SUBMITTED" ? "Your inspection report is being reviewed." : "Your application is with HeFRA. No action is needed from you right now."}</p>;
    }
  }
