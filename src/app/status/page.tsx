import { and, eq, sql } from "drizzle-orm";
import AuthShell from "@/components/AuthShell";
import { Stepper, StatusBadge } from "@/components/ui";
import { db, facilities } from "@/db";
export const metadata = { title: "Check application status" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string; tin?: string }> }) {
  const { id = "", tin = "" } = await searchParams;
  let out: React.ReactNode = null;
  if (id && tin) {
    const [f] = await db.select().from(facilities).where(and(sql`upper(${facilities.facilityCode}) = ${id.trim().toUpperCase()}`, eq(facilities.tin, tin.trim().toUpperCase())));
    out = f ? <div className="card"><h2 className="text-xl">{f.name}</h2><Stepper status={f.status} /><StatusBadge status={f.status} /><p className="text-sm text-muted mt-3">Sign in to your facility portal for details and actions.</p></div>
      : <p className="note note-bad">No application matches that Facility ID and TIN.</p>;
  }
  return (
    <AuthShell title="Check application status" wide>
      <form className="card grid sm:grid-cols-[1fr_1fr_auto] gap-3 items-end mb-5">
        <label className="label">Facility ID<input className="input" name="id" defaultValue={id} placeholder="HeFRA-GAR-001" required /></label>
        <label className="label">TIN<input className="input" name="tin" defaultValue={tin} required /></label>
        <button className="btn btn-primary">Check</button>
      </form>
      {out}
    </AuthShell>
  );
}
