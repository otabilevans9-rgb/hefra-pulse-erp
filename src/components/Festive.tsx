"use client";
import { useEffect, useRef, useState } from "react";

const OFF_KEY = "pulse-festive-off";

// Gentle falling snow / confetti / stars. Off for reduced-motion users; anyone can switch it off.
export function Particles({ kind, colors, density = 1 }: { kind: "snow" | "confetti" | "stars"; colors: string[]; density?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    let off = false;
    try { off = localStorage.getItem(OFF_KEY) === "1"; } catch {}
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) off = true;
    setOn(!off);
    const h = () => { try { setOn(localStorage.getItem(OFF_KEY) !== "1"); } catch {} };
    window.addEventListener("pulse-festive", h);
    return () => window.removeEventListener("pulse-festive", h);
  }, []);
  useEffect(() => {
    if (!on) return;
    const c = ref.current!; const ctx = c.getContext("2d")!;
    let w = 0, h = 0, raf = 0;
    const size = () => { w = c.width = innerWidth * devicePixelRatio; h = c.height = innerHeight * devicePixelRatio; };
    size(); addEventListener("resize", size);
    const n = Math.round(Math.min(kind === "snow" ? 34 : 60, innerWidth / (kind === "snow" ? 38 : 20)) * density);
    const P = Array.from({ length: n }, () => { const q = Math.random(); const shape = kind !== "snow" ? "x" : q < 0.45 ? "bubble" : q < 0.85 ? "flake" : "snowman"; return { shape, x: Math.random() * w, y: Math.random() * h, r: (shape === "bubble" ? 1.5 + Math.random() * 3 : shape === "flake" ? 5 + Math.random() * 5 : shape === "snowman" ? 9 + Math.random() * 5 : 3 + Math.random() * 4) * devicePixelRatio, vy: (0.4 + Math.random() * 0.9) * devicePixelRatio, vx: (Math.random() - 0.5) * 0.4 * devicePixelRatio, a: Math.random() * 6.28, va: (Math.random() - 0.5) * 0.05, col: colors[Math.floor(Math.random() * colors.length)] }; });
    const star = (x: number, y: number, r: number, a: number) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * 0.45 : r; const t = a + (i * Math.PI) / 5; ctx.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr); } ctx.closePath(); ctx.fill(); };
    const dpr = devicePixelRatio;
    // six-armed snowflake with little branches
    const flake = (x: number, y: number, r: number, a: number) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = 0.85; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1, r / 6); ctx.lineCap = "round";
      ctx.shadowColor = "rgba(71,145,224,.8)"; ctx.shadowBlur = 4 * dpr;
      for (let k = 0; k < 6; k++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r); ctx.moveTo(0, -r * 0.55); ctx.lineTo(-r * 0.28, -r * 0.8); ctx.moveTo(0, -r * 0.55); ctx.lineTo(r * 0.28, -r * 0.8); ctx.stroke(); }
      ctx.restore();
    };
    // little snowman: two snowballs, hat, eyes, carrot nose, red scarf
    const snowman = (x: number, y: number, r: number, tilt: number) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.globalAlpha = 0.95;
      ctx.shadowColor = "rgba(0,0,0,.25)"; ctx.shadowBlur = 3 * dpr;
      ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#c9dcf3"; ctx.lineWidth = Math.max(1, r / 10);
      ctx.beginPath(); ctx.arc(0, r * 0.55, r * 0.75, 0, 6.28); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -r * 0.45, r * 0.5, 0, 6.28); ctx.fill(); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#cc0b31"; ctx.fillRect(-r * 0.5, -r * 0.08, r, r * 0.16); ctx.fillRect(r * 0.15, -r * 0.05, r * 0.16, r * 0.45);
      ctx.fillStyle = "#0f1b33"; ctx.fillRect(-r * 0.42, -r * 0.92, r * 0.84, r * 0.1); ctx.fillRect(-r * 0.27, -r * 1.35, r * 0.54, r * 0.45);
      ctx.beginPath(); ctx.arc(-r * 0.17, -r * 0.52, r * 0.07, 0, 6.28); ctx.arc(r * 0.17, -r * 0.52, r * 0.07, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(0, r * 0.35, r * 0.07, 0, 6.28); ctx.arc(0, r * 0.65, r * 0.07, 0, 6.28); ctx.fill();
      ctx.fillStyle = "#f28c28"; ctx.beginPath(); ctx.moveTo(0, -r * 0.42); ctx.lineTo(r * 0.38, -r * 0.36); ctx.lineTo(0, -r * 0.3); ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      for (const p of P) {
        p.y += p.shape === "snowman" ? p.vy * 0.8 : p.vy; p.x += p.vx + Math.sin(p.a) * 0.3; p.a += p.va;
        if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; }
        if (p.shape === "bubble") { ctx.globalAlpha = 0.75; ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.28); ctx.fill(); ctx.globalAlpha = 0.35; ctx.fillStyle = "#4791e0"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.4, 0, 6.28); ctx.fill(); }
        else if (p.shape === "flake") flake(p.x, p.y, p.r, p.a);
        else if (p.shape === "snowman") snowman(p.x, p.y, p.r, Math.sin(p.a) * 0.25);
        else if (kind === "confetti") { ctx.globalAlpha = 0.85; ctx.fillStyle = p.col; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillRect(-p.r, -p.r / 2.5, p.r * 2, p.r / 1.25); ctx.restore(); }
        else { ctx.globalAlpha = 0.8; ctx.fillStyle = p.col; star(p.x, p.y, p.r, p.a); }
      }
      raf = requestAnimationFrame(tick);
    };
    tick();
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) tick(); };
    document.addEventListener("visibilitychange", vis);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", size); document.removeEventListener("visibilitychange", vis); };
  }, [on, kind, colors, density]);
  if (!on) return null;
  return <canvas ref={ref} aria-hidden className="fixed inset-0 w-full h-full pointer-events-none z-40 no-print" />;
}

