// Pixel art as text: every letter is a colour, a dot is transparent. Drawn as crisp SVG paths, so it scales to any size.
import type { CSSProperties } from "react";
import type { Pic } from "./parts.ts";

type Pal = Record<string, string>;
const PAL: Pal = {
  k: "#1b0a33", w: "#ffffff", g: "#c3cbf0", d: "#7c80b8", D: "#3f3672", r: "#ff3b4e", R: "#b3153c", p: "#ff4fa8", P: "#b8206f", c: "#3be4ff", C: "#1a86cf",
  l: "#a8ff3e", L: "#38b54a", G: "#146b45", y: "#ffe04a", Y: "#e8961f", o: "#ff8a2b", b: "#9a5c34", B: "#5e3420", s: "#ffd3ac", S: "#e59a72",
};
interface Sprite { rows: string[]; pal?: Pal }
const px = (art: string, pal?: Pal): Sprite => { const rows = art.split("\n").filter((r) => r.length); const w = Math.max(...rows.map((r) => r.length)); return { rows: rows.map((r) => r.padEnd(w, ".")), ...(pal ? { pal } : {}) }; };

const SPRITES: Record<string, Sprite> = {
  cactus: px(`
......4444.....
.....444444....
......kkkk.....
.....kLllLk....
.....kLllLk....
.kk..kLllLk....
kLlk.k1llLk....
kLlk.kLllLk.kk.
kLlk.kLl1LkkLlk
kLlkkkLllLkkLlk
kLllLLLllLkkLlk
.kLlllLllLLLLlk
..kkkk1llLlllk.
.....kLllLkkk..
.....kLl1Lk....
.....kLllLk....
...kkkkkkkkkk..
...k33333333k..
....k222222k...
....k222222k...
.....k2222k....
.....kkkkkk....`, { 1: "#ffffff", 2: "#e0603a", 3: "#ff8a5c", 4: "#ff4fa8" }),
  mole: px(`
.....kkkkkk.....
...kkbbbbbbkk...
..kbbbbbbbbbbk..
.kbbbbbbbbbbbbk.
.kbbkkbbbbkkbbk.
.kbbkwbbbbkwbbk.
.kbbbbbppbbbbbk.
.kbssssppssssbk.
.kbsssskkssssbk.
.kbbssswwsssbbk.
kkkbbssssssbbkkk
kssk1111111ksssk
ksk11bbbbbb11ksk
.kk1bbbbbbbb1kk.
..kbbbbbbbbbbk..
..kBBBBBBBBBBk..`, { 1: "#ff3b4e" }),
  sock: px(`
...kkkkkkkk...
...k111111k...
...k111111k...
...kkkkkkkk...
...kwwwwwwk...
...k222222k...
...kwwwwwwk...
...k222222k...
...kwwwwwwk...
..kk222222k...
.k3kwwwwwwwkk.
.k33222222222k
.k333wwwwww33k
..k3322222333k
...kkkkkkkkkk.`, { 1: "#3be4ff", 2: "#ff4fa8", 3: "#ffe04a" }),
  lolly: px(`
....kkkkkk....
..kk111111kk..
.k1122222211k.
.k1211111121k.
k121122221121k
k121211112121k
k121212212121k
k121212112121k
k121122212121k
.k1211111221k.
.k1122222211k.
..kk111111kk..
....kkkkkk....
......ww......
......wg......
......wg......
......wg......
......wg......
......wg......`, { 1: "#ff4fa8", 2: "#ffffff" }),
  snail: px(`
..........kkkkkkk.........
........kk1111111kk.......
.......k112222222211k.....
......k11211111111211k....
.....k1121122222211211k...
.....k1121211111211211k...
.....k112121122121121k.k.k
.....k112121121211211k.k.k
.....k11211222211211kkskks
.....k1121111111121ksssssk
......k11222222221ksswkwsk
.......k111111111kssskskSk
...kkkkskkkkkkkkksssssssSk
.kksssssssssssssssssssSSk.
kSSSSSSSSSSSSSSSSSSSSSSk..
kkkkkkkkkkkkkkkkkkkkkkk...`, { 1: "#ff4fa8", 2: "#ffffff" }),
  hill: px(`
......LL..l.......
....bbbbLbbb......
...bbSbbbbbbbb....
..bbbbbbBbbbSbb...
.bbBbbbbbbbbbbbb..
bbbbbbSbbbbBbbbbbb
BbbBbbbbbbbbbbSbbB
BBBBBBBBBBBBBBBBBB`),
  moon: px(`
....kkkkk...
..kkyyyyk...
.kyyyyyk....
.kyywyk.....
kyyyyyk.....
kyyyyyk.....
kyyyyyyk....
kyyyyyyykkkk
.kyyyyyyyyyk
.kYyyyyyyyYk
..kkYYYYYkk.
....kkkkk...`, { y: "#3be4ff", Y: "#1a86cf" }),
  clover: px(`
...kkk.kkk...
..kllLkllLk..
.kllllLllllk.
.klllllllllk.
..klllLlllk..
.kkllLLLllkk.
klllLLGLLlllk
kllllLGLllllk
.kLlllGlllLk.
..kkkkGkkkk..
.....kGk.....
......kGk....
......kGk....
.......k.....`),
  cat: px(`
..kk........kk..
..kok......kok..
..ksokkkkkkosk..
..ksoobbbboosk..
.kboobooooboobk.
.koowwkookwwook.
.koowwkookwwook.
kksoooowpwoooosk
.kooswwwkwwwsok.
kkoswwkkwkkwwskk
..kosswwwwwsok..
...kcccccccck...
..kCCccyyccCCk..
.kosokoyyokosok.
.kwwwkooookwwwk.
..kkkkkkkkkkkk..`),
  orange: px(`
........LLLGG..
.......LllLG...
......bGGG.....
....kkbkkkk....
..kkyyyyyookk..
.koyywwyoooork.
.koywyoooooork.
kooyyooooooorrk
koooooooyooorrk
kooyooooooyorrk
.kooooooooorrk.
.krooooooorrrk.
..kkrrrrrrrkk..
....kkkkkkk....`, { r: "#d55417" }),
  ball: px(`
.....YYY.....
.....Y.Y.....
....kyyyk....
...kccccck...
..kcwwcccCk..
.kcwwccccCCk.
.kccccccCCCk.
.kwwcwwcwwCk.
.kccwccwCCCk.
.kccccCCCCCk.
..kcCCCCCCk..
...kCCCCCk...
....kkkkk....`),
  gift: px(`
...111....111..
..11.11..11.11.
..1...1111...1.
...1111221111..
kkkkkkk11kkkkkk
kppppp1111ppppk
kppppp1111ppppk
kkkkkk1111kkkkk
.kp3pp1111pppk.
.kpppp1111pppk.
.kp3pp1111p3pk.
.kpppp1111pppk.
.k11111111111k.
.k11111111111k.
.kpppp1111pppk.
.kp3pp1111p3Pk.
.kpppp1111PPPk.
.kkkkkkkkkkkkk.`, { 1: "#3be4ff", 2: "#1a86cf", 3: "#ffe04a" }),
  penguin: px(`
.....kkkkkk....
....kDDDDDDk...
...kDDDDDDDDk..
...kDwwDDwwDk..
...kDwkwwkwDk..
...kDwwoowwDk..
...kDwooooDDk..
...k11111111k..
..kD11111111Dk.
.kDDwwwww11wDDk
.kDkwwwww11wkDk
.kDkwwwwwwwwkDk
.kDkwwwwwwwwkDk
.kkkwwwwwwwwkkk
...kDwwwwwwDk..
....kkkkkkkk...
...ooook.oooo..`, { 1: "#ff4fa8" }),
  house: px(`
..........kkk..
.....kk...k1k..
....kwwk..k1k..
...kwwwwk.k1k..
..kwwwwwwkk1k..
.kwwRRRRwwkkk..
kwwRRRRRRwwk...
kwRRRRRRRRwwk..
kkRRRRRRRRRwwk.
.kbbbbbbbbbkkk.
.kbbbbbbbbbbbk.
.kb222bb3333bk.
.kb222bb3333bk.
.kb222bb3333bk.
.kbbbbbb3333bk.
.kbbbbbb3Y33bk.
.kbbbbbb3333bk.
kwwwwwwwwwwwwwk`, { 1: "#c3cbf0", 2: "#ffe04a", 3: "#1a86cf" }),
  cup: px(`
....g....g.....
...g....g......
....g....g.....
...g....g......
...............
kkkkkkkkkkk....
k33ww33w33k....
kCCCCCCCCCkkk..
kCCCCCCCCCk..k.
kCC11C11CCk..k.
kC1111111Ck..k.
kC1111111Ck..k.
kCC11111CCk.kk.
kCCC111CCCkkk..
kCCCC1CCCCk....
kCCCCCCCCCk....
.kkkkkkkkk.....`, { 1: "#ff4fa8", 3: "#e59a72", C: "#3bb4f2" }),
  bird: px(`
............kkkk...
...........k1111k..
..........k111111k.
..........k11w1111k
.........k2114411kk
k.......k22331111oo
kkk....k22333331kk.
k11kkkk222333333k..
.k111k22223333333k.
..kk11222223333333k
....k222222333333k.
.....k22222233333k.
......kk44444333k..
........kkkkkkkk...
..........Y..Y.....`),
  wingUp: px(`
kk.......
k2kk.....
k222k....
.k2522k..
.k25222k.
..k25222k
..k22522k
...k2222k
....kkkk.`),
  wingDown: px(`
.kkkkk...
k22222k..
k252222k.
k225222k.
.k22522k.
.k22252k.
..k2222k.
...k222k.
....kkk..`),
  hand: px(`
....kk.......
...kwwk......
...kwwk......
...kwwk......
...kwwkkk....
...kwwkwwkkk.
...kwwkwwkwwk
.kkkwwwwwwwwk
kwwkwwwwwwwwk
kwwwwwwwwwwwk
.kwwwwwwwwwwk
..kwwwwwwwwgk
..kwwwwwwwggk
...kwwwwwggk.
...kkkkkkkkk.
...kpppppppk.
...kkkkkkkkk.`),
  stop: px(`
....kkkkkk....
...kwwwwwwk...
..kwwwwwwwwk..
.kwwwwwwwwwwk.
kwwwwwwwwwwwwk
kwwwwwwwwwwwwk
kwkkkkkkkkkkwk
kwkkkkkkkkkkwk
kwwwwwwwwwwwwk
kwwwwwwwwwwwwk
.kwwwwwwwwwwk.
..kwwwwwwwwk..
...kwwwwwwk...
....kkkkkk....`),
  crown: px(`
y.....y.....y
yy...yyy...yy
yyy.yyyyy.yyy
yyyyyyyyyyyyy
yypyyycyyypyy
yyyyyyyyyyyyy
YYYYYYYYYYYYY`),
  heart: px(`
.rr...rr.
rrrr.rrrr
rwrrrrrrr
rrrrrrrrr
.rrrrrrR.
..rrrrR..
...rrR...
....R....`),
  check: px(`
........ll
.......lll
......lll.
ll...lll..
lll.lll...
.lllll....
..lll.....
...l......`),
  cross: px(`
rr....rr
rrr..rrr
.rrrrrr.
..rrrr..
..rrrr..
.rrrrrr.
rrr..rrr
rr....rr`),
  star: px(`
....yy....
....yy....
...yyyy...
yyyyyyyyyy
.yyyyyyyy.
..yyyyyy..
..yyyyyy..
.yyy..yyy.
.yy....yy.`),
  bell: px(`
.....yy.....
....yyyy....
...yywyyy...
..yywyyyyy..
..yywyyyyy..
..yywyyyyy..
..yyyyyyYy..
.yyyyyyyYYy.
yyyyyyyyyYYy
.....oo.....`),
};

