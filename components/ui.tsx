"use client";
import { useEffect, useRef, useState } from "react";
import icons from "@/lib/icons.json";
import type { Team } from "@/lib/roles";
export function Icon({ n, className = "size-6" }: { n: string; className?: string }) { return <svg viewBox="0 0 512 512" aria-hidden className={`shrink-0 ${className}`} dangerouslySetInnerHTML={{ __html: (icons as Record<string, string>)[n] ?? "" }} />; }
export const TEAM: Record<Team, { name: string; art: string; text: string; ring: string }> = {
  village: { name: "Village", art: "f-village", text: "text-fern", ring: "border-moss" }, wolf: { name: "Werewolves", art: "f-wolf", text: "text-ember", ring: "border-blood" },
  vampire: { name: "Vampires", art: "f-vampire", text: "text-[#d79ab4]", ring: "border-[#6f3049]" }, solo: { name: "Independent", art: "f-solo", text: "text-candle", ring: "border-[#7a602c]" },
};
export function Scene({ art = "forest-night", dim = false }: { art?: string; dim?: boolean }) { return <><div className="scene" style={{ backgroundImage: `url(/art/${art}.webp)`, opacity: dim ? 0.45 : 1 }} /><div className="fog" /></>; }
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  const r = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = r.current!; if (!d.open) d.showModal(); document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; }; }, []);
  return <dialog ref={r} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === r.current && onClose()} aria-label={title}
    className={`m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] ${wide ? "max-w-2xl" : "max-w-md"} overflow-y-auto rounded-lg border border-line bg-panel p-0 text-moon backdrop:bg-black/80`}>
    <div className="p-5"><div className="mb-3 flex items-start justify-between gap-3"><h2 className="text-2xl">{title}</h2><button className="btn btn-quiet btn-sm -mr-2 -mt-1" onClick={onClose}>Close</button></div>{children}</div></dialog>;
}
export function Confirm({ title, children, label, kind = "btn-main", onYes, onNo }: { title: string; children?: React.ReactNode; label: string; kind?: string; onYes: () => Promise<unknown> | void; onNo: () => void }) {
  const [busy, set] = useState(false);
  return <Modal title={title} onClose={onNo}><div className="text-mist">{children}</div><div className="mt-5 grid grid-cols-2 gap-3"><button className="btn" onClick={onNo}>Cancel</button><button className={`btn ${kind}`} disabled={busy} onClick={async () => { set(true); try { await onYes(); } finally { set(false); } }}>{label}</button></div></Modal>;
}
export function Toggle({ on, set, label, hint }: { on: boolean; set: (v: boolean) => void; label: string; hint?: string }) {
  return <button type="button" role="switch" aria-checked={on} onClick={() => set(!on)} className="flex w-full items-start justify-between gap-4 py-2.5 text-left"><span><span className="block font-medium">{label}</span>{hint && <span className="block text-[15px] leading-snug text-mist">{hint}</span>}</span>
    <span className={`mt-0.5 h-7 w-12 shrink-0 rounded-full border p-0.5 transition ${on ? "border-fern bg-moss" : "border-[#56635b] bg-ink"}`}><span className={`block size-[22px] rounded-full bg-moon transition ${on ? "translate-x-5" : ""}`} /></span></button>;
}
export function Copy({ text, label }: { text: string; label: string }) {
  const [ok, set] = useState(false);
  return <button className="btn btn-sm" onClick={async () => { try { await navigator.clipboard.writeText(text); } catch { const t = document.createElement("textarea"); t.value = text; document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); } set(true); setTimeout(() => set(false), 1600); }}>{ok ? "Copied" : label}</button>;
}
export function Clock({ t, off }: { t: { endsAt: number | null; remaining: number } | null; off: number }) {
  const [, tick] = useState(0); useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 250); return () => clearInterval(i); }, []);
  if (!t) return null; const ms = Math.max(0, t.endsAt ? t.endsAt - (Date.now() + off) : t.remaining), s = Math.ceil(ms / 1000);
  return <span className={`tabular-nums ${s <= 10 && t.endsAt ? "text-ember" : ""}`}>{Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}{t.endsAt ? "" : " paused"}</span>;
}
export const Err = ({ m }: { m: string | null }) => m ? <p role="alert" className="rounded-md border border-[#a83a34] bg-[#2a1212] px-3 py-2 text-[#ffd9d0]">{m}</p> : null;
