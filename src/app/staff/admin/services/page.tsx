import { asc, sql } from "drizzle-orm";
import { db, facilityTypes } from "@/db";
import { requireRight } from "@/lib/auth";
import { can } from "@/lib/rights";
import { getLists } from "@/lib/application";
import { PageHead } from "@/components/ui";
import ScopeEditor from "./ScopeEditor";

export const metadata = { title: "Service scopes" };

export default async function Services() {
  const me = await requireRight("types.view", "types.manage");
  const [types, lists, used] = await Promise.all([
    db.select().from(facilityTypes).orderBy(asc(facilityTypes.groupName), asc(facilityTypes.rank)), getLists(),
    db.execute(sql`select type, count(*)::int n from facilities group by type`) as unknown as Promise<{ type: string; n: number }[]>,
  ]);
  const n = Object.fromEntries(used.map((u) => [u.type, u.n]));
  const unset = types.filter((t) => t.active && !t.services.length);
  return (
    <>
      <PageHead title="Service scopes" sub="For every facility type, set the services it must offer (mandatory) and the extra services it may add. Facilities see only these services on their form." />
      {unset.length > 0 && <p className="note note-bad mb-4"><b>Not set yet:</b> {unset.map((t) => t.name).join(", ")}. Facilities of these types cannot complete the services section until a scope is saved.</p>}
      <ScopeEditor types={types.filter((t) => t.active).map((t) => ({ id: t.id, name: t.name, group: t.groupName, services: t.services, facilities: n[t.name] ?? 0 }))} catalog={lists.catalog} edit={can(me.role, "types.manage")} editCatalog={can(me.role, "form.lists")} />
    </>
  );
}
