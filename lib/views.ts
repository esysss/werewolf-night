import { canVote, candidates, huntStatus, living, neighbors, packMembers, packTally, previewNight, redirectOptions, roleOf, startProblems, stepOptions, stepWaiting, trueRole, voters, witchVictims, P } from "./engine";
import { getRole, type Role, type Team } from "./roles";
import type { Game, Player, Step } from "./types";

const lite = (r: Role) => ({ id: r.id, name: r.name, team: r.team, icon: r.icon });
function allies(g: Game, p: Player): { title: string; names: string[] }[] {
  const out: { title: string; names: string[] }[] = []; if (!p.role) return out;
  const r = roleOf(g, p), names = (f: (q: Player) => boolean) => g.players.filter((q) => q.id !== p.id && f(q)).map((q) => q.name + (q.alive ? "" : " (dead)"));
  const wolves = (q: Player) => !!roleOf(g, q).pack;
  if (r.pack && g.config.wolvesKnow) out.push({ title: "Your pack", names: names(wolves) });
  if (r.id === "minion") { const w = names(wolves); out.push(w.length ? { title: "The Werewolves you serve", names: w } : { title: "The Vampires you serve", names: names((q) => q.role === "vampire") }); }
  if (r.id === "vampire") out.push({ title: "Your fellow Vampires", names: names((q) => q.role === "vampire") });
  if (r.id === "mason" && g.config.masonsKnow) out.push({ title: "Your fellow Masons", names: names((q) => q.role === "mason") });
  if (r.id === "beholder") out.push({ title: "The Seer", names: names((q) => q.role === "seer") });
  const e = g.effects; if (e.lovers.includes(p.id)) out.push({ title: "Your beloved", names: names((q) => e.lovers.includes(q.id)) });
  return out;
}
function myStep(g: Game, p: Player, s: Step) {
  const waiting = stepWaiting(g, s), r = roleOf(g, p), spec = s.kind === "wolfpack" ? getRole("werewolf").night! : s.kind === "amulet" ? getRole("amulet").night! : r.night;
  const pack = s.kind === "wolfpack" || s.kind === "vampack", showPack = s.kind === "vampack" || g.config.wolvesKnow;
  const out: any = { id: s.id, kind: s.kind, prompt: s.kind === "wolfpack" && s.max === 2 ? "The pack is enraged. Choose two victims." : spec?.prompt ?? "", min: Math.min(s.min, stepOptions(g, s).length), max: s.max, optional: s.optional, waiting, options: waiting ? [] : stepOptions(g, s) };
  if (pack) { out.done = !!s.votes[p.id] || s.by === "host" || s.status === "skipped"; out.mine = s.votes[p.id] ?? []; if (showPack) out.pack = s.actors.filter((a) => a !== p.id).map((a) => ({ name: P(g, a).name, picks: (s.votes[a] ?? []).map((t) => P(g, t).name) })); out.locked = s.by === "host" || s.status === "skipped"; out.agreed = s.status === "submitted" && showPack ? s.targets.map((t) => P(g, t).name) : null; out.tied = showPack && packTally(g, s).conflict; }
  else { out.done = s.status !== "pending"; out.mine = s.targets; out.choice = s.choice; out.result = s.result && g.config.instantResults ? s.result : null; }
  if (s.kind === "witch" && !waiting) { const e = g.effects; out.victims = witchVictims(g).map((t) => P(g, t).name); out.canSave = !e.used[p.id + ":save"] && out.victims.length > 0; out.canPoison = !e.used[p.id + ":poison"]; }
  if (s.kind === "leprechaun" && !waiting) { const o = redirectOptions(g), t = witchVictims(g); out.redirect = { left: o.left && P(g, o.left).name, right: o.right && P(g, o.right).name }; if (s.status === "pending") out.victims = t.map((x) => P(g, x).name); }
  return out;
}
/** Everything a player's phone may know. Built from an allow-list: nothing is copied wholesale from the game. */
export function playerView(g: Game, pid: string) {
  const p = P(g, pid), over = g.phase === "over", dealt = !!p.role, showAll = over && g.config.revealAtEnd, watching = p.alive || g.config.spectate || over;
  const last = g.votes[g.votes.length - 1], elim = [...g.elims].reverse().find((e) => e.pid === pid && !e.restored);
  const counts: { role: ReturnType<typeof lite>; n: number }[] = g.config.showRoleList && dealt ? Object.entries(g.config.roles).map(([id, n]) => ({ role: lite(getRole(id, g.config.custom)), n })) : [];
  return {
    kind: "player" as const, code: g.code, name: g.name, run: g.run, phase: g.phase, round: g.round, maxPlayers: g.config.maxPlayers,
    timer: g.timer ? { total: g.timer.total, endsAt: g.timer.endsAt, remaining: g.timer.remaining } : null,
    me: {
      id: p.id, name: p.name, alive: p.alive, confirmed: p.confirmed, role: p.role ? getRole(p.role, g.config.custom) : null, allies: allies(g, p), notes: p.notes,
      elimination: !p.alive && elim ? { id: elim.id, method: elim.method, night: !!elim.night } : null, hasAmulet: g.effects.amulet === pid, silenced: g.phase !== "night" && g.effects.silenced.includes(pid), banished: g.phase !== "night" && g.effects.banished.includes(pid),
      canRevealMayor: p.role === "mayor" && !p.mayorRevealed && p.alive && ["dawn", "discussion", "voting"].includes(g.phase),
      steps: g.phase === "night" && p.alive ? g.steps.filter((s) => s.actors.includes(pid)).map((s) => myStep(g, p, s)) : [],
      reaction: g.reactions.some((r) => r.pid === pid && !r.done) ? { options: living(g).filter((q) => !g.effects.banished.includes(q.id) || g.phase === "night").map((q) => q.id) } : null,
    },
    revealPolicy: g.config.revealOnDeath ? "death" : g.config.revealAtEnd ? "end" : "never",
    watching,
    players: g.players.map((q) => ({ id: q.id, name: q.name, alive: watching ? q.alive : q.id === pid ? q.alive : true, role: showAll && q.role ? lite(roleOf(g, q)) : watching && q.publicRole ? lite(getRole(q.publicRole, g.config.custom)) : null })),
    vote: g.phase === "voting" && g.vote && p.alive ? { blocked: canVote(g, p), voted: Object.hasOwn(g.vote.ballots, pid) ? g.vote.ballots[pid] : null, options: candidates(g).filter((x) => g.config.selfVote || x !== pid), abstain: g.config.abstain && p.role !== "village_idiot", revote: !!g.vote.candidates } : null,
    verbal: !g.config.digitalVoting,
    result: watching && last?.confirmed && last.round === g.round && g.phase === "aftermath" ? { tally: last.tally.map((t) => ({ name: P(g, t.pid).name, votes: t.votes })), abstained: last.abstained, ballots: g.config.showBallots ? Object.entries(last.ballots).map(([a, b]) => ({ from: P(g, a).name, to: b === "abstain" ? "No one" : P(g, b).name })) : null } : null,
    news: watching ? g.news.slice(-25) : [], counts,
    elims: watching ? g.elims.filter((e) => !e.restored).map((e) => ({ name: e.name, method: e.method, round: e.round, role: showAll || g.config.revealOnDeath ? e.roleId && lite(getRole(e.roleId, g.config.custom)) : null })) : [],
    win: over && g.win ? { team: g.win.team as Team | string, label: g.win.label, won: g.win.players.includes(pid) || g.win.also.some((a) => a.pid === pid), players: g.config.revealAtEnd || g.win.team === "solo" || g.win.team === "lovers" ? g.win.players.map((x) => P(g, x).name) : [], also: g.config.revealAtEnd ? g.win.also.map((a) => ({ name: P(g, a.pid).name, why: a.why })) : [] } : null,
    startedAt: g.startedAt, endedAt: g.endedAt,
  };
}
export type PlayerView = ReturnType<typeof playerView>;

