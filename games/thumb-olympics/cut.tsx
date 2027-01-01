// Pixel pies: the polygon that is measured is also the one that is drawn, cell by cell.
import { useLayoutEffect, useRef } from "react";
import type { CSSProperties } from "react";
import { SHEET_H as H, SHEET_W as W } from "./parts.ts";
import type { Shape } from "./parts.ts";

const hex = (s: string) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const inside = (p: number[], x: number, y: number) => {
  let on = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > y) !== (p[j + 1] > y) && x < ((p[j] - p[i]) * (y - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) on = !on;
  return on;
};
/** How many cells deep each cell lies: 0 outside, 1 the outline. */
function depths(p: number[]): Uint8Array {
  const d = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d[y * W + x] = inside(p, x + 0.5, y + 0.5) ? 9 : 0;
  for (let n = 1; n < 9; n++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (d[i] === 9 && [x ? d[i - 1] : 0, x < W - 1 ? d[i + 1] : 0, y ? d[i - W] : 0, y < H - 1 ? d[i + W] : 0].some((v) => v === n - 1)) d[i] = n;
  }
  return d;
}
const noise = (x: number, y: number) => { const v = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return v - Math.floor(v); };
function colour(kind: Shape["kind"], x: number, y: number, d: number, light: boolean): string {
  if (d === 1) return "#1b0a33";
  if (kind === "pie") {
    if (d < 6) return d === 2 && light ? "#ffe3a1" : (x * 3 + y * 5) % 14 < 4 ? "#d98a35" : "#f3b45a";
    if (d === 6) return "#a3173a";
    const u = (x + y) % 15, v = (x - y + 150) % 15;
    if (u < 3 || v < 3) return u === 2 || v === 2 ? "#d98a35" : "#f6c06c";
    return noise(x >> 1, y >> 1) > 0.86 ? "#ff8fa6" : "#e0294c";
  }
  if (kind === "gift") {
    if (Math.abs((x * 0.32 + y) % 26 - 13) < 3.4) return Math.abs((x * 0.32 + y) % 26 - 13) < 1.2 ? "#b7f6ff" : "#3be4ff";
    if (d === 2) return light ? "#ff9fd0" : "#b8206f";
    return (x + 4 * Math.floor(y / 8)) % 11 < 2 && y % 8 < 2 ? "#ffe04a" : "#ff4fa8";
  }
  if (d === 2) return light ? "#ff9d8a" : "#8e2436";
  if (d === 4 && light) return "#ffc2b0";
  const n = noise(x >> 1, y >> 1);
  return n > 0.88 ? "#ffd9cc" : n < 0.08 ? "#a92f3f" : "#d6485a";
}

/** The part of the shape between `from` and `to` (sheet coordinates). */
export function Cake({ shape, from = 0, to = W, className = "", style }: { shape: Shape; from?: number; to?: number; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = shape.p.join();
  useLayoutEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g) return;
    const d = depths(shape.p), im = g.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = Math.max(Math.round(from), 0); x < Math.min(Math.round(to), W); x++) {
      const i = y * W + x;
      if (!d[i]) continue;
      const lit = y > 0 && x > 0 && d[i - W] <= d[i] && d[i + W] >= d[i], c = hex(colour(shape.kind, x, y, d[i], lit));
      im.data[i * 4] = c[0]; im.data[i * 4 + 1] = c[1]; im.data[i * 4 + 2] = c[2]; im.data[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }, [key, from, to]);
  return <canvas ref={ref} width={W} height={H} className={`ar-cake ${className}`} style={style} />;
}
