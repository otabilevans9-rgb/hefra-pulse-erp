import { desc, eq } from "drizzle-orm";
import { db, documents } from "@/db";
import { portalContext } from "@/lib/portal";
import { DOC_KINDS, EXPIRING_DOCS, UPLOAD_KINDS } from "@/lib/ref";
import { daysBetween, today } from "@/lib/util";
import PortalHead from "@/components/PortalHead";
import ActForm from "@/components/ActForm";
import Icon from "@/components/Icon";
import { Empty } from "@/components/ui";
import { fmtDate } from "@/lib/util";
import { uploadDocument } from "../actions";

export default async function Documents({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const { kind: preKind } = await searchParams;
  const { f } = await portalContext();
  if (!f) return <Empty>No facility yet.</Empty>;
  const docs = await db.select({ id: documents.id, kind: documents.kind, filename: documents.filename, createdAt: documents.createdAt, size: documents.size, expiresAt: documents.expiresAt }).from(documents).where(eq(documents.facilityId, f.id)).orderBy(desc(documents.id));
  const have = DOC_KINDS.filter((k) => docs.some((d) => d.kind === k)).length;
  return (
    <>
      <PortalHead f={f} title="Documents" sub={`${have} of ${DOC_KINDS.length} required documents uploaded.`} />
      <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
        <section className="bg-card rounded-2xl border border-line p-5">
          <h2 className="text-lg mb-3">Required documents</h2>
          <ul className="divide-y divide-line">
            {DOC_KINDS.map((k) => { const d = docs.find((x) => x.kind === k); return (
              <li key={k} className="flex items-center gap-3 py-3">
                <span className={`grid place-items-center w-10 h-10 rounded-xl ${d ? "bg-ok-soft text-ok" : "bg-red-soft text-red"}`}><Icon name={d ? "check" : "alert"} /></span>
                <span className="flex-1"><span className="block font-semibold">{k}</span><span className="text-xs text-muted">{d ? `${d.filename} · uploaded ${fmtDate(d.createdAt)}` : "Not uploaded yet"}</span>{d?.expiresAt && <Exp date={d.expiresAt} />}</span>
                {d ? <a className="btn btn-sm" href={`/api/files/${d.id}`}>Open</a> : <span className="badge badge-bad">Missing</span>}
              </li>); })}
          </ul>
          <h3 className="font-semibold mt-6 mb-1">Permits and certificates with expiry dates</h3>
          <p className="text-xs text-muted mb-2">We remind you 60, 30 and 7 days before each one expires.</p>
          <ul className="divide-y divide-line">
            {EXPIRING_DOCS.filter((k) => !DOC_KINDS.includes(k as never)).map((k) => { const d = docs.find((x) => x.kind === k); return (
              <li key={k} className="flex items-center gap-3 py-2.5">
                <span className="flex-1"><span className="block font-medium">{k}</span><span className="text-xs text-muted">{d ? `${d.filename} · uploaded ${fmtDate(d.createdAt)}` : "Not uploaded"}</span>{d?.expiresAt && <Exp date={d.expiresAt} />}</span>
                {d ? <a className="btn btn-sm" href={`/api/files/${d.id}`}>Open</a> : <span className="badge">Optional</span>}
              </li>); })}
          </ul>
          {docs.filter((d) => !UPLOAD_KINDS.includes(d.kind) || d.kind === "Other").length > 0 && <>
            <h3 className="font-semibold mt-5 mb-2">Other files</h3>
            <ul className="text-sm grid gap-1">{docs.filter((d) => !UPLOAD_KINDS.includes(d.kind) || d.kind === "Other").map((d) => <li key={d.id}><a href={`/api/files/${d.id}`}>{d.kind}: {d.filename}</a> <span className="text-muted">· {fmtDate(d.createdAt)}</span></li>)}</ul>
          </>}
        </section>
        <section className="bg-card rounded-2xl border border-line p-5 self-start">
          <h2 className="text-lg mb-3">Upload a document</h2>
          <ActForm action={uploadDocument} submit="Upload">
            <input type="hidden" name="facilityId" value={f.id} />
            <label className="label">Document<select name="kind" className="input" defaultValue={UPLOAD_KINDS.includes(preKind ?? "") ? preKind : undefined}>{UPLOAD_KINDS.map((k) => <option key={k}>{k}</option>)}</select></label>
            <label className="label">Expiry date (if the document has one)<input type="date" name="expiresAt" className="input" min={today()} /><span className="hint">Required for PIN certificates, permits, tax clearance and contracts.</span></label>
            <label className="label">File (PDF, Word, JPG, PNG · max 4 MB)<input type="file" name="file" className="input" required /></label>
          </ActForm>
        </section>
      </div>
    </>
  );
}

function Exp({ date }: { date: string }) {
  const d = daysBetween(today(), date);
  return <span className={`mt-1 inline-block badge ${d < 0 ? "badge-bad" : d <= 60 ? "badge-warn" : "badge-ok"}`}>{d < 0 ? `Expired ${fmtDate(date)}` : `Valid until ${fmtDate(date)}${d <= 60 ? ` · ${d} days left` : ""}`}</span>;
}
