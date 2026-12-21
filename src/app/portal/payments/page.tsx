import { desc, eq } from "drizzle-orm";
import { db, payments } from "@/db";
import { portalContext } from "@/lib/portal";
import { feeBreakdown } from "@/lib/server";
import PortalHead from "@/components/PortalHead";
import { Empty } from "@/components/ui";
import { fmtDate, money } from "@/lib/util";
import Link from "next/link";

export default async function Payments() {
  const { f } = await portalContext();
  if (!f) return <Empty>No facility yet.</Empty>;
  const [pays, fee] = await Promise.all([db.select().from(payments).where(eq(payments.facilityId, f.id)).orderBy(desc(payments.id)), feeBreakdown(f)]);
  const paid = pays.filter((p) => p.status === "confirmed").reduce((a, p) => a + p.amount, 0);
  return (
    <>
      <PortalHead f={f} title="Payments" sub="Your fees, receipts and Finance confirmations." />
      <div className="grid gap-5 xl:grid-cols-[1fr_1.6fr]">
        <section className="bg-card rounded-2xl border border-line p-5">
          <h2 className="text-lg mb-1">Fees for a {f.type}</h2>
          <p className="text-sm text-muted mb-3">{f.renewal ? "Renewal / re-inspection" : "New application"}{f.express ? " · express inspection" : ""}</p>
          <table className="tbl"><tbody>{fee.items.map(([k, v]) => <tr key={k}><td>{k}</td><td className="text-right tabular-nums">{money(v)}</td></tr>)}<tr><td className="font-bold">Total</td><td className="text-right font-bold tabular-nums">{money(fee.total)}</td></tr></tbody></table>
          <p className="mt-4 text-sm">Confirmed so far: <b>{money(paid)}</b></p>
          {f.status === "SUBMITTED" && <Link href="/portal" className="btn btn-primary mt-4">Upload payment evidence</Link>}
        </section>
        <section className="bg-card rounded-2xl border border-line p-5">
          <h2 className="text-lg mb-3">Payment history</h2>
          {pays.length ? <div className="scroll"><table className="tbl"><thead><tr><th>Date</th><th>Purpose</th><th>Method</th><th>Receipt</th><th className="text-right">Amount</th><th>Status</th></tr></thead><tbody>
            {pays.map((p) => <tr key={p.id}><td>{fmtDate(p.createdAt)}</td><td>{p.purpose}</td><td>{p.method}</td><td>{p.documentId ? <a href={`/api/files/${p.documentId}`}>{p.receiptNo}</a> : p.receiptNo}</td><td className="text-right tabular-nums">{money(p.amount)}</td>
              <td><span className={`badge ${p.status === "confirmed" ? "badge-ok" : p.status === "rejected" ? "badge-bad" : "badge-warn"}`}>{p.status}</span>{p.rejectReason && <div className="text-xs text-red">{p.rejectReason}</div>}</td></tr>)}
          </tbody></table></div> : <p className="text-muted">No payments yet.</p>}
        </section>
      </div>
    </>
  );
}
