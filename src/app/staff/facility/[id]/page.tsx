import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db, facilities, documents, payments, events, assessments, licences, teams, teamMembers, users } from "@/db";
import { requireStaff } from "@/lib/auth";
import { canSee } from "@/lib/access";
import { ACTIONS, type Field } from "@/lib/workflow";
import { docTypesFor, needFor, getType } from "@/lib/catalog";
import { getForm, getLists } from "@/lib/application";
import { lookupPin, picElsewhere } from "@/lib/registry";
import { isAlliedType, needsForeign } from "@/lib/appform";
import AppSections from "@/components/AppSections";
import { INSPECTION_SECTIONS, scoreAssessment, coverSummary } from "@/lib/ref";
import type { Role } from "@/lib/roles";
import { PageHead, Stepper, StatusBadge } from "@/components/ui";
import ActForm from "@/components/ActForm";
import { runAction } from "../../actions";
import EditRecord from "./EditRecord";
import { can } from "@/lib/rights";
import { fmtDate, fmtDateTime, money, today } from "@/lib/util";
import { feeBreakdown } from "@/lib/server";

export default async function FacilityPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ done?: string }> }) {
  const { done } = await searchParams;
  const u = await requireStaff();
  const [f] = await db.select().from(facilities).where(eq(facilities.id, Number((await params).id)));
  if (!f || !(await canSee(u, f))) notFound();
  const [dts, form, lists, ftype, gaz, elsewhere] = await Promise.all([docTypesFor(f.type), getForm(f.id), getLists(), getType(f.type), f.picPin ? lookupPin(f.picPin) : null, f.picPin ? picElsewhere(f.picPin, f.id) : []]);
  const DOC_KINDS = dts.filter((d) => d.required).map((d) => d.name);
  const [docs, pays, evs, [ass], lics, teamList, fee] = await Promise.all([
    db.select({ id: documents.id, kind: documents.kind, filename: documents.filename, createdAt: documents.createdAt, uploadedBy: documents.uploadedBy, expiresAt: documents.expiresAt, issuedAt: documents.issuedAt, version: documents.version, updatedAt: documents.updatedAt }).from(documents).where(and(eq(documents.facilityId, f.id), isNull(documents.supersededAt))).orderBy(desc(documents.id)),
    db.select().from(payments).where(eq(payments.facilityId, f.id)).orderBy(desc(payments.id)),
    db.select().from(events).where(eq(events.facilityId, f.id)).orderBy(desc(events.id)),
    db.select().from(assessments).where(eq(assessments.facilityId, f.id)).orderBy(desc(assessments.id)).limit(1),
    db.select().from(licences).where(eq(licences.facilityId, f.id)).orderBy(desc(licences.id)),
    db.select().from(teams).where(eq(teams.active, true)),
    feeBreakdown(f),
  ]);
  const team = f.teamId ? await db.select({ name: users.name, r: teamMembers.roleInTeam }).from(teamMembers).innerJoin(users, eq(users.id, teamMembers.userId)).where(eq(teamMembers.teamId, f.teamId)) : [];
  const teamName = teamList.find((t) => t.id === f.teamId)?.name;
  const pending = lics.find((l) => l.status === "awaiting_signature");
  const active = lics.find((l) => l.status === "active");
  const score = ass ? scoreAssessment(ass.scores) : null;

  const allowed = Object.entries(ACTIONS).filter(([k, a]) => {
    if ((!a.roles.includes(u.role as Role) && !can(u.role, "workflow.override")) || !a.from.includes(f.status)) return false;
    if (k === "registrar_sign") return pending && !pending.registrarSignedAt;
    if (k === "board_sign") return pending && pending.type === "Long-Term" && pending.registrarSignedAt && !pending.boardSignedAt;
    if (k === "registrar_approve") return !f.registrarApprovedAt;
    if (k === "finance_final") return !f.financeHeadApproved;
    return true;
  });

  const field = (k: string, fl: Field) => {
    const id = `${k}-${fl.name}`;
    if (fl.type === "textarea") return <label key={id} className="label">{fl.label}<textarea name={fl.name} className="input" rows={fl.name === "summary" ? 8 : 3} required={fl.required} defaultValue={fl.name === "summary" && ass ? ass.summary || coverSummary(f, ass.scores, ass.comments) : undefined} /></label>;
    if (fl.type === "select") return <label key={id} className="label">{fl.label}<select name={fl.name} className="input" defaultValue={score?.recommendation.startsWith("Long") ? fl.options?.[0] : score?.recommendation.startsWith("Prov") ? fl.options?.[1] : undefined}>{fl.options!.map((o) => <option key={o}>{o}</option>)}</select></label>;
    if (fl.type === "team") return <label key={id} className="label">{fl.label}<select name={fl.name} className="input" required>{teamList.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label>;
    if (fl.type === "file") return <label key={id} className="label">{fl.label}<input type="file" name={fl.name} className="input" required={fl.required} accept=".pdf,.doc,.docx,image/*" /></label>;
    return <label key={id} className="label">{fl.label}<input type={fl.type} name={fl.name} className="input" required={fl.required} defaultValue={fl.type === "date" ? (fl.name === "to" ? f.inspTo ?? f.proposedDate ?? "" : fl.name === "from" ? f.inspFrom ?? f.proposedDate ?? "" : today()) : undefined} /></label>;
  };

  return (
    <>
      <PageHead title={f.name} sub={<>{f.facilityCode} · {f.type} · {f.town}, {f.district}, {f.region}</>}>
        {f.express && <span className="badge badge-accent">Express</span>}{f.renewal && <span className="badge badge-warn">{f.renewal}</span>}<StatusBadge status={f.status} licType={active?.type} />
      </PageHead>
      {done && <p className="note note-ok my-3">{done}</p>}
      <Stepper status={f.status} />
      {f.returnReason && <p className="note note-bad my-3"><b>Reason on file:</b> {f.returnReason}</p>}
      {["SUBMITTED", "PAYMENT_UPLOADED"].includes(f.status) && <p className="note note-bad my-3"><b>View only.</b> {f.status === "PAYMENT_UPLOADED" ? "The facility paid at the bank and uploaded a receipt. Registration can review the form but cannot act until Finance confirms the payment." : "Payment has not been made or the receipt was rejected. Registration can review the form but cannot act until payment is confirmed."}</p>}
      {f.status === "DRAFT" && <p className="note my-3">The facility is still filling the application form. It reaches Registration when they submit.</p>}
      {f.picPin && <p className={`note my-3 ${gaz && !elsewhere.length ? "note-ok" : "note-bad"}`}><b>Practitioner-in-charge PIN {f.picPin}:</b> {gaz ? `found in ${gaz.source} as ${gaz.name}${gaz.profession ? `, ${gaz.profession}` : ""}${gaz.placeOfWork ? ` (place of work: ${gaz.placeOfWork})` : ""}.` : "not found in the uploaded gazettes – verify with the council."}{elsewhere.length ? ` Also practitioner-in-charge at: ${elsewhere.map((e) => e.name).join(", ")}.` : ""}</p>}
      {u.role === "ASSESSOR" && ["SCHEDULED", "IN_INSPECTION"].includes(f.status) && <Link href={`/staff/inspect/${f.id}`} className="btn btn-primary my-3">Open inspection tool</Link>}

      {(can(u.role, "facility.edit") || can(u.role, "facility.contact")) && <EditRecord f={f} full={can(u.role, "facility.edit")} />}
      {allowed.length > 0 && (
        <section className="card my-4 border-l-4 !border-l-accent">
          <h2 className="text-lg mb-3">{u.role === "IT_SUPERADMIN" || u.role === "IT_ADMIN" ? "Actions available at this stage (IT override – recorded in the audit trail)" : "Your action"}</h2>
          {score && ["lic_decide", "forward_licensing", "lic_validate"].some((k) => allowed.some(([a]) => a === k)) && <p className="note mb-3">Inspection score <b>{score.pct}%</b> · recommendation <b>{score.recommendation}</b>{score.critical.length ? ` · critical items not met: ${score.critical.join("; ")}` : ""}</p>}
          <div className="grid gap-5">
            {allowed.map(([k, a]) => (
              <div key={k} className={allowed.length > 1 ? "border-t border-line pt-4 first:border-0 first:pt-0" : ""}>
                <ActForm action={runAction} submit={a.label} danger={a.danger} primary={!!a.primary} confirm={a.danger ? `${a.label}?` : undefined}>
                  <input type="hidden" name="action" value={k} /><input type="hidden" name="facilityId" value={f.id} />
                  {a.fields && <div className="grid sm:grid-cols-2 gap-3">{a.fields.map((fl) => <div key={fl.name} className={fl.type === "textarea" ? "sm:col-span-2" : ""}>{field(k, fl)}</div>)}</div>}
                </ActForm>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid xl:grid-cols-2 gap-5 mt-4">
        <section className="card">
          <h2 className="text-lg mb-2">Application</h2>
          <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2 text-sm">
            {[["Ownership", f.ownership], ["TIN", f.tin], ["Business reg. no.", f.brn], ["Digital address", f.digitalAddress], ["GPS", f.gps || "–"], ["Owner", `${f.ownerName} · ${f.ownerPhone}`], ["Owner email", f.ownerEmail || "–"], ["Practitioner in charge", `${f.picName || "–"} ${f.picPin ? `(${f.picPin})` : ""}`], ["Bed capacity", String(f.beds)], ["Extra departments", String(f.extraDepts)], ["Submitted", fmtDateTime(f.submittedAt)], ["Branch of", f.branchOfId ? `Facility #${f.branchOfId}` : "–"], ["Head Finance approval", f.financeHeadApproved ? "Given" : "Not yet"]].map(([k, v]) => <div key={k}><dt className="text-muted">{k}</dt><dd className="font-semibold break-words">{v}</dd></div>)}
          </dl>
        </section>
        <section className="card">
          <h2 className="text-lg mb-2">Documents</h2>
          <ul className="grid gap-1 text-sm mb-3">{dts.map((dt) => { const k = dt.name, d = docs.find((x) => x.kind === k), need = needFor(dt, f.ownership); return <li key={k} className="flex justify-between gap-2"><span>{k} {need === "mandatory" ? <span className="text-xs text-red">mandatory</span> : need === "expected" ? <span className="text-xs text-warn">required, not mandatory ({f.ownership})</span> : <span className="text-xs text-muted">optional</span>}</span>{d ? <span className="flex gap-2 items-center">{d.updatedAt && <span className="badge badge-accent">Updated v{d.version}</span>}{d.expiresAt && <ExpB date={d.expiresAt} />}<a href={`/api/files/${d.id}`} target="_blank">Open</a></span> : <span className={`badge ${need === "optional" ? "" : "badge-bad"}`}>Missing</span>}</li>; })}</ul>
          {docs.filter((d) => !dts.some((x) => x.name === d.kind)).map((d) => <p key={d.id} className="text-sm"><a href={`/api/files/${d.id}`} target="_blank">{d.kind}: {d.filename}</a> <span className="text-muted">· {fmtDate(d.createdAt)} · {d.uploadedBy}</span> {d.expiresAt && <ExpB date={d.expiresAt} />}</p>)}
        </section>
        <section className="card xl:col-span-2">
          <details open={["SUBMITTED", "PAYMENT_UPLOADED", "PAID", "RETURNED", "REG_VALIDATED", "DRAFT"].includes(f.status)}>
            <summary className="cursor-pointer text-lg font-semibold">Application form</summary>
            <div className="mt-3"><AppSections form={form} lists={lists} allied={isAlliedType(f.type, ftype?.groupName)} foreign={needsForeign(form)} /></div>
          </details>
        </section>
        <section className="card">
          <h2 className="text-lg mb-2">Payments</h2>
          <p className="text-sm text-muted mb-2">Current fee: {money(fee.total)} ({fee.items.map(([k, v]) => `${k} ${v}`).join(", ")})</p>
          {pays.length ? <div className="scroll"><table className="tbl text-sm"><thead><tr><th>Date</th><th>Amount</th><th>Method / receipt</th><th>Status</th></tr></thead><tbody>{pays.map((p) => <tr key={p.id}><td>{fmtDate(p.createdAt)}</td><td>{money(p.amount)}</td><td>{p.method} · {p.receiptNo} {p.documentId && <a href={`/api/files/${p.documentId}`} target="_blank">receipt</a>}</td><td><span className={`badge ${p.status === "confirmed" ? "badge-ok" : p.status === "rejected" ? "badge-bad" : "badge-warn"}`}>{p.status}</span><div className="text-xs text-muted">{p.confirmedBy}{p.headApprovedBy ? ` · Head: ${p.headApprovedBy}` : ""}</div></td></tr>)}</tbody></table></div> : <p className="text-muted">No payment yet.</p>}
        </section>
        <section className="card">
          <h2 className="text-lg mb-2">Inspection</h2>
          <p className="text-sm">Proposed: <b>{fmtDate(f.proposedDate)}</b> · Scheduled: <b>{f.inspFrom ? `${fmtDate(f.inspFrom)} – ${fmtDate(f.inspTo)}` : "–"}</b></p>
          <p className="text-sm">Team: <b>{teamName || "–"}</b>{team.length > 0 && ` (${team.map((t) => `${t.name}, ${t.r}`).join("; ")})`}</p>
          <p className="text-sm">Registrar approval: <b>{f.registrarApprovedBy ? `${f.registrarApprovedBy}, ${fmtDateTime(f.registrarApprovedAt)}` : "Not yet (does not block)"}</b></p>
          {ass && score && (
            <div className="mt-3">
              <p className="font-semibold">Assessment {ass.status} · {score.pct}% · {score.recommendation}</p>
              <div className="grid gap-1 mt-2">{score.perSection.map((p) => <div key={p.name} className="grid grid-cols-[170px_1fr_44px] gap-2 items-center text-sm"><span>{p.name}</span><span className={`h-3 rounded-sm ${p.pct < 60 ? "bg-red" : "bg-brand"}`} style={{ width: `${p.pct}%`, minWidth: 2 }} /><span>{p.pct}%</span></div>)}</div>
              {ass.summary && <pre className="whitespace-pre-wrap text-sm bg-bg p-3 rounded mt-3 font-sans">{ass.summary}</pre>}
              <details className="mt-2"><summary className="cursor-pointer font-semibold text-brand">All items and comments</summary>
                {INSPECTION_SECTIONS.map((s, a) => <div key={s.name} className="mt-2"><p className="font-semibold text-sm">{s.name}</p><ul className="text-sm">{s.items.map((it, b) => { const v = ass.scores[`${a}-${b}`]; return <li key={it}>{["Not met", "Partially met", "Met"][v] ?? (v === -1 ? "N/A" : "–")} · {it}{ass.comments[`${a}-${b}`] && <span className="text-muted"> — {ass.comments[`${a}-${b}`]}</span>}</li>; })}</ul></div>)}
              </details>
            </div>
          )}
        </section>
        {lics.length > 0 && (
          <section className="card">
            <h2 className="text-lg mb-2">Licences</h2>
            <ul className="grid gap-2 text-sm">{lics.map((l) => <li key={l.id}><Link href={`/licence/${l.id}`}>{l.number}</Link> · {l.type} · {fmtDate(l.startDate)} – {fmtDate(l.expiryDate)} · <span className="badge">{l.status.replace("_", " ")}</span><div className="text-muted">Registrar: {l.registrarSignedBy || "–"}{l.type === "Long-Term" && ` · Board Chair: ${l.boardSignedBy || "–"}`}{l.signedCopyDocId ? " · signed copy uploaded" : ""}</div></li>)}</ul>
          </section>
        )}
        <section className="card">
          <h2 className="text-lg mb-2">Timeline</h2>
          <ol className="border-l-2 border-line ml-1">{evs.map((e) => <li key={e.id} className="relative pl-4 pb-3"><span className="absolute -left-[7px] top-1.5 w-3 h-3 rounded-full bg-brand" /><p className="font-semibold">{e.action}</p>{e.note && <p className="text-sm">{e.note}</p>}<p className="text-xs text-muted">{fmtDateTime(e.createdAt)} · {e.actorName} · {e.role}</p></li>)}</ol>
        </section>
      </div>
    </>
  );
}

function ExpB({ date }: { date: string }) {
  const d = Math.round((Date.parse(date) - Date.parse(today())) / 864e5);
  return <span className={`badge ${d < 0 ? "badge-bad" : d <= 60 ? "badge-warn" : "badge-ok"}`}>{d < 0 ? "expired " : "until "}{fmtDate(date)}</span>;
}
