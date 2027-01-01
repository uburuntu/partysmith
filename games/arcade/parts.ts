// Everything the mini-games are made of. Pure functions without Node imports: the phones and the TV use them too.
import { msg } from "../../engine/shared/msg.ts";
import type { Msg } from "../../engine/shared/msg.ts";

export const MINIS = ["tap", "green", "five", "half", "count", "memo", "odd", "snow", "color", "math", "catch", "pairs"] as const;
export const KIND: Record<Mini, string> = {
  tap: "speed", snow: "speed", green: "speed", five: "timing", catch: "timing",
  half: "eye", odd: "eye", memo: "memory", pairs: "memory", count: "numbers", math: "numbers", color: "eye",
};
export type Mini = (typeof MINIS)[number];

/** `how` is the one-line instruction for the TV and phones, `prize` the title for whoever was best. */
export const INFO: Record<Mini, { title: Msg; how: Msg; prize: Msg }> = {
  tap: { title: msg("Snail race"), how: msg("Tap the button as fast as you can. Use several fingers if you like"), prize: msg("Fastest fingers") },
  green: { title: msg("Green light"), how: msg("Tap the moment your phone turns green"), prize: msg("Nerves of steel") },
  five: { title: msg("Five seconds"), how: msg("Stop the clock at exactly 5.00. The digits will disappear soon"), prize: msg("Human stopwatch") },
  half: { title: msg("Fair share"), how: msg("Drag the knife and cut everything into two equal parts"), prize: msg("Eye like a laser") },
  count: { title: msg("Red birds"), how: msg("Watch the big screen and count only the red birds"), prize: msg("Chief bird counter") },
  memo: { title: msg("Lights"), how: msg("Remember the order of the lights and repeat it"), prize: msg("Memory of an elephant") },
  snow: { title: msg("Moles"), how: msg("Tap the moles. Hitting the cat costs a point"), prize: msg("Terror of the moles") },
  color: { title: msg("Ink"), how: msg("Tap the colour the word is written in. Don't read the word"), prize: msg("Master of ink") },
  math: { title: msg("Quick sums"), how: msg("Count all the things in the sum and tap the answer"), prize: msg("Pocket calculator") },
  catch: { title: msg("Behind the curtain"), how: msg("Tap when the ball behind the curtain reaches the line"), prize: msg("Ball whisperer") },
  pairs: { title: msg("Pairs"), how: msg("Turn two cards at a time. Who finds all six pairs first?"), prize: msg("Photographic memory") },
  odd: { title: msg("Odd one out"), how: msg("One picture is not like the others. Find it and tap it"), prize: msg("Eagle eyes") },
};

export const TAP_MS = 12_000, TAP_RATE = 16;
export const GREEN_TRIES = 3, GREEN_MAX = 1000, GREEN_MIN = 100;
export const FIVE_TRIES = 2, FIVE_MS = 5000, FIVE_MAX = 12_000;
export const MEMO_MAX = 9;
export const SNOW_MS = 1000, SNOW_COUNT = 18, SNOW_CATS = 4;
export const COLORS = [msg("RED"), msg("BLUE"), msg("YELLOW"), msg("GREEN")];
export const COLOR_COUNT = 12, MATH_COUNT = 8, PAIR_COUNT = 6;
export const FALL_LIMIT = 1200; // extra ms after the ball passes the line
export type Prompt = { word: number; ink: number } | { terms: number[]; options: number[] };
export function solution(p: Prompt) {
  return "ink" in p ? p.ink : p.options.indexOf(p.terms.reduce((a, b) => a + b, 0));
}
export const ODD_SIZES = [2, 2, 3, 3, 4, 4, 5, 5], ODD_TIERS = [0, 0, 0, 1, 1, 2, 2, 2];
export const PICS = ["cactus", "mole", "sock", "lolly", "gift", "penguin", "house", "cup"] as const;
export type Pic = (typeof PICS)[number];
export interface Grid { n: number; pic: Pic; tier: number; at: number }

// ---------- shapes to cut, on a 100×75 sheet ----------
export type ShapeKind = "pie" | "gift" | "sausage";
export interface Shape { kind: ShapeKind; p: number[] } // x0,y0,x1,y1…
export const SHEET_W = 100, SHEET_H = 75;
const r1 = (x: number) => Math.round(x * 10) / 10;

export function makeShape(kind: ShapeKind, rnd: () => number): Shape {
  const p: number[] = [];
  if (kind === "pie") {
    // Somebody has already had a slice.
    const from = -0.9 + rnd() * 0.9, gap = 0.95 + rnd() * 0.45;
    for (let i = 0; i <= 44; i++) { const a = from + gap + ((Math.PI * 2 - gap) * i) / 44; p.push(50 + Math.cos(a) * 34, 37.5 + Math.sin(a) * 34); }
    p.push(50 + Math.cos(from + gap / 2) * 4, 37.5 + Math.sin(from + gap / 2) * 4);
  } else if (kind === "gift") {
    p.push(10 + rnd() * 5, 8 + rnd() * 5, 86 + rnd() * 5, 26 + rnd() * 9, 80 + rnd() * 6, 58 + rnd() * 5, 18 + rnd() * 5, 66 + rnd() * 5);
  } else {
    const bend = 13 + rnd() * 6, thin = 8 + rnd() * 2, fat = 17 + rnd() * 3, top: number[] = [], low: number[] = [];
    for (let i = 0; i <= 30; i++) {
      const t = i / 30, x = 9 + 82 * t, y = 31 + bend * Math.sin(Math.PI * t), dy = (bend * Math.PI * Math.cos(Math.PI * t)) / 82, l = Math.hypot(1, dy);
      const r = (thin + (fat - thin) * t) * Math.sqrt(Math.max(1 - Math.abs(2 * t - 1) ** 7, 0));
      top.push(x + (dy / l) * r, y - r / l); low.unshift(x - (dy / l) * r, y + r / l);
    }
    p.push(...top, ...low);
  }
  const mirror = rnd() < 0.5;
  return { kind, p: p.map((v, i) => r1(i % 2 === 0 && mirror ? SHEET_W - v : v)) };
}
const area = (p: number[]) => { let s = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; s += p[i] * p[j + 1] - p[j] * p[i + 1]; } return Math.abs(s) / 2; };
/** Share of the area to the left of a vertical cut, 0…1. */
export function leftShare(p: number[], x: number): number {
  const out: number[] = [];
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length, ax = p[i], ay = p[i + 1], bx = p[j], by = p[j + 1];
    if (ax <= x) out.push(ax, ay);
    if ((ax <= x) !== (bx <= x)) out.push(x, ay + ((by - ay) * (x - ax)) / (bx - ax));
  }
  return out.length < 6 ? 0 : area(out) / area(p);
}
