// Pieces used by both the TV and the phones.
import { num, t } from "../i18n.ts";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { GameFrame, PublicPlayer, RoomView, Timer } from "../../shared/types.ts";
import { onlyEmoji } from "../../shared/emoji.ts";
import { asset, net } from "../net.ts";
import { Icon } from "./icons.tsx";

export function Avatar({ p, size = 64, className = "", style }: { p?: Pick<PublicPlayer, "avatar" | "name"> & { color?: string; online?: boolean }; size?: number; className?: string; style?: CSSProperties }) {
  const [bad, setBad] = useState("");
  const a = p?.avatar;
  let src = a ? (a.kind === "char" ? `/art/a${a.id}.webp` : asset(a.url)) : "";
  if (bad === src) src = "/art/a0.webp";
  return (
    <span className={`avatar ${p?.online === false ? "is-off" : ""} ${className}`} style={{ width: size, height: size, borderColor: p?.color ?? "#fff", borderWidth: Math.max(3, Math.round(size * 0.055)), ...style }}>
      {src && <img src={src} alt="" draggable={false} onError={() => setBad(src)} />}
    </span>
  );
}

/** Seconds left, ticking locally against the server clock. */
export function useLeft(t: Timer): number {
  const calc = () => (t.endsAt === null ? t.left ?? t.total : Math.max(t.endsAt - net.now(), 0));
  const [ms, set] = useState(calc);
  useEffect(() => {
    set(calc());
    if (t.endsAt === null) return;
    const i = setInterval(() => set(calc()), 100);
    return () => clearInterval(i);
  }, [t.endsAt, t.left, t.total]);
  return ms;
}

/** The biggest size at which `n` faces fit into a box: with 24 guests anything may collect 23 votes. */
export function fitFaces(n: number, width: number, height: number, max = 74, gap = 10): number {
  for (let s = max; s > 24; s -= 2) if (Math.ceil(n / Math.max(1, Math.floor(width / (s + gap)))) * (s + gap) <= height) return s;
  return 24;
}
export const pts = (n: number) => t("{n} {n|point|points}", { n });
/** 482913 is read aloud as 482 913. */
export const spaced = (code: string) => (code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code);
export const find = (room: RoomView, id: string | null | undefined) => room.players.find((p) => p.id === id);

