import type { CustomRole, NightKind, Team } from "./roles";
export type Phase = "lobby" | "reveal" | "night" | "dawn" | "discussion" | "voting" | "verdict" | "aftermath" | "over";
export interface Config {
  maxPlayers: number; roles: Record<string, number>; custom: CustomRole[];
  digitalVoting: boolean; selfVote: boolean; abstain: boolean; tie: "none" | "host" | "revote"; showBallots: boolean;
  revealOnDeath: boolean; revealAtEnd: boolean; showRoleList: boolean; firstNightKill: boolean; instantResults: boolean;
  wolvesKnow: boolean; masonsKnow: boolean; spectate: boolean; autoAdvance: boolean;
  timers: { night: number; discussion: number; voting: number };
  wolvesWin: "parity" | "last"; soloWins: boolean; loversWin: boolean;
}
export interface Player { id: string; name: string; role: string | null; origRole: string | null; hidden?: string | null; alive: boolean; confirmed: boolean; publicRole: string | null; mayorRevealed?: boolean; notes: { round: number; text: string }[] }
export interface Step {
  id: string; kind: NightKind; actors: string[]; status: "pending" | "submitted" | "skipped"; targets: string[]; choice: string | null;
  votes: Record<string, string[]>; by: "player" | "host" | null; result: string | null; max: number; min: number; optional: boolean;
}
export interface Elim { id: string; pid: string; name: string; method: "kill" | "vote"; cause: string; round: number; at: number; roleId: string | null; restored?: boolean; night?: boolean }
export interface VoteResult { round: number; tally: { pid: string; votes: number }[]; ballots: Record<string, string>; abstained: number; top: string[]; tie: boolean; final?: string | null; confirmed?: boolean }
export interface Effects {
  doubleKill: boolean; noFeed: boolean; silenced: string[]; banished: string[]; silencedEver: string[]; delayed: { pid: string; round: number }[];
  extraVote: boolean; votesToday: number; votedOutToday: boolean; lovers: string[]; companion: Record<string, string>; hood: Record<string, string[]>;
  dopp: Record<string, string>; model: Record<string, string>; cult: string[]; blessed: Record<string, string>; blessedLast: Record<string, string>;
  used: Record<string, boolean>; lastProtect: Record<string, string>; nostra: Record<string, string>; vampVictims: string[]; amulet: string | null; amuletHeld: string[];
}
export interface Win { team: Team | "lovers" | "draw" | "none"; label: string; players: string[]; also: { pid: string; why: string }[]; by: "auto" | "host" }
export interface Game {
  id: string; code: string; name: string; run: number; phase: Phase; round: number; locked: boolean; config: Config; players: Player[];
  createdAt: number; startedAt: number | null; endedAt: number | null; steps: Step[]; effects: Effects; elims: Elim[];
  vote: { ballots: Record<string, string>; candidates: string[] | null } | null; votes: VoteResult[];
  reactions: { id: string; pid: string; done: boolean; target: string | null }[]; tasks: { id: string; text: string; done: boolean; round: number }[];
  news: { id: string; at: number; text: string; kind: "info" | "death" | "vote" | "host" | "dawn" }[]; log: { at: number; text: string }[];
  timer: { phase: Phase; total: number; endsAt: number | null; remaining: number } | null; suggested: Win | null; win: Win | null; dismissedWin: string | null;
}
export interface Ctx { now: number; rand: (n: number) => number; uid: () => string }
export class GameError extends Error { status: number; constructor(m: string, status = 400) { super(m); this.status = status; } }
