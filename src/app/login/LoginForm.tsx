"use client";
import { useActionState, useRef } from "react";
import { login } from "./actions";
type Demo = { username: string; label: string; sub?: string };
export default function LoginForm({ next, demo }: { next?: string; demo?: { staff: Demo[]; managers: Demo[]; password: string } }) {
  const [s, act, pending] = useActionState(login, null);
  const u = useRef<HTMLInputElement>(null), p = useRef<HTMLInputElement>(null), f = useRef<HTMLFormElement>(null);
  const use = (name: string) => { if (u.current && p.current && demo) { u.current.value = name; p.current.value = demo.password; f.current?.requestSubmit(); } };
  return (
    <>
      <form ref={f} action={act} className="card grid gap-4">
        <input type="hidden" name="next" value={next || ""} />
        <label className="label">Username<input ref={u} className="input" name="username" autoComplete="username" required /></label>
        <label className="label">Password<input ref={p} className="input" type="password" name="password" autoComplete="current-password" required /></label>
        {s?.error && <p className="err">{s.error}</p>}
        <button className="btn btn-primary" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
      </form>
      {demo && (
        <section className="card mt-5">
          <h2 className="text-lg">Demo accounts</h2>
          <p className="text-sm text-muted mb-3">Training data. Every demo password is <code className="font-semibold text-ink">{demo.password}</code>. Click an account to sign in as it.</p>
          <h3 className="font-semibold text-sm mb-1">HeFRA staff</h3>
          <div className="grid sm:grid-cols-2 gap-1 mb-4">
            {demo.staff.map((d) => <button key={d.username} type="button" onClick={() => use(d.username)} className="text-left rounded-md px-2 py-1.5 hover:bg-brand-soft"><span className="block font-semibold text-brand text-sm">{d.label}</span><span className="block text-xs text-muted">{d.username}{d.sub ? ` · ${d.sub}` : ""}</span></button>)}
          </div>
          <h3 className="font-semibold text-sm mb-1">Facility managers</h3>
          <div className="grid gap-1">
            {demo.managers.map((d) => <button key={d.username} type="button" onClick={() => use(d.username)} className="text-left rounded-md px-2 py-1.5 hover:bg-brand-soft"><span className="block font-semibold text-brand text-sm">{d.label}</span><span className="block text-xs text-muted">{d.username} · {d.sub}</span></button>)}
          </div>
        </section>
      )}
    </>
  );
}
