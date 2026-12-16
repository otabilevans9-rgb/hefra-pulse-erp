import Link from "next/link";
import { Brand } from "./ui";
import { logout } from "@/app/login/actions";
import { getSeason } from "@/lib/season";
import SeasonTop from "./SeasonTop";
export default async function TopBar({ name, role, children, density = 0.5 }: { name: string; role: string; children?: React.ReactNode; density?: number }) {
  const season = await getSeason();
  return (
    <header className="no-print">
      <div className="bg-white border-b border-line">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">{children}<Brand hat={season?.hat} /></div>
          <div className="flex items-center gap-3 text-sm">
            <span className="text-right leading-tight"><span className="block font-semibold">{name}</span><span className="block text-muted">{role}</span></span>
            <Link href="/account/password" className="btn btn-sm">Password</Link>
            <form action={logout}><button className="btn btn-sm btn-primary">Sign out</button></form>
          </div>
        </div>
      </div>
      <SeasonTop density={density} />
    </header>
  );
}
