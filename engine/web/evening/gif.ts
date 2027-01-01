// A small GIF encoder. One palette of up to 64 colours for the whole film; every frame stores only the rectangle that
// changed, with untouched pixels transparent. That keeps a minute of drawing under a megabyte or so.
export interface Frame { data: Uint8ClampedArray; ms: number }

/** The most used colours, similar ones merged. Flat drawings need no dithering, which would only make the file heavier. */
function palette(frames: Uint8ClampedArray[], size: number): number[][] {
  const n = new Map<number, number>();
  for (const d of frames) for (let i = 0; i < d.length; i += 8) { const k = ((d[i] >> 2) << 12) | ((d[i + 1] >> 2) << 6) | (d[i + 2] >> 2); n.set(k, (n.get(k) ?? 0) + 1); }
  const list = [...n].sort((a, b) => b[1] - a[1]).map(([k]) => [(k >> 12) * 4 + 2, ((k >> 6) & 63) * 4 + 2, (k & 63) * 4 + 2]), out: number[][] = [];
  for (let gap = 900; out.length < size && gap > 20; gap /= 3) for (const c of list) { if (out.length >= size) break; if (out.every((o) => (o[0] - c[0]) ** 2 + (o[1] - c[1]) ** 2 + (o[2] - c[2]) ** 2 > gap)) out.push(c); }
  return out.map((c) => c.map((v) => (v > 250 ? 255 : v < 4 ? 0 : v)));
}
function lzw(px: Uint8Array, bits: number, out: number[]) {
  const clear = 1 << bits, end = clear + 1; let size = bits + 1, next = end + 1, acc = 0, have = 0, block: number[] = [], dict = new Map<number, number>();
  const put = (code: number) => { acc |= code << have; have += size; while (have >= 8) { block.push(acc & 255); acc >>= 8; have -= 8; if (block.length === 255) { out.push(255); for (const b of block) out.push(b); block = []; } } };
  out.push(bits); put(clear); let cur = px[0];
  for (let i = 1; i < px.length; i++) {
    const k = (cur << 8) | px[i], hit = dict.get(k);
    if (hit !== undefined) { cur = hit; continue; }
    put(cur);
    if (next === 4096) { put(clear); dict = new Map(); size = bits + 1; next = end + 1; } else { if (next === 1 << size) size++; dict.set(k, next++); }
    cur = px[i];
  }
  put(cur); put(end); if (have) block.push(acc & 255); if (block.length) { out.push(block.length); for (const b of block) out.push(b); } out.push(0);
}
export async function encode(w: number, h: number, frames: Frame[], progress?: (k: number) => void): Promise<Blob> {
  const bits = 6, CLEAR = 63, pal = palette(frames.filter((_, i) => i % 4 === 0 || i === frames.length - 1).map((f) => f.data), 63), out: number[] = [], short = (n: number) => out.push(n & 255, n >> 8), near = new Map<number, number>(), parts: Uint8Array[] = [];
  const index = (r: number, g: number, b: number) => { const k = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2); let at = near.get(k); if (at === undefined) { let best = Infinity; at = 0; for (let i = 0; i < pal.length; i++) { const c = pal[i], d = (c[0] - r) ** 2 + (c[1] - g) ** 2 + (c[2] - b) ** 2; if (d < best) { best = d; at = i; } } near.set(k, at); } return at; };
  for (const c of "GIF89a") out.push(c.charCodeAt(0));
  short(w); short(h); out.push(0x80 | 0x70 | (bits - 1), 0, 0); for (let i = 0; i < 64; i++) { const c = pal[i] ?? [0, 0, 0]; out.push(c[0], c[1], c[2]); }
  out.push(0x21, 0xff, 11); for (const c of "NETSCAPE2.0") out.push(c.charCodeAt(0)); out.push(3, 1, 0, 0, 0);
  let was: Uint8Array | null = null, debt = 0;
  for (let n = 0; n < frames.length; n++) {
    const d = frames[n].data, now = new Uint8Array(w * h); for (let i = 0, j = 0; j < now.length; i += 4, j++) now[j] = index(d[i], d[i + 1], d[i + 2]);
    let x0 = 0, y0 = 0, x1 = w - 1, y1 = h - 1;
    if (was) { x0 = w; y0 = h; x1 = -1; y1 = -1; for (let y = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, j++) if (now[j] !== was[j]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; } if (x1 < 0) x0 = y0 = x1 = y1 = 0; }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, px = new Uint8Array(bw * bh);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const j = (y + y0) * w + x + x0; px[y * bw + x] = was && was[j] === now[j] ? CLEAR : now[j]; }
    debt += frames[n].ms; const cs = Math.max(2, Math.round(debt / 10)); debt -= cs * 10;
    out.push(0x21, 0xf9, 4, was ? 0x05 : 0x04); short(cs); out.push(CLEAR, 0, 0x2c); short(x0); short(y0); short(bw); short(bh); out.push(0);
    lzw(px, bits, out); was = now; parts.push(new Uint8Array(out.splice(0)));
    progress?.((n + 1) / frames.length); if (n % 3 === 2) await new Promise((ok) => setTimeout(ok));
  }
  parts.push(new Uint8Array([0x3b])); return new Blob(parts as BlobPart[], { type: "image/gif" });
}
