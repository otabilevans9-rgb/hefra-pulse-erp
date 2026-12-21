import { asc, sql } from "drizzle-orm";
import { db, fees, facilityTypes } from "@/db";
import { requireRight } from "@/lib/auth";
import { can } from "@/lib/rights";
import { PageHead } from "@/components/ui";
import ActForm from "@/components/ActForm";
import { saveFacilityType } from "../actions";

export const metadata = { title: "Facility types" };

export default async function Types() {
  const me = await requireRight("types.view", "types.manage");
  const edit = can(me.role, "types.manage");
  const [types, lines, used] = await Promise.all([
    db.select().from(facilityTypes).orderBy(asc(facilityTypes.groupName), asc(facilityTypes.rank)),
    db.select({ key: fees.key, name: fees.name }).from(fees).orderBy(asc(fees.name)),
    db.execute(sql`select type, count(*)::int n from facilities group by type`) as unknown as Promise<{ type: string; n: number }[]>,
  ]);
  const count = Object.fromEntries(used.map((u) => [u.type, u.n]));
  const groups = [...new Set(types.map((t) => t.groupName))];
  const fee = (k: string) => lines.find((l) => l.key === k)?.name ?? k;
  const Fields = ({ t }: { t?: (typeof types)[number] }) => (
    <div className="grid sm:grid-cols-4 gap-3">
      <label className="label sm:col-span-2">Name<input name="name" defaultValue={t?.name} className="input" required /></label>
      <label className="label">Group<input name="groupName" defaultValue={t?.groupName} list="groups" className="input" required /></label>
      <label className="label">Level of care<input name="rank" type="number" min={0} max={10000} defaultValue={t?.rank ?? 100} className="input" required /><span className="hint">Higher = higher level. Decides upgrade or downgrade.</span></label>
      <label className="label sm:col-span-2">Billed on fee line<select name="feeKey" defaultValue={t?.feeKey} className="input">{lines.map((l) => <option key={l.key} value={l.key}>{l.name}</option>)}</select></label>
      {t && <label className="flex items-center gap-2 sm:col-span-2 self-end pb-2"><input type="checkbox" name="active" defaultChecked={t.active} className="w-5 h-5" /> Active (new facilities can choose it)</label>}
    </div>
  );
  return (
    <>
      <PageHead title="Facility types" sub={edit ? "Create new facility types, set their level of care and fee line, rename or retire them. Renaming updates every facility of that type." : "View only. Only the IT Superadmin can create or change facility types."} />
      <datalist id="groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
      {edit && <section className="card mb-5">
        <h2 className="text-lg mb-3">Create a facility type</h2>
        <ActForm action={saveFacilityType} submit="Create facility type"><Fields /></ActForm>
      </section>}
      {groups.map((g) => (
        <section key={g} className="mb-5">
          <h2 className="text-lg mb-2">{g}</h2>
          <div className="grid gap-2">
            {types.filter((t) => t.groupName === g).map((t) => edit ? (
              <details key={t.id} className="card !py-3">
                <summary className="cursor-pointer flex flex-wrap gap-x-4 gap-y-1 items-center"><b>{t.name}</b><span className="text-sm text-muted">Level {t.rank} · {fee(t.feeKey)}{t.feeAssumed ? "*" : ""}</span><span className="text-sm text-muted">{count[t.name] ?? 0} facilities</span>{!t.active && <span className="badge badge-bad">Retired</span>}</summary>
                <div className="mt-3"><ActForm action={saveFacilityType} submit="Save" primary={false} resetOnOk={false}><input type="hidden" name="id" value={t.id} /><Fields t={t} /></ActForm></div>
              </details>
            ) : (
              <div key={t.id} className="card !py-3 flex flex-wrap gap-x-4 items-center"><b>{t.name}</b><span className="text-sm text-muted">Level {t.rank} · {fee(t.feeKey)}</span><span className="text-sm text-muted">{count[t.name] ?? 0} facilities</span>{!t.active && <span className="badge badge-bad">Retired</span>}</div>
            ))}
          </div>
        </section>
      ))}
      <p className="text-sm text-muted">* Has no line of its own in the original fee schedule and is billed on this line. Saving the type clears the mark.</p>
    </>
  );
}
