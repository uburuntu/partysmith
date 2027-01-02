// The contract between server, TV and phones. Everything here is plain JSON.

import type { Msg } from "./msg.ts";

/** The name of the folder in games/. An event adds its own, so the list is only known at run time. */
export type GameId = string;

export interface GameMeta {
  id: GameId;
  title: Msg;
  /** Says what you do. The rules say what you need to know to win. No slogans. */
  tagline: Msg;
  /** Rules, at most three short lines. */
  rules: Msg[];
  /** From, to: with four people and with a full room. */
  minutes: [number, number];
  /** People it takes, and the most it can keep busy. */
  min: number; max: number;
  /** The host doesn't hurry people in this game: it has a clock and a voice of its own. */
  quiet?: boolean;
}
export const defineGame = (m: Omit<GameMeta, "id">) => m;

export type Avatar = { kind: "char"; id: number } | { kind: "photo"; url: string };

export interface PublicPlayer {
  id: string;
  name: string;
  avatar: Avatar;
  color: string;
  online: boolean;
}

export type Pace = "calm" | "normal" | "fast";
export type PauseReason = "host" | "tv" | "empty" | "moment";

export interface Timer {
  /** Server time (ms) when the phase ends; null when paused or untimed. */
  endsAt: number | null;
  /** Milliseconds left, set while paused. */
  left: number | null;
  /** Full length of the phase, ms. 0 = untimed. */
  total: number;
}

export interface Cue {
  id: number;
  at: number;
  /** "read" waits for the host to finish the line before it, and is dropped when the phase changes. */
  kind: "say" | "sfx" | "read";
  /** Voice clip name ("punchline.vote.2") or sound name ("ding"). */
  name: string;
}

export interface Reaction {
  id: number;
  pid: string;
  r: number;
  /** Which of its pictures, and how big. */
  k: number; s: number;
}

export interface GameFrame {
  id: GameId;
  /** Unique per phase: changes whenever the phase changes. */
  key: string;
  phase: string;
  timer: Timer;
  scores: Record<string, number>;
  /** Scores at the previous "scores" phase. */
  prev: Record<string, number>;
  players: string[];
  /** Players we still wait for in this phase. */
  waiting: string[];
  canExtend: boolean;
  /** Game-specific view, see each game's types. */
  v: any;
}

export interface Award {
  pid: string;
  title: Msg;
  game: GameId;
}

/** What an evening leaves behind: the best moments, handed over by the games. Shown on the evening page and on the last screen. */
export interface Ink { c: string; w: number; p: number[]; f?: 1 }
export type Keep =
  | { k: "album"; pages: ({ t: string; pid: string | null } | { s: Ink[]; pid: string | null })[]; best: number }
  | { k: "drawing"; pid: string; task: string; s: Ink[]; liked: number; of: number }
  | { k: "joke"; pid: string; q: string; a: string; votes: number; of: number }
  | { k: "lie"; pid: string; q: string; a: string; truth: string; fooled: number }
  | { k: "crown"; pids: string[]; q: string; title: string; votes: number; of: number };
export interface Evening {
  at: number; until: number;
  lang: string;
  players: { id: string; name: string; avatar: Avatar; color: string }[];
  stars: Record<string, number>; history: GameResult[]; keeps: { game: GameId; at: number; x: Keep }[];
}

export interface GameResult {
  game: GameId;
  at: number;
  scores: Record<string, number>;
  /** Best first; ties share a place. */
  places: { pid: string; score: number; place: number; stars: number }[];
  awards: Award[];
}

export interface RoomView {
  now: number;
  code: string;
  screen: "lobby" | "game" | "podium" | "finale";
  players: PublicPlayer[];
  hostId: string | null;
  pace: Pace;
  paused: PauseReason | null;
  stars: Record<string, number>;
  history: GameResult[];
  /** gameId -> player ids who want it next */
  wishes: Record<string, string[]>;
  tvOnline: boolean;
  /** The evening page's secret, once there is something to show. */
  page?: string;
  /** When the event's big moment comes, 0 if it has none. */
  momentAt: number;
  lang: string;
  game: GameFrame | null;
  /** TV only */
  cues?: Cue[];
  reactions?: Reaction[];
  /** Phone only */
  you?: string;
}

// ---- client -> server ----
export type ClientMsg =
  | { t: "ping"; c: number }
  | { t: "act"; id: string; key: string; a: any }
  | { t: "cmd"; id: string; c: Command }
  | { t: "react"; r: number; k: number; s: number };

export type Command =
  | { c: "start"; game: GameId }
  | { c: "skip"; key?: string } // the step it was pressed on, so a double tap never skips two
  | { c: "pause" }
  | { c: "resume" }
  | { c: "more" }
  | { c: "quit" }
  | { c: "lobby" }
  | { c: "finale" }
  | { c: "again" }
  | { c: "pace"; pace: Pace }
  | { c: "lang"; lang: string } // between games only: content and answers are in one language
  | { c: "kick"; pid: string }
  | { c: "crown"; pid: string }
  | { c: "wish"; game: GameId }
  | { c: "profile"; name?: string; char?: number }
  | { c: "leave" }
  | { c: "photo" } // "3, 2, 1" on the photo screen
  | { c: "moment" } // rehearse or replay it

// ---- server -> client ----
export type ServerMsg =
  | { t: "state"; s: RoomView }
  | { t: "pong"; c: number; now: number }
  | { t: "ack"; id: string; ok: boolean; err?: Msg }
  | { t: "gone"; why: "replaced" | "kicked" | "noroom" | "left" };

export interface JoinInfo {
  code: string; lang: string;
  players: { id: string; name: string; avatar: Avatar; online: boolean }[];
  playing: boolean;
}

export const COLORS = [
  "#ff5d73", "#ffb300", "#2ec4b6", "#7c5cff", "#ff7a1a", "#1e9bff", "#e84fd0", "#52c41a", "#c08457", "#8aa0b8", "#b8e04a", "#ff9ecb",
  "#00a6a6", "#a13d63", "#f2e06b", "#4059ad", "#97d8c4", "#d7263d", "#6b4226", "#c3a6ff", "#0b6e4f", "#ffcf99", "#5f6caf", "#e0e0e0",
];
export const AVATAR_COUNT = 27;
export const MAX_NAME = 14;
/** A guest's picture is a square of so many pixels. */
export const PHOTO = 512;
export const MAX_PLAYERS = 24;
/** Each reaction has so many pictures: public/art/r/heart.1.webp and so on. A long press makes it up to MAX_REACTION times bigger. */
export const REACTION_KINDS = 5, MAX_REACTION = 2.6;
export const REACTIONS = ["heart", "laugh", "clap", "fire", "wow", "party"] as const;
