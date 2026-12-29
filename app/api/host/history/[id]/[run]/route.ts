import { rpc } from "@/lib/db"; import { body, handle, requireHost } from "@/lib/http"; import { GameError } from "@/lib/types";
type C = { params: Promise<{ id: string; run: string }> };
const args = async (p: C["params"]) => { const { id, run } = await p; if (!/^[0-9a-f-]{36}$/.test(id) || !/^\d{1,6}$/.test(run)) throw new GameError("Not found.", 404); return { p_id: id, p_run: +run }; };
export const GET = (_: Request, { params }: C) => handle(async () => { await requireHost(); const r = await rpc("ww_history", await args(params)); if (!r) throw new GameError("Not found.", 404); return r; });
export const DELETE = (r: Request, { params }: C) => handle(async () => { await requireHost(); await body(r); await rpc("ww_delete", await args(params)); return { ok: true }; });
