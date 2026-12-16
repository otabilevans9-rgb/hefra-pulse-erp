import { and, eq, sql } from "drizzle-orm";
import AuthShell from "@/components/AuthShell";
import { db, licences, facilities } from "@/db";
import { fmtDate, today } from "@/lib/util";
export const metadata = { title: "Verify a licence" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ n?: string; c?: string }> }) {
  const { n = "", c = "" } = await searchParams;
  let result: React.ReactNode = null;
  if (n) {
    const [r] = await db.select({ l: licences, f: facilities }).from(licences).innerJoin(facilities, eq(licences.facilityId, facilities.id))
      .where(and(sql`upper(${licences.number}) = ${n.trim().toUpperCase()}`, c ? sql`upper(${licences.verifyCode}) = ${c.trim().toUpperCase()}` : sql`true`));
    if (!r || r.l.status === "awaiting_signature") result = <p className="note note-bad">No licence found with that number{c ? " and code" : ""}.</p>;
    else {
      const valid = r.l.status === "active" && r.l.expiryDate >= today() && r.f.status === "LICENSED";
      result = (
        <div className={`note ${valid ? "note-ok" : "note-bad"}`}>
          <p className="font-bold text-lg">{valid ? "Valid licence" : "Not currently valid"}</p>
          <p>{r.f.name} · {r.f.type}<br />{r.f.town}, {r.f.region} · {r.f.facilityCode}</p>
          <p>{r.l.type} licence {r.l.number}, valid {fmtDate(r.l.startDate)} to {fmtDate(r.l.expiryDate)}</p>
          {r.f.status === "SUSPENDED" && <p className="font-semibold">Facility is suspended.</p>}
        </div>
      );
    }
  }
  return (
    <AuthShell title="Verify a licence">
      <form className="card grid gap-4 mb-5">
        <label className="label">Licence number<input className="input" name="n" defaultValue={n} placeholder="LIC-GAR-001-26" required /></label>
        <label className="label">Verification code (optional)<input className="input" name="c" defaultValue={c} /></label>
        <button className="btn btn-primary">Check</button>
      </form>
      {result}
    </AuthShell>
  );
}
