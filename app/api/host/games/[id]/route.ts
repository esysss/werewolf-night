import { ctx, loadGame, mutate, newToken, realtime, rpc, sha } from "@/lib/db"; import { hostCommand } from "@/lib/engine"; import { body, handle, requireHost } from "@/lib/http"; import { GameError, type Game } from "@/lib/types"; import { hostView } from "@/lib/views";
type C = { params: Promise<{ id: string }> };
const pack = (g: Game, version: number, seen: Record<string, number>) => ({ view: { ...hostView(g), online: Object.fromEntries(g.players.map((p) => [p.id, (seen[p.id] ?? 999) < 35])) }, version, now: Date.now(), rt: realtime(g.id, "host") });
export const GET = (_: Request, { params }: C) => handle(async () => { await requireHost(); const r = await loadGame({ id: (await params).id }); return pack(r.state, r.version, r.seen); });
export const POST = (r: Request, { params }: C) => handle(async () => {
  await requireHost(); const { id } = await params, b = await body(r);
  if (b.type === "rejoinLink") { // a fresh one-time seat key; the old phone is signed out when it is used
    const t = newToken(); const { game } = await mutate(id, (g) => { if (!g.players.some((p) => p.id === b.pid)) throw new GameError("No such player."); return 0; }, () => ({ hash: sha("rejoin:" + t), player: String(b.pid) }));
    return { path: `/join/${game.code}#rejoin=${t}` };
  }
  const m = await mutate(id, (g) => hostCommand(g, b as any, ctx())); const s = await loadGame({ id }); return s.version >= m.version ? pack(s.state, s.version, s.seen) : pack(m.game, m.version, {});
});
export const DELETE = (r: Request, { params }: C) => handle(async () => { await requireHost(); await body(r); const { id } = await params; await loadGame({ id }); await rpc("ww_delete", { p_id: id }); return { ok: true }; });
