import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, payments, facilities } from "@/db";
import { requireManager } from "@/lib/auth";
import { gatewayLive, settleInvoice } from "@/lib/gateway";
import { money } from "@/lib/util";
import { randomCode } from "@/lib/util";

export const metadata = { title: "Test checkout" };

// Practice checkout used only when Ghana.gov keys are not configured. Clearly marked as a test; no money moves.
export default async function Checkout({ params }: { params: Promise<{ invoice: string }> }) {
  if (gatewayLive()) notFound();
  const { invoice } = await params;
  const u = await requireManager();
  const [p] = await db.select().from(payments).where(eq(payments.invoiceNo, invoice));
  if (!p) notFound();
  const [f] = await db.select().from(facilities).where(and(eq(facilities.id, p.facilityId), eq(facilities.managerId, u.id)));
  if (!f) notFound();
  async function finish(fd: FormData) {
    "use server";
    const me = await requireManager();
    const [pp] = await db.select().from(payments).where(eq(payments.invoiceNo, invoice));
    const [ff] = pp ? await db.select().from(facilities).where(and(eq(facilities.id, pp.facilityId), eq(facilities.managerId, me.id))) : [];
    if (!ff) redirect("/portal");
    const ok = fd.get("result") === "success";
    await settleInvoice(invoice, ok, `TEST-${String(fd.get("channel") || "MOMO").toUpperCase()}-${randomCode(8)}`);
    redirect(`/portal/application?pay=${ok ? "ok" : "failed"}`);
  }
  return (
    <main className="min-h-screen grid place-items-center p-4 bg-bg">
      <div className="card max-w-lg w-full">
        <p className="badge badge-warn mb-3">TEST CHECKOUT · no money moves</p>
        <h1 className="text-2xl mb-1">Online payment (practice)</h1>
        <p className="text-sm text-muted mb-4">Ghana.gov is not connected yet, so this page stands in for its checkout. Once HeFRA adds its Ghana.gov keys, payers go to Ghana.gov instead.</p>
        <dl className="grid grid-cols-2 gap-2 text-sm mb-4">
          <dt className="text-muted">Invoice</dt><dd className="font-mono">{invoice}</dd>
          <dt className="text-muted">Facility</dt><dd>{f.name}</dd>
          <dt className="text-muted">Amount</dt><dd className="font-bold">{money(p.amount)}</dd>
          <dt className="text-muted">Status</dt><dd>{p.status}</dd>
        </dl>
        {p.status === "awaiting" ? (
          <form action={finish} className="grid gap-3">
            <label className="label">Pay with<select name="channel" className="input"><option value="momo">Mobile money</option><option value="card">Card</option><option value="bank">Bank (GhIPSS)</option></select></label>
            <div className="flex flex-wrap gap-2">
              <button name="result" value="success" className="btn btn-primary">Simulate successful payment</button>
              <button name="result" value="failed" className="btn">Simulate failed payment</button>
            </div>
          </form>
        ) : <a href="/portal/application" className="btn">Back to the application</a>}
      </div>
    </main>
  );
}
