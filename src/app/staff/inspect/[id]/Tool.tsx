"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { INSPECTION_SECTIONS, SCORE_VALUES, TOTAL_ITEMS, scoreAssessment } from "@/lib/ref";

type Data = { scores: Record<string, number>; comments: Record<string, string>; gps: string };

// Offline-first: every change is saved to this device at once, then synced to the server when online.
export default function Tool({ facilityId, initial, canGps }: { facilityId: number; initial: Data; canGps: boolean }) {
  const KEY = `pulse-insp-${facilityId}`;
  const [d, setD] = useState<Data>(initial);
  const [online, setOnline] = useState(true);
  const [sync, setSync] = useState<"saved" | "pending" | "saving" | "error">("saved");
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    try { const s = localStorage.getItem(KEY); if (s) { const local = JSON.parse(s); if (local.dirty) { setD(local.data); setSync("pending"); } } } catch {}
    setOnline(navigator.onLine);
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener("online", on); window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, [KEY]);

  const push = useCallback(async (data: Data, submit = false) => {
    setSync("saving");
    try {
      const r = await fetch(`/api/assessment/${facilityId}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, submit }) });
      const j = await r.json();
      if (!r.ok) { setSync("error"); setMsg(j.error || "Could not save"); return false; }
      try { localStorage.setItem(KEY, JSON.stringify({ data, dirty: false })); } catch {}
      setSync("saved"); setMsg("");
      if (submit) { setDone(true); try { localStorage.removeItem(KEY); } catch {} }
      return true;
    } catch { setSync("pending"); setMsg("Offline – saved on this device. Will sync when the connection returns."); return false; }
  }, [facilityId, KEY]);

  useEffect(() => { if (online && sync === "pending") push(d); }, [online]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = (next: Data) => {
    setD(next);
    try { localStorage.setItem(KEY, JSON.stringify({ data: next, dirty: true })); } catch {}
    setSync("pending");
    clearTimeout(timer.current);
    if (navigator.onLine) timer.current = setTimeout(() => push(next), 1200);
  };
  const setScore = (k: string, v: number) => update({ ...d, scores: { ...d.scores, [k]: v } });
  const setComment = (k: string, v: string) => update({ ...d, comments: { ...d.comments, [k]: v } });
  const pickGps = () => {
    if (!navigator.geolocation) { setMsg("Location is not available on this device. Type the coordinates instead."); return; }
    navigator.geolocation.getCurrentPosition((p) => update({ ...d, gps: `${p.coords.latitude.toFixed(6)}, ${p.coords.longitude.toFixed(6)}` }), () => setMsg("Could not read location. Allow location access or type the coordinates."), { enableHighAccuracy: true, timeout: 15000 });
  };
  const score = useMemo(() => scoreAssessment(d.scores), [d.scores]);
  const count = Object.keys(d.scores).length;

  if (done) return <div className="note note-ok text-lg">Report submitted to Head, Inspection. Thank you.</div>;
  return (
    <div className="grid gap-4">
      <div className="card flex flex-wrap gap-4 items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-2 font-semibold"><span className={`w-3 h-3 rounded-full ${online ? "bg-brand" : "bg-red"}`} />{online ? "Online" : "Offline"} · {sync === "saved" ? "All changes synced" : sync === "saving" ? "Syncing…" : sync === "error" ? "Sync error" : "Saved on device"}</div>
        <div className="flex gap-3 items-center"><span className="badge">{count}/{TOTAL_ITEMS} scored</span><span className="badge badge-ok">{score.pct}%</span><span className="badge badge-warn">{score.recommendation}</span></div>
        {msg && <p className="err w-full">{msg}</p>}
      </div>
      <section className="card">
        <h2 className="text-lg mb-2">Facility location</h2>
        <div className="flex flex-wrap gap-2 items-center">
          <input className="input max-w-xs" value={d.gps} onChange={(e) => update({ ...d, gps: e.target.value })} placeholder="5.603717, -0.186964" readOnly={!canGps} />
          {canGps ? <button type="button" className="btn" onClick={pickGps}>Pick coordinates</button> : <span className="text-sm text-muted">Only the team leader captures coordinates.</span>}
        </div>
      </section>
      {INSPECTION_SECTIONS.map((s, a) => {
        const n = s.items.filter((_, b) => d.scores[`${a}-${b}`] !== undefined).length;
        return (
          <details key={s.name} className="card !p-0" open={a === 0}>
            <summary className="p-4 cursor-pointer flex justify-between font-semibold text-lg">{s.name}<span className={`badge ${n === s.items.length ? "badge-ok" : ""}`}>{n}/{s.items.length}</span></summary>
            {s.items.map((it, b) => {
              const k = `${a}-${b}`;
              return (
                <div key={k} className="border-t border-line p-4 grid gap-2">
                  <p className="font-medium">{it} {s.critical === b && <span className="badge badge-bad">Critical</span>}</p>
                  <div className="flex flex-wrap gap-2">{SCORE_VALUES.map((o) => (
                    <button type="button" key={o.v} onClick={() => setScore(k, o.v)} className={`btn btn-sm ${d.scores[k] === o.v ? (o.v === 0 ? "!bg-red !text-white !border-red" : "btn-primary") : ""}`}>{o.label}</button>
                  ))}</div>
                  <textarea className="input" rows={2} placeholder="Assessor comment" value={d.comments[k] ?? ""} onChange={(e) => setComment(k, e.target.value)} />
                </div>
              );
            })}
          </details>
        );
      })}
      <div className="card flex flex-wrap gap-3 items-center">
        <button type="button" className="btn" onClick={() => push(d)} disabled={!online}>Sync now</button>
        <button type="button" className="btn btn-primary" disabled={count < TOTAL_ITEMS || !online} onClick={() => { if (confirm("Submit this report to Head, Inspection? You cannot edit it afterwards.")) push(d, true); }}>Submit report</button>
        {count < TOTAL_ITEMS && <span className="text-muted text-sm">Score all {TOTAL_ITEMS} items to submit. Use N/A where an item does not apply.</span>}
        {!online && <span className="text-muted text-sm">Reconnect to submit. Your entries are safe on this device.</span>}
      </div>
    </div>
  );
}