export function hostView(g: Game) {
  const night = g.phase === "night";
  return {
    kind: "host" as const, id: g.id, code: g.code, name: g.name, run: g.run, phase: g.phase, round: g.round, locked: g.locked, config: g.config,
    createdAt: g.createdAt, startedAt: g.startedAt, endedAt: g.endedAt, timer: g.timer,
    problems: g.phase === "lobby" ? startProblems(g) : [],
    players: g.players.map((p) => ({ id: p.id, name: p.name, alive: p.alive, confirmed: p.confirmed, notes: p.notes, role: p.role ? lite(roleOf(g, p)) : null, secretly: p.hidden ? trueRole(g, p).name : null, was: p.origRole && p.origRole !== p.role ? getRole(p.origRole, g.config.custom).name : null,
      tags: tags(g, p), neighbors: p.role ? neighbors(g, p.id).map((x) => P(g, x).name) : [] })),
    steps: night ? g.steps.map((s) => { const t = s.actors.length > 1 || s.kind === "wolfpack" ? packTally(g, s) : null; return { ...s, role: s.kind === "wolfpack" ? "Werewolves" : s.kind === "vampack" ? "Vampires" : s.kind === "amulet" ? "Amulet holder" : roleOf(g, P(g, s.actors[0])).name, icon: s.kind === "wolfpack" ? "werewolf" : s.kind === "vampack" ? "vampire-dracula" : s.kind === "amulet" ? "gem-necklace" : roleOf(g, P(g, s.actors[0])).icon, waiting: stepWaiting(g, s), conflict: !!t?.conflict, options: stepOptions(g, s), redirect: s.kind === "leprechaun" ? redirectOptions(g) : null, victims: s.kind === "witch" || s.kind === "leprechaun" ? witchVictims(g) : [], canSave: s.kind === "witch" && !g.effects.used[s.actors[0] + ":save"] }; }) : [],
    preview: night ? previewNight(g) : null, hunt: night && packMembers(g).length ? huntStatus(g) : null,
    vote: g.phase === "voting" && g.vote ? { cast: Object.keys(g.vote.ballots).length, eligible: voters(g).length, waitingFor: voters(g).filter((p) => !Object.hasOwn(g.vote!.ballots, p.id)).map((p) => p.name), candidates: g.vote.candidates } : null,
    votes: g.votes, elims: g.elims, reactions: g.reactions.filter((r) => !r.done).map((r) => ({ ...r, name: P(g, r.pid).name })), tasks: g.tasks.filter((t) => !t.done), extraVote: g.effects.extraVote && g.effects.votesToday < 2,
    news: g.news, log: g.log.slice(-150), suggested: g.suggested, win: g.win,
  };
}
function tags(g: Game, p: Player): string[] {
  const e = g.effects, t: string[] = [];
  if (e.lovers.includes(p.id)) t.push("Lover"); if (e.cult.includes(p.id)) t.push("Cultist"); if (e.amulet === p.id) t.push("Amulet"); if (Object.values(e.blessed).includes(p.id)) t.push("Blessed");
  if (e.silenced.includes(p.id)) t.push("Silenced"); if (e.banished.includes(p.id)) t.push("Banished"); if (e.vampVictims.includes(p.id)) t.push("Bitten"); if (e.delayed.some((d) => d.pid === p.id)) t.push("Dies tonight");
  if (Object.values(e.companion).includes(p.id)) t.push("Dire Wolf's companion"); if (Object.values(e.dopp).includes(p.id)) t.push("Doppelgänger's target"); if (Object.values(e.model).includes(p.id)) t.push("Role model"); if (Object.values(e.hood).some((h) => h.includes(p.id))) t.push("Hoodlum's target"); if (p.mayorRevealed) t.push("Revealed Mayor");
  return t;
}
export type HostView = ReturnType<typeof hostView> & { online: Record<string, boolean> };
