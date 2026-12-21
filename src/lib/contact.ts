import "server-only";
import { getSetting } from "./server";

// Public contact details shown on the site. IT Superadmin edits them under Settings.
export const CONTACT_DEFAULTS = {
  contact_website: "https://hefra.gov.gh",
  contact_phone: "0302 900 995, 0362 296 792",
  contact_email: "info@hefra.gov.gh",
  contact_it_phone: "0300 000 000", // placeholder – replace under Settings > Public contact details
  contact_whatsapp: "",
  contact_address: "First Floor, Old Ministry of Health Office Building, Ministries, Accra · GA-110-3586",
};
export type Contact = typeof CONTACT_DEFAULTS;
export async function getContact(): Promise<Contact> {
  const out = { ...CONTACT_DEFAULTS };
  try { for (const k of Object.keys(out) as (keyof Contact)[]) out[k] = await getSetting(k, CONTACT_DEFAULTS[k]); } catch {}
  return out;
}
export const telHref = (n: string) => "tel:" + n.replace(/[^\d+]/g, "").replace(/^0/, "+233");
export const waHref = (n: string) => "https://wa.me/" + n.replace(/\D/g, "").replace(/^0/, "233");
