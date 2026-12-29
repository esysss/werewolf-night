import { limit, newCode, newId, rpc } from "@/lib/db"; import { cleanConfig, newGame } from "@/lib/engine"; import { body, handle, requireHost } from "@/lib/http"; import { GameError } from "@/lib/types";
export const GET = () => handle(async () => { await requireHost(); return rpc("ww_list", {}); });
export const POST = (r: Request) => handle(async () => {
  await requireHost(); const b = await body(r); await limit("create", 40, 3600); const c = cleanConfig(b.config);
  for (let i = 0; i < 5; i++) { const g = newGame(newId(), newCode(), String(b.name ?? ""), c, Date.now()); if (await rpc<boolean>("ww_create", { p_id: g.id, p_code: g.code, p_name: g.name, p_state: g })) return { id: g.id, code: g.code }; }
  throw new GameError("Could not create the game. Try again.", 503);
});
