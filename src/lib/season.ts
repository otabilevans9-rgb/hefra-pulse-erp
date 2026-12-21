import "server-only";
import { cache } from "react";
import { getSetting } from "./server";

// Seasonal and public-holiday themes switch on automatically by date (Ghana time = UTC).
// Statutory public holidays per the Public Holidays and Commemorative Days Act (Act 601) as amended in 2025 (Act 1142).
// Eid-ul-Fitr, Shaqq Day and Eid-ul-Adha dates are announced each year, so IT Superadmin adds them under Settings.
export type Season = {
  key: string;
  title: string;
  message: string;
  particles: "snow" | "confetti" | "stars" | null;
  garland: boolean;
  hat: boolean;
  colors: string[];
  holiday: boolean; // a statutory public holiday (offices closed)
};

const FLAG = ["#ce1126", "#fcd116", "#006b3f", "#000000"];
const S: Record<string, Omit<Season, "key">> = {
  christmas: { title: "Merry Christmas", message: "Merry Christmas from all of us at HeFRA. Thank you for keeping Ghana's health facilities safe this year.", particles: "snow", garland: true, hat: true, colors: ["#cc0b31", "#f6c343", "#1a7f45", "#4791e0"], holiday: false },
  christmasday: { title: "Merry Christmas", message: "It's Christmas Day, a public holiday. HeFRA offices are closed; online services stay open.", particles: "snow", garland: true, hat: true, colors: ["#cc0b31", "#f6c343", "#1a7f45", "#4791e0"], holiday: true },
  boxing: { title: "Happy Boxing Day", message: "Boxing Day is a public holiday. HeFRA offices are closed; online services stay open.", particles: "snow", garland: true, hat: true, colors: ["#cc0b31", "#f6c343", "#1a7f45", "#4791e0"], holiday: true },
  newyear: { title: "Happy New Year", message: "", particles: "confetti", garland: true, hat: false, colors: ["#4791e0", "#f6c343", "#cc0b31", "#ffffff"], holiday: false },
  newyearday: { title: "Happy New Year", message: "", particles: "confetti", garland: true, hat: false, colors: ["#4791e0", "#f6c343", "#cc0b31", "#ffffff"], holiday: true },
  constitution: { title: "Happy Constitution Day", message: "Celebrating the 1992 Constitution and the Fourth Republic. Constitution Day is a public holiday.", particles: "stars", garland: false, hat: false, colors: FLAG, holiday: true },
  independence: { title: "Happy Independence Day", message: "Ayekoo, Ghana! Happy Independence Day from HeFRA.", particles: "stars", garland: false, hat: false, colors: FLAG, holiday: true },
  goodfriday: { title: "Good Friday", message: "A peaceful Good Friday from HeFRA. Offices are closed for the Easter holidays.", particles: null, garland: false, hat: false, colors: ["#7b4fa0", "#f6c343", "#ffffff"], holiday: true },
  easter: { title: "Happy Easter", message: "Wishing you a joyful Easter from HeFRA.", particles: "confetti", garland: false, hat: false, colors: ["#f6c343", "#9fd27a", "#f4a6c0", "#8ec9f5"], holiday: false },
  eastermonday: { title: "Happy Easter Monday", message: "Easter Monday is a public holiday. HeFRA offices are closed; online services stay open.", particles: "confetti", garland: false, hat: false, colors: ["#f6c343", "#9fd27a", "#f4a6c0", "#8ec9f5"], holiday: true },
  mayday: { title: "Happy May Day", message: "Ayekoo to every worker on Labour Day, a public holiday.", particles: "confetti", garland: false, hat: false, colors: ["#cc0b31", "#f6c343", "#ffffff"], holiday: true },
  africa: { title: "Happy African Union Day", message: "Celebrating African unity on African Union Day.", particles: "stars", garland: false, hat: false, colors: ["#1a7f45", "#f6c343", "#cc0b31"], holiday: false },
  republic: { title: "Happy Republic Day", message: "Celebrating Ghana's Republic, proclaimed on 1 July 1960. Republic Day is a public holiday.", particles: "stars", garland: false, hat: false, colors: FLAG, holiday: true },
  founders: { title: "Happy Founder's Day", message: "Honouring Osagyefo Dr Kwame Nkrumah, founder of our nation. Founder's Day is a public holiday.", particles: "stars", garland: false, hat: false, colors: FLAG, holiday: true },
  farmers: { title: "Happy Farmers' Day", message: "Ayekoo to Ghana's farmers and fishers on National Farmers' Day, a public holiday.", particles: "confetti", garland: false, hat: false, colors: ["#1a7f45", "#f6c343", "#8bc34a"], holiday: true },
  eid: { title: "Eid Mubarak", message: "Eid Mubarak to all our Muslim stakeholders from HeFRA.", particles: "stars", garland: false, hat: false, colors: ["#1a7f45", "#f6c343", "#ffffff"], holiday: true },
};

