import { runDaily } from "@/lib/daily";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) return new Response("Unauthorised", { status: 401 });
  return Response.json(await runDaily());
}
