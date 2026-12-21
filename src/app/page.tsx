import SiteBanner from "@/components/SiteBanner";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { Brand } from "@/components/ui";
import { currentUser } from "@/lib/auth";
import { getSeason } from "@/lib/season";
import SeasonTop from "@/components/SeasonTop";
import SiteFooter from "@/components/SiteFooter";
import ThemeToggle from "@/components/ThemeToggle";
import Icon from "@/components/Icon";
import { getTheme } from "@/lib/theme";
import { db } from "@/db";
export const dynamic = "force-dynamic";

const steps = [
  ["Create account", "Enter facility name, TIN and business registration number. We check for existing records and branches.", "users"],
  ["Submit & pay", "Complete the registration form, receive your Facility ID and pay the fees for your facility type.", "card"],
  ["Registration review", "Finance confirms payment; Registration validates your form or tells you what to correct.", "doc"],
  ["Inspection", "Your region schedules an inspection. Assessors visit and score your facility.", "clip"],
  ["Licensing", "The Licence Review Committee decides: Long-Term (3 years) or Provisional (6 months).", "award"],
  ["Stay licensed", "We remind you before your licence and documents expire, with a renewal link.", "shield"],
];
const services = [
  ["/register", "Register a facility", "Start a new application or add a branch.", "plus"],
  ["/verify", "Check licence status", "See whether any facility is licensed by HeFRA.", "search"],
  ["/status", "Track an application", "Use your Facility ID and TIN to see the stage.", "pulse"],
  ["/login", "Facility portal", "Pay fees, upload documents, renew your licence.", "home"],
];

export default async function Home() {
  const u = await currentUser();
  const season = await getSeason();
  let stats = { total: 0, licensed: 0, regions: 0, inspected: 0 };
  try {
    const [r] = (await db.execute(sql`select count(*)::int total, count(*) filter (where status='LICENSED')::int licensed, count(distinct region)::int regions,
      count(*) filter (where status in ('INSPECTION_COMPLETED','LIC_RETURNED','LIC_VALIDATED','LIC_PENDING','AWAITING_SIGNATURE','LICENSED','DENIED','EXPIRED'))::int inspected from facilities`)) as unknown as (typeof stats)[];
    if (r) stats = r;
  } catch {}
  const pad = "px-4 sm:px-8 xl:px-14";
  return (
    <div className="min-h-screen flex flex-col">
      <SiteBanner area="public" />
      <header className="bg-card border-b border-line">
        <div className={`${pad} py-3 flex flex-wrap items-center justify-between gap-3`}>
          <Brand hat={season?.hat} />
          <nav className="flex gap-2 items-center">
            <ThemeToggle initial={await getTheme()} compact />
            <Link className="btn btn-sm hidden sm:inline-flex" href="/verify">Licence status</Link>
            <Link className="btn btn-sm btn-primary" href={u ? (u.role === "FACILITY_MANAGER" ? "/portal" : "/staff") : "/login"}>{u ? "Open my portal" : "Sign in"}</Link>
          </nav>
        </div>
      </header>
      <SeasonTop />
      <section className="bg-brand text-white relative overflow-hidden">
        <img src="/hefra-mark.png" alt="" aria-hidden className="absolute -right-24 -bottom-24 w-[34rem] opacity-[.07] pointer-events-none select-none" />
        <div className={`relative ${pad} py-14 xl:py-20 grid lg:grid-cols-[1.4fr_1fr] gap-10 xl:gap-20 items-center`}>
          <div>
            <p className="font-semibold text-accent mb-2 tracking-wide">{season ? `${season.title} · ` : ""}Health Facilities Regulatory Agency</p>
            <h1 className="text-4xl sm:text-5xl xl:text-6xl mb-5">Register, inspect and license health facilities in one place</h1>
            <p className="text-lg xl:text-xl text-white/85 max-w-3xl">Facility managers apply and track every step online. HeFRA staff review, schedule, inspect and license from their own portals.</p>
            <div className="flex flex-wrap gap-3 mt-8">
              <Link href="/register" className="btn btn-accent">Register a facility</Link>
              <Link href="/verify" className="btn !bg-transparent !text-white !border-white">Check facility licence status</Link>
            </div>
          </div>
          <div className="bg-card text-ink rounded-2xl p-6 xl:p-8 shadow-2xl">
            <h2 className="text-xl mb-3">Already registered?</h2>
            <p className="text-muted mb-5">Sign in with your facility username to pay fees, upload documents, see your inspection date and download your licence.</p>
            <Link href="/login" className="btn btn-primary w-full">Sign in</Link>
            <p className="text-sm mt-4"><Link href="/status">Track an application with your Facility ID and TIN</Link></p>
          </div>
        </div>
        <div className={`relative ${pad} pb-10 grid grid-cols-2 lg:grid-cols-4 gap-3`}>
          {[[stats.total, "Facilities on the register"], [stats.licensed, "Licensed facilities"], [stats.inspected, "Facilities inspected"], [stats.regions || 16, "Regions covered"]].map(([v, l]) => (
            <div key={String(l)} className="rounded-xl bg-white/10 border border-white/15 px-5 py-4 backdrop-blur-sm"><p className="text-3xl xl:text-4xl font-bold tabular-nums">{Number(v).toLocaleString("en-GB")}</p><p className="text-sm text-white/75">{l}</p></div>
          ))}
        </div>
      </section>

      <section className={`${pad} py-12`}>
        <h2 className="text-2xl mb-6">Online services</h2>
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {services.map(([href, t, d, icon]) => (
            <Link key={href} href={href} className="group card no-underline text-ink flex items-start gap-4 hover:border-accent hover:shadow-lg transition">
              <span className="grid place-items-center w-12 h-12 rounded-xl bg-accent-soft text-brand shrink-0"><Icon name={icon} size={22} /></span>
              <span className="flex-1"><span className="block font-bold text-lg">{t}</span><span className="text-muted">{d}</span></span>
              <Icon name="arrow" size={18} className="text-muted mt-1 group-hover:translate-x-1 transition" />
            </Link>
          ))}
        </div>
      </section>

      <section className={`${pad} pb-14`}>
        <h2 className="text-2xl mb-6">How licensing works</h2>
        <ol className="grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
          {steps.map(([t, d, icon], i) => (
            <li key={t} className="card relative">
              <span className="flex items-center gap-3 mb-3">
                <span className="inline-grid place-items-center w-9 h-9 rounded-full bg-brand text-white font-bold ring-2 ring-accent ring-offset-2 ring-offset-card">{i + 1}</span>
                <Icon name={icon} size={20} className="text-accent" />
              </span>
              <h3 className="text-lg">{t}</h3><p className="text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>
      <SiteFooter />
    </div>
  );
}
