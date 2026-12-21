import { requireRight } from "@/lib/auth";
import { getSetting } from "@/lib/server";
import { STAFF_ROLES, ROLES } from "@/lib/roles";
import { REGIONS } from "@/lib/ref";
import { PageHead } from "@/components/ui";
import ActForm from "@/components/ActForm";
import { saveBanner, broadcast } from "../actions";

export const metadata = { title: "Announcements" };

export default async function Announce() {
  await requireRight("announce");
  const [text, tone, where, until] = await Promise.all([getSetting("site_banner", ""), getSetting("site_banner_tone", "info"), getSetting("site_banner_where", "all"), getSetting("site_banner_until", "")]);
  return (
    <>
      <PageHead title="Announcements" sub="Post a banner across the system, or send a notice to the notification bell of staff or facilities." />
      <div className="grid xl:grid-cols-2 gap-5">
        <section className="card">
          <h2 className="text-lg mb-1">Site banner</h2>
          <p className="text-sm text-muted mb-3">Shows at the top of every page you choose until you clear it or the end date passes. Leave the text empty to remove it.</p>
          <ActForm action={saveBanner} submit="Save banner" resetOnOk={false}>
            <label className="label">Message<textarea name="banner" defaultValue={text} rows={3} maxLength={300} className="input" placeholder="e.g. The system will be unavailable on Saturday from 22:00 to 23:00 for maintenance." /></label>
            <div className="grid sm:grid-cols-3 gap-3">
              <label className="label">Style<select name="tone" defaultValue={tone} className="input"><option value="info">Information (blue)</option><option value="warn">Warning (amber)</option><option value="bad">Urgent (red)</option><option value="ok">Good news (green)</option></select></label>
              <label className="label">Show on<select name="where" defaultValue={where} className="input"><option value="all">Every page</option><option value="public">Public pages</option><option value="staff">Staff workspace</option><option value="portal">Facility portal</option></select></label>
              <label className="label">Until (optional)<input type="date" name="until" defaultValue={until} className="input" /></label>
            </div>
          </ActForm>
        </section>
        <section className="card">
          <h2 className="text-lg mb-1">Send a notice</h2>
          <p className="text-sm text-muted mb-3">Goes to the notification bell. Facilities see it in their portal.</p>
          <ActForm action={broadcast} submit="Send notice" confirm="Send this notice now?">
            <label className="label">Message<textarea name="message" rows={3} className="input" required /></label>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="label">To<select name="to" className="input"><option value="licensed">All licensed facilities</option><option value="facilities">All facilities</option><option value="staff">All staff</option>{STAFF_ROLES.map((r) => <option key={r} value={r}>Staff: {ROLES[r]}</option>)}</select></label>
              <label className="label">Region (optional)<select name="region" className="input"><option value="">All regions</option>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></label>
            </div>
          </ActForm>
        </section>
      </div>
    </>
  );
}
