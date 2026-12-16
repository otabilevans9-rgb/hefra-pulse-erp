import { redirect } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import { currentUser } from "@/lib/auth";
import Form from "./Form";
export default async function Page() {
  const u = await currentUser();
  if (!u) redirect("/login");
  return <AuthShell title="Change password"><Form forced={u.mustChangePassword} /></AuthShell>;
}
