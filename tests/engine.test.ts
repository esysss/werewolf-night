import { randomInt } from "crypto";
import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG, checkWin, cleanConfig, findWin, hostCommand, join, newGame, playerCommand, previewNight } from "../lib/engine";
import { ROLE_LIST, suggestRoles } from "../lib/roles";
import type { Config, Ctx, Game } from "../lib/types";
import { hostView, playerView } from "../lib/views";

let k = 0, now = 1_000_000;
const c: Ctx = { get now() { return now; }, rand: (n) => randomInt(n), uid: () => "u" + ++k };
const H = (g: Game, type: string, x: object = {}) => hostCommand(g, { type, ...x }, c);
/** Builds a started game with fixed seats: roles[i] belongs to player i. */
function rig(roles: string[], conf: Partial<Config> = {}) {
  const counts: Record<string, number> = {}; roles.forEach((r) => (counts[r] = (counts[r] ?? 0) + 1));
  const g = newGame("id", "CODE22", "T", { ...structuredClone(DEFAULT_CONFIG), ...conf, roles: counts }, now);
  roles.forEach((_, i) => join(g, "P" + i, c)); H(g, "start");
  g.effects.amulet = null; g.effects.amuletHeld = [];
  g.players.forEach((p, i) => { p.role = p.origRole = roles[i]; p.hidden = roles[i] === "drunk" ? "villager" : null; if (roles[i] === "amulet") { g.effects.amulet = p.id; g.effects.amuletHeld = [p.id]; } });
  return g;
}
const id = (g: Game, i: number) => g.players[i].id;
const act = (g: Game, i: number, kind: string, targets: number[] = [], choice?: string) => {
  const s = g.steps.find((x) => x.kind === kind && x.actors.includes(id(g, i))); if (!s) throw new Error("no step " + kind);
  playerCommand(g, id(g, i), { type: "act", step: s.id, targets: targets.map((t) => id(g, t)), choice }, c);
};
const day = (g: Game, out: number | null = null) => { H(g, "dawn"); if (out === null) H(g, "noVote"); else H(g, "voteOut", { pid: id(g, out) }); H(g, "night"); };
const alive = (g: Game) => g.players.map((p) => (p.alive ? 1 : 0)).join("");
const V = "villager", W = "werewolf";

describe("lobby and dealing", () => {
  it("rejects duplicate, blank, late, locked and overflow joins", () => {
    const g = newGame("i", "C", "n", { ...DEFAULT_CONFIG, maxPlayers: 5 }, 0); join(g, "Ana", c);
    expect(() => join(g, " aNa ", c)).toThrow(/taken/); expect(() => join(g, "An\u200ba", c)).toThrow(/taken/); expect(() => join(g, "  ", c)).toThrow();
    H(g, "lock", { locked: true }); expect(() => join(g, "Bo", c)).toThrow(/locked/); H(g, "lock", { locked: false });
    for (const n of ["b", "c", "d", "e"]) join(g, n, c); expect(() => join(g, "f", c)).toThrow(/full/);
    H(g, "start"); expect(() => join(g, "z", c)).toThrow(/started/);
  });
  it("deals exactly the selected roles for every size and style", () => {
    for (const st of ["simple", "classic", "wild"] as const) for (let n = 5; n <= 30; n++) {
      const g = newGame("i", "C", "n", cleanConfig({ roles: suggestRoles(n, st) }), 0); for (let i = 0; i < n; i++) join(g, "p" + i, c); H(g, "start");
      const got: Record<string, number> = {}; g.players.forEach((p) => (got[p.role!] = (got[p.role!] ?? 0) + 1)); expect(got).toEqual(suggestRoles(n, st));
    }
  });
  it("deals fairly", () => {
    const hits = [0, 0, 0, 0, 0]; for (let t = 0; t < 5000; t++) { const g = newGame("i", "C", "n", DEFAULT_CONFIG, 0); for (let i = 0; i < 5; i++) join(g, "p" + i, c); H(g, "start"); hits[g.players.findIndex((p) => p.role === W)]++; }
    for (const h of hits) { expect(h).toBeGreaterThan(850); expect(h).toBeLessThan(1150); }
  });
  it("refuses mismatched counts and games without a killer", () => {
    const g = newGame("i", "C", "n", cleanConfig({ roles: { villager: 5 } }), 0); for (let i = 0; i < 5; i++) join(g, "p" + i, c); expect(() => H(g, "start")).toThrow(/Werewolf/);
    H(g, "configure", { config: { roles: { werewolf: 1, villager: 5 } } }); expect(() => H(g, "start")).toThrow(/match/);
  });
});

