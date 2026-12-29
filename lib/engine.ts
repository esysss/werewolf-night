import { getRole, ROLE_LIST, ROLES, TEAM_NAME, type Role, type Team } from "./roles";
import { GameError, type Config, type Ctx, type Effects, type Game, type Phase, type Player, type Step, type Win } from "./types";

export const MIN_PLAYERS = 5, MAX_PLAYERS = 30;
export const DEFAULT_CONFIG: Config = {
  maxPlayers: 30, roles: { werewolf: 1, seer: 1, villager: 3 }, custom: [], digitalVoting: true, selfVote: false, abstain: true, tie: "host", showBallots: false,
  revealOnDeath: false, revealAtEnd: true, showRoleList: false, firstNightKill: false, instantResults: true, wolvesKnow: true, masonsKnow: true, spectate: true,
  autoAdvance: false, timers: { night: 0, discussion: 300, voting: 90 }, wolvesWin: "parity", soloWins: true, loversWin: true,
};
const fail = (m: string): never => { throw new GameError(m); };
const freshEffects = (): Effects => ({ doubleKill: false, noFeed: false, silenced: [], banished: [], silencedEver: [], delayed: [], extraVote: false, votesToday: 0, votedOutToday: false, lovers: [], companion: {}, hood: {}, dopp: {}, model: {}, cult: [], blessed: {}, blessedLast: {}, used: {}, lastProtect: {}, nostra: {}, vampVictims: [], amulet: null, amuletHeld: [] });

export function cleanConfig(input: unknown, base: Config = DEFAULT_CONFIG): Config {
  const i = (input && typeof input === "object" ? input : {}) as Record<string, any>;
  const c: Config = structuredClone(base);
  for (const k of ["digitalVoting", "selfVote", "abstain", "showBallots", "revealOnDeath", "revealAtEnd", "showRoleList", "firstNightKill", "instantResults", "wolvesKnow", "masonsKnow", "spectate", "autoAdvance", "soloWins", "loversWin"] as const) if (typeof i[k] === "boolean") c[k] = i[k];
  if (["none", "host", "revote"].includes(i.tie)) c.tie = i.tie;
  if (["parity", "last"].includes(i.wolvesWin)) c.wolvesWin = i.wolvesWin;
  const int = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d);
  c.maxPlayers = int(i.maxPlayers, MIN_PLAYERS, MAX_PLAYERS, c.maxPlayers);
  if (i.timers && typeof i.timers === "object") for (const k of ["night", "discussion", "voting"] as const) c.timers[k] = int(i.timers[k], 0, 3600, c.timers[k]);
  if (Array.isArray(i.custom)) c.custom = i.custom.slice(0, 3).map((x: any) => ({ name: String(x?.name ?? "").trim().slice(0, 30), team: ["village", "wolf", "vampire", "solo"].includes(x?.team) ? x.team : "village", text: String(x?.text ?? "").trim().slice(0, 600) }));
  if (i.roles && typeof i.roles === "object") {
    c.roles = {};
    for (const r of ROLE_LIST) { const n = int(Object.hasOwn(i.roles, r.id) ? i.roles[r.id] : 0, 0, r.id === "villager" ? 30 : r.max, 0); if (n) c.roles[r.id] = n; }
  }
  return c;
}
export function newGame(id: string, code: string, name: string, config: Config, now: number): Game {
  return { id, code, name: name.trim().slice(0, 40) || "Werewolf Night", run: 1, phase: "lobby", round: 0, locked: false, config, players: [], createdAt: now, startedAt: null, endedAt: null, steps: [], effects: freshEffects(), elims: [], vote: null, votes: [], reactions: [], tasks: [], news: [], log: [], timer: null, suggested: null, win: null, dismissedWin: null };
}
export const P = (g: Game, pid: string): Player => g.players.find((p) => p.id === pid) ?? fail("That player is not in this game.");
const nm = (g: Game, pid: string) => P(g, pid).name;
export const roleOf = (g: Game, p: Player): Role => getRole(p.role ?? "villager", g.config.custom);
/** The Drunk already counts as their true role for investigations and for winning. */
export const trueRole = (g: Game, p: Player): Role => getRole(p.hidden ?? p.role ?? "villager", g.config.custom);
export const living = (g: Game) => g.players.filter((p) => p.alive);
const isWolf = (g: Game, p: Player) => !!trueRole(g, p).wolf;
const isVamp = (g: Game, p: Player) => trueRole(g, p).id === "vampire";
export const packMembers = (g: Game) => living(g).filter((p) => roleOf(g, p).pack);
export const looksWolf = (g: Game, p: Player) => { const r = trueRole(g, p); return r.id === "wolf_man" ? false : r.id === "lycan" || !!r.wolf || r.id === "vampire"; };
export function neighbors(g: Game, pid: string): string[] {
  const s = g.players.filter((p) => p.alive || p.id === pid); const i = s.findIndex((p) => p.id === pid);
  if (s.length < 2) return [];
  return [...new Set([s[(i - 1 + s.length) % s.length].id, s[(i + 1) % s.length].id])].filter((x) => x !== pid);
}
const log = (g: Game, c: Ctx, text: string) => { g.log.push({ at: c.now, text }); if (g.log.length > 400) g.log.shift(); };
const news = (g: Game, c: Ctx, text: string, kind: Game["news"][number]["kind"] = "info") => { g.news.push({ id: c.uid(), at: c.now, text, kind }); };
const note = (g: Game, pid: string, text: string) => { P(g, pid).notes.push({ round: g.round, text }); };
const list = (a: string[]) => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];

