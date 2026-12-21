import Link from "next/link";
import { Brand } from "./ui";
import { getSeason } from "@/lib/season";
import SeasonTop from "./SeasonTop";
import SiteFooter from "./SiteFooter";
import ThemeToggle from "./ThemeToggle";
import Icon from "./Icon";
import { getTheme } from "@/lib/theme";

const POINTS: [string, string][] = [
  ["pulse", "Track every stage of your application online"],
  ["card", "Pay fees and upload receipts and documents"],
  ["bell", "Get reminders before your licence or permits expire"],
  ["award", "View, print and verify your licence"],
];

// Public pages: full-width split layout (HeFRA panel on the left, the form or content on the right)
export default async function AuthShell({ title, children, wide }: { title: string; children: React.ReactNode; wide?: boolean }) {
  const season = await getSeason();
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-card border-b border-line">
        <div className="px-4 sm:px-8 xl:px-14 py-3 flex items-center justify-between gap-3">
          <Brand hat={season?.hat} />
          <nav className="flex items-center gap-2"><ThemeToggle initial={await getTheme()} compact /><Link href="/" className="btn btn-sm hidden sm:inline-flex">Home</Link></nav>
        </div>
      </header>
      <SeasonTop />
      <div className="flex-1 grid lg:grid-cols-[minmax(320px,34%)_1fr]">
        <aside className="hidden lg:flex flex-col justify-between bg-brand text-white relative overflow-hidden px-10 xl:px-14 py-12">
          <img src="/hefra-mark.png" alt="" aria-hidden className="absolute -left-20 -bottom-20 w-96 opacity-[.08] pointer-events-none" />
          <div className="relative">
            <p className="font-semibold text-accent mb-2">Health Facilities Regulatory Agency</p>
            <h2 className="text-3xl xl:text-4xl leading-tight mb-8">Registration, inspection and licensing, all online.</h2>
            <ul className="space-y-4">
              {POINTS.map(([icon, t]) => <li key={t} className="flex items-center gap-3"><span className="grid place-items-center w-10 h-10 rounded-xl bg-white/10"><Icon name={icon} size={20} /></span><span className="text-white/90">{t}</span></li>)}
            </ul>
          </div>
          <p className="relative text-sm text-white/60 mt-10">Need help? Call customer service or chat with us. Details are at the bottom of the page.</p>
        </aside>
        <main className="px-4 sm:px-8 xl:px-16 py-10 min-w-0">
          <div className={wide ? "max-w-5xl" : "max-w-xl"}>
            <h1 className="text-3xl xl:text-4xl mb-5">{title}</h1>
            {children}
          </div>
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}
