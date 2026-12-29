"use client";
import { createClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
export class ApiError extends Error { constructor(m: string, public status: number) { super(m); } }
export async function api<T = any>(url: string, method = "GET", data?: unknown): Promise<T> {
  let r: Response; try { r = await fetch(url, { method, cache: "no-store", headers: method === "GET" ? {} : { "Content-Type": "application/json" }, body: method === "GET" ? undefined : JSON.stringify(data ?? {}) }); } catch { throw new ApiError("No connection. Check your internet and try again.", 0); }
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new ApiError(j.error ?? "Something went wrong. Try again.", r.status); return j;
}
interface Live<V> { view: V; version: number; now: number; rt: { url: string; key: string; topic: string } | null }
/** Keeps one server-built view fresh: instant signals when available, quick polling when not. */
export function useLive<V>(url: string) {
  const [data, set] = useState<Live<V> | null>(null), [gone, setGone] = useState<ApiError | null>(null), [online, setOnline] = useState(true), [error, setError] = useState<string | null>(null), [busy, setBusy] = useState(false);
  const live = useRef(false), ver = useRef(0), off = useRef(0), again = useRef(false), loading = useRef(false), need = useRef(0);
  const take = useCallback((d: Live<V>) => { if (d.version < ver.current) return; ver.current = d.version; off.current = d.now - Date.now(); set(d); setGone(null); }, []);
  const load = useCallback(async () => {
    if (loading.current) { again.current = true; return; } loading.current = true;
    try { do { again.current = false; take(await api<Live<V>>(url)); setOnline(true); } while (again.current); }
    catch (e) { const x = e as ApiError; if (x.status === 401 || x.status === 404) { setGone(x); set(null); ver.current = 0; } else setOnline(false); }
    finally { loading.current = false; }
  }, [url, take]);
  useEffect(() => {
    let stop = false, t: ReturnType<typeof setTimeout>, last = 0; const loop = async () => { if (Date.now() - last >= (live.current ? 12000 : 1500)) { last = Date.now(); await load(); } if (!stop) t = setTimeout(loop, 500); }; loop();
    const wake = () => { if (document.visibilityState === "visible") load(); }; document.addEventListener("visibilitychange", wake); window.addEventListener("online", wake); window.addEventListener("pageshow", wake);
    return () => { stop = true; clearTimeout(t); document.removeEventListener("visibilitychange", wake); window.removeEventListener("online", wake); window.removeEventListener("pageshow", wake); };
  }, [load]);
  const k = data?.rt?.url, key = data?.rt?.key, topic = data?.rt?.topic;
  useEffect(() => {
    if (!k || !key || !topic) return; const s = createClient(k, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const ch = s.channel(topic).on("broadcast", { event: "ping" }, (m) => { need.current = Number(m.payload?.v) || 0; if (need.current > ver.current) load(); }).subscribe((st) => { live.current = st === "SUBSCRIBED"; if (live.current) load(); });
    return () => { live.current = false; s.removeChannel(ch); s.realtime.disconnect(); };
  }, [k, key, topic, load]);
  useEffect(() => { let l: any; const get = async () => { try { if (document.visibilityState === "visible") l = await (navigator as any).wakeLock?.request("screen"); } catch {} }; get(); document.addEventListener("visibilitychange", get); return () => { document.removeEventListener("visibilitychange", get); l?.release?.().catch(() => {}); }; }, []);
  const send = useCallback(async (cmd: object): Promise<any> => { setBusy(true); setError(null); try { const d = await api(url, "POST", cmd); if (d.view) take(d); return d; } catch (e) { setError((e as Error).message); load(); return null; } finally { setBusy(false); } }, [url, take, load]);
  return { data, view: data?.view ?? null, off: off.current, gone, online, error, setError, busy, send, reload: load };
}
