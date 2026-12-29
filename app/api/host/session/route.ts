import { limit } from "@/lib/db"; import { body, handle, ip, isHost, passwordOk, signInHost, signOutHost } from "@/lib/http"; import { GameError } from "@/lib/types";
export const GET = () => handle(async () => ({ host: await isHost() }));
export const POST = (r: Request) => handle(async () => { const b = await body(r); await limit("login:" + (await ip()), 30, 600); if (!passwordOk(b.password)) throw new GameError("That password is not right.", 401); await signInHost(); return { ok: true }; });
export const DELETE = (r: Request) => handle(async () => { await body(r); await signOutHost(); return { ok: true }; });
