import "server-only";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db, facilities } from "@/db";
import { requireManager } from "./auth";
import { cache } from "react";

export const FAC_COOKIE = "pulse_fac";
// The facility manager's facilities and the one they are working on (remembered in a cookie).
export const portalContext = cache(async () => {
  const u = await requireManager();
  const mine = await db.select().from(facilities).where(eq(facilities.managerId, u.id)).orderBy(facilities.id);
  const pick = Number((await cookies()).get(FAC_COOKIE)?.value);
  const f = mine.find((x) => x.id === pick) ?? mine[mine.length - 1] ?? null;
  return { u, mine, f };
});
