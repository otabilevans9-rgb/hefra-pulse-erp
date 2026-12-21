import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, readSession } from "@/lib/session";

export async function middleware(req: NextRequest) {
  const s = await readSession(req.cookies.get(COOKIE)?.value);
  if (!s) return NextResponse.redirect(new URL("/login?next=" + encodeURIComponent(req.nextUrl.pathname), req.url));
  return NextResponse.next();
}
export const config = { matcher: ["/staff/:path*", "/portal/:path*", "/account/:path*", "/licence/:path*"] };
