# HeFRA Pulse ERP – Enterprise Resource Planning for facility registration, inspection & licensing

A web system for the whole facility licensing flow: account creation, payment, registration review, inspection scheduling, offline inspection, licensing, signatures, renewal and compliance. It has 21 role-based portals, reports, an audit trail and a facility tracker.

Built with Next.js 15, PostgreSQL (Drizzle ORM) and Tailwind CSS. It runs on Vercel's free tier with a free Neon Postgres database.

---

## Deploy on Vercel (about 15 minutes, no terminal needed)

### 1. Put the code on GitHub
1. Unzip this folder.
2. On github.com create a new **private** repository, e.g. `hefra-pulse-erp`.
3. On the empty repository page choose **uploading an existing file** and drag in everything inside the folder (not the folder itself). Commit.

### 2. Import into Vercel
1. On vercel.com choose **Add New → Project**, then import the `hefra-pulse-erp` repository.
2. Framework preset: Next.js (detected automatically). Keep the default build settings.
3. **Before you click Deploy**, open **Environment Variables** and add:

| Name | Value |
|---|---|
| `AUTH_SECRET` | A long random string, at least 40 characters (e.g. from a password generator) |
| `CRON_SECRET` | Another long random string |
| `APP_URL` | `https://<your-project>.vercel.app` (update it later if you add a custom domain) |
| `SEED_ADMIN_USERNAME` | e.g. `superadmin` |
| `SEED_ADMIN_PASSWORD` | A strong first password. You will be asked to change it at first sign-in |
| `SEED_DEMO` | `true` to load demo accounts and sample facilities (recommended while testing), `false` for the live system |

4. Click **Deploy**. The first build finishes, but the site won't work until you add the database in the next step.

### 3. Add the database
1. In the Vercel project open **Storage → Create Database → Neon (Serverless Postgres)**, choose a region close to Ghana (e.g. Europe – Frankfurt or London) and connect it to the project.
2. Vercel adds `DATABASE_URL` automatically. If it only adds `POSTGRES_URL`, add a variable `DATABASE_URL` with the same **pooled** connection string.
3. Open **Deployments**, pick the latest one and choose **Redeploy**.

Each build creates or updates the tables (`src/db/migrate.ts`), loads the fee schedule and creates the first superadmin (`src/db/seed.ts`). Running it again is safe and never deletes data.

### 4. First sign-in
- Go to `https://<your-project>.vercel.app/login` and sign in with `SEED_ADMIN_USERNAME` / `SEED_ADMIN_PASSWORD`. Set a new password.
- Open **User accounts** and create the staff accounts. Regional roles need a region. Each new account gets a temporary password that must be changed at first sign-in.
- Open **Inspection teams** and group Assessor accounts into teams.
- Finance opens **Fees & charges** to confirm the fee schedule and set the express inspection fee.

**Demo mode** (`SEED_DEMO=true`) loads 66 sample facilities across all 16 regions and every stage of the flow, with payments, documents, inspection reports, licences (some expiring soon, some expired), compliance items and notifications. The sign-in page lists the demo accounts; click one to sign in as it. **Every demo password is `Demo!2026`.** IT Superadmin can reload the sample data at any time under **Settings → Reset demo data**.

| Username | Role | Try this |
|---|---|---|
| `demo_finance_officer` / `demo_finance_head` | Finance | Confirm payment receipts, filter express applicants, edit fees |
| `demo_registration_officer` / `demo_registration_head` | Registration | Validate, return or approve applications |
| `demo_regional_coordinator`, `demo_regional_officer`, `demo_regional_head` | Regional, Greater Accra | Propose inspection dates in bulk (own region only) |
| `demo_regional_officer_ashanti`, `_northern`, `_volta` (+ Ashanti coordinator/head) | Regional, other regions | Shows the region filter |
| `demo_inspection_officer` / `demo_inspection_head` | Inspection | Set date ranges, endorse with a team, review reports and forward |
| `demo_assessor` (Team A leader), `demo_assessor2`, `demo_assessor3` (Team B leader), `demo_assessor4` | Assessors | Inspection tool, GPS, offline saving |
| `demo_licensing_officer` / `demo_licensing_head` | Licensing | Validate or return reports, committee decisions, denial letters |
| `demo_registrar`, `demo_deputy_registrar`, `demo_board_chair` | Signatories | Approve schedules, sign licences |
| `demo_compliance_officer` / `demo_compliance_head` | Compliance | Expiring and expired licences, compliance schedule |
| `demo_it_admin`, `demo_it_superadmin`, `demo_auditor` | IT and audit | Users, teams, tracker, settings, audit trail |
| `ADOMFAMILYCLINIC` | Facility manager | Just submitted: pay, request express inspection |
| `VOLTALAKESIDEHEALTHCENTRE` | Facility manager | Returned for correction: resubmit |
| `TAKORADIHARBOURHOSPITAL` | Facility manager | Licensed: view and print licence |

