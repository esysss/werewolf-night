import "server-only";
import { timingSafeEqual } from "crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { hmac, rpc, sha } from "./db";
import { GameError, type Game } from "./types";

const PROD = process.env.NODE_ENV === "production" && process.env.LOCAL_DB !== "1";
const opts = (days: number) => ({ httpOnly: true, secure: PROD, sameSite: "lax" as const, path: "/", maxAge: days * 86400 });
const same = (a: string, b: string) => { const x = Buffer.from(sha(a)), y = Buffer.from(sha(b)); return timingSafeEqual(x, y); };
export const HOST = PROD ? "__Host-ww_host" : "ww_host";
const seat = (code: string) => (PROD ? "__Host-" : "") + "ww_seat_" + code;

export function passwordOk(p: unknown) { const w = process.env.HOST_PASSWORD; if (!w || w.length < 12) throw new Error("HOST_PASSWORD is missing or too short"); return typeof p === "string" && same(p, w); }
// Changing HOST_PASSWORD signs every host out, because it is part of the signature.
const sign = (exp: string) => hmac(`host:${exp}:${sha(process.env.HOST_PASSWORD ?? "")}`);
export async function signInHost() { const exp = String(Date.now() + 30 * 86400e3); (await cookies()).set(HOST, `${exp}.${sign(exp)}`, opts(30)); }
export async function signOutHost() { (await cookies()).set(HOST, "", { ...opts(0), maxAge: 0 }); }
export async function isHost() { const [exp, sig] = ((await cookies()).get(HOST)?.value ?? "").split("."); return !!exp && !!sig && +exp > Date.now() && same(sig, sign(exp)); }
export async function requireHost() { if (!(await isHost())) throw new GameError("Sign in as host first.", 401); }
export async function setSeat(code: string, token: string) { (await cookies()).set(seat(code), token, opts(14)); }
export async function requirePlayer(code: string): Promise<{ player: string; version: number; state: Game; token: string }> {
  const t = (await cookies()).get(seat(code))?.value; const r = t ? await rpc<any>("ww_session", { p_token_hash: sha(t), p_code: code }) : null;
  if (!r) throw new GameError("You have not joined this game.", 401); return { ...r, token: sha(t!) };
}
export async function ip() { const h = await headers(); return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "local"; }
export const cleanCode = (c: string) => { const x = c.toUpperCase(); if (!/^[A-Z0-9]{6}$/.test(x)) throw new GameError("Game not found. Check the code.", 404); return x; };
export async function body(req: Request): Promise<Record<string, any>> {
  const o = req.headers.get("origin"), h = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!o || new URL(o).host !== h) throw new GameError("Request blocked.", 403);
  if (!req.headers.get("content-type")?.startsWith("application/json")) throw new GameError("Bad request.");
  const t = await req.text(); if (t.length > 20000) throw new GameError("Request too large.", 413);
  try { const j = t ? JSON.parse(t) : {}; if (j && typeof j === "object" && !Array.isArray(j)) return j; } catch {} throw new GameError("Bad request.");
}
export async function handle(fn: () => Promise<unknown>) {
  try { return NextResponse.json(await fn(), { headers: { "Cache-Control": "no-store, private" } }); }
  catch (e) { if (e instanceof GameError) return NextResponse.json({ error: e.message }, { status: e.status, headers: { "Cache-Control": "no-store" } }); console.error(e); return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500, headers: { "Cache-Control": "no-store" } }); }
}
