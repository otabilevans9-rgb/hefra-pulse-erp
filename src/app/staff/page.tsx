import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { queueCounts } from "@/lib/queues";
import { dashboardData } from "@/lib/dashboard";
import { roleName, REGION_SCOPED, REPORT_ACCESS, type Role } from "@/lib/roles";
import { REGIONS } from "@/lib/ref";
import { statusLabel } from "@/lib/workflow";
import { getSeason } from "@/lib/season";
import { ChartCard, ColumnChart, LineChart, BarList, Donut, StatTile } from "@/components/charts";
import { SERIES, STATUS_C } from "@/lib/chartColors";
import AutoFilter from "@/components/AutoFilter";
import Icon from "@/components/Icon";
import { money } from "@/lib/util";
import ExpiryList from "@/components/ExpiryList";
import { expiringItems } from "@/lib/expiry";
import { scopeWhere } from "@/lib/access";
import { db, facilities, facilityChanges } from "@/db";
import { and, eq, inArray, sql } from "drizzle-orm";

const FIN: Role[] = ["FINANCE_OFFICER", "FINANCE_HEAD", "REGISTRAR", "DEPUTY_REGISTRAR", "IT_ADMIN", "IT_SUPERADMIN", "AUDITOR"];

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ denied?: string; region?: string; months?: string }> }) {
  const u = await requireStaff();
  const sp = await searchParams;
  const regional = REGION_SCOPED.includes(u.role as Role);
  const months = [6, 12, 24, 36].includes(Number(sp.months)) ? Number(sp.months) : 12;
  const region = !regional && REGIONS.includes(sp.region ?? "") ? sp.region : undefined;
  const [season, queues, d] = await Promise.all([getSeason(), queueCounts(u), dashboardData(u, { region, months })]);
  const scoped = await scopeWhere(u);
  const ids = scoped || region ? (await db.select({ id: facilities.id }).from(facilities).where(and(scoped, region ? eq(facilities.region, region) : undefined))).map((r) => r.id) : null;
  const expiring = (await expiringItems(ids, 120)).slice(0, 10);
  const openSt = u.role === "REGISTRATION_OFFICER" ? ["pending"] : u.role === "REGISTRATION_HEAD" ? ["validated"] : [];
  if (openSt.length) {
    const [{ n, oldest }] = await db.select({ n: sql<number>`count(*)::int`, oldest: sql<number>`coalesce(floor(extract(epoch from now() - min(${facilityChanges.createdAt}))/86400),0)::int` }).from(facilityChanges).where(inArray(facilityChanges.status, openSt));
    queues.push({ key: "__changes", title: "Upgrade, downgrade & practitioner requests", n, oldest });
  }
  const first = u.name.replace(/^(Dr|Prof)\.?\s+/i, "").split(" ")[0];
  const hour = new Date().getUTCHours();
  const hello = season ? `${season.title}, ${first}!` : `${hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"}, ${first}`;
  const scopeLabel = regional ? u.region : region ?? "All regions";
  const rq = (extra: Record<string, string>) => "/staff/reports?" + new URLSearchParams({ ...(region ? { region } : {}), ...extra }).toString();
  const canReports = REPORT_ACCESS[u.role as Role].length > 0;
  const showMoney = FIN.includes(u.role as Role);
  const totalRev = d.revenue.reduce((a, b) => a + b, 0);
  const work = queues.reduce((a, q) => a + q.n, 0);

  return (
    <div className="space-y-6">
      {sp.denied && <p className="note note-bad">That page is not available to your role.</p>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-accent">{roleName(u.role)} · {scopeLabel}</p>
          <h1 className="text-3xl">{hello}</h1>
          <p className="text-muted mt-1">{work ? <>You have <b className="text-ink">{work}</b> item{work === 1 ? "" : "s"} waiting across your work lists.</> : "Nothing is waiting for you right now."}</p>
        </div>
        <Suspense><AutoFilter regions={REGIONS} showRegion={!regional} /></Suspense>
      </div>

      {queues.length > 0 && (
        <section aria-label="My work" className="grid gap-3 grid-cols-[repeat(auto-fill,minmax(230px,1fr))]">
          {queues.map((q) => (
            <Link key={q.key} href={q.key === "__changes" ? "/staff/changes" : `/staff/queue/${q.key}`} className={`group relative overflow-hidden rounded-2xl p-4 no-underline transition shadow-sm hover:-translate-y-0.5 hover:shadow-lg ${q.n ? "bg-brand text-white" : "bg-card border border-line text-ink"}`}>
              {q.n > 0 && <img src="/hefra-mark.png" alt="" aria-hidden className="absolute -right-6 -bottom-6 w-24 opacity-10" />}
              <p className={`text-sm ${q.n ? "text-white/75" : "text-muted"}`}>{q.title}</p>
              <p className="text-4xl font-bold tabular-nums">{q.n}</p>
              <p className={`text-xs mt-1 flex items-center gap-1 ${q.n ? (q.oldest > 7 ? "text-[#ffb4c0] font-semibold" : "text-white/75") : "text-muted"}`}>{q.n ? `Oldest waiting ${q.oldest} day${q.oldest === 1 ? "" : "s"}` : "All clear"}<Icon name="arrow" size={14} className="ml-auto opacity-0 group-hover:opacity-100 transition" /></p>
            </Link>
          ))}
        </section>
      )}

      <section className="grid gap-3 grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        <StatTile label="Facilities" value={d.kpi.total} sub={`${d.submissions.reduce((a, b) => a + b, 0)} applied in ${months} months`} trend={d.submissions} href={canReports ? rq({ list: "registered" }) : undefined} />
        <StatTile label="Licensed" value={d.kpi.licensed} sub={`${d.kpi.total ? Math.round((d.kpi.licensed / d.kpi.total) * 100) : 0}% of all facilities`} trend={d.licencesGranted} color={STATUS_C.good} tone="good" href={canReports ? rq({ list: "longterm" }) : undefined} />
        <StatTile label="Pending payment" value={d.kpi.pending_pay} sub={`${d.kpi.express} express applications open`} href={canReports ? rq({ list: "pendingpay" }) : undefined} />
        <StatTile label="In inspection" value={d.kpi.inspection} sub={`${d.kpi.licensing} with Licensing`} href={canReports ? rq({ list: "scheduled" }) : undefined} />
        <StatTile label="Expiring in 90 days" value={d.exp.expiring} sub={`${d.exp.expired} already expired`} tone={d.exp.expiring ? "bad" : undefined} href={canReports ? rq({ list: "compliance" }) : undefined} />
        {showMoney
          ? <StatTile label={`Revenue (${months} months)`} value={money(totalRev).replace(".00", "")} sub="Confirmed payments" trend={d.revenue} color={SERIES[2]} />
          : <StatTile label="Average days to licence" value={d.avgDays ?? "–"} sub={`${d.kpi.stalled} files stuck over 7 days`} tone={d.kpi.stalled ? "bad" : undefined} href="/staff/tracker" />}
      </section>

      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard className="xl:col-span-2" title="Applications and licences" sub={`Per month · ${scopeLabel}`} legend={[{ name: "Applications", color: SERIES[0], line: true }, { name: "Licences granted", color: SERIES[1], line: true }]}
          table={{ head: ["Month", "Applications", "Licences granted"], rows: d.labels.map((l, i) => [l, d.submissions[i], d.licencesGranted[i]]) }}>
          <LineChart labels={d.labels} series={[{ name: "Applications", color: SERIES[0], values: d.submissions }, { name: "Licences", color: SERIES[1], values: d.licencesGranted }]} height={330} />
        </ChartCard>
        <ChartCard title="Licence status" sub="Every facility, by where it stands" table={{ head: ["Status", "Facilities"], rows: [["Long-Term, valid", d.mix.lt], ["Provisional, valid", d.mix.pv], ["Expiring ≤ 90 days", d.mix.soon], ["Expired", d.mix.expired], ["Denied", d.mix.denied], ["In progress", d.mix.inprogress]] }}>
          <Donut centerLabel="facilities" segments={[
            { label: "Long-Term, valid", value: d.mix.lt, color: STATUS_C.good, href: canReports ? rq({ list: "longterm" }) : undefined },
            { label: "Provisional, valid", value: d.mix.pv, color: SERIES[0], href: canReports ? rq({ list: "provisional" }) : undefined },
            { label: "Expiring ≤ 90 days", value: d.mix.soon, color: STATUS_C.warn, href: canReports ? rq({ list: "compliance" }) : undefined },
            { label: "Expired", value: d.mix.expired, color: STATUS_C.bad, href: canReports ? rq({ list: "compliance" }) : undefined },
            { label: "Denied", value: d.mix.denied, color: STATUS_C.deep, href: canReports ? rq({ list: "denied" }) : undefined },
            { label: "In progress", value: d.mix.inprogress, color: STATUS_C.muted, href: "/staff/tracker" },
          ]} />
        </ChartCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Licensing pipeline" sub="Facilities at each stage · click a stage to see them" table={{ head: ["Stage", "Facilities", "Avg days in stage"], rows: d.stage.map((s) => [s.name, s.n, s.days]) }}>
          <BarList rows={d.stage.map((s) => ({ label: `${s.i + 1}. ${s.name}`, value: s.n, href: `/staff/tracker?stage=${s.i}`, sub: `${s.days} days average in stage` }))} />
        </ChartCard>
        <ChartCard title="Average days waiting, by status" sub="Red bars have waited more than a week" table={{ head: ["Status", "Facilities", "Avg days"], rows: d.waiting.map((w) => [statusLabel(w.status), w.n, w.days]) }}>
          <BarList unit=" d" rows={d.waiting.slice(0, 9).map((w) => ({ label: statusLabel(w.status), value: w.days, color: w.days > 7 ? STATUS_C.bad : SERIES[0], sub: `${w.n} facilities`, href: "/staff/tracker" }))} />
        </ChartCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {!regional && (
          <ChartCard className="xl:col-span-2" title="Facilities by region" sub="Click a region to filter the dashboard" legend={[{ name: "Licensed", color: SERIES[0] }, { name: "In progress", color: SERIES[1] }]}
            table={{ head: ["Region", "Total", "Licensed", "In progress"], rows: d.regions.map((r) => [r.region, r.total, r.licensed, r.active]) }}>
            <ColumnChart labels={d.regions.map((r) => r.region.replace("Greater ", "G. ").replace(" North", " N.").replace(" East", " E.").replace(" West", " W."))} hrefs={d.regions.map((r) => `/staff?region=${encodeURIComponent(r.region)}${months !== 12 ? `&months=${months}` : ""}`)}
              series={[{ name: "Licensed", color: SERIES[0], values: d.regions.map((r) => r.licensed) }, { name: "In progress", color: SERIES[1], values: d.regions.map((r) => r.active) }]} height={260} />
          </ChartCard>
        )}
        <ChartCard className={regional ? "xl:col-span-3" : ""} title="Top facility types" table={{ head: ["Type", "Facilities"], rows: d.types.map((t) => [t.type, t.n]) }}>
          <BarList color={SERIES[2]} rows={d.types.map((t) => ({ label: t.type, value: t.n, href: canReports ? rq({ type: t.type, list: "registered" }) : undefined }))} />
        </ChartCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {showMoney ? (
          <ChartCard title="Revenue" sub={`Confirmed payments per month (GHS) · total ${money(totalRev)}`} table={{ head: ["Month", "GHS"], rows: d.labels.map((l, i) => [l, d.revenue[i]]) }}>
            <ColumnChart labels={d.labels} series={[{ name: "Revenue", color: SERIES[2], values: d.revenue }]} height={240} />
          </ChartCard>
        ) : (
          <ChartCard title="Licences expiring" sub="Next 6 months" table={{ head: ["Month", "Licences"], rows: d.expiryMonths.map((m, i) => [m, d.expiryCounts[i]]) }}>
            <ColumnChart labels={d.expiryMonths} series={[{ name: "Expiring", color: STATUS_C.warn, values: d.expiryCounts }]} height={240} />
          </ChartCard>
        )}
        <section className="bg-card rounded-2xl border border-line p-5">
          <div className="flex items-center justify-between mb-3"><div><h2 className="text-[17px] font-bold">Expiring soon</h2><p className="text-sm text-muted">Licences and facility documents ending in the next 120 days</p></div>{canReports && <Link href={rq({ list: "compliance" })} className="text-sm font-semibold">View all</Link>}</div>
          <ExpiryList items={expiring} showFacility hrefFor={(e) => `/staff/facility/${e.facilityId}`} empty="No licences or documents expire in the next 120 days." />
        </section>
      </div>
    </div>
  );
}
