import { Brand } from "./ui";
import { getSeason } from "@/lib/season";
import SeasonTop from "./SeasonTop";
import SiteFooter from "./SiteFooter";
import ThemeToggle from "./ThemeToggle";
import { getTheme } from "@/lib/theme";
export default async function AuthShell({ title, children, wide }: { title: string; children: React.ReactNode; wide?: boolean }) {
  const season = await getSeason();
  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-card border-b border-line"><div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3"><Brand hat={season?.hat} /><ThemeToggle initial={await getTheme()} compact /></div></header>
      <SeasonTop />
      <main className={`w-full mx-auto px-4 py-10 ${wide ? "max-w-3xl" : "max-w-md"}`}>
        <h1 className="text-3xl mb-5">{title}</h1>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
