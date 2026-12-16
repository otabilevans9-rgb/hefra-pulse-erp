import Link from "next/link";
import { getContact, telHref, waHref } from "@/lib/contact";

function Icon({ d }: { d: string }) { return <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden className="shrink-0 fill-current"><path d={d} /></svg>; }
const PHONE = "M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1z";
const WA = "M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.8 14.1c-.25.7-1.45 1.33-2 1.38-.52.05-1.17.07-1.88-.12a17 17 0 0 1-1.7-.63 13.3 13.3 0 0 1-5.1-4.5 5.8 5.8 0 0 1-1.2-3.1 3.3 3.3 0 0 1 1.05-2.47c.27-.3.6-.37.8-.37h.57c.18 0 .43-.07.67.5l.9 2.2c.08.15.13.33.03.53-.1.2-.15.33-.3.5l-.45.53c-.15.15-.3.3-.13.6a9 9 0 0 0 1.67 2.07 8.2 8.2 0 0 0 2.4 1.48c.3.15.48.13.65-.08l.98-1.15c.2-.3.4-.25.67-.15l2.15 1.02c.3.15.5.22.57.33.08.13.08.73-.17 1.43z";
const WEB = "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.9 6h-3a15.7 15.7 0 0 0-1.4-3.6A8 8 0 0 1 18.9 8zM12 4a14 14 0 0 1 1.9 4h-3.8A14 14 0 0 1 12 4zM4.3 14a8 8 0 0 1 0-4h3.4a16.5 16.5 0 0 0 0 4zm.8 2h3a15.7 15.7 0 0 0 1.4 3.6A8 8 0 0 1 5.1 16zm3-8h-3a8 8 0 0 1 4.4-3.6A15.7 15.7 0 0 0 8.1 8zM12 20a14 14 0 0 1-1.9-4h3.8A14 14 0 0 1 12 20zm2.3-6H9.7a14.7 14.7 0 0 1 0-4h4.6a14.7 14.7 0 0 1 0 4zm.2 5.6a15.7 15.7 0 0 0 1.4-3.6h3a8 8 0 0 1-4.4 3.6zM16.3 14a16.5 16.5 0 0 0 0-4h3.4a8 8 0 0 1 0 4z";
const MAIL = "M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5z";

// Contact strip + footer used on public pages and the facility portal
export default async function SiteFooter() {
  const c = await getContact();
  const phones = c.contact_phone.split(",").map((s) => s.trim()).filter(Boolean);
  const site = c.contact_website.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return (
    <footer className="no-print mt-auto">
      <section className="bg-card border-t border-line">
        <div className="px-4 sm:px-8 xl:px-14 py-8 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <h3 className="font-bold text-brand mb-2">Customer service</h3>
            {phones.map((p) => <a key={p} href={telHref(p)} className="flex items-center gap-2 no-underline font-semibold mb-1"><Icon d={PHONE} />{p}</a>)}
            {c.contact_email && <a href={`mailto:${c.contact_email}`} className="flex items-center gap-2 no-underline mt-1"><Icon d={MAIL} />{c.contact_email}</a>}
          </div>
          <div>
            <h3 className="font-bold text-brand mb-2">IT support</h3>
            {c.contact_it_phone ? <a href={telHref(c.contact_it_phone)} className="flex items-center gap-2 no-underline font-semibold"><Icon d={PHONE} />{c.contact_it_phone}</a> : <p className="text-muted text-sm">Call customer service and ask for IT.</p>}
            {c.contact_it_phone === "0300 000 000" && <p className="text-xs text-muted">Placeholder number. IT will update it.</p>}
            <p className="text-sm text-muted mt-1">Sign-in problems, password resets, system errors.</p>
          </div>
          <div>
            <h3 className="font-bold text-brand mb-2">WhatsApp</h3>
            {c.contact_whatsapp ? <a href={waHref(c.contact_whatsapp)} target="_blank" rel="noopener" className="btn btn-sm !bg-[#25d366] !border-[#25d366] !text-white"><Icon d={WA} />Chat on WhatsApp</a> : <p className="text-muted text-sm">Coming soon.</p>}
            {c.contact_whatsapp && <p className="text-sm text-muted mt-1">{c.contact_whatsapp}</p>}
          </div>
          <div>
            <h3 className="font-bold text-brand mb-2">HeFRA head office</h3>
            <a href={c.contact_website} target="_blank" rel="noopener" className="flex items-center gap-2 no-underline font-semibold mb-1"><Icon d={WEB} />{site}</a>
            <p className="text-sm text-muted">{c.contact_address}</p>
          </div>
        </div>
      </section>
      <div className="bg-brand-dark text-white/80">
        <div className="px-4 sm:px-8 xl:px-14 py-4 text-sm flex flex-wrap gap-3 items-center justify-between">
          <span>© Health Facilities Regulatory Agency · HeFRA Pulse ERP</span>
          <span className="flex flex-wrap gap-4"><Link className="text-white" href="/verify">Licence status</Link><Link className="text-white" href="/status">Track an application</Link><a className="text-white" href={c.contact_website} target="_blank" rel="noopener">{site}</a></span>
        </div>
      </div>
    </footer>
  );
}
