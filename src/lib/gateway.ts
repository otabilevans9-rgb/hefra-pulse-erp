import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { and, eq } from "drizzle-orm";
import { db, payments, facilities, type Facility } from "@/db";
import { feeBreakdown, logEvent, notifyFacility, notifyRole, setStatus } from "./server";
import { randomCode } from "./util";

/*
  Ghana.gov payment gateway.
  - Live mode: set GHANAGOV_BASE_URL, GHANAGOV_MERCHANT_KEY, GHANAGOV_API_KEY and GHANAGOV_WEBHOOK_SECRET in Vercel.
    createInvoice() posts the bill to Ghana.gov and returns its checkout link; Ghana.gov calls
    /api/payments/ghanagov/callback when the payer finishes. Adjust the request/response field names in
    liveCreate()/parseCallback() to match the Ghana.gov MDA integration guide HeFRA receives on onboarding.
  - Sandbox mode (no keys): a built-in checkout page at /pay/ghanagov/<invoice> simulates success or failure,
    so the whole flow can be demonstrated and tested.
*/
export const gatewayLive = () => !!(process.env.GHANAGOV_BASE_URL && process.env.GHANAGOV_API_KEY);
const APP = () => process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export async function createInvoice(f: Facility, by: { id: number; name: string; role: string }) {
  // Reuse an open invoice for the same amount instead of creating duplicates
  const fee = await feeBreakdown(f);
  const [open] = await db.select().from(payments).where(and(eq(payments.facilityId, f.id), eq(payments.status, "awaiting"), eq(payments.method, "Ghana.gov")));
  if (open && open.amount === fee.total && open.gatewayRef) return { url: open.gatewayRef, invoiceNo: open.invoiceNo! };
  if (open) await db.update(payments).set({ status: "cancelled" }).where(eq(payments.id, open.id));
  const invoiceNo = `HEFRA-${(f.facilityCode ?? String(f.id)).replace(/[^A-Z0-9]/gi, "")}-${randomCode(6)}`;
  let url = `/pay/ghanagov/${invoiceNo}`;
  if (gatewayLive()) url = await liveCreate(f, invoiceNo, fee.total);
  await db.insert(payments).values({ facilityId: f.id, purpose: f.renewal ? "renewal/re-inspection" : "application", amount: fee.total, breakdown: fee.items, method: "Ghana.gov", invoiceNo, gatewayRef: url, status: "awaiting" });
  await logEvent(f, by, `Ghana.gov invoice ${invoiceNo} created for GHS ${fee.total}`);
  return { url, invoiceNo };
}

async function liveCreate(f: Facility, invoiceNo: string, amount: number) {
  const res = await fetch(`${process.env.GHANAGOV_BASE_URL}/invoices`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.GHANAGOV_API_KEY}` },
    body: JSON.stringify({
      merchantKey: process.env.GHANAGOV_MERCHANT_KEY, reference: invoiceNo, amount, currency: "GHS",
      description: `HeFRA licensing fees – ${f.name} (${f.facilityCode})`, customerName: f.ownerName, customerPhone: f.ownerPhone, customerEmail: f.ownerEmail,
      callbackUrl: `${APP()}/api/payments/ghanagov/callback`, returnUrl: `${APP()}/portal/application?invoice=${invoiceNo}`,
    }),
  });
  if (!res.ok) throw new Error(`Ghana.gov did not accept the invoice (${res.status}). Try again or pay at the bank.`);
  const j = await res.json();
  return String(j.checkoutUrl ?? j.paymentUrl ?? j.url);
}

export function verifySignature(raw: string, sig: string | null) {
  const secret = process.env.GHANAGOV_WEBHOOK_SECRET;
  if (!secret || !sig) return false;
  const want = createHmac("sha256", secret).update(raw).digest("hex");
  try { return timingSafeEqual(Buffer.from(want), Buffer.from(sig.replace(/^sha256=/, ""))); } catch { return false; }
}

// Settle an invoice. Called by the callback (live) or the sandbox checkout. Safe to call twice.
export async function settleInvoice(invoiceNo: string, ok: boolean, gatewayTxn: string, amountPaid?: number) {
  const [p] = await db.select().from(payments).where(eq(payments.invoiceNo, invoiceNo));
  if (!p) return { error: "Unknown invoice" } as const;
  if (p.status === "confirmed") return { ok: true, already: true } as const;
  if (p.status !== "awaiting") return { error: `Invoice is ${p.status}` } as const;
  const [f] = await db.select().from(facilities).where(eq(facilities.id, p.facilityId));
  const sys = { id: 0, name: "Ghana.gov", role: "SYSTEM" };
  if (!ok) {
    await db.update(payments).set({ status: "failed", rejectReason: "Payment not completed on Ghana.gov" }).where(eq(payments.id, p.id));
    await logEvent(f, sys, `Ghana.gov payment failed or cancelled (${invoiceNo})`);
    return { ok: false } as const;
  }
  if (amountPaid !== undefined && amountPaid + 0.001 < p.amount) {
    await db.update(payments).set({ status: "failed", rejectReason: `Paid GHS ${amountPaid}, expected GHS ${p.amount}` }).where(eq(payments.id, p.id));
    await logEvent(f, sys, `Ghana.gov short payment on ${invoiceNo}`, `Paid ${amountPaid}, expected ${p.amount}`);
    return { ok: false } as const;
  }
  await db.update(payments).set({ status: "confirmed", receiptNo: gatewayTxn, confirmedBy: "Ghana.gov (automatic)", confirmedAt: new Date() }).where(eq(payments.id, p.id));
  await logEvent(f, sys, `Payment received via Ghana.gov · GHS ${p.amount}`, `Invoice ${invoiceNo} · transaction ${gatewayTxn}`);
  // A facility that already submitted (e.g. after a rejected bank receipt) moves straight to registration
  if (f.status === "SUBMITTED" || f.status === "PAYMENT_UPLOADED") {
    await setStatus(f, "PAID");
    await notifyRole("REGISTRATION_OFFICER", `Application ready for validation: ${f.name} (paid on Ghana.gov)`, `/staff/facility/${f.id}`);
    await notifyFacility(f, "Your Ghana.gov payment was successful. Your application is now with Registration for review.");
  } else await notifyFacility(f, "Your Ghana.gov payment was successful. You can now submit your application.");
  return { ok: true } as const;
}