Turn demo mode off on the live system: set `SEED_DEMO=false`, reset the demo data (or start with a fresh database), and redeploy.

---

## HeFRA theme and logo
- **Logo:** the official HeFRA logo is in `public/hefra-logo.png` (full logo) and `public/hefra-mark.png` (emblem only, used for watermarks and the browser tab icon `src/app/icon.png`). Replace the files with higher-resolution versions if you have them, keeping the same names.
- **Colours:** taken from the logo and set at the top of `src/app/globals.css`: navy `--brand` #012B65, sky blue `--accent` #4791E0, red `--red` #CC0B31.

---

## Optional settings
| Variable | What it does |
|---|---|
| `RESEND_API_KEY`, `EMAIL_FROM` | Sends real emails (account confirmation, every status update) through resend.com. Without it, new facility accounts are confirmed automatically and updates appear only as portal notifications. |
| `LICENSING_API_KEY` | Lets the existing licensing design system pull licence data: `GET /api/licences/<licence number>` with header `x-api-key`. |
| `ID_DIGITS` | Digits in the Facility ID sequence. Default `3` (HeFRA-GAR-001) as in the spec. `4` is recommended so large regions don't run out. |

The daily job (`vercel.json`, 06:00 GMT) records Registrar approval by default after 48 hours, sends licence-expiry reminders at 90/60/30 days, and marks expired licences. IT Superadmin can change these values or run the job manually under **Settings**.

---

## How the flow maps to the spec
| Stage | Who | Where in the system |
|---|---|---|
| Account & form | Facility Manager | `/register`: checks name, TIN and BRN, then opens a new facility, branch or update path. Username: letters only, no digits. Facility ID issued on submit. |
| Payment | Facility Manager → Finance Officer → Head Finance | Fee calculated from the fee table, express option, receipt upload (duplicate receipt numbers blocked). Head Finance approval runs alongside and never holds the flow up. |
| Registration | Registration Officer → Head | Approve or return with reason. Regional roles see the reasons but cannot approve. |
| Scheduling | Regional Coordinator/Officer → Inspection Officer → Head Inspection → Registrar | Bulk propose by region, date ranges, endorse with team. Registrar or Deputy approves in parallel; auto-recorded after 48 h. |
| Inspection | Assessors (team) → Head Inspection | Tablet tool with 7 sections, comments on every item, GPS by team leader, offline saving and sync, automatic cover summary. |
| Licensing | Licensing Officer → Head of Licensing | Validate or return for corrected facility info. Committee decision: Long-Term (3 y) / Provisional (6 m) with start date, Pending, or Deny with denial letter. |
| Signing | Registrar (Deputy) → Board Chair for long-term | Licence becomes active; printable licence with verification code; signed copy upload. |
| Monitoring | Compliance Officer → Head → Registrar | Expiry countdowns, reminders with renewal link (LT→LT, Prov→LT, upgrade, downgrade), compliance schedule. |
| Oversight | IT Admin/Superadmin, Auditor, Registrar, Deputy | Reports (10 lists, filters, CSV for Excel), tracker, users, audit trail, suspend/close. |

Public pages: `/verify` (licence check) and `/status` (application stage by Facility ID + TIN).

---

## Known limits and next steps
- **Online card/MoMo payment gateway** is not connected; facilities upload payment evidence for Finance to confirm. Hubtel or Paystack can be added to the payment step.
- **Offline inspection:** the tool saves every entry on the tablet and syncs when the connection returns, but the assessor must open the facility's tool page once while online. Making it open fully offline needs a service worker (PWA), a good next step.
- **Inspection tools and scoring** use a proposed set of items and scoring (Met 2 / Partial 1 / Not met 0, critical items). Replace `INSPECTION_SECTIONS` and `scoreAssessment` in `src/lib/ref.ts` once HeFRA shares its tools and methodology.
- **Staffing figures** (e.g. number of RGNs per facility) aren't captured yet. Add fields to the registration form to report on them.
- **Mobile app:** the site works on phones. A Play Store / App Store app is a separate project.
- **Region codes:** Ahafo uses `AHR`, which is not in the spec, and Brong Ahafo (`BAR`) is not used. Confirm with management.
- **Files** are stored in the database, up to 4 MB each. For heavy use, move them to Vercel Blob.

## Local development
```bash
cp .env.example .env      # fill in DATABASE_URL etc.
npm install
npm run db:migrate && npm run db:seed
npm run dev               # http://localhost:3000
```
After changing `src/db/schema.ts`, run `npm run db:generate` and commit the new file in `drizzle/`.