// ---------------------------------------------------------------- lobby
export function join(g: Game, name: string, c: Ctx): Player {
  const n = name.normalize("NFKC").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "").replace(/\s+/g, " ").trim();
  if (n.length < 1 || n.length > 20) fail("Enter a name between 1 and 20 characters.");
  if (g.phase !== "lobby") fail("This game has already started. Ask the host for help rejoining.");
  if (g.locked) fail("The host has locked this lobby.");
  if (g.players.length >= g.config.maxPlayers) fail("This game is full.");
  if (g.players.some((p) => p.name.toLocaleLowerCase() === n.toLocaleLowerCase())) fail("That name is taken. Try another one.");
  const p: Player = { id: c.uid(), name: n, role: null, origRole: null, alive: true, confirmed: false, publicRole: null, notes: [] };
  g.players.push(p); log(g, c, `${n} joined.`); return p;
}
export function startProblems(g: Game): string[] {
  const out: string[] = [], n = g.players.length, total = Object.values(g.config.roles).reduce((a, b) => a + b, 0);
  if (n < MIN_PLAYERS) out.push(`You need at least ${MIN_PLAYERS} players. ${n} joined so far.`);
  if (total !== n) out.push(`You selected ${total} roles for ${n} players. The numbers must match.`);
  if (!Object.keys(g.config.roles).some((id) => ROLES[id].wolf || ROLES[id].threat || id === "vampire")) out.push("Add at least one Werewolf, Vampire or other killer.");
  for (const id of Object.keys(g.config.roles)) if (id.startsWith("custom") && !g.config.custom[+id[6] - 1]?.name) out.push("Give your custom role a name.");
  return out;
}
function start(g: Game, c: Ctx) {
  if (g.phase !== "lobby") fail("The game has already started.");
  const bad = startProblems(g); if (bad.length) fail(bad[0]);
  const deck = Object.entries(g.config.roles).flatMap(([id, n]) => Array<string>(n).fill(id));
  for (let i = deck.length - 1; i > 0; i--) { const j = c.rand(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  g.players.forEach((p, i) => {
    Object.assign(p, { role: deck[i], origRole: deck[i], alive: true, confirmed: false, publicRole: null, hidden: null, mayorRevealed: false, notes: [] });
    if (deck[i] === "drunk") { const pool = ["werewolf", "villager", ...["seer", "bodyguard", "hunter", "witch", "prince", "mayor", "tough_guy", "spellcaster", "aura_seer", "lycan"].filter((r) => !g.config.roles[r])]; p.hidden = pool[c.rand(pool.length)]; }
    if (deck[i] === "amulet") { g.effects.amulet = p.id; g.effects.amuletHeld = [p.id]; }
  });
  g.phase = "reveal"; g.round = 0; g.locked = true; g.startedAt = c.now; g.timer = null;
  log(g, c, "Roles were dealt.");
}

// ---------------------------------------------------------------- night
const PACK_KINDS = ["wolfpack", "vampack"];
function addStep(g: Game, id: string, kind: Step["kind"], actors: string[], min: number, max: number, optional: boolean) {
  g.steps.push({ id, kind, actors, status: "pending", targets: [], choice: null, votes: {}, by: null, result: null, min, max, optional });
}
const huntOff = (g: Game): string | null => {
  const pack = packMembers(g);
  if (!pack.length) return "No wolves are awake.";
  if (g.round === 1 && !g.config.firstNightKill) return "The first night has no kill.";
  if (g.effects.noFeed) return "The wolves are sick after eating the Diseased player.";
  if (pack.length === 1 && roleOf(g, pack[0]).id === "fruit_brute") return "The Fruit Brute is the last wolf and cannot kill.";
  return null;
};
export const huntStatus = huntOff;
function startNight(g: Game, c: Ctx) {
  // Sasquatch turns if the day that just ended had no vote-out
  if (g.round >= 1 && !g.effects.votedOutToday) for (const p of living(g)) if (p.role === "sasquatch") become(g, c, p, "werewolf", "Nobody was voted out today. The beast in you takes over.");
  for (const t of g.tasks) t.done = true;
  g.round++; g.phase = "night"; g.vote = null; g.steps = []; g.effects.silenced = []; g.effects.banished = []; g.effects.extraVote = false; g.effects.votesToday = 0; g.effects.votedOutToday = false;
  if (g.round === 3) for (const p of living(g)) if (p.role === "drunk" && p.hidden) { const h = p.hidden; p.hidden = null; become(g, c, p, h, "Your head clears. You remember who you really are."); }
  const L = living(g), e = g.effects;
  if (!huntOff(g)) addStep(g, "pack:wolf", "wolfpack", packMembers(g).map((p) => p.id), 1, e.doubleKill ? 2 : 1, false);
  const vs = L.filter((p) => p.role === "vampire");
  if (vs.length && (g.round > 1 || g.config.firstNightKill)) addStep(g, "pack:vamp", "vampack", vs.map((p) => p.id), 1, 1, false);
  for (const p of L) {
    const s = roleOf(g, p).night; if (!s || PACK_KINDS.includes(s.kind)) continue;
    const key = `${p.id}:${s.kind}`;
    if (s.when === "first" && e.used[key]) continue;          // inherited first-night powers still trigger once
    if (s.when === "first" && g.round > 1 && p.role === p.origRole) continue;
    if (s.when === "once" && e.used[key]) continue;
    if (s.kind === "priest" && e.blessed[p.id]) continue;
    if (s.kind === "witch" && e.used[p.id + ":save"] && e.used[p.id + ":poison"]) continue;
    if (s.kind === "whitewolf" && g.round % 2 === 1) continue;
    if (s.kind === "amulet") continue;
    if ((s.kind === "bigbad" || s.kind === "bogey" || s.kind === "leprechaun") && huntOff(g)) continue;
    addStep(g, key, s.kind, [p.id], s.min, s.max, !!s.optional);
  }
  if (e.amulet && P(g, e.amulet).alive) addStep(g, `${e.amulet}:amulet`, "amulet", [e.amulet], 0, 1, true);
  if (g.round === 1) firstNightInfo(g);
  for (const p of g.players) {
    const r = roleOf(g, p); if (!r.guided) continue;
    const on = p.role === "bloody_mary" || p.role === "ghost" ? !p.alive : p.role === "martyr" ? false : p.alive;
    if (on) addTask(g, c, `${r.name} (${p.name}): ${r.guided}`);
  }
  setTimer(g, c, "night"); log(g, c, `Night ${g.round} began.`);
}
function addTask(g: Game, c: Ctx, text: string) { g.tasks.push({ id: c.uid(), text, done: false, round: g.round }); }
function firstNightInfo(g: Game) {
  for (const p of g.players) if (p.role === "count") {
    const half = Math.ceil(g.players.length / 2), n = (a: Player[]) => a.filter((x) => isWolf(g, x)).length, a = g.players.slice(0, half), b = g.players.slice(half);
    note(g, p.id, `Half one (${a[0].name} to ${a[a.length - 1].name}) has ${n(a)} Werewolves. Half two (${b[0].name} to ${b[b.length - 1].name}) has ${n(b)}.`);
  }
}
export function wolfTargets(g: Game): string[] { const s = g.steps.find((x) => x.id === "pack:wolf"); return s && s.status === "submitted" ? s.targets : []; }
export function stepWaiting(g: Game, s: Step): boolean {
  if (!["witch", "leprechaun"].includes(s.kind) || s.status !== "pending") return false;
  if (g.steps.some((x) => x.id === "pack:wolf" && x.status === "pending")) return true;
  return s.kind === "witch" && g.steps.some((x) => x.kind === "leprechaun" && x.status === "pending");
}
export function stepOptions(g: Game, s: Step): string[] {
  const me = s.actors[0], L = living(g).map((p) => p.id), e = g.effects, not = (...x: string[]) => L.filter((p) => !x.includes(p));
  switch (s.kind) {
    case "wolfpack": return L.filter((p) => !roleOf(g, P(g, p)).pack && P(g, p).role !== "vampire");
    case "vampack": return L.filter((p) => P(g, p).role !== "vampire");
    case "bigbad": return neighbors(g, me).filter((p) => !roleOf(g, P(g, p)).pack);
    case "tap": return neighbors(g, me);
    case "bodyguard": return not(e.lastProtect[me] ?? "");
    case "priest": return not(me, e.blessedLast[me] ?? "");
    case "silence": return L.filter((p) => !e.silencedEver.includes(p) && (p !== me || P(g, me).role !== "black_wolf"));
    case "pi": case "cupid": return L;
    case "witch": return e.used[me + ":poison"] ? [] : L;
    case "cult": return not(me, ...e.cult);
    case "leprechaun": case "nostra": case "trouble": return [];
    default: return not(me);
  }
}
/** Players beside the first wolf victim that the Leprechaun may choose. */
export function redirectOptions(g: Game): { left: string | null; right: string | null } {
  const t = wolfTargets(g)[0]; if (!t) return { left: null, right: null };
  const s = living(g), i = s.findIndex((p) => p.id === t), ok = (p?: Player) => (p && p.id !== t && !roleOf(g, p).pack ? p.id : null);
  return { left: ok(s[(i - 1 + s.length) % s.length]), right: ok(s[(i + 1) % s.length]) };
}
function redirected(g: Game): { targets: string[]; moved: boolean } {
  let t = [...wolfTargets(g)]; const s = g.steps.find((x) => x.kind === "leprechaun" && x.status === "submitted" && (x.choice === "left" || x.choice === "right"));
  if (s && t.length) { const o = redirectOptions(g)[s.choice as "left" | "right"]; if (o) { t[0] = o; return { targets: [...new Set(t)], moved: true }; } }
  const pack = g.steps.find((x) => x.id === "pack:wolf");
  if (!t.length && pack && pack.status !== "skipped") { const b = g.steps.find((x) => x.kind === "bogey" && x.status === "submitted"); if (b) t = [...b.targets]; }
  return { targets: t, moved: false };
}
export const witchVictims = (g: Game) => redirected(g).targets;
export function packTally(g: Game, s: Step): { settled: boolean; targets: string[]; conflict: boolean } {
  const acts = s.actors.filter((a) => P(g, a).alive), vs = acts.map((a) => s.votes[a]).filter(Boolean);
  if (vs.length < acts.length) return { settled: false, targets: [], conflict: false };
  const m = new Map<string, number>(); vs.flat().forEach((t) => m.set(t, (m.get(t) ?? 0) + 1));
  const r = [...m].sort((a, b) => b[1] - a[1]), want = Math.min(s.max, stepOptions(g, s).length);
  if (r.length > want && r[want - 1][1] === r[want][1]) return { settled: false, targets: [], conflict: true };
  return { settled: true, targets: r.slice(0, want).map((x) => x[0]), conflict: false };
}
function submit(g: Game, c: Ctx, s: Step, targets: string[], choice: string | null, by: "player" | "host", actor?: string) {
  if (g.phase !== "night") fail("Night actions are closed.");
  if (stepWaiting(g, s) && by === "player") fail("Wait for the earlier night actions to finish.");
  const uniq = [...new Set(targets)], opts = by === "host" ? living(g).map((p) => p.id) : stepOptions(g, s);
  if (uniq.some((t) => !opts.includes(t))) fail("You cannot choose that player.");
  if (uniq.length > s.max) fail(`Choose at most ${s.max}.`);
  const need = Math.min(s.min, opts.length); if (uniq.length < need) fail(need === 1 ? "Choose a player." : `Choose ${need} players.`);
  if (PACK_KINDS.includes(s.kind) && by === "player") {
    const dep = g.steps.some((x) => ["witch", "leprechaun"].includes(x.kind) && x.status === "submitted");
    if (s.by === "host" || (dep && s.status === "submitted")) fail("The pack's choice is locked for tonight.");
    s.votes[actor!] = uniq; const t = packTally(g, s);
    s.status = t.settled ? "submitted" : "pending"; s.targets = t.targets; s.by = t.settled ? "player" : null; return;
  }
  if (by === "player" && s.status !== "pending") fail("You already submitted tonight's action.");
  const e = g.effects, me = s.actors[0];
  if (s.kind === "witch") {
    choice = choice === "save" ? "save" : "none";
    if (choice === "save" && (e.used[me + ":save"] || !witchVictims(g).length)) fail("You have no one to save tonight.");
    if (uniq.length && e.used[me + ":poison"]) fail("Your poison is already used.");
  } else if (s.kind === "leprechaun") { const o = redirectOptions(g); if (choice !== "none" && !(choice === "left" && o.left) && !(choice === "right" && o.right)) fail("Choose where the attack goes."); }
  else if (s.kind === "nostra") { if (!["village", "wolf", "vampire", "solo"].includes(choice ?? "")) fail("Choose a team."); }
  else if (s.kind === "trouble") { if (!["yes", "no"].includes(choice ?? "")) fail("Choose yes or no."); }
  else choice = null;
  s.targets = uniq; s.choice = choice; s.status = "submitted"; s.by = by;
  s.result = investigate(g, s);
  if (s.result && g.config.instantResults) note(g, me, s.result);
}
function investigate(g: Game, s: Step): string | null {
  const t = s.targets[0]; if (!t) return null; const p = P(g, t), r = trueRole(g, p);
  switch (s.kind) {
    case "seer": return `${p.name} ${looksWolf(g, p) ? "IS a Werewolf" : "is NOT a Werewolf"}.`;
    case "aura": return `${p.name} ${["villager", "werewolf"].includes(r.id) ? "has an ordinary aura" : "has a SPECIAL role"}.`;
    case "exact": return `${p.name} is the ${r.id === "lycan" ? "Werewolf" : r.id === "wolf_man" ? "Villager" : r.name}.`;
    case "sorcerer": return `${p.name} is ${r.id === "seer" ? "a SEER" : looksWolf(g, p) ? "a WEREWOLF" : "neither a Seer nor a Werewolf"}.`;
    case "pi": { const n = [t, ...neighbors(g, t)]; return `${n.some((x) => looksWolf(g, P(g, x))) ? "At least one" : "None"} of ${list(n.map((x) => nm(g, x)))} ${n.some((x) => looksWolf(g, P(g, x))) ? "is a Werewolf" : "are Werewolves"}.`; }
  }
  return null;
}

export interface Outcome { deaths: { pid: string; cause: string }[]; saved: { pid: string; why: string }[]; turned: { pid: string; to: string }[]; conflicts: string[]; notes: string[]; cascade: string[] }
interface Raw extends Outcome { delayed: string[]; diseased: boolean; unbless: string[]; vamp: string[] }
function compute(g: Game): Raw {
  const e = g.effects, o: Raw = { deaths: [], saved: [], turned: [], conflicts: [], notes: [], cascade: [], delayed: [], diseased: false, unbless: [], vamp: [] };
  const sub = (k: string) => g.steps.filter((s) => s.kind === k && s.status === "submitted");
  const guard = new Set(sub("bodyguard").flatMap((s) => s.targets)), blessed = new Map(Object.entries(e.blessed)); sub("priest").forEach((s) => blessed.set(s.actors[0], s.targets[0]));
  const save = sub("witch").some((s) => s.choice === "save"), dead = new Set<string>(), used = new Set<string>();
  const shield = (pid: string, natural = false): string | null => {
    if (e.amulet === pid) return "the Amulet of Protection";
    if (natural) return null;
    if (guard.has(pid)) return "the Bodyguard";
    for (const [pr, t] of blessed) if (t === pid && !used.has(pr)) { used.add(pr); o.unbless.push(pr); return "the Priest's blessing"; }
    return null;
  };
  const die = (pid: string, cause: string) => { if (!dead.has(pid)) { dead.add(pid); o.deaths.push({ pid, cause }); } };
  const hit = (pid: string, cause: string, wolves = false) => {
    if (dead.has(pid) || !P(g, pid).alive) return;
    const p = P(g, pid), w = shield(pid); if (w) { o.saved.push({ pid, why: w }); return; }
    if (wolves && p.role === "cursed") { o.turned.push({ pid, to: "werewolf" }); return; }
    if (wolves && p.role === "tough_guy") { o.delayed.push(pid); o.notes.push(`${p.name} is the Tough Guy and will die tomorrow night instead.`); return; }
    if (wolves && p.role === "diseased") { o.diseased = true; o.notes.push("The wolves ate the Diseased player and cannot kill next night."); }
    die(pid, cause);
  };
  const off = huntOff(g), pack = g.steps.find((s) => s.id === "pack:wolf"), r = redirected(g);
  if (off && packMembers(g).length) o.notes.push(off);
  if (pack && pack.status === "pending") { const t = packTally(g, pack); if (t.conflict) o.conflicts.push(sub("bogey").length ? "The wolves did not agree, so the Bogeyman's choice is used." : "The wolves are tied. Enter a victim, or skip for no kill."); else o.conflicts.push("Not every wolf has chosen. As it stands, there is no pack kill."); }
  if (r.moved) o.notes.push(`The Leprechaun moved the attack to ${nm(g, r.targets[0])}.`);
  for (const t of r.targets) {
    if (guard.has(t) && save) o.conflicts.push(`${nm(g, t)} was both protected and healed. The potion is still used.`);
    if (save) { o.saved.push({ pid: t, why: "the Witch" }); continue; }
    hit(t, "Werewolves", true);
  }
  for (const s of sub("bigbad")) if (s.targets.length) { if (!r.moved && r.targets.some((t) => neighbors(g, s.actors[0]).includes(t))) s.targets.forEach((t) => hit(t, "Big Bad Wolf", true)); else o.notes.push("The Big Bad Wolf's extra attack fails because the victim is not a neighbour."); }
  for (const s of sub("whitewolf")) s.targets.forEach((t) => hit(t, "White Wolf"));
  for (const s of sub("witch")) s.targets.forEach((t) => hit(t, "Witch"));
  const wolvesLeft = living(g).some((p) => isWolf(g, p));
  for (const s of sub("chupa")) s.targets.forEach((t) => { if (!wolvesLeft || isWolf(g, P(g, t))) hit(t, "Chupacabra"); else o.notes.push(`The Chupacabra found no wolf in ${nm(g, t)}.`); });
  for (const s of sub("vampack")) for (const t of s.targets) { const w = shield(t); if (w) o.saved.push({ pid: t, why: w }); else if (P(g, t).role === "cursed") o.turned.push({ pid: t, to: "vampire" }); else { o.vamp.push(t); o.notes.push(`${nm(g, t)} was bitten and will die after today's vote.`); } }
  const natural = (pid: string, cause: string) => { if (!P(g, pid).alive || dead.has(pid)) return; const w = shield(pid, true); if (w) o.saved.push({ pid, why: w }); else die(pid, cause); };
  for (const d of e.delayed) if (d.round <= g.round) natural(d.pid, "Wounds from the Werewolves");
  const wolves = living(g).filter((p) => isWolf(g, p)).length;
  for (const p of living(g)) { if (p.role === "ghost" && g.round === 1) natural(p.id, "The Ghost's fate"); if (p.role === "old_man" && g.round >= wolves + 1) natural(p.id, "Old age"); }
  o.turned = o.turned.filter((t, i) => !dead.has(t.pid) && o.turned.findIndex((x) => x.pid === t.pid) === i);
  return o;
}
export function previewNight(g: Game): Outcome {
  const o = compute(g), sim = structuredClone(g), c: Ctx = { now: 0, rand: () => 0, uid: () => "x" };
  for (const s of g.steps) if (s.status === "submitted") { if (s.kind === "cupid") sim.effects.lovers = [...s.targets]; if (s.kind === "companion") sim.effects.companion[s.actors[0]] = s.targets[0]; }
  o.deaths.forEach((d) => eliminate(sim, c, d.pid, "kill", d.cause));
  o.cascade = sim.players.filter((p) => !p.alive && P(g, p.id).alive && !o.deaths.some((d) => d.pid === p.id)).map((p) => p.id);
  return { deaths: o.deaths, saved: o.saved, turned: o.turned, conflicts: o.conflicts, notes: o.notes, cascade: o.cascade };
}
function applyFirst(g: Game, c: Ctx, s: Step) {
  const e = g.effects, me = s.actors[0], key = `${me}:${s.kind}`;
  if (s.status !== "submitted") return;
  switch (s.kind) {
    case "cupid": e.used[key] = true; if (s.targets.length === 2) { e.lovers = [...s.targets]; const [a, b] = s.targets; note(g, a, `You are in love with ${nm(g, b)}. If one of you dies, so does the other.`); note(g, b, `You are in love with ${nm(g, a)}. If one of you dies, so does the other.`); } break;
    case "companion": e.used[key] = true; if (s.targets[0]) e.companion[me] = s.targets[0]; break;
    case "hoodlum": e.used[key] = true; e.hood[me] = [...s.targets]; break;
    case "dopp": e.used[key] = true; if (s.targets[0]) e.dopp[me] = s.targets[0]; break;
    case "model": e.used[key] = true; if (s.targets[0]) e.model[me] = s.targets[0]; break;
    case "nostra": e.used[key] = true; e.nostra[me] = s.choice!; break;
    case "pi": if (s.targets.length) e.used[key] = true; break;
    case "trouble": if (s.choice === "yes") { e.used[key] = true; e.extraVote = true; } break;
    case "cult": if (s.targets[0]) e.cult.push(s.targets[0]); break;
    case "bodyguard": e.lastProtect[me] = s.targets[0] ?? ""; break;
    case "priest": if (s.targets[0]) { e.blessed[me] = s.targets[0]; e.blessedLast[me] = s.targets[0]; } break;
    case "witch": if (s.choice === "save") e.used[me + ":save"] = true; if (s.targets.length) e.used[me + ":poison"] = true; break;
    case "silence": s.targets.forEach((t) => { e.silenced.push(t); e.silencedEver.push(t); }); break;
    case "banish": e.banished.push(...s.targets); break;
    case "tap": s.targets.forEach((t) => note(g, t, "Something cold tapped you on the shoulder in the night.")); break;
  }
}
function dawn(g: Game, c: Ctx, override?: string[]) {
  if (g.phase !== "night") fail("It is not night.");
  const o = compute(g), e = g.effects;
  if (!g.config.instantResults) for (const s of g.steps) if (s.result && s.status === "submitted") note(g, s.actors[0], s.result);
  const fed = g.steps.some((s) => s.id === "pack:wolf"); if (fed) e.doubleKill = false;
  e.noFeed = o.diseased; e.delayed = e.delayed.filter((d) => d.round > g.round);
  const acted = new Set(g.steps.flatMap((s) => s.status === "submitted" ? (Object.keys(s.votes).length ? Object.keys(s.votes) : s.actors) : []));
  for (const p of living(g)) if (p.role === "insomniac") { const n = neighbors(g, p.id); note(g, p.id, n.some((x) => acted.has(x)) ? `At least one of your neighbours (${list(n.map((x) => nm(g, x)))}) was active last night.` : `Your neighbours (${list(n.map((x) => nm(g, x)))}) were quiet last night.`); }
  for (const s of g.steps) applyFirst(g, c, s);
  o.unbless.forEach((pr) => { delete e.blessed[pr]; });
  o.delayed.forEach((pid) => e.delayed.push({ pid, round: g.round + 1 }));
  e.vampVictims = o.vamp;
  let deaths = o.deaths;
  if (override) { deaths = override.map((pid) => o.deaths.find((d) => d.pid === pid) ?? { pid, cause: "Moderator" }); log(g, c, "The host changed the night's outcome."); }
  for (const t of o.turned) if (!deaths.some((d) => d.pid === t.pid)) become(g, c, P(g, t.pid), t.to, t.to === "werewolf" ? "The wolves attacked you, but your curse took hold. You are now a Werewolf." : "The Vampires bit you, but your curse took hold. You are now a Vampire.");
  const before = new Set(living(g).map((p) => p.id));
  deaths.forEach((d) => eliminate(g, c, d.pid, "kill", d.cause));
  // Amulet moves at dawn
  const am = g.steps.find((s) => s.kind === "amulet");
  if (am && e.amulet) { const t = am.status === "submitted" ? am.targets[0] : null; if (t && !e.amuletHeld.includes(t) && P(g, t).alive) { e.amulet = t; e.amuletHeld.push(t); note(g, t, "You now hold the Amulet of Protection. You cannot die while you hold it. Pass it on each night."); } else { note(g, e.amulet, "The Amulet of Protection crumbled to dust."); e.amulet = null; } }
  g.phase = "dawn"; g.timer = null;
  const gone = [...before].filter((x) => !P(g, x).alive);
  news(g, c, gone.length ? `${list(gone.map((x) => nm(g, x)))} did not survive the night.` : "Everyone survived the night.", "dawn");
  e.banished = e.banished.filter((x) => P(g, x).alive); e.silenced = e.silenced.filter((x) => P(g, x).alive);
  if (e.banished.length) news(g, c, `${list(e.banished.map((x) => nm(g, x)))} must leave the village today: no talking, no voting, and cannot be voted out.`);
  if (e.silenced.length) news(g, c, `${list(e.silenced.map((x) => nm(g, x)))} may not speak today.`);
  if (e.extraVote) news(g, c, "Trouble is brewing. The village will vote twice today.");
  if (living(g).some((p) => p.role === "martyr")) addTask(g, c, ROLES.martyr.guided!);
  if (g.players.some((p) => p.role === "ghost" && !p.alive)) addTask(g, c, ROLES.ghost.guided!);
  log(g, c, `Day ${g.round} began. Deaths: ${gone.length ? list(gone.map((x) => nm(g, x))) : "none"}.`); checkWin(g);
}

// ---------------------------------------------------------------- deaths and role changes
function become(g: Game, c: Ctx, p: Player, role: string, why: string) {
  p.role = role; p.hidden = null; p.confirmed = false; note(g, p.id, `${why} Your role is now ${getRole(role, g.config.custom).name}.`); log(g, c, `${p.name} became ${getRole(role, g.config.custom).name}.`);
}
export function eliminate(g: Game, c: Ctx, pid: string, method: "kill" | "vote", cause: string) {
  const p = P(g, pid); if (!p.alive) return;
  const r = roleOf(g, p), wasWolf = isWolf(g, p), e = g.effects;
  p.alive = false; if (g.config.revealOnDeath) p.publicRole = p.role;
  g.elims.push({ id: c.uid(), pid, name: p.name, method, cause, round: g.round, at: c.now, roleId: p.role, night: g.phase === "night" });
  if (g.vote) { delete g.vote.ballots[pid]; for (const [k, v] of Object.entries(g.vote.ballots)) if (v === pid) delete g.vote.ballots[k]; }
  if (g.config.revealOnDeath) news(g, c, `${p.name} was the ${r.name}.`, "death");
  log(g, c, `${p.name} (${r.name}) was ${method === "vote" ? "voted out" : "killed"}. Cause: ${cause}.`);
  if (r.id === "hunter") g.reactions.push({ id: c.uid(), pid, done: false, target: null });
  if (r.id === "wolf_cub") e.doubleKill = true;
  if (e.amulet === pid) e.amulet = null;
  for (const q of g.players) {
    if (!q.alive) continue;
    if (r.id === "seer" && q.role === "apprentice_seer") become(g, c, q, "seer", "The Seer is dead. You take their place.");
    if (wasWolf && q.role === "dream_wolf") become(g, c, q, "werewolf", "A wolf has died, and you wake.");
    if (q.role === "wild_child" && e.model[q.id] === pid) become(g, c, q, "werewolf", "Your role model is dead. You turn to the wild.");
    if (q.role === "doppelganger" && e.dopp[q.id] === pid) { const h = p.hidden; become(g, c, q, p.role!, "The player you chose is dead. You take their role."); q.hidden = h ?? null; }
  }
  if (e.lovers.includes(pid)) for (const l of e.lovers) if (l !== pid && P(g, l).alive) eliminate(g, c, l, "kill", "A broken heart");
  for (const [w, t] of Object.entries(e.companion)) if (t === pid && P(g, w).alive) eliminate(g, c, w, "kill", "Lost their companion");
  // a death during the night can remove the last pending wolf vote
  for (const s of g.steps) if (g.phase === "night" && s.actors.includes(pid)) { if (s.actors.length > 1) { delete s.votes[pid]; s.actors = s.actors.filter((a) => a !== pid); if (s.status === "pending") { const t = packTally(g, s); if (t.settled) { s.status = "submitted"; s.targets = t.targets; s.by = "player"; } } } else if (s.status === "pending") s.status = "skipped"; }
}

// ---------------------------------------------------------------- voting
export function canVote(g: Game, p: Player): string | null {
  if (!p.alive) return "Eliminated players cannot vote.";
  if (g.effects.banished.includes(p.id)) return "You are out of the village today and cannot vote.";
  if (p.role === "pacifist") return "As the Pacifist, you cannot vote.";
  return null;
}
export const candidates = (g: Game) => living(g).filter((p) => !g.effects.banished.includes(p.id) && (!g.vote?.candidates || g.vote.candidates.includes(p.id))).map((p) => p.id);
export const voters = (g: Game) => living(g).filter((p) => !canVote(g, p));
function openVote(g: Game, c: Ctx, only: string[] | null) { g.phase = "voting"; g.vote = { ballots: {}, candidates: only }; setTimer(g, c, "voting"); log(g, c, only ? "A revote opened." : "Voting opened."); }
function closeVote(g: Game, c: Ctx) {
  if (g.phase !== "voting" || !g.vote) fail("Voting is not open.");
  const m = new Map<string, number>(); let abstained = 0; const b = g.vote!.ballots;
  for (const [pid, t] of Object.entries(b)) { if (t === "abstain") { abstained++; continue; } const p = P(g, pid); m.set(t, (m.get(t) ?? 0) + (p.role === "mayor" && p.mayorRevealed ? 2 : 1)); }
  const tally = [...m].map(([pid, votes]) => ({ pid, votes })).sort((x, y) => y.votes - x.votes), top = tally.filter((t) => t.votes === tally[0].votes).map((t) => t.pid);
  g.votes.push({ round: g.round, tally, ballots: { ...b }, abstained, top, tie: top.length > 1 }); g.phase = "verdict"; g.timer = null; log(g, c, "Voting closed.");
}
function voteOut(g: Game, c: Ctx, pid: string | null, force: boolean) {
  const e = g.effects;
  if (pid) {
    const p = P(g, pid); if (!p.alive) fail("That player is already eliminated.");
    if (!force && e.amulet === pid) { news(g, c, `The village condemned ${p.name}, but a strange power kept them alive.`, "vote"); e.votedOutToday = true; }
    else if (!force && p.role === "prince") { p.publicRole = "prince"; news(g, c, `${p.name} is the Prince and survives the vote.`, "vote"); }
    else { news(g, c, `${p.name} was voted out by the village.`, "vote"); e.votedOutToday = true; eliminate(g, c, pid, "vote", "Village vote"); }
  } else news(g, c, "The village eliminated no one.", "vote");
  e.votesToday++;
  const bitten = e.vampVictims.filter((x) => P(g, x).alive); e.vampVictims = [];
  for (const b of bitten) { if (e.amulet === b) continue; news(g, c, `${nm(g, b)} collapses. A Vampire's bite has done its work.`, "death"); eliminate(g, c, b, "kill", "Vampires"); }
}

// ---------------------------------------------------------------- winning
export function checkWin(g: Game): void {
  if (["lobby", "reveal", "over"].includes(g.phase)) { g.suggested = null; return; }
  if (g.reactions.some((r) => !r.done)) { g.suggested = null; return; }
  const w = findWin(g); g.suggested = w && w.team + w.label !== g.dismissedWin ? w : null;
}
function build(g: Game, team: Win["team"], label: string, players: string[], by: Win["by"] = "auto"): Win {
  const also: Win["also"] = [], add = (pid: string, why: string) => { if (!players.includes(pid)) also.push({ pid, why }); };
  if (g.config.soloWins) for (const p of g.players) {
    if (p.role === "tanner" && !p.alive) add(p.id, "The Tanner got their wish and died.");
    if (p.role === "hoodlum" && p.alive && (g.effects.hood[p.id]?.length ?? 0) > 0 && g.effects.hood[p.id].every((t) => !P(g, t).alive)) add(p.id, "The Hoodlum outlived both targets.");
    if (p.role === "nostradamus" && p.alive && g.effects.nostra[p.id] === team) add(p.id, "Nostradamus predicted the winner.");
  }
  return { team, label, players, also, by };
}
const members = (g: Game, team: Team) => g.players.filter((p) => { const r = trueRole(g, p); return r.team === team && !(team === "wolf" && r.id === "lone_wolf"); }).map((p) => p.id);
export function findWin(g: Game): Win | null {
  const L = living(g), e = g.effects, solo = g.config.soloWins, wolves = L.filter((p) => isWolf(g, p)), vamps = L.filter((p) => isVamp(g, p)), others = L.length - wolves.length - vamps.length;
  if (!L.length) return build(g, "draw", "Nobody survived", []);
  if (g.config.loversWin && e.lovers.length === 2 && L.length === 2 && e.lovers.every((l) => P(g, l).alive) && trueRole(g, L[0]).team !== trueRole(g, L[1]).team) return build(g, "lovers", "The Lovers win", [...e.lovers]);
  if (solo) {
    const cl = g.players.filter((p) => p.role === "cult_leader"); if (cl.length && e.cult.length && L.every((p) => e.cult.includes(p.id) || p.role === "cult_leader")) return build(g, "solo", "The Cult Leader wins", cl.map((p) => p.id));
    if (L.length === 1 && trueRole(g, L[0]).threat) return build(g, "solo", `The ${roleOf(g, L[0]).name} wins`, [L[0].id]);
    const bog = L.find((p) => p.role === "bogeyman"), acts = (p: Player) => { const n = trueRole(g, p).night; return !!n && n.when !== "first"; };
    if (bog && !L.some((p) => p !== bog && acts(p)) && g.players.some((p) => p !== bog && acts(p))) return build(g, "solo", "The Bogeyman wins", [bog.id]);
    if (wolves.length === 1 && trueRole(g, wolves[0]).id === "lone_wolf" && L.length <= 2) return build(g, "solo", "The Lone Wolf wins", [wolves[0].id]);
  }
  const threats = L.filter((p) => trueRole(g, p).threat && !isWolf(g, p));
  if (!wolves.length && !vamps.length && !threats.length) return build(g, "village", "The Village wins", members(g, "village"));
  const real = wolves.filter((p) => !trueRole(g, p).threat || !solo), beat = (n: number, rest: number) => n > 0 && (g.config.wolvesWin === "parity" ? n >= rest : rest === 0);
  const loneOnly = solo && real.length > 0 && real.every((p) => trueRole(g, p).id === "lone_wolf");
  if (!vamps.length && real.length && !loneOnly && beat(wolves.length, others)) return build(g, "wolf", "The Werewolves win", members(g, "wolf"));
  if (!wolves.length && beat(vamps.length, others)) return build(g, "vampire", "The Vampires win", members(g, "vampire"));
  return null;
}
function finish(g: Game, c: Ctx, w: Win) { g.win = w; g.phase = "over"; g.endedAt = c.now; g.timer = null; g.suggested = null; g.vote = null; news(g, c, w.label + ".", "info"); log(g, c, `Game over: ${w.label} (${w.by === "auto" ? "win condition" : "host decision"}).`); }

// ---------------------------------------------------------------- timers
function setTimer(g: Game, c: Ctx, k: "night" | "discussion" | "voting") { const t = g.config.timers[k]; g.timer = t ? { phase: g.phase, total: t, endsAt: c.now + t * 1000, remaining: t * 1000 } : null; }

// ---------------------------------------------------------------- commands
export type HostCmd = { type: string; [k: string]: any };
export function hostCommand(g: Game, m: HostCmd, c: Ctx): void {
  const S = (v: unknown) => (typeof v === "string" ? v : fail("Bad request."));
  const inPlay = () => { if (["lobby", "over"].includes(g.phase)) fail("The game is not in progress."); };
  const step = () => g.steps.find((s) => s.id === m.step) ?? fail("That night action no longer exists.");
  switch (m.type) {
    case "configure": if (g.phase !== "lobby") { const keep = cleanConfig(m.config, g.config); keep.roles = g.config.roles; keep.custom = g.config.custom; keep.maxPlayers = g.config.maxPlayers; g.config = keep; } else { g.config = cleanConfig(m.config, g.config); if (typeof m.name === "string" && m.name.trim()) g.name = m.name.trim().slice(0, 40); } break;
    case "lock": if (g.phase !== "lobby") fail("The game has already started."); g.locked = !!m.locked; break;
    case "kick": { if (g.phase !== "lobby") fail("You can only remove players in the lobby."); const p = P(g, S(m.pid)); g.players = g.players.filter((x) => x !== p); log(g, c, `${p.name} was removed.`); break; }
    case "move": { if (g.phase !== "lobby") fail("Seats are fixed once the game starts."); const i = g.players.findIndex((p) => p.id === m.pid), j = i + (m.dir === -1 ? -1 : 1); if (i < 0) fail("No such player."); if (j >= 0 && j < g.players.length) [g.players[i], g.players[j]] = [g.players[j], g.players[i]]; break; }
    case "start": start(g, c); break;
    case "night": inPlay(); if (g.phase === "night") fail("It is already night."); startNight(g, c); checkWin(g); break;
    case "dawn": dawn(g, c, Array.isArray(m.deaths) ? m.deaths.map((x: string) => P(g, S(x)).id) : undefined); break;
    case "discussion": if (!["dawn", "voting", "verdict", "aftermath"].includes(g.phase)) fail("Finish the night first."); g.phase = "discussion"; g.vote = null; setTimer(g, c, "discussion"); break;
    case "openVote": if (!["dawn", "discussion", "aftermath", "verdict"].includes(g.phase)) fail("You can only open a vote during the day."); if (!g.config.digitalVoting) fail("Digital voting is off for this game."); openVote(g, c, null); break;
    case "closeVote": closeVote(g, c); break;
    case "revote": { if (g.phase !== "verdict") fail("There is no result to revote."); const v = g.votes[g.votes.length - 1]; openVote(g, c, v.tie ? v.top : null); break; }
    case "confirmVote": { if (g.phase !== "verdict") fail("There is no vote to confirm."); const pid = m.pid == null ? null : S(m.pid); const v = g.votes[g.votes.length - 1]; v.final = pid; v.confirmed = true; voteOut(g, c, pid, !!m.force); g.phase = "aftermath"; checkWin(g); break; }
    case "noVote": if (!["dawn", "discussion", "voting"].includes(g.phase)) fail("You can only do this during the day."); g.vote = null; voteOut(g, c, null, false); g.phase = "aftermath"; g.timer = null; checkWin(g); break;
    case "kill": inPlay(); if (!P(g, S(m.pid)).alive) fail("That player is already eliminated."); news(g, c, `${nm(g, m.pid)} was killed.`, "death"); eliminate(g, c, m.pid, "kill", "Moderator"); checkWin(g); break;
    case "voteOut": inPlay(); if (["night", "reveal"].includes(g.phase)) fail("Players can only be voted out during the day."); voteOut(g, c, S(m.pid), !!m.force); g.vote = null; g.timer = null; g.phase = "aftermath"; checkWin(g); break;
    case "restore": { inPlay(); const p = P(g, S(m.pid)); if (p.alive) fail("That player is already alive."); p.alive = true; p.publicRole = null; for (const e of g.elims) if (e.pid === p.id) e.restored = true; g.reactions = g.reactions.filter((r) => r.pid !== p.id || r.done); g.effects.delayed = g.effects.delayed.filter((d) => d.pid !== p.id); news(g, c, `${p.name} has returned to the game.`); log(g, c, `${p.name} was restored.`); checkWin(g); break; }
    case "setRole": { inPlay(); const p = P(g, S(m.pid)), id = S(m.role); if (!Object.hasOwn(ROLES, id)) fail("Unknown role."); become(g, c, p, id, "The moderator changed your role."); if (id === "drunk") p.hidden = "villager"; checkWin(g); break; }
    case "note": { const t = S(m.text).trim().slice(0, 300); if (!t) fail("Write a message first."); inPlay(); note(g, S(m.pid), "From the moderator: " + t); log(g, c, `Private message to ${nm(g, m.pid)}: ${t}`); break; }
    case "announce": { const t = S(m.text).trim().slice(0, 300); if (!t) fail("Write a message first."); news(g, c, t, "host"); break; }
    case "stepSet": submit(g, c, step(), (Array.isArray(m.targets) ? m.targets : []).map(S), typeof m.choice === "string" ? m.choice : null, "host"); log(g, c, "The host entered a night action."); break;
    case "stepSkip": { const s = step(); if (g.phase !== "night") fail("Night actions are closed."); Object.assign(s, { status: "skipped", targets: [], choice: null, by: "host", result: null }); break; }
    case "stepReset": { const s = step(); if (g.phase !== "night") fail("Night actions are closed."); if (s.result && g.config.instantResults) { const n = P(g, s.actors[0]).notes; const i = n.findLastIndex((x) => x.text === s.result); if (i >= 0) n.splice(i, 1); } Object.assign(s, { status: "pending", targets: [], choice: null, by: null, votes: {}, result: null }); break; }
    case "react": { const r = g.reactions.find((x) => x.id === m.id && !x.done) ?? fail("That is already resolved."); shoot(g, c, r, m.pid == null ? null : S(m.pid)); break; }
    case "task": { const t = g.tasks.find((x) => x.id === m.id); if (t) t.done = !!m.done; break; }
    case "timer": {
      const t = g.timer;
      if (m.op === "start") { const s = Math.min(3600, Math.max(5, Math.round(+m.seconds || 0))); inPlay(); g.timer = { phase: g.phase, total: s, endsAt: c.now + s * 1000, remaining: s * 1000 }; }
      else if (!t) fail("No timer is set.");
      else if (m.op === "pause" && t.endsAt) { t.remaining = Math.max(0, t.endsAt - c.now); t.endsAt = null; }
      else if (m.op === "resume" && !t.endsAt) t.endsAt = c.now + t.remaining;
      else if (m.op === "reset") { t.remaining = t.total * 1000; t.endsAt = null; }
      else if (m.op === "clear") g.timer = null; break;
    }
    case "expired": { const t = g.timer; if (!g.config.autoAdvance || !t?.endsAt || t.endsAt > c.now + 500 || t.phase !== g.phase) break; if (g.phase === "night") dawn(g, c); else if (g.phase === "discussion" && g.config.digitalVoting) openVote(g, c, null); else if (g.phase === "voting") closeVote(g, c); else g.timer = null; break; }
    case "acceptWin": if (!g.suggested) fail("There is no winner to confirm."); finish(g, c, g.suggested!); break;
    case "dismissWin": if (g.suggested) { g.dismissedWin = g.suggested.team + g.suggested.label; g.suggested = null; } break;
    case "end": { if (g.phase === "lobby") fail("The game has not started."); const t = S(m.team); if (!["village", "wolf", "vampire", "solo", "none", "draw"].includes(t)) fail("Choose a winner."); const ids = t === "solo" ? (Array.isArray(m.players) ? m.players.map((x: string) => P(g, S(x)).id) : []) : ["none", "draw"].includes(t) ? [] : members(g, t as Team); if (t === "solo" && !ids.length) fail("Choose who won."); const label = t === "none" ? "The game was ended by the moderator" : t === "draw" ? "The game is a draw" : t === "solo" ? `${list(ids.map((x: string) => nm(g, x)))} ${ids.length > 1 ? "win" : "wins"}` : t === "village" ? "The Village wins" : `The ${TEAM_NAME[t as Team]} win`; finish(g, c, build(g, t as Win["team"], label, ids, "host")); break; }
    case "restart": { const keep = g.players.map((p): Player => ({ id: p.id, name: p.name, role: null, origRole: null, alive: true, confirmed: false, publicRole: null, notes: [] })); const n = newGame(g.id, g.code, g.name, g.config, c.now); n.run = g.run + 1; n.players = keep; for (const k of Object.keys(g)) delete (g as any)[k]; Object.assign(g, n); break; }
    default: fail("Unknown command.");
  }
}
function shoot(g: Game, c: Ctx, r: Game["reactions"][number], pid: string | null) {
  if (pid) { if (!P(g, pid).alive) fail("Choose a living player."); if (g.effects.banished.includes(pid) && g.phase !== "night") fail("That player is out of the village today."); }
  r.done = true; r.target = pid; const h = nm(g, r.pid);
  if (pid && g.effects.amulet === pid) news(g, c, `${h} took a final shot at ${nm(g, pid)}, but it did no harm.`, "death");
  else if (pid) { news(g, c, `With a final shot, ${h} took ${nm(g, pid)} down too.`, "death"); eliminate(g, c, pid, "kill", "Hunter"); } else log(g, c, `${h} fired into the air.`);
  checkWin(g);
}
export function playerCommand(g: Game, pid: string, m: HostCmd, c: Ctx): void {
  const p = P(g, pid);
  if (m.type === "confirm") { if (!p.role) fail("Roles have not been dealt."); p.confirmed = true; return; }
  if (m.type === "leave") { if (g.phase !== "lobby") fail("You cannot leave once the game has started."); g.players = g.players.filter((x) => x !== p); log(g, c, `${p.name} left.`); return; }
  if (m.type === "react") { const r = g.reactions.find((x) => x.pid === pid && !x.done) ?? fail("There is nothing to do."); shoot(g, c, r, m.pid == null ? null : String(m.pid)); return; }
  if (!p.alive) fail("You have been eliminated and cannot act.");
  switch (m.type) {
    case "act": { const s = g.steps.find((x) => x.id === m.step && x.actors.includes(pid)) ?? fail("That action is not available to you."); submit(g, c, s, (Array.isArray(m.targets) ? m.targets.slice(0, 5) : []).map(String), typeof m.choice === "string" ? m.choice : null, "player", pid); break; }
    case "vote": {
      if (g.phase !== "voting" || !g.vote) fail("Voting is closed."); const why = canVote(g, p); if (why) fail(why);
      if (Object.hasOwn(g.vote!.ballots, pid)) fail("You have already voted.");
      const t = String(m.pid); if (t === "abstain") { if (!g.config.abstain) fail("You must choose a player."); if (p.role === "village_idiot") fail("The Village Idiot must vote for someone."); }
      else { if (!candidates(g).includes(t)) fail("You cannot vote for that player."); if (t === pid && !g.config.selfVote) fail("You cannot vote for yourself."); }
      g.vote!.ballots[pid] = t; break;
    }
    case "mayor": if (p.role !== "mayor" || p.mayorRevealed) fail("You cannot do that."); if (["night", "reveal", "lobby", "over"].includes(g.phase)) fail("Wait until the day."); p.mayorRevealed = true; p.publicRole = "mayor"; news(g, c, `${p.name} reveals themselves as the Mayor. Their vote now counts twice.`); break;
    default: fail("Unknown command.");
  }
}
export const PHASE_NAME: Record<Phase, string> = { lobby: "Lobby", reveal: "Role reveal", night: "Night", dawn: "Dawn", discussion: "Discussion", voting: "Voting", verdict: "Votes counted", aftermath: "Announcement", over: "Game over" };
