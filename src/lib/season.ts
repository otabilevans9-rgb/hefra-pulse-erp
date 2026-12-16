import "server-only";
import { cache } from "react";
import { getSetting } from "./server";

// Seasonal themes switch on automatically by date (Ghana time = UTC).
// IT Superadmin can turn them off or force one under Settings (key "season_mode").
export type Season = {
  key: "christmas" | "newyear" | "independence" | "easter" | "founders" | "farmers";
  title: string;
  message: string;
  particles: "snow" | "confetti" | "stars" | null;
  garland: boolean;
  hat: boolean;
  colors: string[]; // garland / confetti colours
};

const S: Record<Season["key"], Omit<Season, "key">> = {
  christmas: { title: "Merry Christmas", message: "Merry Christmas from all of us at HeFRA. Thank you for keeping Ghana's health facilities safe this year.", particles: "snow", garland: true, hat: true, colors: ["#cc0b31", "#f6c343", "#1a7f45", "#4791e0"] },
  newyear: { title: "Happy New Year", message: "", particles: "confetti", garland: true, hat: false, colors: ["#4791e0", "#f6c343", "#cc0b31", "#ffffff"] },
  independence: { title: "Happy Independence Day", message: "Ayekoo, Ghana! Happy Independence Day from HeFRA.", particles: "stars", garland: false, hat: false, colors: ["#ce1126", "#fcd116", "#006b3f", "#000000"] },
  easter: { title: "Happy Easter", message: "Wishing you a peaceful and joyful Easter from HeFRA.", particles: null, garland: false, hat: false, colors: ["#f6c343", "#4791e0", "#cc0b31"] },
  founders: { title: "Happy Founders' Day", message: "Honouring the founders of our nation. Happy Founders' Day from HeFRA.", particles: "stars", garland: false, hat: false, colors: ["#ce1126", "#fcd116", "#006b3f"] },
  farmers: { title: "Happy Farmers' Day", message: "Ayekoo to Ghana's farmers and fishers on National Farmers' Day.", particles: null, garland: false, hat: false, colors: ["#1a7f45", "#f6c343"] },
};

function easterSunday(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(y, month - 1, day);
}
function firstFridayOfDecember(y: number) { const d = new Date(Date.UTC(y, 11, 1)); while (d.getUTCDay() !== 5) d.setUTCDate(d.getUTCDate() + 1); return d.getUTCDate(); }

export function seasonFor(now = new Date()): Season["key"] | null {
  const y = now.getUTCFullYear(), m = now.getUTCMonth() + 1, d = now.getUTCDate();
  if (m === 12 && d === firstFridayOfDecember(y)) return "farmers";
  if (m === 12 && d <= 26) return "christmas";
  if ((m === 12 && d >= 27) || (m === 1 && d <= 7)) return "newyear";
  if (m === 3 && d >= 4 && d <= 7) return "independence";
  if (m === 8 && d >= 3 && d <= 4) return "founders";
  const e = easterSunday(y), t = Date.UTC(y, m - 1, d);
  if (t >= e - 2 * 864e5 && t <= e + 864e5) return "easter";
  return null;
}

export const getSeason = cache(async (): Promise<Season | null> => {
  let mode = "auto";
  try { mode = await getSetting("season_mode", "auto"); } catch {}
  const key = mode === "off" ? null : mode === "auto" ? seasonFor() : (mode as Season["key"]);
  if (!key || !S[key]) return null;
  const s = { key, ...S[key] };
  if (key === "newyear") {
    const now = new Date(); const yr = now.getUTCMonth() === 11 ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
    s.title = `Happy New Year ${yr}`;
    s.message = `Afehyia pa! Best wishes for ${yr} from all of us at HeFRA.`;
  }
  return s;
});
export const SEASON_OPTIONS = ["auto", "off", ...Object.keys(S)];
