import { settleInvoice, verifySignature } from "@/lib/gateway";

// Ghana.gov server-to-server notification. Signed with GHANAGOV_WEBHOOK_SECRET (HMAC-SHA256 of the raw body).
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get("x-signature") ?? req.headers.get("x-ghanagov-signature"))) return new Response("Bad signature", { status: 401 });
  let j: Record<string, unknown>;
  try { j = JSON.parse(raw); } catch { return new Response("Bad JSON", { status: 400 }); }
  const invoice = String(j.reference ?? j.invoiceNo ?? "");
  const status = String(j.status ?? "").toLowerCase();
  const r = await settleInvoice(invoice, ["success", "successful", "paid", "completed"].includes(status), String(j.transactionId ?? j.transaction_id ?? invoice), j.amount !== undefined ? Number(j.amount) : undefined);
  return Response.json(r, { status: "error" in r ? 404 : 200 });
}
