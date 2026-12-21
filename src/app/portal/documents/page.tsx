import Link from "next/link";
import { and, desc, eq, isNotNull } from "drizzle-orm";
import { db, documents } from "@/db";
import { portalContext } from "@/lib/portal";
import { docTypesFor, needFor } from "@/lib/catalog";
import { currentDocs } from "@/lib/application";
import DocFields, { type DocRule } from "@/components/DocFields";
import { daysBetween, today, fmtDate } from "@/lib/util";
import PortalHead from "@/components/PortalHead";
import ActForm from "@/components/ActForm";
import { Empty } from "@/components/ui";
import { SYSTEM_DOC_KINDS } from "@/lib/ref";
import { uploadDocument, updateDocument, editDocument } from "../actions";

export const metadata = { title: "Documents" };

export default async function Documents({ searchParams }: { searchParams: Promise<{ kind?: string; update?: string; edit?: string; history?: string }> }) {
  const sp = await searchParams;
  const { f } = await portalContext();
  if (!f) return <Empty>No facility yet.</Empty>;
  const [docs, dts, old] = await Promise.all([
    currentDocs(f.id), docTypesFor(f.type),
    db.select({ id: documents.id, kind: documents.kind, filename: documents.filename, version: documents.version, createdAt: documents.createdAt, supersededAt: documents.supersededAt, expiresAt: documents.expiresAt }).from(documents).where(and(eq(documents.facilityId, f.id), isNotNull(documents.supersededAt))).orderBy(desc(documents.id)),
  ]);
  const canEdit = ["DRAFT", "RETURNED"].includes(f.status);
  const rule = (name: string): DocRule => { const d = dts.find((x) => x.name === name); return d ? { name: d.name, description: d.description, askIssue: d.askIssue, issueMandatory: d.issueMandatory, askExpiry: d.askExpiry, expiryMandatory: d.expiryMandatory } : { name, description: null, askIssue: false, issueMandatory: false, askExpiry: true, expiryMandatory: false }; };
  const remaining = dts.filter((d) => !docs.some((x) => x.kind === d.name));
  const rows = dts.map((d) => ({ d, doc: docs.find((x) => x.kind === d.name), need: needFor(d, f.ownership) }));
  const others = docs.filter((d) => d.kind.startsWith("Other – ") || (!dts.some((x) => x.name === d.kind) && !SYSTEM_DOC_KINDS.includes(d.kind) && !d.kind.includes("permit (")));
  const missingMandatory = rows.filter((r) => r.need === "mandatory" && !r.doc).length;
  const target = docs.find((d) => String(d.id) === (sp.update ?? sp.edit));
  const mode = target ? (sp.update ? "update" : canEdit ? "edit" : "update") : null;
  const hidden = <input type="hidden" name="facilityId" value={f.id} />;
  const needBadge = (n: string) => n === "mandatory" ? <span className="badge badge-bad">Mandatory</span> : n === "expected" ? <span className="badge badge-warn" title={`Required, but a ${f.ownership} facility may submit without it`}>Required · not mandatory</span> : <span className="badge">Optional</span>;
  const tag = (d: { updatedAt: Date | null; editedAt: Date | null; version: number }) => <>{d.updatedAt && <span className="badge badge-accent ml-1">Updated {fmtDate(d.updatedAt)}</span>}{d.editedAt && <span className="badge ml-1">Edited {fmtDate(d.editedAt)}</span>}</>;
  return (
    <>
      <PortalHead f={f} title="Facility documents" sub={missingMandatory ? `${missingMandatory} mandatory document(s) still missing.` : "All mandatory documents uploaded."} />
      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <section className="bg-card rounded-2xl border border-line p-5 min-w-0">
          <div className="scroll"><table className="tbl text-sm">
            <thead><tr><th>Document</th><th>Need</th><th>File</th><th>Issued</th><th>Expires</th><th>Action</th></tr></thead>
            <tbody>
              {rows.map(({ d, doc, need }) => (
                <tr key={d.name} className={!doc && need === "mandatory" ? "bg-red-soft" : ""}>
                  <td className="font-semibold">{d.name}{doc && tag(doc)}</td>
                  <td>{needBadge(need)}</td>
                  <td>{doc ? <a href={`/api/files/${doc.id}`} target="_blank">{doc.filename}</a> : <span className="text-muted">Not uploaded</span>}</td>
                  <td>{doc?.issuedAt ? fmtDate(doc.issuedAt) : "–"}</td>
                  <td>{doc?.expiresAt ? <Exp date={doc.expiresAt} /> : "–"}</td>
                  <td className="whitespace-nowrap">{doc ? <span className="flex gap-3"><Link href={`?update=${doc.id}#panel`}>Update</Link>{canEdit && <Link href={`?edit=${doc.id}#panel`}>Edit</Link>}{doc.version > 1 && <Link href={`?history=${encodeURIComponent(d.name)}#hist`}>History</Link>}</span> : "–"}</td>
                </tr>
              ))}
              {others.map((doc) => (
                <tr key={doc.id}><td className="font-semibold">{doc.kind}{tag(doc)}</td><td><span className="badge">Extra</span></td><td><a href={`/api/files/${doc.id}`} target="_blank">{doc.filename}</a></td><td>{doc.issuedAt ? fmtDate(doc.issuedAt) : "–"}</td><td>{doc.expiresAt ? <Exp date={doc.expiresAt} /> : "–"}</td>
                  <td className="whitespace-nowrap"><span className="flex gap-3"><Link href={`?update=${doc.id}#panel`}>Update</Link>{canEdit && <Link href={`?edit=${doc.id}#panel`}>Edit</Link>}</span></td></tr>
              ))}
            </tbody>
          </table></div>
          <p className="text-xs text-muted mt-3"><b>Update</b> uploads a renewed copy and keeps the old one in its history. <b>Edit</b> corrects a wrong file or date, and is available until you submit. Expiry reminders go out 60, 30 and 7 days before a document expires.</p>
          {sp.history && <div id="hist" className="mt-4"><h3 className="font-semibold mb-1">History: {sp.history}</h3>
            <ul className="text-sm grid gap-1">{old.filter((o) => o.kind === sp.history).map((o) => <li key={o.id}><a href={`/api/files/${o.id}`}>Version {o.version}: {o.filename}</a> <span className="text-muted">· uploaded {fmtDate(o.createdAt)} · replaced {fmtDate(o.supersededAt!)}{o.expiresAt ? ` · expired/expires ${fmtDate(o.expiresAt)}` : ""}</span></li>)}</ul></div>}
        </section>
        <section id="panel" className="bg-card rounded-2xl border border-line p-5 self-start">
          {target && mode ? (
            <>
              <h2 className="text-lg mb-1">{mode === "update" ? "Update" : "Edit"}: {target.kind}</h2>
              <p className="text-sm text-muted mb-3">{mode === "update" ? "Upload the renewed copy. The current file stays in the history and this one is marked Updated." : "Fix a wrong file or wrong dates. Leave the file empty to change only the dates."}</p>
              <ActForm action={mode === "update" ? updateDocument : editDocument} submit={mode === "update" ? "Upload renewed copy" : "Save correction"} resetOnOk={false}>
                {hidden}<input type="hidden" name="docId" value={target.id} />
                <DocFields rules={[rule(target.kind.startsWith("Other – ") ? "Other" : target.kind)]} other={false} lock current={mode === "edit" ? { issuedAt: target.issuedAt, expiresAt: target.expiresAt } : undefined} />
                <label className="label">{mode === "update" ? "Renewed file *" : "Replacement file (optional)"}<input type="file" name="file" className="input" required={mode === "update"} /></label>
              </ActForm>
              <Link href="/portal/documents" className="text-sm mt-3 inline-block">Cancel</Link>
            </>
          ) : (
            <>
              <h2 className="text-lg mb-1">Upload a document</h2>
              <p className="text-sm text-muted mb-3">{remaining.length ? `${remaining.length} document(s) left to upload. Each one leaves this list once uploaded.` : "Every listed document is uploaded. Use Other for anything extra."}</p>
              <ActForm action={uploadDocument} submit="Upload">
                {hidden}
                <DocFields key={remaining.map((d) => d.name).join("|")} rules={remaining.map((d) => rule(d.name))} pre={sp.kind} />
                <label className="label">File (PDF, Word, JPG, PNG · max 4 MB)<input type="file" name="file" className="input" required /></label>
              </ActForm>
            </>
          )}
        </section>
      </div>
    </>
  );
}

function Exp({ date }: { date: string }) {
  const d = daysBetween(today(), date);
  return <span className={`badge ${d < 0 ? "badge-bad" : d <= 60 ? "badge-warn" : "badge-ok"}`}>{d < 0 ? `Expired ${fmtDate(date)}` : `${fmtDate(date)}${d <= 60 ? ` · ${d}d left` : ""}`}</span>;
}
