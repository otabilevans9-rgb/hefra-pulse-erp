import Link from "next/link";
import { Brand } from "@/components/ui";
import { currentUser } from "@/lib/auth";
import { getSeason } from "@/lib/season";
import SeasonTop from "@/components/SeasonTop";

const steps = [
  ["Create account", "Enter facility name, TIN and business registration number. We check for existing records and branches."],
  ["Submit & pay", "Complete the registration form, receive your Facility ID and pay the fees for your facility type."],
  ["Registration review", "Finance confirms payment; Registration validates your form or tells you what to correct."],
  ["Inspection", "Your region schedules an inspection. Assessors visit and score your facility."],
  ["Licensing", "The Licence Review Committee decides: Long-Term (3 years) or Provisional (6 months)."],
  ["Stay licensed", "We remind you 90 days before expiry with a renewal link."],
];

export default async function Home() {
  const u = await currentUser();
  const season = await getSeason();
  return (
    <div>
      <header className="bg-white border-b border-line">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <Brand hat={season?.hat} />
          <nav className="flex gap-2">
            <Link className="btn btn-sm" href="/verify">Verify a licence</Link>
            <Link className="btn btn-sm btn-primary" href={u ? (u.role === "FACILITY_MANAGER" ? "/portal" : "/staff") : "/login"}>{u ? "Open my portal" : "Sign in"}</Link>
          </nav>
        </div>
      </header>
      <SeasonTop />
      <section className="bg-brand text-white relative overflow-hidden">
        <img src="/hefra-mark.png" alt="" aria-hidden className="absolute -right-24 -bottom-24 w-[28rem] opacity-[.07] pointer-events-none select-none" />
        <div className="relative max-w-6xl mx-auto px-4 py-14 grid md:grid-cols-[1.3fr_1fr] gap-10 items-center">
          <div>
            <p className="font-semibold text-accent mb-2 tracking-wide">{season ? `${season.title} · ` : ""}Health Facilities Regulatory Agency</p>
            <h1 className="text-4xl sm:text-5xl mb-4">Register, inspect and license health facilities in one place</h1>
            <p className="text-lg text-white/85 max-w-xl">Facility managers apply and track every step online. HeFRA staff review, schedule, inspect and license from their own portals.</p>
            <div className="flex flex-wrap gap-3 mt-7">
              <Link href="/register" className="btn btn-accent">Register a facility</Link>
              <Link href="/status" className="btn !bg-transparent !text-white !border-white">Check application status</Link>
            </div>
          </div>
          <div className="bg-white text-ink rounded-xl p-6 shadow-xl">
            <h2 className="text-lg mb-3">Already registered?</h2>
            <p className="text-muted mb-4">Sign in with your facility username to pay fees, upload documents, see your inspection date and download your licence.</p>
            <Link href="/login" className="btn btn-primary w-full">Sign in</Link>
            <p className="text-sm text-muted mt-4">Staff accounts are created by HeFRA IT.</p>
          </div>
        </div>
      </section>
      <section className="max-w-6xl mx-auto px-4 py-12">
        <h2 className="text-2xl mb-6">How licensing works</h2>
        <ol className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {steps.map(([t, d], i) => (
            <li key={t} className="card">
              <span className="inline-grid place-items-center w-8 h-8 rounded-full bg-brand text-white font-bold mb-2 ring-2 ring-accent ring-offset-2">{i + 1}</span>
              <h3 className="text-lg">{t}</h3><p className="text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </section>
      <footer className="bg-brand-dark text-white/80"><div className="max-w-6xl mx-auto px-4 py-6 text-sm flex flex-wrap gap-3 items-center justify-between"><span>© Health Facilities Regulatory Agency · HeFRA Pulse ERP</span><span className="flex gap-4"><a className="text-white" href="/verify">Verify a licence</a><a className="text-white" href="/status">Application status</a></span></div></footer>
    </div>
  );
}