export function FestiveBanner({ title, message, colors, lights }: { title: string; message: string; colors: string[]; lights?: boolean }) {
  const [hidden, setHidden] = useState(false);
  const [fx, setFx] = useState(true);
  useEffect(() => {
    try { setHidden(sessionStorage.getItem("pulse-banner") === title); setFx(localStorage.getItem(OFF_KEY) !== "1"); } catch {}
  }, [title]);
  if (hidden) return null;
  const toggle = () => { const next = !fx; setFx(next); try { localStorage.setItem(OFF_KEY, next ? "0" : "1"); } catch {} window.dispatchEvent(new Event("pulse-festive")); };
  return (
    <div className="no-print festive-banner text-white text-sm" style={{ ["--c1" as string]: colors[0], ["--c2" as string]: colors[2] ?? colors[0] }}>
      <div className={`max-w-7xl mx-auto px-4 pb-2 ${lights ? "pt-7" : "pt-2"} flex flex-wrap items-center gap-x-4 gap-y-1`}>
        <Star /><b className="text-base">{title}!</b><span className="opacity-90">{message}</span>
        <span className="ml-auto flex gap-3">
          <button onClick={toggle} className="underline underline-offset-2 opacity-90 hover:opacity-100">{fx ? "Turn off effects" : "Turn on effects"}</button>
          <button onClick={() => { setHidden(true); try { sessionStorage.setItem("pulse-banner", title); } catch {} }} aria-label="Hide greeting" className="opacity-90 hover:opacity-100 text-lg leading-none">×</button>
        </span>
      </div>
    </div>
  );
}
function Star() { return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden className="shrink-0 animate-[twinkle_2.4s_ease-in-out_infinite]"><path fill="#f6c343" d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z" /></svg>; }

// String of twinkling lights along the bottom of the header
export function Garland({ colors }: { colors: string[] }) {
  const n = 20;
  const d = "M0 1 " + Array.from({ length: n }, (_, i) => `Q ${i * 5 + 2.5} 9 ${i * 5 + 5} 1`).join(" ");
  return (
    <div aria-hidden className="garland no-print">
      <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 10"><path d={d} stroke="#0f1b33" strokeOpacity=".45" strokeWidth="1.2" fill="none" vectorEffect="non-scaling-stroke" /></svg>
      {Array.from({ length: n }, (_, i) => <span key={i} className="bulb" style={{ left: `${i * 5 + 2.5}%`, background: colors[i % colors.length], color: colors[i % colors.length], animationDelay: `${(i % 4) * 0.45}s` }} />)}
    </div>
  );
}

// Santa hat that sits on the HeFRA emblem
export function SantaHat() {
  return (
    <svg aria-hidden viewBox="0 0 64 52" className="absolute -left-2 -top-2.5 w-8 sm:w-9 -rotate-[22deg] drop-shadow-sm pointer-events-none">
      <path d="M8 40 C 14 14, 34 2, 54 10 C 46 14, 42 24, 44 38 Z" fill="#cc0b31" />
      <path d="M50 8 C 56 6 60 12 58 16" stroke="#cc0b31" strokeWidth="5" fill="none" strokeLinecap="round" />
      <circle cx="58" cy="18" r="6" fill="#fff" stroke="#e5e7eb" />
      <rect x="2" y="36" width="48" height="12" rx="6" fill="#fff" stroke="#e5e7eb" />
    </svg>
  );
}