/** A number that counts up to its value. */
export function Count({ from = 0, to, ms = 900, delay = 0 }: { from?: number; to: number; ms?: number; delay?: number }) {
  const [v, set] = useState(from);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now() + delay;
    const step = (t: number) => { const k = Math.min(Math.max((t - t0) / ms, 0), 1); set(Math.round(from + (to - from) * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [from, to]);
  return <>{num(v)}</>;
}

/** Shrinks its text until it fits the box (both directions). */
export function Fit({ children, max, min = 18, className = "", style }: { children: ReactNode; max: number; min?: number; className?: string; style?: CSSProperties }) {
  const box = useRef<HTMLDivElement>(null), inner = useRef<HTMLDivElement>(null);
  if (typeof children === "string" && onlyEmoji(children)) max = Math.round(max * 1.7);
  const fit = () => {
    const b = box.current, i = inner.current;
    if (!b || !i) return;
    let lo = min, hi = max;
    i.style.fontSize = hi + "px";
    if (i.scrollWidth <= b.clientWidth + 1 && i.scrollHeight <= b.clientHeight + 1) return;
    while (hi - lo > 1) { const m = (lo + hi) / 2; i.style.fontSize = m + "px"; if (i.scrollWidth <= b.clientWidth + 1 && i.scrollHeight <= b.clientHeight + 1) lo = m; else hi = m; }
    i.style.fontSize = Math.floor(lo) + "px";
  };
  useLayoutEffect(fit);
  useEffect(() => { let on = true; (document as any).fonts?.ready?.then(() => on && fit()); return () => { on = false; }; }, []);
  return <div ref={box} className={`fit ${className}`} style={style}><div ref={inner} className="fit-in">{children}</div></div>;
}

// ---------- drawings ----------
/** p = x0,y0,x1,y1 and so on, on a 1000×1000 sheet. With `f` it is a paint bucket emptied at the only point of `p`. */
export interface Stroke { c: string; w: number; p: number[]; f?: 1 }
const SHEET = 800; // every screen paints on a sheet of the same size, so a fill stops at the same lines everywhere
export interface Sheet { c: HTMLCanvasElement; done: Stroke[] }
export const newSheet = (): Sheet => { const c = document.createElement("canvas"); c.width = c.height = SHEET; return { c, done: [] }; };

function line(g: CanvasRenderingContext2D, s: Stroke, k: number, pts: number) {
  g.lineCap = g.lineJoin = "round"; g.strokeStyle = g.fillStyle = s.c; g.lineWidth = s.w * k;
  const p = s.p;
  if (pts < 2) { g.beginPath(); g.arc(p[0] * k, p[1] * k, (s.w * k) / 2, 0, 7); g.fill(); return; }
  g.beginPath(); g.moveTo(p[0] * k, p[1] * k);
  for (let i = 1; i < pts - 1; i++) g.quadraticCurveTo(p[i * 2] * k, p[i * 2 + 1] * k, ((p[i * 2] + p[i * 2 + 2]) / 2) * k, ((p[i * 2 + 1] + p[i * 2 + 3]) / 2) * k);
  g.lineTo(p[pts * 2 - 2] * k, p[pts * 2 - 1] * k);
  g.stroke();
}
/** Scanline flood fill, then two pixels of growth so no pale seam is left along the soft edge of a line. */
function flood(g: CanvasRenderingContext2D, s: Stroke) {
  const N = SHEET, im = g.getImageData(0, 0, N, N), d = im.data, x0 = Math.min(N - 1, Math.round((s.p[0] * N) / 1000)), y0 = Math.min(N - 1, Math.round((s.p[1] * N) / 1000));
  const o = (y0 * N + x0) * 4, r = d[o], gr = d[o + 1], b = d[o + 2], C = [1, 3, 5].map((i) => parseInt(s.c.slice(i, i + 2), 16));
  const same = (i: number) => Math.abs(d[i * 4] - r) + Math.abs(d[i * 4 + 1] - gr) + Math.abs(d[i * 4 + 2] - b) < 90;
  const on = new Uint8Array(N * N), stack = [y0 * N + x0];
  while (stack.length) {
    const at = stack.pop()!, y = (at / N) | 0; let x = at - y * N;
    if (on[at]) continue;
    while (x > 0 && !on[y * N + x - 1] && same(y * N + x - 1)) x--;
    let up = false, down = false;
    for (; x < N; x++) {
      const i = y * N + x;
      if (on[i] || !same(i)) break;
      on[i] = 1;
      if (y > 0) { const ok = !on[i - N] && same(i - N); if (ok && !up) stack.push(i - N); up = ok; }
      if (y < N - 1) { const ok = !on[i + N] && same(i + N); if (ok && !down) stack.push(i + N); down = ok; }
    }
  }
  for (let q = 1; q <= 2; q++) for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; if (!on[i] && (on[i - 1] === q || on[i + 1] === q || on[i - N] === q || on[i + N] === q)) on[i] = q + 1; }
  for (let i = 0; i < on.length; i++) if (on[i]) { d[i * 4] = C[0]; d[i * 4 + 1] = C[1]; d[i * 4 + 2] = C[2]; }
  g.putImageData(im, 0, 0);
}
/** Finished strokes are kept on the sheet, so a long drawing costs no more per frame than a short one. */
export function paint(g: CanvasRenderingContext2D, strokes: Stroke[], size: number, sheet: Sheet, upto = Infinity) {
  const q = sheet.c.getContext("2d", { willReadFrequently: true } as any) as CanvasRenderingContext2D;
  let n = 0, full = 0;
  while (full < strokes.length && n + strokes[full].p.length / 2 <= upto) n += strokes[full++].p.length / 2;
  if (!sheet.done.length || sheet.done.length > full || sheet.done.some((s, i) => s !== strokes[i])) { q.fillStyle = "#fff"; q.fillRect(0, 0, SHEET, SHEET); sheet.done = []; }
  for (let i = sheet.done.length; i < full; i++) { const s = strokes[i]; if (s.f) flood(q, s); else line(q, s, SHEET / 1000, s.p.length / 2); sheet.done.push(s); }
  g.imageSmoothingQuality = "high"; g.drawImage(sheet.c, 0, 0, size, size);
  const half = strokes[full]; if (half && upto > n && !half.f) line(g, half, size / 1000, Math.min(half.p.length / 2, upto - n));
}
/** Shows a drawing; with `ms` it is redrawn stroke by stroke. */
export function Drawing({ strokes, size, ms = 0, wait = 0, className = "" }: { strokes: Stroke[] | null; size: number; ms?: number; wait?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current, g = c?.getContext("2d");
    if (!c || !g || !strokes) return;
    const px = Math.round(size * Math.min(devicePixelRatio || 1, 2));
    c.width = c.height = px;
    const sheet = newSheet();
    const total = strokes.reduce((a, s) => a + s.p.length / 2, 0);
    if (!ms || !total) return paint(g, strokes, px, sheet);
    let raf = 0; const t0 = performance.now() + wait;
    const step = (t: number) => { if (t < t0) { raf = requestAnimationFrame(step); return; } const k = Math.min((t - t0) / ms, 1); paint(g, strokes, px, sheet, Math.ceil(k * total)); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [strokes, size, ms]);
  return <canvas ref={ref} className={`drawing ${className}`} style={{ width: size, height: size }} />;
}

export function Confetti({ n = 70 }: { n?: number }) {
  const [bits] = useState(() => Array.from({ length: n }, (_, i) => ({ x: Math.random() * 100, d: Math.random() * 2.5, t: 2.8 + Math.random() * 2.5, c: ["#ffd166", "#ef476f", "#06d6a0", "#4cc9f0", "#fff", "#b388ff"][i % 6], r: Math.random() * 360, w: 8 + Math.random() * 12 })));
  return <div className="confetti" aria-hidden="true">{bits.map((b, i) => <i key={i} style={{ left: b.x + "%", width: b.w, height: b.w * 0.5, background: b.c, animationDelay: b.d + "s", animationDuration: b.t + "s", ["--r" as any]: `${b.r}deg` }} />)}</div>;
}

export function Specks({ n = 40 }: { n?: number }) {
  const [f] = useState(() => Array.from({ length: n }, () => ({ x: Math.random() * 100, s: 3 + Math.random() * 8, t: 9 + Math.random() * 14, d: -Math.random() * 20, o: 0.25 + Math.random() * 0.6 })));
  return <div className="specks" aria-hidden="true">{f.map((b, i) => <i key={i} style={{ left: b.x + "%", width: b.s, height: b.s, opacity: b.o, animationDuration: b.t + "s", animationDelay: b.d + "s" }} />)}</div>;
}

export type GameProps = { g: GameFrame; room: RoomView };
export { Icon };
