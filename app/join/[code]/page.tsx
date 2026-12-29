"use client";
import Link from "next/link"; import { useParams, useRouter } from "next/navigation"; import { useEffect, useRef, useState } from "react"; import { api } from "@/lib/client"; import { Err, Scene } from "@/components/ui";
const WHY: Record<string, string> = { started: "This game has already started. If you were playing, ask the host for your rejoin code.", locked: "The host has locked this lobby. Ask them to open it.", full: "This game is full." };
export default function Join() {
  const code = String(useParams().code).toUpperCase(), r = useRouter(), [g, set] = useState<any>(null), [name, setName] = useState(""), [err, setErr] = useState<string | null>(null), [busy, setBusy] = useState(false), ran = useRef(false);
  useEffect(() => { if (ran.current) return; ran.current = true; (async () => {
    const t = new URLSearchParams(location.hash.slice(1)).get("rejoin");
    if (t) { history.replaceState(null, "", location.pathname); try { await api(`/api/join/${code}`, "POST", { rejoin: t }); r.replace("/play/" + code); return; } catch (e) { setErr((e as Error).message); } }
    try { const x = await api(`/api/join/${code}`); if (x.seated) r.replace("/play/" + code); else set(x); } catch (e) { setErr((e as Error).message); set({ missing: true }); }
  })(); }, [code, r]);
  const go = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(null); try { await api(`/api/join/${code}`, "POST", { name }); r.replace("/play/" + code); } catch (x) { setErr((x as Error).message); setBusy(false); } };
  return <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-end px-5 pb-12 pt-[34vh] sm:justify-center sm:pt-10"><Scene />
    {!g ? <><p className="text-lg text-mist">Finding your game…</p><Err m={err} /></> : g.missing ? <div className="space-y-4"><h1 className="text-4xl">Game not found</h1><Err m={err} /><Link className="btn" href="/">Enter a code</Link></div> : <div className="rise space-y-5"><div><p className="text-mist">You are joining</p><h1 className="break-words text-5xl">{g.name}</h1><p className="mt-2 text-mist">{g.players} {g.players === 1 ? "player" : "players"} so far</p></div>
      {g.open ? <form onSubmit={go} className="space-y-3"><label className="block font-bold" htmlFor="n">Your name</label><input id="n" className="field text-lg" maxLength={20} autoComplete="given-name" autoFocus placeholder="What your friends call you" value={name} onChange={(e) => setName(e.target.value)} /><Err m={err} /><button className="btn btn-main w-full" disabled={!name.trim() || busy}>{busy ? "Joining…" : "Join the game"}</button></form> : <><Err m={err} /><p className="panel text-lg">{WHY[g.why]}</p></>}</div>}</main>;
}
