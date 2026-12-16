import Link from "next/link";
import { asc, eq, like } from "drizzle-orm";
import AuthShell from "@/components/AuthShell";
import LoginForm from "./LoginForm";
import { db, users, facilities } from "@/db";
import { roleName, ROLES } from "@/lib/roles";
import { statusLabel } from "@/lib/workflow";
export const metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

const SHOW = ["SUBMITTED", "PAYMENT_UPLOADED", "RETURNED", "SCHEDULED", "LIC_RETURNED", "AWAITING_SIGNATURE", "LICENSED", "DENIED", "EXPIRED"];

async function demoAccounts() {
  if (process.env.SEED_DEMO !== "true") return undefined;
  const order = Object.keys(ROLES);
  const staff = (await db.select().from(users).where(like(users.username, "demo\\_%")).orderBy(asc(users.username)))
    .sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role))
    .map((u) => ({ username: u.username, label: roleName(u.role), sub: u.region ?? undefined }));
  const fm = await db.select({ username: users.username, name: facilities.name, status: facilities.status }).from(facilities).innerJoin(users, eq(users.id, facilities.managerId)).orderBy(asc(facilities.id));
  const managers = SHOW.map((st) => fm.find((x) => x.status === st)).filter(Boolean).map((x) => ({ username: x!.username, label: x!.name, sub: statusLabel(x!.status) }));
  return staff.length ? { staff, managers, password: "Demo!2026" } : undefined;
}

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; verified?: string; registered?: string }> }) {
  const sp = await searchParams;
  const demo = await demoAccounts();
  return (
    <AuthShell title="Sign in" wide={!!demo}>
      {sp.verified && <p className="note note-ok mb-4">Email confirmed. You can sign in now.</p>}
      {sp.registered && <p className="note note-ok mb-4">Account created. {sp.registered === "email" ? "Check your email for the confirmation link, then sign in." : "You can sign in now."}</p>}
      <LoginForm next={sp.next} demo={demo} />
      <p className="mt-4 text-muted">New facility? <Link href="/register">Create a facility account</Link></p>
      <p className="mt-1 text-muted text-sm">Forgot your password? Contact HeFRA IT; they reset passwords on official request.</p>
    </AuthShell>
  );
}