describe("night", () => {
  it("has no kill on night one by default, then kills", () => {
    const g = rig([W, V, V, V, V, "seer"]); H(g, "night"); expect(g.steps.some((s) => s.kind === "wolfpack")).toBe(false); act(g, 5, "seer", [0]); expect(g.players[5].notes[0].text).toMatch(/IS a Werewolf/);
    day(g); act(g, 0, "wolfpack", [1]); expect(alive(g)).toBe("111111"); expect(previewNight(g).deaths).toHaveLength(1); H(g, "dawn"); expect(alive(g)).toBe("101111");
  });
  it("needs pack agreement and lets the host settle a tie", () => {
    const g = rig([W, W, V, V, V, V, V]); H(g, "night"); day(g); act(g, 0, "wolfpack", [2]); act(g, 1, "wolfpack", [3]); expect(g.steps[0].status).toBe("pending"); expect(hostView(g).steps[0].conflict).toBe(true);
    H(g, "stepSet", { step: "pack:wolf", targets: [id(g, 3)] }); H(g, "dawn"); expect(alive(g)).toBe("1110111");
  });
  it("blocks wolves from targeting the pack, strangers' actions, and double submissions", () => {
    const g = rig([W, W, V, V, V, V, "seer"]); H(g, "night"); act(g, 6, "seer", [0]); expect(() => act(g, 6, "seer", [1])).toThrow(/already/); day(g);
    expect(() => act(g, 0, "wolfpack", [1])).toThrow(/cannot/); expect(() => playerCommand(g, id(g, 2), { type: "act", step: "pack:wolf", targets: [id(g, 3)] }, c)).toThrow(/not available/);
  });
  it("bodyguard saves, and cannot repeat", () => {
    const g = rig([W, "bodyguard", V, V, V, V]); H(g, "night"); act(g, 1, "bodyguard", [2]); day(g); expect(() => act(g, 1, "bodyguard", [2])).toThrow(); act(g, 1, "bodyguard", [3]); act(g, 0, "wolfpack", [3]); H(g, "dawn"); expect(alive(g)).toBe("111111");
  });
  it("witch waits for the wolves, saves once, poisons once", () => {
    const g = rig([W, "witch", V, V, V, V, V]); H(g, "night"); act(g, 1, "witch", [], "none"); day(g); expect(() => act(g, 1, "witch", [], "save")).toThrow(/Wait/); act(g, 0, "wolfpack", [2]); act(g, 1, "witch", [3], "save"); H(g, "dawn"); expect(alive(g)).toBe("1110111");
    H(g, "noVote"); H(g, "night"); expect(g.steps.some((s) => s.kind === "witch")).toBe(false);
  });
  it("cursed turns, tough guy dies late, diseased starves the pack", () => {
    let g = rig([W, "cursed", V, V, V, V]); H(g, "night"); day(g); act(g, 0, "wolfpack", [1]); H(g, "dawn"); expect(g.players[1].role).toBe(W); expect(g.players[1].alive).toBe(true);
    g = rig([W, "tough_guy", V, V, V, V, V, V]); H(g, "night"); day(g); act(g, 0, "wolfpack", [1]); H(g, "dawn"); expect(g.players[1].alive).toBe(true); H(g, "noVote"); H(g, "night"); act(g, 0, "wolfpack", [2]); H(g, "dawn"); expect(alive(g)).toBe("10011111");
    g = rig([W, "diseased", V, V, V, V, V, V]); H(g, "night"); day(g); act(g, 0, "wolfpack", [1]); day(g); expect(g.steps.some((s) => s.kind === "wolfpack")).toBe(false);
  });
  it("wolf cub death gives two victims", () => {
    const g = rig([W, "wolf_cub", V, V, V, V, V, V]); H(g, "night"); day(g, 1); act(g, 0, "wolfpack", [2, 3]); H(g, "dawn"); expect(alive(g)).toBe("10001111");
  });
  it("lovers die together; hunter shoots back", () => {
    const g = rig([W, "cupid", "hunter", V, V, V, V, V]); H(g, "night"); act(g, 1, "cupid", [2, 3]); H(g, "dawn"); H(g, "voteOut", { pid: id(g, 3) }); expect(alive(g)).toBe("11001111");
    expect(playerView(g, id(g, 2)).me.reaction).toBeTruthy(); playerCommand(g, id(g, 2), { type: "react", pid: id(g, 0) }, c); expect(g.suggested?.team).toBe("village");
  });
  it("vampire bite lands after the vote", () => {
    const g = rig(["vampire", V, V, V, V, V]); H(g, "night"); day(g); act(g, 0, "vampack", [1]); H(g, "dawn"); expect(alive(g)).toBe("111111"); H(g, "noVote"); expect(alive(g)).toBe("101111");
  });
  it("succession roles inherit", () => {
    const g = rig([W, "seer", "apprentice_seer", "doppelganger", "wild_child", V, V, V]); H(g, "night"); act(g, 3, "dopp", [5]); act(g, 4, "model", [1]); act(g, 1, "seer", [5]); H(g, "dawn"); H(g, "voteOut", { pid: id(g, 1) }); expect(g.players[2].role).toBe("seer"); expect(g.players[4].role).toBe(W); H(g, "kill", { pid: id(g, 5) }); expect(g.players[3].role).toBe(V);
  });
  it("host override decides who dies", () => { const g = rig([W, V, V, V, V, V]); H(g, "night"); day(g); act(g, 0, "wolfpack", [1]); H(g, "dawn", { deaths: [id(g, 2)] }); expect(alive(g)).toBe("110111"); });
  it("leprechaun moves the attack; amulet protects; prince survives a vote", () => {
    const g = rig([W, V, V, V, "leprechaun", "prince", V, V]); H(g, "night"); day(g); act(g, 0, "wolfpack", [2]); act(g, 4, "leprechaun", [], "right"); H(g, "dawn"); expect(alive(g)).toBe("11101111"); H(g, "voteOut", { pid: id(g, 5) }); expect(g.players[5].alive).toBe(true); expect(g.players[5].publicRole).toBe("prince");
    const a = rig([W, "amulet", V, V, V, V], { firstNightKill: true }); H(a, "night"); act(a, 0, "wolfpack", [1]); H(a, "dawn"); expect(a.players[1].alive).toBe(true);
  });
});

