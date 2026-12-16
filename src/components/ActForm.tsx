"use client";
import { startTransition, useActionState, useEffect, useRef } from "react";
export type ActResult = { error?: string; ok?: string } | null;
export default function ActForm({ action, submit, children, danger, className = "", confirm, resetOnOk = true, primary = true }: {
  action: (prev: ActResult, fd: FormData) => Promise<ActResult>; submit: string; children?: React.ReactNode; danger?: boolean; className?: string; confirm?: string; resetOnOk?: boolean; primary?: boolean;
}) {
  const [s, act, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (s?.ok && resetOnOk) ref.current?.reset(); }, [s, resetOnOk]);
  return (
    <form ref={ref} className={`grid gap-3 ${className}`} onSubmit={(e) => {
      // submit manually so the browser keeps what was typed if the server returns an error (React would otherwise reset the form)
      e.preventDefault();
      if (confirm && !window.confirm(confirm)) return;
      const fd = new FormData(e.currentTarget);
      startTransition(() => act(fd));
    }}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button className={`btn ${danger ? "btn-danger" : primary ? "btn-primary" : ""}`} disabled={pending}>{pending ? "Working…" : submit}</button>
        {s?.error && <span className="err">{s.error}</span>}
        {s?.ok && <span className="text-brand font-semibold">{s.ok}</span>}
      </div>
    </form>
  );
}
