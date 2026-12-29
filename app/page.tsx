"use client";
import Link from "next/link"; import { useRouter } from "next/navigation"; import { useState } from "react"; import { Scene } from "@/components/ui";
export default function Home() {
  const [c, set] = useState(""), r = useRouter();
  return <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-end px-5 pb-10 pt-[34vh] sm:justify-center sm:pt-10"><Scene art="forest-night" />
    <h1 className="rise text-6xl">Werewolf Night</h1><p className="mt-3 text-xl">Gather your friends. Someone in the room is not who they claim to be.</p>
    <form className="mt-8 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (c.length === 6) r.push("/join/" + c); }}><input className="field flex-1 text-center text-xl font-bold uppercase tracking-[.25em] placeholder:text-base placeholder:font-normal placeholder:normal-case placeholder:tracking-normal" aria-label="Game code" placeholder="Enter game code" autoComplete="off" autoCapitalize="characters" value={c} onChange={(e) => set(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))} /><button className="btn btn-main" disabled={c.length !== 6}>Join</button></form>
    <p className="mt-2 text-mist">Or scan the QR code your host is showing.</p>
    <div className="mt-8 flex gap-3"><Link href="/host" className="btn flex-1">Host a game</Link><Link href="/roles" className="btn flex-1">How to play</Link></div></main>;
}
