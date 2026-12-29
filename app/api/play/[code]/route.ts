import { ctx, limit, mutate, realtime } from "@/lib/db"; import { playerCommand } from "@/lib/engine"; import { body, cleanCode, handle, requirePlayer } from "@/lib/http"; import { GameError, type Game } from "@/lib/types"; import { playerView } from "@/lib/views";
type C = { params: Promise<{ code: string }> };
const pack = (g: Game, pid: string, version: number) => ({ view: playerView(g, pid), version, now: Date.now(), rt: realtime(g.id, pid) });
export const GET = (_: Request, { params }: C) => handle(async () => { const s = await requirePlayer(cleanCode((await params).code)); if (!s.state.players.some((p) => p.id === s.player)) throw new GameError("You are no longer in this game.", 401); return pack(s.state, s.player, s.version); });
export const POST = (r: Request, { params }: C) => handle(async () => {
  const b = await body(r), s = await requirePlayer(cleanCode((await params).code)); await limit("act:" + s.token.slice(0, 32), 90, 60);
  const m = await mutate(s.state.id, (g) => { if (!g.players.some((p) => p.id === s.player)) throw new GameError("You are no longer in this game.", 401); playerCommand(g, s.player, b as any, ctx()); });
  return m.game.players.some((p) => p.id === s.player) ? pack(m.game, s.player, m.version) : { left: true };
});
