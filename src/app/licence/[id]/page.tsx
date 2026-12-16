import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db, licences, facilities } from "@/db";
import { currentUser } from "@/lib/auth";
import { canSee } from "@/lib/access";
import { fmtDate, fmtDateTime } from "@/lib/util";
import PrintButton from "@/components/PrintButton";
export const metadata = { title: "Licence" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser();
  if (!u) redirect("/login");
  const [r] = await db.select({ l: licences, f: facilities }).from(licences).innerJoin(facilities, eq(licences.facilityId, facilities.id)).where(eq(licences.id, Number((await params).id)));
  if (!r || !(await canSee(u, r.f))) notFound();
  const { l, f } = r;
  const app = process.env.APP_URL || "";
  return (
    <main className="max-w-3xl mx-auto p-6">
      <div className="no-print flex gap-2 mb-4"><PrintButton /><a className="btn" href={u.role === "FACILITY_MANAGER" ? "/portal/licence" : `/staff/facility/${f.id}`}>Back</a></div>
      <article className="bg-[#fff] text-[#0f1b33] border-[6px] border-double border-[#012b65] p-10 text-center relative">
        <div className="flag-strip absolute top-0 left-0 right-0" />
        <img src="/hefra-logo.png" alt="HeFRA – Health Facilities Regulatory Agency" className="mx-auto h-20 w-auto" />
        <img src="/hefra-mark.png" alt="" aria-hidden className="absolute inset-0 m-auto w-80 opacity-[.05] pointer-events-none" />
        <p className="text-sm text-[#56627a]">Health Institutions and Facilities Act, 2011 (Act 829)</p>
        <h1 className="text-4xl mt-6 mb-2 text-[#012b65]">{l.type} Licence</h1>
        {l.status === "awaiting_signature" && <p className="badge badge-warn">Draft – awaiting signature</p>}
        <p className="mt-6">This is to certify that</p>
        <h2 className="text-3xl my-2 text-[#cc0b31]">{f.name}</h2>
        <p>{f.type}<br />{f.town}, {f.district}, {f.region} Region · {f.digitalAddress}</p>
        <p className="mt-2">Facility ID <b>{f.facilityCode}</b></p>
        <p className="mt-6">is licensed to operate from <b>{fmtDate(l.startDate)}</b> to <b>{fmtDate(l.expiryDate)}</b></p>
        <div className="grid grid-cols-2 gap-8 mt-12 text-sm">
          <div className="border-t border-ink pt-2">Registrar<br /><span className="text-[#56627a]">{l.registrarSignedBy ? `Signed ${fmtDateTime(l.registrarSignedAt)}` : "Not yet signed"}</span></div>
          {l.type === "Long-Term" ? <div className="border-t border-ink pt-2">Board Chair<br /><span className="text-[#56627a]">{l.boardSignedBy ? `Signed ${fmtDateTime(l.boardSignedAt)}` : "Not yet signed"}</span></div> : <div />}
        </div>
        <p className="text-xs text-[#56627a] mt-10">Licence No. {l.number} · Verification code {l.verifyCode}<br />Verify at {app}/verify?n={l.number}</p>
      </article>
    </main>
  );
}
