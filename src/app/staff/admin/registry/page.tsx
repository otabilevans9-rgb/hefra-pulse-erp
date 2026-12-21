import { desc } from "drizzle-orm";
import { db, registrySources } from "@/db";
import { requireRight } from "@/lib/auth";
import { can } from "@/lib/rights";
import { lookupPin, picElsewhere } from "@/lib/registry";
import { PageHead } from "@/components/ui";
import { fmtDate } from "@/lib/util";
import Importer from "./Importer";
import { toggleSource } from "./actions";

export const metadata = { title: "Gazette register" };

export default async function Registry({ searchParams }: { searchParams: Promise<{ pin?: string }> }) {
  const me = await requireRight("registry.view", "registry.manage");
  const manage = can(me.role, "registry.manage");
  const { pin } = await searchParams;
  const [sources, hit, others] = await Promise.all([db.select().from(registrySources).orderBy(desc(registrySources.createdAt)), pin ? lookupPin(pin) : null, pin ? picElsewhere(pin) : []]);
  return (
    <>
      <PageHead title="Gazette register" sub="Professional registers from council gazettes. When a facility enters a PIN, the name and place of work fill in from here." />
      <section className="card mb-5">
        <form className="flex flex-wrap gap-3 items-end"><label className="label flex-1 min-w-60">Look up a PIN<input name="pin" defaultValue={pin} className="input" placeholder="e.g. MDC/RN/12345" /></label><button className="btn btn-primary">Search</button></form>
        {pin && (hit ? <p className="note note-ok mt-3"><b>{hit.name}</b>{hit.profession ? `, ${hit.profession}` : ""}{hit.placeOfWork ? ` · ${hit.placeOfWork}` : ""}{hit.region ? ` · ${hit.region}` : ""} <span className="text-muted">– {hit.source} ({hit.council})</span></p> : <p className="note note-bad mt-3">{pin} is not in any active gazette.</p>)}
        {pin && others.length > 0 && <p className="note mt-2">Practitioner-in-charge in Pulse ERP at: {others.map((o) => o.name).join(", ")}</p>}
      </section>
      {manage && <div className="mb-5"><Importer /></div>}
      <section className="card">
        <h2 className="text-lg mb-2">Loaded gazettes</h2>
        <div className="scroll"><table className="tbl text-sm">
          <thead><tr><th>Title</th><th>Council</th><th>Year</th><th>Entries</th><th>Loaded</th><th>Status</th>{manage && <th>Action</th>}</tr></thead>
          <tbody>{sources.length ? sources.map((s) => (
            <tr key={s.id}><td className="font-semibold">{s.title}<div className="text-xs text-muted">{s.filename}</div></td><td>{s.council}</td><td>{s.year ?? "–"}</td><td>{s.rows.toLocaleString()}</td><td>{fmtDate(s.createdAt)} · {s.uploadedBy}</td><td>{s.active ? <span className="badge badge-ok">In use</span> : <span className="badge">Off</span>}</td>
              {manage && <td className="whitespace-nowrap"><form action={toggleSource} className="inline"><input type="hidden" name="id" value={s.id} /><button className="underline mr-3">{s.active ? "Switch off" : "Switch on"}</button></form><form action={toggleSource} className="inline"><input type="hidden" name="id" value={s.id} /><input type="hidden" name="op" value="delete" /><button className="underline text-red">Delete</button></form></td>}</tr>
          )) : <tr><td colSpan={7} className="text-muted">No gazette loaded yet.{manage ? " Load one above." : ""}</td></tr>}</tbody>
        </table></div>
        <p className="text-xs text-muted mt-2">When several gazettes contain the same PIN, the newest year wins.</p>
      </section>
    </>
  );
}
