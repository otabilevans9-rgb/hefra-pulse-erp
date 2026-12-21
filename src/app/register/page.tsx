import AuthShell from "@/components/AuthShell";
import { db, fees } from "@/db";
import { currentUser } from "@/lib/auth";
import { getSetting } from "@/lib/server";
import Wizard from "./Wizard";
import { activeTypes, typeOptions, ownershipTypes } from "@/lib/catalog";
export const metadata = { title: "Register a facility" };
export const dynamic = "force-dynamic";
export default async function Page() {
  const me = await currentUser();
  const lines = await db.select().from(fees);
  const express = Number(await getSetting("express_fee", "1000"));
  return (
    <AuthShell title={me?.role === "FACILITY_MANAGER" ? "Add a facility or branch" : "Register a facility"} wide>
      <Wizard fees={lines} express={express} signedIn={me?.role === "FACILITY_MANAGER"} types={typeOptions(await activeTypes())} ownership={await ownershipTypes()} />
    </AuthShell>
  );
}
