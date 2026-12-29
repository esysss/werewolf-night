import { ctx, limit, loadGame, mutate, newToken, rpc, sha } from "@/lib/db"; import { join } from "@/lib/engine"; import { body, cleanCode, handle, ip, requirePlayer, setSeat } from "@/lib/http"; import { GameError } from "@/lib/types";
type C = { params: Promise<{ code: string }> };
export const GET = (_: Request, { params }: C) => handle(async () => {
  const code = cleanCode((await params).code); await limit("look:" + (await ip()), 300, 600); const { state: g } = await loadGame({ code });
  const seated = await requirePlayer(code).then(() => true, () => false);
  return { name: g.name, players: g.players.length, open: g.phase === "lobby" && !g.locked && g.players.length < g.config.maxPlayers, why: g.phase !== "lobby" ? "started" : g.locked ? "locked" : g.players.length >= g.config.maxPlayers ? "full" : null, seated };
});
export const POST = (r: Request, { params }: C) => handle(async () => {
  const b = await body(r), code = cleanCode((await params).code); await limit("join:" + (await ip()), 120, 600);
  const t = newToken();
  if (typeof b.rejoin === "string") {
    const s = await rpc<any>("ww_session", { p_token_hash: sha("rejoin:" + b.rejoin), p_code: code }); if (!s) throw new GameError("This rejoin link has already been used. Ask the host for a new one.", 401);
    await mutate(s.state.id, (g) => { if (!g.players.some((p) => p.id === s.player)) throw new GameError("You are no longer in this game.", 401); }, () => ({ hash: sha(t), player: s.player, replace: true })); await setSeat(code, t); return { ok: true };
  }
  if (await requirePlayer(code).then(() => true, () => false)) return { ok: true }; // this phone already has a seat
  const { state } = await loadGame({ code }); await mutate(state.id, (g) => join(g, String(b.name ?? ""), ctx()), (p) => ({ hash: sha(t), player: p.id })); await setSeat(code, t); return { ok: true };
});
