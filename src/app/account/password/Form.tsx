"use client";
import { useActionState } from "react";
import { changePassword } from "@/app/login/actions";
export default function Form({ forced }: { forced: boolean }) {
  const [s, act, pending] = useActionState(changePassword, null);
  return (
    <form action={act} className="card grid gap-4">
      {forced && <p className="note">Please set a new password before continuing.</p>}
      <label className="label">Current password<input className="input" type="password" name="current" required /></label>
      <label className="label">New password<input className="input" type="password" name="password" required minLength={10} /><span className="hint">At least 10 characters, with letters and numbers.</span></label>
      <label className="label">Confirm new password<input className="input" type="password" name="confirm" required /></label>
      {s?.error && <p className="err">{s.error}</p>}
      <button className="btn btn-primary" disabled={pending}>Save password</button>
    </form>
  );
}
