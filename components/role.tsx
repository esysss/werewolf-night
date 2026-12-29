"use client";
import { useMemo, useState } from "react";
import { DISPLAY_CATEGORIES, ROLE_LIST, type Role } from "@/lib/roles";
import { Icon, Modal, TEAM } from "./ui";
export function RoleGuide({ r, you }: { r: Role; you?: boolean }) {
  const t = TEAM[r.team], List = ({ h, a, n }: { h: string; a: string[]; n?: boolean }) => a.length ? <section><h3 className="mb-1 text-xl">{h}</h3>{n ? <ol className="list-decimal space-y-1 pl-5">{a.map((x) => <li key={x}>{x}</li>)}</ol> : <ul className="list-disc space-y-1 pl-5 marker:text-mist">{a.map((x) => <li key={x}>{x}</li>)}</ul>}</section> : null;
  return <div className="space-y-4">
    <div className="flex items-center gap-4"><Icon n={r.icon} className={`size-14 ${t.text}`} /><div><p className="font-fell text-2xl leading-tight">{r.name}</p><p className={`font-bold ${t.text}`}>{t.name}</p></div></div>
    <p className="text-lg">{r.short}</p>
    <section><h3 className="mb-1 text-xl">{you ? "How you win" : "How they win"}</h3><p>{r.objective}</p></section>
    <List h="Abilities" a={r.abilities} /><List h="How to play" a={r.how} n />
    <section><h3 className="mb-1 text-xl">When to act</h3><p>{r.when}</p></section>
    <dl className="grid gap-x-5 gap-y-2 border-y border-line py-3 sm:grid-cols-3">{[["By day", r.day], ["Voting", r.voting], ["If you die", r.death]].map(([a, b]) => <div key={a}><dt className="font-bold">{a}</dt><dd className="text-mist">{b}</dd></div>)}</dl>
    <List h="Restrictions" a={r.restrictions} /><List h="Special rules" a={r.special} />
  </div>;
}
export function Encyclopedia() {
  const [q, setQ] = useState(""), [open, set] = useState<Role | null>(null);
  const rs = useMemo(() => ROLE_LIST.filter((r) => !r.id.startsWith("custom") && (r.name + r.short).toLowerCase().includes(q.toLowerCase())), [q]);
  return <><input className="field" placeholder="Search roles" aria-label="Search roles" value={q} onChange={(e) => setQ(e.target.value)} />
    {DISPLAY_CATEGORIES.map((c) => { const l = rs.filter((r) => r.category === c); return l.length ? <section key={c} className="mt-6"><h2 className="mb-1 text-2xl">{c}</h2><ul className="divide-y divide-line border-y border-line">{l.map((r) => <li key={r.id}><button className="flex w-full items-center gap-3 py-3 text-left hover:bg-raised/60" onClick={() => set(r)}><Icon n={r.icon} className={`size-9 ${TEAM[r.team].text}`} /><span><span className="block font-bold">{r.name}</span><span className="block text-mist">{r.short}</span></span></button></li>)}</ul></section> : null; })}
    {!rs.length && <p className="mt-6 text-mist">No role matches that search.</p>}
    {open && <Modal title="Role guide" wide onClose={() => set(null)}><RoleGuide r={open} /></Modal>}</>;
}
