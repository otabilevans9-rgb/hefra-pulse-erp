import { requireRight } from "@/lib/auth";
import { can } from "@/lib/rights";
import { getSetting } from "@/lib/server";
import { emailEnabled } from "@/lib/email";
import { PageHead } from "@/components/ui";
import ActForm from "@/components/ActForm";
import { saveSettings, runNow, resetDemo, saveContact } from "./actions";
import { getContact } from "@/lib/contact";
import { SEASON_OPTIONS, SEASON_LABELS } from "@/lib/season";
export default async function Settings() {
  const me = await requireRight("settings.view");
  const edit = can(me.role, "settings.edit");
  const [h, r, sm, ch] = await Promise.all([getSetting("registrar_auto_hours", "48"), getSetting("reminder_days", "90,60,30"), getSetting("season_mode", "auto"), getSetting("custom_holidays", "")]);
  const c = await getContact();
  const label = SEASON_LABELS;
  return (
    <>
      <PageHead title="System settings" sub={edit ? undefined : "View only. Only the IT Superadmin can change system settings."} />
      <fieldset disabled={!edit} className="contents">
      <section className="card mb-5">
        <ActForm action={saveSettings} submit="Save settings" resetOnOk={false}>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="label">Registrar approval recorded by default after (hours)<input name="registrar_auto_hours" type="number" defaultValue={h} className="input" /><span className="hint">Keeps the Registrar from becoming a bottleneck.</span></label>
            <label className="label sm:col-span-2">Seasonal theme<select name="season_mode" defaultValue={sm} className="input">{SEASON_OPTIONS.map((o) => <option key={o} value={o}>{label[o] ?? o}</option>)}</select><span className="hint">Automatic follows Ghana&apos;s statutory public holidays and seasons: New Year, Constitution Day, Independence Day, Easter, May Day, Republic Day, Founder&apos;s Day (21 Sept), Farmers&apos; Day, Christmas and Boxing Day. Choose one to preview it now.</span></label>
            <label className="label sm:col-span-2">Holidays announced each year (Eid-ul-Fitr, Shaqq Day, Eid-ul-Adha, special days)<textarea name="custom_holidays" defaultValue={ch} rows={3} className="input font-mono text-sm" placeholder={"2027-03-10, 2027-03-11, Eid Mubarak, Eid-ul-Fitr and Shaqq Day are public holidays."} /><span className="hint">One per line: start date, end date, title, message. Titles with Eid use the Eid theme (green and gold stars).</span></label>
            <label className="label">Licence expiry reminders (days before)<input name="reminder_days" defaultValue={r} className="input" /><span className="hint">First reminder opens the renewal link.</span></label>
          </div>
        </ActForm>
      </section>
      <section className="card mb-5">
        <h2 className="text-lg mb-2">Public contact details</h2>
        <p className="text-muted mb-3">Shown at the bottom of the home page, sign-in, registration and facility portal. Leave IT or WhatsApp empty to hide them.</p>
        <ActForm action={saveContact} submit="Save contact details" resetOnOk={false}>
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="label">Customer service phone(s)<input name="contact_phone" defaultValue={c.contact_phone} className="input" /><span className="hint">Separate several numbers with commas.</span></label>
            <label className="label">Customer service email<input name="contact_email" defaultValue={c.contact_email} className="input" /></label>
            <label className="label">IT support phone<input name="contact_it_phone" defaultValue={c.contact_it_phone} className="input" placeholder="e.g. 0244 000 000" /></label>
            <label className="label">WhatsApp number<input name="contact_whatsapp" defaultValue={c.contact_whatsapp} className="input" placeholder="e.g. 0244 000 000" /></label>
            <label className="label">Website<input name="contact_website" defaultValue={c.contact_website} className="input" /></label>
            <label className="label">Head office address<input name="contact_address" defaultValue={c.contact_address} className="input" /></label>
          </div>
        </ActForm>
      </section>
      <section className="card mb-5">
        <h2 className="text-lg mb-2">Daily checks</h2>
        <p className="text-muted mb-3">Run automatically every morning by the Vercel cron job: registrar auto-approval, expiry reminders, marking expired licences.</p>
        <ActForm action={runNow} submit="Run now" primary={false} />
      </section>
      </fieldset>
      {edit && process.env.SEED_DEMO === "true" && (
        <section className="card mb-5 border-l-4 !border-l-red">
          <h2 className="text-lg mb-2">Demo data</h2>
          <p className="text-muted mb-3">Deletes every facility, facility manager and demo staff account, then loads the sample data again. Your own staff accounts and settings are kept. Turn demo mode off (SEED_DEMO=false) before going live.</p>
          <ActForm action={resetDemo} submit="Reset demo data" danger confirm="Delete all facilities and reload the demo data?" />
        </section>
      )}
      <section className="card">
        <h2 className="text-lg mb-2">Integrations</h2>
        <ul className="grid gap-1">
          <li>Email (Resend): {emailEnabled() ? <span className="badge badge-ok">On</span> : <span className="badge badge-warn">Off – set RESEND_API_KEY</span>}</li>
          <li>Licensing design system API: {process.env.LICENSING_API_KEY ? <span className="badge badge-ok">On</span> : <span className="badge badge-warn">Off – set LICENSING_API_KEY</span>}</li>
        </ul>
      </section>
    </>
  );
}