const cache = new Map<string, { w: number; h: number; parts: [string, string][] }>();
/** One path per letter: horizontal runs of the same colour become one rectangle. */
function build(n: string) {
  let c = cache.get(n);
  if (!c) {
    const rows = SPRITES[n].rows, by: Record<string, string> = {};
    rows.forEach((r, y) => { for (let x = 0; x < r.length;) { const ch = r[x]; let e = x + 1; while (r[e] === ch) e++; if (ch !== ".") by[ch] = (by[ch] ?? "") + `M${x} ${y}h${e - x}v1h${x - e}z`; x = e; } });
    c = { w: rows[0].length, h: rows.length, parts: Object.entries(by) };
    cache.set(n, c);
  }
  return c;
}
/** `size` is the width; the height follows. With `box` the sprite is centred in a square instead. */
export function Px({ n, size, pal, box, className = "", style }: { n: string; size?: number | string; pal?: Pal; box?: boolean; className?: string; style?: CSSProperties }) {
  const { w, h, parts } = build(n), base = SPRITES[n].pal, m = Math.max(w, h);
  return (
    <svg className={`px ${className}`} viewBox={box ? `${(w - m) / 2} ${(h - m) / 2} ${m} ${m}` : `0 0 ${w} ${h}`} shapeRendering="crispEdges" aria-hidden="true"
      style={{ width: size, ...(typeof size === "number" && !box ? { height: (size * h) / w } : typeof size === "number" ? { height: size } : {}), ...style }}>
      {parts.map(([ch, d]) => <path key={ch} d={d} fill={pal?.[ch] ?? base?.[ch] ?? PAL[ch] ?? "#f0f"} />)}
    </svg>
  );
}

