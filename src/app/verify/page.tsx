import { sql } from "drizzle-orm";
import AuthShell from "@/components/AuthShell";
import { db, facilities } from "@/db";
import { daysBetween, fmtDate, today } from "@/lib/util";
export const metadata = { title: "Check facility licence status" };
export const dynamic = "force-dynamic";

type Row = { id: number; name: string; type: string; town: string; district: string; region: string; code: string | null; status: string; lic_type: string | null; lic_no: string | null; lic_start: string | null; lic_exp: string | null; lic_status: string | null; verify: string | null };

function verdict(r: Row) {
  const t = today();
  if (r.status === "CLOSED") return { tone: "bad", head: "Closed", text: "This facility has been closed permanently." };
  if (r.status === "SUSPENDED") return { tone: "bad", head: "Suspended", text: "This facility is suspended (temporary closure)." };
  if (r.lic_status === "active" && r.lic_exp && r.lic_exp >= t) {
    const left = daysBetween(t, r.lic_exp);
    return { tone: "ok", head: `Licensed · ${r.lic_type}`, text: `Valid from ${fmtDate(r.lic_start)} to ${fmtDate(r.lic_exp)}${left <= 90 ? ` (expires in ${left} days)` : ""}.` };
  }
  if (r.lic_exp && (r.lic_status === "expired" || r.status === "EXPIRED" || r.lic_exp < t)) return { tone: "bad", head: "Licence expired", text: `The last licence expired on ${fmtDate(r.lic_exp)}.` };
  if (r.status === "DENIED") return { tone: "bad", head: "Not licensed", text: "The licence application was not approved." };
  return { tone: "warn", head: "Not yet licensed", text: "An application is being processed by HeFRA." };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; n?: string; c?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? sp.n ?? "").trim();
  const code = (sp.c ?? "").trim().toUpperCase();
  let rows: Row[] = [];
  if (q.length >= 3) {
    const like = "%" + q + "%";
    rows = (await db.execute(sql`
      select f.id, f.name, f.type, f.town, f.district, f.region, f.facility_code as code, f.status,
        l.type as lic_type, l.number as lic_no, l.start_date::text as lic_start, l.expiry_date::text as lic_exp, l.status as lic_status, l.verify_code as verify
      from ${facilities} f
      left join lateral (select * from licences x where x.facility_id = f.id and x.status in ('active','expired','superseded') order by x.id desc limit 1) l on true
      where f.name ilike ${like} or f.facility_code ilike ${like} or l.number ilike ${like} or f.town ilike ${like}
      order by (l.status = 'active') desc nulls last, f.name limit 25`)) as unknown as Row[];
  }
  return (
    <AuthShell title="Check facility licence status" wide>
      <p className="text-muted mb-4">Search any health facility by name, town, Facility ID (e.g. HeFRA-GAR-001) or licence number to see whether it is licensed by HeFRA.</p>
      <form className="card flex flex-wrap gap-3 items-end mb-5">
        <label className="label grow">Facility name, town, Facility ID or licence number<input className="input" name="q" defaultValue={q} minLength={3} required placeholder="e.g. Takoradi Harbour Hospital" /></label>
        <button className="btn btn-primary">Search</button>
      </form>
      {q && q.length < 3 && <p className="note">Type at least 3 characters.</p>}
      {q.length >= 3 && !rows.length && <p className="note note-bad">No facility found for “{q}”. A facility that is not on this register is not licensed by HeFRA.</p>}
      <div className="grid gap-3 xl:grid-cols-2">
        {rows.map((r) => {
          const v = verdict(r);
          const codeOk = code && r.verify && code === r.verify.toUpperCase();
          return (
            <article key={r.id} className={`card border-l-4 ${v.tone === "ok" ? "!border-l-ok" : v.tone === "bad" ? "!border-l-red" : "!border-l-accent"}`}>
              <div className="flex flex-wrap justify-between gap-2 items-start">
                <div><h2 className="text-lg">{r.name}</h2><p className="text-sm text-muted">{r.type} · {r.town}, {r.district}, {r.region} · {r.code}</p></div>
                <span className={`badge ${v.tone === "ok" ? "badge-ok" : v.tone === "bad" ? "badge-bad" : "badge-warn"} text-sm`}>{v.head}</span>
              </div>
              <p className="mt-2">{v.text}</p>
              {r.lic_no && <p className="text-sm text-muted mt-1">Licence No. {r.lic_no}{codeOk ? " · verification code matches ✓" : ""}</p>}
            </article>
          );
        })}
      </div>
    </AuthShell>
  );
}
