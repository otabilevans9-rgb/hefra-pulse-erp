// Dates are plain YYYY-MM-DD strings. Ghana is UTC+0 all year, so UTC dates are local dates.
export const today = () => new Date().toISOString().slice(0, 10);
export function addDays(d: string, n: number) { const x = new Date(d + "T00:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
export function addMonths(d: string, n: number) { const x = new Date(d + "T00:00:00Z"); x.setUTCMonth(x.getUTCMonth() + n); return x.toISOString().slice(0, 10); }
export function daysBetween(a: string, b: string) { return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 864e5); }
export function fmtDate(d?: string | Date | null) {
  if (!d) return "–";
  const x = typeof d === "string" ? new Date(d.length === 10 ? d + "T00:00:00Z" : d) : d;
  return x.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}
export function fmtDateTime(d?: Date | null) {
  if (!d) return "–";
  return d.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
}
export const money = (n: number) => "GHS " + n.toLocaleString("en-GH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const daysInStage = (d: Date) => Math.floor((Date.now() - d.getTime()) / 864e5);

// Validation rules from the spec plus format checks
export const RX = {
  username: /^[A-Za-z]{3,40}$/,
  tin: /^[A-Z]\d{10}$/,
  phone: /^0[235]\d{8}$/,
  digitalAddress: /^[A-Z]{2}-\d{3,4}-\d{4}$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
};
export const usernameFromName = (n: string) => n.toUpperCase().replace(/[^A-Z]/g, "");
export function randomCode(n = 6) { const c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; let s = ""; const a = crypto.getRandomValues(new Uint8Array(n)); a.forEach((v) => (s += c[v % c.length])); return s; }
