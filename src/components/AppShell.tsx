import Link from "next/link";
import { logout } from "@/app/login/actions";
import { getSeason } from "@/lib/season";
import SeasonTop from "./SeasonTop";
import SideNav, { type SideItem } from "./SideNav";
import Icon from "./Icon";
import { SantaHat } from "./Festive";
import ThemeToggle from "./ThemeToggle";
import { getTheme } from "@/lib/theme";

// Full-width application layout: fixed left menu, slim top bar, content uses the whole width.
export default async function AppShell({ user, roleLabel, items, unread, notifyHref, searchAction, searchPlaceholder, sidebarTop, children, exact }: {
  user: { name: string }; roleLabel: string; items: SideItem[]; unread: number; notifyHref: string;
  searchAction?: string; searchPlaceholder?: string; sidebarTop?: React.ReactNode; children: React.ReactNode; exact?: string[];
}) {
  const season = await getSeason();
  const theme = await getTheme();
  const initials = user.name.replace(/^(Dr|Prof|Mr|Mrs|Ms)\.?\s+/i, "").split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return (
    <div className="min-h-screen lg:pl-[17rem] bg-bg">
      <input id="navt" type="checkbox" className="peer sr-only" aria-label="Open menu" />
      <aside className="no-print fixed inset-y-0 left-0 z-50 w-[17rem] flex flex-col bg-brand-dark text-white -translate-x-full peer-checked:translate-x-0 lg:translate-x-0 transition-transform duration-200 shadow-2xl lg:shadow-none">
        <div className="p-4 pb-3">
          <Link href="/" className="block rounded-xl bg-[#fff] px-3 py-2.5 no-underline">
            <span className="relative inline-block"><img src="/hefra-logo.png" alt="HeFRA" className="h-9 w-auto" />{season?.hat && <SantaHat />}</span>
            <span className="flex items-center justify-between mt-1"><span className="font-bold text-[#012b65] text-sm">Pulse ERP</span><span className="text-[10px] text-[#56627a]">Enterprise Resource Planning</span></span>
          </Link>
          {sidebarTop}
        </div>
        <SideNav items={items} exact={exact} />
        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-3 rounded-lg bg-white/5 p-2.5">
            <span className="grid place-items-center w-10 h-10 rounded-full bg-accent text-brand-dark font-bold">{initials}</span>
            <span className="flex-1 min-w-0 leading-tight"><span className="block font-semibold truncate">{user.name}</span><span className="block text-xs text-white/60 truncate">{roleLabel}</span></span>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-2">
            <Link href="/account/password" className="flex items-center justify-center gap-1.5 rounded-md py-2 text-sm text-white/80 hover:bg-white/10 no-underline"><Icon name="key" size={16} />Password</Link>
            <form action={logout}><button className="w-full flex items-center justify-center gap-1.5 rounded-md py-2 text-sm text-white/80 hover:bg-white/10"><Icon name="logout" size={16} />Sign out</button></form>
          </div>
        </div>
      </aside>
      <label htmlFor="navt" className="no-print fixed inset-0 z-40 bg-black/40 hidden peer-checked:block lg:!hidden" aria-hidden />

      <header className="no-print sticky top-0 z-30 bg-card/95 backdrop-blur border-b border-line">
        <div className="flex items-center gap-3 px-4 lg:px-8 h-16">
          <label htmlFor="navt" className="lg:hidden grid place-items-center w-10 h-10 rounded-lg hover:bg-bg cursor-pointer" title="Menu"><Icon name="menu" /></label>
          {searchAction && (
            <form action={searchAction} className="flex-1 max-w-xl relative">
              <Icon name="search" size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input name="q" placeholder={searchPlaceholder ?? "Search"} className="w-full h-10 rounded-lg border border-line bg-bg pl-10 pr-3 text-[15px] focus:bg-card focus:border-accent focus:outline-none" />
            </form>
          )}
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden xl:block text-sm text-muted mr-2">{today}</span>
            <span className="hidden sm:block"><ThemeToggle initial={theme} compact /></span>
            <Link href={notifyHref} className="relative grid place-items-center w-10 h-10 rounded-lg hover:bg-bg text-ink" title="Notifications">
              <Icon name="bell" />
              {unread > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 rounded-full bg-red text-white text-[11px] font-bold grid place-items-center">{unread > 99 ? "99+" : unread}</span>}
            </Link>
            <span className="hidden sm:grid place-items-center w-9 h-9 rounded-full bg-brand text-white text-sm font-bold" title={user.name}>{initials}</span>
          </div>
        </div>
      </header>
      <SeasonTop density={0.45} />
      <main className="px-4 lg:px-8 py-6">{children}</main>
    </div>
  );
}
