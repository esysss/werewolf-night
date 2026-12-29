import "server-only";
import { createHash, createHmac, randomBytes, randomInt, randomUUID } from "crypto";
import { GameError, type Ctx, type Game } from "./types";
import { hostView, playerView } from "./views";

const secret = () => { const s = process.env.APP_SECRET; if (!s || s.length < 32) throw new Error("APP_SECRET is missing or too short"); return s; };
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const hmac = (s: string) => createHmac("sha256", secret()).update(s).digest("hex");
export const newToken = () => randomBytes(32).toString("base64url");
export const ctx = (): Ctx => ({ now: Date.now(), rand: (n) => randomInt(n), uid: () => randomBytes(8).toString("hex") });

async function local() {
  const g = globalThis as any;
  return (g.__ww ??= (async () => {
    const { PGlite } = await import("@electric-sql/pglite"); const fs = await import("fs");
    const db = new PGlite(); await db.exec("create role anon; create role authenticated; create schema realtime; create function realtime.send(a jsonb,b text,c text,d boolean) returns void language sql as 'select';");
    for (const f of fs.readdirSync("supabase/migrations").sort()) await db.exec(fs.readFileSync("supabase/migrations/" + f, "utf8"));
    await db.query("insert into ww.settings (secret_hash) values ($1)", [sha(secret())]); return db;
  })());
}
export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY;
  if (url && key) {
    const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: "POST", cache: "no-store", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ p_secret: secret(), ...args }) });
    if (!r.ok) { console.error("db", fn, r.status, (await r.text()).slice(0, 300)); throw new GameError("The game server is unavailable. Try again in a moment.", 503); }
    const t = await r.text(); return (t ? JSON.parse(t) : null) as T;
  }
  if (process.env.NODE_ENV === "production" && process.env.LOCAL_DB !== "1") throw new Error("SUPABASE_URL and SUPABASE_ANON_KEY are required");
  const db = await local(), a = { p_secret: secret(), ...args }, ks = Object.keys(a);
  const vals = Object.values(a).map((v) => (v && typeof v === "object" && !Array.isArray(v) ? JSON.stringify(v) : v));
  const r = await db.query(`select public.${fn}(${ks.map((k, i) => `${k} => $${i + 1}`).join(",")}) as v`, vals); return (r.rows[0] as any).v as T;
}
export const topic = (gameId: string, who: string) => "ww-" + hmac(`topic:${gameId}:${who}`).slice(0, 40);
export const realtime = (gameId: string, who: string) => process.env.SUPABASE_URL ? { url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY!, topic: topic(gameId, who) } : null;
export interface Row { version: number; state: Game; seen: Record<string, number> }
export async function loadGame(by: { id?: string; code?: string }): Promise<Row> {
  if (by.id && !/^[0-9a-f-]{36}$/.test(by.id)) throw new GameError("Game not found.", 404);
  const r = await rpc<Row | null>("ww_get", by.id ? { p_id: by.id } : { p_code: by.code }); if (!r) throw new GameError("Game not found. Check the code.", 404); return r;
}
const historyOf = (g: Game) => ({ run: g.run, name: g.name, winner: g.win?.label ?? null, players: g.players.length, startedAt: g.startedAt, endedAt: g.endedAt, record: { ...hostView(g), log: g.log } });
/** Load, change, save. Retries if someone else saved first. Signals only the phones whose own view changed. */
export async function mutate<T>(id: string, fn: (g: Game) => T, session?: (r: T) => { hash: string; player: string; replace?: boolean } | null): Promise<{ result: T; game: Game; version: number }> {
  for (let i = 0; i < 40; i++) {
    const { state, version } = await loadGame({ id }); const g = structuredClone(state); const result = fn(g); const s = session?.(result);
    const before = new Map(state.players.map((p) => [p.id, JSON.stringify(playerView(state, p.id))]));
    const topics = [topic(id, "host"), ...g.players.filter((p) => before.get(p.id) !== JSON.stringify(playerView(g, p.id))).map((p) => topic(id, p.id)), ...state.players.filter((p) => !g.players.some((q) => q.id === p.id)).map((p) => topic(id, p.id))];
    const ok = await rpc<boolean>("ww_commit", { p_id: id, p_version: version, p_state: g, p_topics: topics, ...(s ? { p_session_hash: s.hash, p_session_player: s.player, p_replace_sessions: !!s.replace } : {}), ...(g.phase === "over" ? { p_history: historyOf(g) } : {}) });
    if (ok) return { result, game: g, version: version + 1 };
    await new Promise((r) => setTimeout(r, 10 + randomInt(40 + i * 10)));
  }
  throw new GameError("The game is busy. Try again.", 503);
}
const ALPHA = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const newCode = () => Array.from({ length: 6 }, () => ALPHA[randomInt(ALPHA.length)]).join("");
export const newId = () => randomUUID();
export async function limit(key: string, n: number, seconds: number) { if (!(await rpc<boolean>("ww_rate", { p_key: key, p_limit: n, p_seconds: seconds }))) throw new GameError("Too many attempts. Wait a little and try again.", 429); }
