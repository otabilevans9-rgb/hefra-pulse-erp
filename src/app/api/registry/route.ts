import { currentUser } from "@/lib/auth";
import { lookupPin, picElsewhere } from "@/lib/registry";

// PIN look-up against uploaded council gazettes. Signed-in users only.
export async function GET(req: Request) {
  const u = await currentUser();
  if (!u) return Response.json({ error: "Sign in first" }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  const pin = sp.get("pin") ?? "";
  const hit = await lookupPin(pin);
  const others = sp.get("pic") ? await picElsewhere(pin, Number(sp.get("facility")) || undefined) : [];
  return Response.json({ hit, others: others.map((o) => o.name) });
}
