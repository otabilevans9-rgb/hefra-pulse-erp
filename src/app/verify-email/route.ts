import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db, users } from "@/db";
export async function GET(req: NextRequest) {
  const t = req.nextUrl.searchParams.get("token");
  if (t) {
    const [u] = await db.select().from(users).where(eq(users.verifyToken, t));
    if (u) { await db.update(users).set({ emailVerified: true, verifyToken: null }).where(eq(users.id, u.id)); return NextResponse.redirect(new URL("/login?verified=1", req.url)); }
  }
  return NextResponse.redirect(new URL("/login", req.url));
}