describe("voting", () => {
  const open = (conf: Partial<Config> = {}) => { const g = rig([W, V, V, V, V, "mayor"], conf); H(g, "night"); H(g, "dawn"); H(g, "openVote"); return g; };
  const vote = (g: Game, a: number, b: number | string) => playerCommand(g, id(g, a), { type: "vote", pid: typeof b === "number" ? id(g, b) : b }, c);
  it("allows one vote each, no self votes, none from the dead, none after close", () => {
    const g = open(); vote(g, 0, 1); expect(() => vote(g, 0, 2)).toThrow(/already/); expect(() => vote(g, 1, 1)).toThrow(/yourself/); H(g, "kill", { pid: id(g, 2) }); expect(() => vote(g, 2, 0)).toThrow(/eliminated/);
    H(g, "closeVote"); expect(() => vote(g, 3, 0)).toThrow(/closed/); expect(alive(g)).toBe("110111"); H(g, "confirmVote", { pid: id(g, 1) }); expect(g.players[1].alive).toBe(false);
  });
  it("detects ties and reruns between the tied players", () => { const g = open(); vote(g, 0, 1); vote(g, 1, 0); H(g, "closeVote"); expect(g.votes[0].tie).toBe(true); H(g, "revote"); expect(() => vote(g, 2, 3)).toThrow(); vote(g, 2, 0); H(g, "closeVote"); expect(g.votes[1].top).toEqual([id(g, 0)]); });
  it("counts a revealed Mayor twice", () => { const g = open(); playerCommand(g, id(g, 5), { type: "mayor" }, c); vote(g, 5, 0); H(g, "closeVote"); expect(g.votes[0].tally[0].votes).toBe(2); });
  it("never advances on its own unless allowed", () => { const g = open(); now += 1e7; H(g, "expired"); expect(g.phase).toBe("voting"); g.config.autoAdvance = true; H(g, "expired"); expect(g.phase).toBe("verdict"); });
});

describe("victory", () => {
  it("village, wolves, tanner, override and restart", () => {
    let g = rig([W, V, V, V, V]); H(g, "night"); H(g, "dawn"); H(g, "voteOut", { pid: id(g, 0) }); expect(g.suggested?.team).toBe("village"); H(g, "acceptWin"); expect(g.phase).toBe("over"); const ids = g.players.map((p) => p.id); H(g, "restart"); expect(g.phase).toBe("lobby"); expect(g.players.map((p) => p.id)).toEqual(ids); expect(g.players.every((p) => p.role === null)).toBe(true);
    g = rig([W, V, V, V, V]); H(g, "night"); for (const i of [1, 2]) H(g, "kill", { pid: id(g, i) }); expect(g.suggested).toBeNull(); H(g, "kill", { pid: id(g, 3) }); expect(g.suggested?.team).toBe("wolf"); H(g, "dismissWin"); checkWin(g); expect(g.suggested).toBeNull(); H(g, "end", { team: "village" }); expect(g.win?.by).toBe("host");
    g = rig([W, "tanner", V, V, V, V]); H(g, "night"); H(g, "dawn"); H(g, "voteOut", { pid: id(g, 1) }); H(g, "kill", { pid: id(g, 0) }); expect(findWin(g)!.also.map((a) => a.pid)).toEqual([id(g, 1)]);
  });
});

