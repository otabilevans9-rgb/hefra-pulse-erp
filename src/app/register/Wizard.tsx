"use client";
import { useActionState, useMemo, useState, useTransition } from "react";
import { checkRecords, register, usernameFree, type CheckResult } from "./actions";
import { REGIONS, DISTRICTS } from "@/lib/ref";
import { usernameFromName, money } from "@/lib/util";

type Fee = { key: string; registration: number; processing: number; inspection: number; licence: number; extraDept: number };

type T = { name: string; group: string; feeKey: string; assumed: boolean };
export default function Wizard({ fees, express, signedIn, types, ownership }: { fees: Fee[]; express: number; signedIn: boolean; types: T[]; ownership: string[] }) {
  const [name, setName] = useState(""); const [tin, setTin] = useState(""); const [brn, setBrn] = useState("");
  const [check, setCheck] = useState<CheckResult | null>(null);
  const [checking, startCheck] = useTransition();
  const [region, setRegion] = useState(REGIONS[1]);
  const [type, setType] = useState((types.find((t) => t.name.startsWith("General")) ?? types[0])?.name ?? "");
  const [extra, setExtra] = useState(0);
  const [uname, setUname] = useState(""); const [uMsg, setUMsg] = useState("");
  const [state, act, pending] = useActionState(register, null);
  const e = (state?.errors || {}) as Record<string, string>;
  const v = (state?.values || {}) as Record<string, string>;

  const fee = useMemo(() => {
    const t = types.find((x) => x.name === type); const l = t && fees.find((x) => x.key === t.feeKey);
    if (!l) return null;
    const items: [string, number][] = [["Registration", l.registration], ["Processing", l.processing], ["Inspection", l.inspection + l.extraDept * extra], ["Licence", l.licence]];
    return { items: items.filter((x) => x[1] > 0), total: items.reduce((a, b) => a + b[1], 0), extraDept: l.extraDept, assumed: t.assumed };
  }, [type, extra, fees, types]);

  const doCheck = () => startCheck(async () => {
    const r = await checkRecords(name, tin, brn);
    setCheck(r);
    if (r.path === "new" || r.path === "branch") setUname(usernameFromName(name).slice(0, 30));
  });
  const onUname = async (v: string) => {
    setUname(v);
    if (/\d/.test(v)) return setUMsg("Numbers are not allowed in the username.");
    if (/\s/.test(v)) return setUMsg("Remove spaces.");
    if (v.length >= 3 && !(await usernameFree(v))) return setUMsg("This username is taken.");
    setUMsg("");
  };
  const open = check && (check.path === "new" || check.path === "branch");

  return (
    <form action={act} className="grid gap-5">
      <section className="card grid gap-4">
        <h2 className="text-lg">1. Check our records</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <label className="label">Intended facility name<input className="input" name="name" value={name} onChange={(x) => { setName(x.target.value); setCheck(null); }} required /></label>
          <label className="label">TIN<input className="input" name="tin" value={tin} onChange={(x) => { setTin(x.target.value.toUpperCase()); setCheck(null); }} placeholder="P0012345678" required /></label>
          <label className="label">Business registration no.<input className="input" name="brn" value={brn} onChange={(x) => { setBrn(x.target.value.toUpperCase()); setCheck(null); }} placeholder="CS123456789" required /></label>
        </div>
        {!open && <button type="button" className="btn btn-primary justify-self-start" onClick={doCheck} disabled={checking}>{checking ? "Checking…" : "Continue"}</button>}
        {check && <p className={`note ${check.path === "error" || check.path === "update" ? "note-bad" : check.path === "branch" ? "" : "note-ok"}`}>{check.message}</p>}
      </section>

      {open && (
        <>
          {!signedIn && (
            <section className="card grid gap-4">
              <h2 className="text-lg">2. Your sign-in details</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <label className="label sm:col-span-2">Username
                  <input className="input" name="username" value={uname} onChange={(x) => onUname(x.target.value.toUpperCase())} required />
                  <span className="hint">Usernames must be the same as facility name without spaces, e.g. &quot;HEFRAMATERNITY&quot;, or if the name is too long use an abbreviation, e.g. &quot;HMUSS&quot; for HEFRA MATERNITY AND ULTRASOUND SCAN SERVICES. Letters only.</span>
                  {(uMsg || e.username) && <span className="err">{uMsg || e.username}</span>}
                </label>
                <label className="label">Email<input className="input" type="email" name="email" defaultValue={v.email} required />{e.email && <span className="err">{e.email}</span>}</label>
                <span />
                <label className="label">Password<input className="input" type="password" name="password" required minLength={10} /><span className="hint">At least 10 characters with letters and numbers.</span>{e.password && <span className="err">{e.password}</span>}</label>
                <label className="label">Confirm password<input className="input" type="password" name="confirm" required />{e.confirm && <span className="err">{e.confirm}</span>}</label>
              </div>
            </section>
          )}
          <section className="card grid gap-4">
            <h2 className="text-lg">{signedIn ? "2" : "3"}. Facility details</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="label sm:col-span-2">Facility type
                <select className="input" name="type" value={type} onChange={(x) => setType(x.target.value)}>
                  {[...new Set(types.map((t) => t.group))].map((gr) => <optgroup key={gr} label={gr}>{types.filter((t) => t.group === gr).map((t) => <option key={t.name}>{t.name}</option>)}</optgroup>)}
                </select>{e.type && <span className="err">{e.type}</span>}</label>
              <label className="label">Region<select className="input" name="region" value={region} onChange={(x) => setRegion(x.target.value)}>{REGIONS.map((r) => <option key={r}>{r}</option>)}</select></label>
              <label className="label">District<select className="input" name="district" key={region} defaultValue={v.district}>{DISTRICTS[region].map((d) => <option key={d}>{d}</option>)}</select>{e.district && <span className="err">{e.district}</span>}</label>
              <label className="label">Town<input className="input" name="town" defaultValue={v.town} required />{e.town && <span className="err">{e.town}</span>}</label>
              <label className="label">Digital address<input className="input" name="digitalAddress" defaultValue={v.digitalAddress} placeholder="GA-123-4567" required />{e.digitalAddress && <span className="err">{e.digitalAddress}</span>}</label>
              <label className="label">Owner name<input className="input" name="ownerName" defaultValue={v.ownerName} required />{e.ownerName && <span className="err">{e.ownerName}</span>}</label>
              <label className="label">Owner phone<input className="input" name="phone" defaultValue={v.phone} inputMode="tel" placeholder="0244123456" required />{e.phone && <span className="err">{e.phone}</span>}</label>
              <label className="label">Ownership type<select className="input" name="ownership" defaultValue={v.ownership ?? "Private"}>{ownership.map((o) => <option key={o}>{o}</option>)}</select></label>
              <label className="label">Bed capacity<input className="input" type="number" min={0} name="beds" defaultValue={v.beds ?? 0} required />{e.beds && <span className="err">{e.beds}</span>}</label>
              {fee?.extraDept ? <label className="label">Departments beyond the 5 basic services<input className="input" type="number" min={0} name="extraDepts" value={extra} onChange={(x) => setExtra(Math.max(0, Number(x.target.value) || 0))} /></label> : null}
            </div>
            {fee && (
              <div className="note">
                <p className="font-semibold">Fees: {money(fee.total)}</p>
                <p className="text-sm">{fee.items.map(([k, v]) => `${k} ${money(v)}`).join(" · ")}</p>
                <p className="text-sm">Express inspection is optional and adds {money(express)}.{fee.assumed ? " This type has no separate line in the fee schedule and is billed as a General Clinic." : ""}</p>
              </div>
            )}
            <label className="flex gap-2 items-start"><input type="checkbox" name="declare" className="mt-1.5 w-4 h-4" required /><span>I declare that the information given is true and complete. I understand I must complete the application form and pay before HeFRA reviews my application.</span></label>
            {e.declare && <span className="err">{e.declare}</span>}
          </section>
          {e.form && <p className="note note-bad">{e.form}</p>}
          <button className="btn btn-primary justify-self-start" disabled={pending || !!uMsg}>{pending ? "Creating…" : "Create account and start the application form"}</button>
        </>
      )}
    </form>
  );
}
