import Link from "next/link";
import { desc, eq, inArray } from "drizzle-orm";
import { db, facilities, facilityChanges } from "@/db";
import { requireStaff } from "@/lib/auth";
import { PageHead, Empty } from "@/components/ui";
import ActForm from "@/components/ActForm";
import { fmtDate, fmtDateTime } from "@/lib/util";
import { reviewChange } from "./actions";

const KIND: Record<string, string> = { upgrade: "Upgrade", downgrade: "Downgrade", pic: "Practitioner in charge" };
const STAT: Record<string, [string, string]> = { pending: ["With Registration Officer", "badge-warn"], validated: ["With Head of Registration", "badge-warn"], approved: ["Approved", "badge-ok"], rejected: ["Not approved", "badge-bad"] };

export default async function ChangesPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const u = await requireStaff(["REGISTRATION_OFFICER", "REGISTRATION_HEAD", "LICENSING_OFFICER", "LICENSING_HEAD", "REGISTRAR", "DEPUTY_REGISTRAR", "IT_ADMIN", "IT_SUPERADMIN", "AUDITOR"]);
  const { show = "open" } = await searchParams;
  const mine = u.role === "REGISTRATION_OFFICER" ? ["pending"] : u.role === "REGISTRATION_HEAD" ? ["pending", "validated"] : [];
  const rows = await db.select({ c: facilityChanges, name: facilities.name, code: facilities.facilityCode, region: facilities.region, fid: facilities.id }).from(facilityChanges).innerJoin(facilities, eq(facilities.id, facilityChanges.facilityId))
    .where(show === "all" ? undefined : inArray(facilityChanges.status, ["pending", "validated"])).orderBy(desc(facilityChanges.id)).limit(300);
  return (
    <>
      <PageHead title="Change requests" sub="Upgrades, downgrades and changes of practitioner in charge. Registration Officer reviews; upgrades and downgrades also need the Head of Registration.">
        <Link href="?show=open" className={`btn btn-sm ${show !== "all" ? "btn-primary" : ""}`}>Open</Link><Link href="?show=all" className={`btn btn-sm ${show === "all" ? "btn-primary" : ""}`}>All</Link>
      </PageHead>
      {rows.length ? (
        <div className="grid gap-3">
          {rows.map(({ c, name, code, region, fid }) => (
            <article key={c.id} className="bg-card rounded-2xl border border-line p-5">
              <div className="flex flex-wrap justify-between gap-2 items-start">
                <div>
                  <p className="text-sm text-muted">{KIND[c.kind]} · {fmtDateTime(c.createdAt)} · by {c.createdBy}</p>
                  <h2 className="text-lg"><Link href={`/staff/facility/${fid}`}>{name}</Link> <span className="text-sm text-muted font-normal">{code} · {region}</span></h2>
                </div>
                <span className={`badge ${STAT[c.status]?.[1]}`}>{STAT[c.status]?.[0]}</span>
              </div>
              <p className="mt-2">{c.kind === "pic" ? <>From <b>{c.details.fromName || "not recorded"}</b> to <b>{c.details.toName}</b> ({c.details.profession}, PIN {c.details.toPin}), effective {fmtDate(c.details.effective)}</> : <><b>{c.details.fromType}</b> → <b>{c.details.toType}</b></>}</p>
              {c.reason && <p className="text-sm text-muted mt-1">“{c.reason}”</p>}
              {c.documentId && <a className="text-sm font-semibold" href={`/api/files/${c.documentId}`} target="_blank">Open attached document</a>}
              {c.reviewedBy && <p className="text-sm mt-1">Reviewed by {c.reviewedBy}{c.reviewNote ? `: ${c.reviewNote}` : ""}</p>}
              {mine.includes(c.status) && (
                <div className="grid sm:grid-cols-2 gap-3 mt-4 pt-4 border-t border-line">
                  <ActForm action={reviewChange} submit={u.role === "REGISTRATION_OFFICER" && c.kind !== "pic" ? "Validate and send to Head" : "Approve"}>
                    <input type="hidden" name="id" value={c.id} /><input type="hidden" name="op" value="approve" />
                    <input name="note" className="input" placeholder="Note (optional)" />
                  </ActForm>
                  <ActForm action={reviewChange} submit="Reject" danger primary={false}>
                    <input type="hidden" name="id" value={c.id} /><input type="hidden" name="op" value="reject" />
                    <input name="note" className="input" placeholder="Reason for rejecting (required)" />
                  </ActForm>
                </div>
              )}
            </article>
          ))}
        </div>
      ) : <Empty>No {show === "all" ? "" : "open "}change requests.</Empty>}
    </>
  );
}