describe("confidentiality", () => {
  it("never puts another player's role in a player's data, in any phase, across 120 random games", () => {
    for (let run = 0; run < 120; run++) {
      const n = 5 + randomInt(26), g = newGame("i", "C", "n", cleanConfig({ roles: suggestRoles(n, (["classic", "wild"] as const)[run % 2]) }), 0); for (let i = 0; i < n; i++) join(g, "Q" + i + "x", c); H(g, "start");
      const check = () => {
        if (g.phase === "over") return;
        for (const p of g.players) {
          const v = playerView(g, p.id) as any, r = v.me.role;
          for (const q of v.players) if (q.role) expect(g.players.find((x) => x.id === q.id)!.publicRole).toBe(q.role.id);
          expect(v.counts).toEqual([]); const raw = JSON.stringify(v); for (const bad of ["origRole", "hidden", "effects", "vampVictims", "suggested", "cause", "log"].map((x) => `"${x}":`)) expect(raw).not.toContain(bad);
          expect(v.result?.ballots ?? null).toBeNull(); const m = structuredClone(v); m.me = null; m.news = []; const pub = new Set(g.players.map((q) => q.publicRole)); for (const [, x] of JSON.stringify(m).matchAll(/"id":"([a-z_]+)"/g)) if (ROLE_LIST.some((l) => l.id === x)) expect(pub.has(x)).toBe(true);
          if (r && !["wolf", "vampire"].includes(r.team) && !r.pack && !["mason", "beholder"].includes(r.id) && !g.effects.lovers.includes(p.id)) expect(v.me.allies).toEqual([]);
          if (g.phase !== "night") expect(v.me.steps).toEqual([]);
          for (const s of v.me.steps) expect(g.steps.find((x) => x.id === s.id)!.actors).toContain(p.id);
        }
      };
      check();
      for (let t = 0; t < 8 && (g.phase as string) !== "over"; t++) {
        H(g, "night"); check();
        for (let pass = 0; pass < 3; pass++) for (const s of g.steps) for (const a of [...s.actors]) { const st = (playerView(g, a) as any).me.steps.find((x: any) => x.id === s.id); if (!st || st.waiting || st.done) continue; const o = [...st.options].sort(() => randomInt(3) - 1).slice(0, Math.max(st.min, st.max)); const ch = s.kind === "witch" ? "none" : s.kind === "leprechaun" ? "none" : s.kind === "nostra" ? "village" : s.kind === "trouble" ? "no" : null; playerCommand(g, a, { type: "act", step: s.id, targets: s.kind === "witch" ? [] : o, choice: ch }, c); if (randomInt(6) === 0) check(); }
        const before = new Set(g.players.filter((p) => p.alive).map((p) => p.id)), pre = previewNight(g); H(g, "dawn"); check();
        const died = [...before].filter((x) => !g.players.find((p) => p.id === x)!.alive).sort(); expect(died).toEqual([...new Set([...pre.deaths.map((d) => d.pid), ...pre.cascade])].sort());
        for (const r of g.reactions.filter((r) => !r.done)) H(g, "react", { id: r.id, pid: null });
        H(g, "openVote"); for (const p of g.players) { const v = (playerView(g, p.id) as any).vote; if (v && !v.blocked && v.options.length) playerCommand(g, p.id, { type: "vote", pid: v.options[randomInt(v.options.length)] }, c); } check(); H(g, "closeVote"); check(); H(g, "confirmVote", { pid: g.votes.at(-1)!.top[0] ?? null }); check();
        for (const r of g.reactions.filter((r) => !r.done)) H(g, "react", { id: r.id, pid: null });
        if (g.suggested) H(g, "acceptWin"); hostView(g);
      }
    }
  }, 120000);
  it("does not tell the night victim, or anyone, before dawn", () => { const g = rig([W, V, V, V, V, V]); H(g, "night"); day(g); const b = JSON.stringify(playerView(g, id(g, 1))); act(g, 0, "wolfpack", [1]); expect(JSON.stringify(playerView(g, id(g, 1)))).toBe(b); });
  it("hides ballots from players until the vote is confirmed", () => { const g = rig([W, V, V, V, V, V]); H(g, "night"); H(g, "dawn"); H(g, "openVote"); const b = JSON.stringify(playerView(g, id(g, 1))); playerCommand(g, id(g, 0), { type: "vote", pid: id(g, 1) }, c); expect(JSON.stringify(playerView(g, id(g, 1)))).toBe(b); });
});