// ---------- birds: one silhouette, different feathers ----------
// 1 head, 2 back and wing, 3 breast, 4 cheek and belly, 5 wing stripe
export const BIRDS: Pal[] = [
  { 1: "#2a2348", 2: "#8d9bd6", 3: "#ff2f43", 4: "#ff2f43", 5: "#ffffff" }, // снегирь
  { 1: "#20306e", 2: "#6fae5a", 3: "#ffe23c", 4: "#ffffff", 5: "#dff3ff" }, // синица
  { 1: "#8a4f2c", 2: "#a96f42", 3: "#ecd2ae", 4: "#ecd2ae", 5: "#5e3420" }, // воробей
  { 1: "#1f8fe0", 2: "#2fb6f5", 3: "#ffffff", 4: "#ffffff", 5: "#1467b8" }, // синяя птица
];
export function Bird({ k, size, still }: { k: number; size: number | string; still?: boolean }) {
  return (
    <span className={`ar-bird ${still ? "is-still" : ""}`} style={{ width: "1em", fontSize: size }}>
      <Px n="bird" pal={BIRDS[k]} size="1em" />
      <Px n="wingUp" pal={BIRDS[k]} size=".47em" className="wu" />
      <Px n="wingDown" pal={BIRDS[k]} size=".47em" className="wd" />
    </span>
  );
}