function easterSunday(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(y, month - 1, day);
}
function firstFridayOfDecember(y: number) { const d = new Date(Date.UTC(y, 11, 1)); while (d.getUTCDay() !== 5) d.setUTCDate(d.getUTCDate() + 1); return d.getUTCDate(); }

export function seasonFor(now = new Date()): string | null {
  const y = now.getUTCFullYear(), m = now.getUTCMonth() + 1, d = now.getUTCDate();
  const md = m * 100 + d, t = Date.UTC(y, m - 1, d), e = easterSunday(y), D = 864e5;
  // single public holidays first
  if (md === 101) return "newyearday";
  if (md === 107) return "constitution";
  if (md === 306) return "independence";
  if (t === e - 2 * D) return "goodfriday";
  if (t === e + D) return "eastermonday";
  if (t === e - D || t === e) return "easter";
  if (md === 501) return "mayday";
  if (md === 525) return "africa";
  if (md === 701) return "republic";
  if (md === 921) return "founders";
  if (m === 12 && d === firstFridayOfDecember(y)) return "farmers";
  if (md === 1225) return "christmasday";
  if (md === 1226) return "boxing";
  // longer seasons
  if (m === 3 && d >= 4 && d <= 7) return "independence";
  if (m === 12 && d < 25) return "christmas";
  if ((m === 12 && d >= 27) || (m === 1 && d <= 6)) return "newyear";
  return null;
}

// Custom holidays from Settings, one per line: YYYY-MM-DD, YYYY-MM-DD, Title, Message (theme: eid / flag / festive)
export function parseCustom(text: string) {
  return text.split(/\r?\n/).map((l) => l.split(",").map((x) => x.trim())).filter((p) => /^\d{4}-\d{2}-\d{2}$/.test(p[0] ?? "") && /^\d{4}-\d{2}-\d{2}$/.test(p[1] ?? "") && p[2])
    .map(([from, to, title, ...rest]) => ({ from, to, title, message: rest.join(", ") }));
}

export const getSeason = cache(async (): Promise<Season | null> => {
  let mode = "auto", custom = "";
  try { [mode, custom] = await Promise.all([getSetting("season_mode", "auto"), getSetting("custom_holidays", "")]); } catch {}
  if (mode === "off") return null;
  const today = new Date().toISOString().slice(0, 10);
  if (mode === "auto") {
    const c = parseCustom(custom).find((h) => today >= h.from && today <= h.to);
    if (c) { const base = /eid|shaqq|ramadan|adha|fitr/i.test(c.title) ? S.eid : S.independence; return { key: "custom", ...base, title: c.title, message: c.message || base.message }; }
  }
  const key = mode === "auto" ? seasonFor() : mode;
  if (!key || !S[key]) return null;
  const s: Season = { key, ...S[key] };
  if (key === "newyear" || key === "newyearday") {
    const now = new Date(); const yr = now.getUTCMonth() === 11 ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
    s.title = `Happy New Year ${yr}`;
    s.message = key === "newyearday" ? `Afehyia pa! New Year's Day is a public holiday. Best wishes for ${yr} from HeFRA.` : `Afehyia pa! Best wishes for ${yr} from all of us at HeFRA.`;
  }
  return s;
});
export const SEASON_OPTIONS = ["auto", "off", ...Object.keys(S)];
export const SEASON_LABELS: Record<string, string> = { auto: "Automatic by date (recommended)", off: "Off", christmas: "Christmas season", christmasday: "Christmas Day", boxing: "Boxing Day", newyear: "New Year season", newyearday: "New Year's Day", constitution: "Constitution Day", independence: "Independence Day", goodfriday: "Good Friday", easter: "Easter", eastermonday: "Easter Monday", mayday: "May Day", africa: "African Union Day", republic: "Republic Day", founders: "Founder's Day", farmers: "Farmers' Day", eid: "Eid" };
