import Link from "next/link";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db, documents, payments, notifications, licences, assessments } from "@/db";
import { portalContext } from "@/lib/portal";
import { feeBreakdown } from "@/lib/server";
import { activeTypes, docTypesFor, needFor } from "@/lib/catalog";
import { STATUS, STAGES } from "@/lib/workflow";
import { Empty } from "@/components/ui";
import PortalHead from "@/components/PortalHead";
import Icon from "@/components/Icon";
import { daysBetween, fmtDate, fmtDateTime, money, today } from "@/lib/util";
import NextStep from "./NextStep";
import { readiness } from "@/lib/application";
import ExpiryList from "@/components/ExpiryList";
import { expiringItems } from "@/lib/expiry";

export const metadata = { title: "Facility portal" };

export default async function Overview({ searchParams }: { searchParams: Promise<{ submitted?: string }> }) {
  const { f } = await portalContext();
  const sp = await searchParams;
  if (!f) return <Empty>No facility on this account yet. <Link href="/register">Register a facility</Link></Empty>;
  const [docs, pays, notes, lics, ass, fee] = await Promise.all([
    db.select({ id: documents.id, kind: documents.kind }).from(documents).where(and(eq(documents.facilityId, f.id), isNull(documents.supersededAt))),
    db.select().from(payments).where(eq(payments.facilityId, f.id)).orderBy(desc(payments.id)),
    db.select().from(notifications).where(eq(notifications.facilityId, f.id)).orderBy(desc(notifications.id)).limit(5),
    db.select().from(licences).where(eq(licences.facilityId, f.id)).orderBy(desc(licences.id)),
    db.select({ s: assessments.status }).from(assessments).where(eq(assessments.facilityId, f.id)),
    feeBreakdown(f),
  ]);
  const expiring = await expiringItems([f.id], 90);
  const lic = lics.find((l) => l.status === "active") ?? null;
  const left = lic ? daysBetween(today(), lic.expiryDate) : null;
  const [dts, types] = await Promise.all([docTypesFor(f.type), activeTypes()]);
  const req = dts.filter((d) => needFor(d, f.ownership) === "mandatory").map((d) => d.name);
  const have = req.filter((k) => docs.some((d) => d.kind === k)).length;
  const paid = pays.filter((p) => p.status === "confirmed").reduce((a, p) => a + p.amount, 0);
  const stage = STATUS[f.status]?.stage ?? 0;
  const hidden = <input type="hidden" name="facilityId" value={f.id} />;
  const tiles = [
    { icon: "card", label: "Paid to date", value: money(paid), sub: f.status === "SUBMITTED" ? `${money(fee.total)} due now` : `${pays.length} payment${pays.length === 1 ? "" : "s"}`, href: "/portal/payments", tone: f.status === "SUBMITTED" ? "text-red" : "" },
    { icon: "folder", label: "Mandatory documents", value: `${have} of ${req.length}`, sub: have < req.length ? `${req.length - have} still missing` : "All uploaded", href: "/portal/documents", tone: have < req.length ? "text-red" : "text-ok" },
    { icon: "calendar", label: "Inspection", value: f.inspFrom ? fmtDate(f.inspFrom) : "Not scheduled", sub: f.inspFrom ? `to ${fmtDate(f.inspTo)}` : "Your region will schedule it", href: "/portal/inspection", tone: "" },
    { icon: "award", label: "Licence", value: lic ? lic.type : "Not yet", sub: lic ? (left! < 0 ? "Expired" : `${left} days remaining`) : "Granted after inspection", href: "/portal/licence", tone: lic && left! <= 90 ? "text-red" : lic ? "text-ok" : "" },
  ];
  return (
    <>
      {sp.submitted && <p className="note note-ok mb-4">Application submitted. Your Facility ID is <b>{f.facilityCode}</b>.</p>}
      <PortalHead f={f} title="Overview" sub={`${f.type} · ${f.town}, ${f.district}, ${f.region}`} licType={lic?.type} />

      <section className="bg-brand text-white rounded-2xl p-6 mb-6 relative overflow-hidden">
        <img src="/hefra-mark.png" alt="" aria-hidden className="absolute -right-10 -top-10 w-56 opacity-10" />
        <p className="text-white/70 text-sm">Where your application is</p>
        <p className="text-2xl font-bold mb-4">Stage {stage + 1} of 8 · {STAGES[stage]}</p>
        <ol className="grid grid-cols-4 lg:grid-cols-8 gap-2 relative">
          {STAGES.map((s, i) => (
            <li key={s} className="text-xs">
              <span className={`block h-2 rounded-full mb-1.5 ${i < stage ? "bg-accent" : i === stage ? "bg-card" : "bg-white/20"}`} />
              <span className={i === stage ? "font-bold" : i < stage ? "text-white/85" : "text-white/50"}>{s}</span>
            </li>
          ))}
        </ol>
      </section>

      {["DRAFT", "RETURNED"].includes(f.status) && await (async () => {
        const r = await readiness(f);
        const C = 2 * Math.PI * 42;
        return (
          <section className="bg-card rounded-2xl border border-line p-5 mb-6 grid md:grid-cols-[auto_1fr] gap-6 items-center">
            <Link href="/portal/application" className="relative w-32 h-32 mx-auto no-underline" aria-label={`Application form ${r.pct}% complete`}>
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90"><circle cx="50" cy="50" r="42" fill="none" stroke="var(--line)" strokeWidth="10" /><circle cx="50" cy="50" r="42" fill="none" stroke={r.pct === 100 ? "var(--good)" : "var(--s1)"} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(r.pct / 100) * C} ${C}`} /></svg>
              <span className="absolute inset-0 grid place-items-center text-center"><span><b className="text-3xl text-ink">{r.pct}%</b><span className="block text-xs text-muted">form complete</span></span></span>
            </Link>
            <div>
              <div className="flex flex-wrap justify-between gap-2 mb-2"><h2 className="text-xl">Your application form</h2><Link href="/portal/application" className="btn btn-primary btn-sm">{r.canSubmit ? "Submit now" : "Continue"}</Link></div>
              <div className="flex flex-wrap gap-2">{r.checks.map((c) => <Link key={c.key} href={c.href} className={`badge no-underline ${c.ok ? "badge-ok" : "badge-bad"}`}>{c.ok ? "✓" : "•"} {c.label}</Link>)}</div>
            </div>
          </section>
        );
      })()}

      <section className="grid gap-3 grid-cols-2 xl:grid-cols-4 mb-6">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="bg-card rounded-2xl border border-line p-4 no-underline text-ink hover:border-accent hover:shadow-md transition">
            <span className="grid place-items-center w-10 h-10 rounded-xl bg-accent-soft text-brand mb-2"><Icon name={t.icon} /></span>
            <p className="text-sm text-muted">{t.label}</p>
            <p className={`text-xl font-bold ${t.tone}`}>{t.value}</p>
            <p className="text-xs text-muted">{t.sub}</p>
          </Link>
        ))}
      </section>

      {expiring.length > 0 && (
        <section className="bg-card rounded-2xl border border-line p-5 mb-6 border-l-4 !border-l-red">
          <div className="flex flex-wrap justify-between gap-2 items-center mb-2">
            <div><h2 className="text-xl">Expiring soon</h2><p className="text-sm text-muted">Renew these before they lapse to stay compliant.</p></div>
            <Link href="/portal/documents" className="btn btn-sm">Upload renewed documents</Link>
          </div>
          <ExpiryList items={expiring} hrefFor={(e) => (e.kind === "licence" ? "/portal/licence" : `/portal/documents?kind=${encodeURIComponent(e.name)}`)} />
        </section>
      )}
      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <section className="bg-card rounded-2xl border border-line p-5 border-l-4 !border-l-accent">
          <h2 className="text-xl mb-3">What to do next</h2>
          <NextStep f={f} fee={fee} docs={docs} left={left} hidden={hidden} assCount={ass.length} typeNames={types.map((t) => t.name)} docKinds={dts.map((d) => d.name)} />
        </section>
        <section className="bg-card rounded-2xl border border-line p-5">
          <div className="flex justify-between items-center mb-3"><h2 className="text-xl">Latest updates</h2><Link href="/portal/notifications" className="text-sm font-semibold">See all</Link></div>
          {notes.length ? <ol className="border-l-2 border-line ml-1">{notes.map((n) => (
            <li key={n.id} className="relative pl-4 pb-3"><span className={`absolute -left-[7px] top-1.5 w-3 h-3 rounded-full ${n.read ? "bg-line" : "bg-accent ring-2 ring-brand"}`} />
              <p className={n.read ? "" : "font-semibold"}>{n.message}</p><p className="text-xs text-muted">{fmtDateTime(n.createdAt)}</p></li>
          ))}</ol> : <p className="text-muted">No updates yet.</p>}
        </section>
      </div>
    </>
  );
}