// ---------- odd one out: how the odd picture differs, from obvious to subtle ----------
type Diff = { t?: string; p?: Pal };
const flip = { t: "scaleX(-1)" }, down = { t: "rotate(180deg)" };
const DIFF: Record<Pic, [Diff, Diff, Diff]> = {
  cactus: [{ p: { 4: "#ffe04a" } }, flip, { p: { 1: "#38b54a" } }],
  mole: [{ p: { 1: "#3be4ff" } }, { p: { p: "#ff8a2b" } }, { p: { B: "#9a5c34" } }],
  sock: [flip, { p: { 1: "#a8ff3e" } }, { p: { 3: "#ff8a2b" } }],
  lolly: [down, flip, { p: { g: "#ffffff" } }],
  gift: [{ p: { p: "#9a5cff" } }, { p: { 1: "#a8ff3e", 2: "#38b54a" } }, { p: { 1: "#8fa8ff" } }],
  penguin: [{ p: { 1: "#a8ff3e" } }, { p: { o: "#ff3b4e" } }, { t: "rotate(-13deg)" }],
  house: [flip, { p: { 2: "#5e3420" } }, { p: { 3: "#38b54a" } }],
  cup: [flip, { p: { 1: "#3bb4f2" } }, { p: { 1: "#ffa3d2" } }],
};
export function OddPic({ pic, tier, odd, size }: { pic: Pic; tier: number; odd: boolean; size?: number | string }) {
  const d = odd ? DIFF[pic][tier] : null;
  return <Px n={pic} box size={size} pal={d?.p} style={d?.t ? { transform: d.t } : undefined} />;
}
