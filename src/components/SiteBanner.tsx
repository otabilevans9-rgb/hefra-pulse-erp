import { getSetting } from "@/lib/server";

// System-wide banner set by IT under Announcements
export default async function SiteBanner({ area, className = "" }: { area: "public" | "staff" | "portal"; className?: string }) {
  let text = "", tone = "info", where = "all", until = "";
  try { [text, tone, where, until] = await Promise.all([getSetting("site_banner", ""), getSetting("site_banner_tone", "info"), getSetting("site_banner_where", "all"), getSetting("site_banner_until", "")]); } catch { return null; }
  if (!text || (where !== "all" && where !== area) || (until && until < new Date().toISOString().slice(0, 10))) return null;
  const cls = tone === "warn" ? "bg-warn-soft text-warn border-warn" : tone === "bad" ? "bg-red-soft text-red border-red" : tone === "ok" ? "bg-ok-soft text-ok border-ok" : "bg-brand-soft text-brand-dark border-accent";
  return <div role="status" className={`border-b-2 px-4 py-2 text-center font-semibold ${cls} ${className}`}>{text}</div>;
}
