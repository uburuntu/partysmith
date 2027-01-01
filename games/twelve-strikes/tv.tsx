import { dec, num, t } from "../../engine/web/i18n.ts";
import { memo, useMemo } from "react";
import { Avatar, find, Fit, Specks, useLeft } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import type { Timer } from "../../engine/shared/types.ts";
import { sfx, useStage } from "../../engine/web/tv/kit.tsx";
import { glue, Mark } from "./deco.tsx";
import "./style.css";

const ROMAN = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
const at = (deg: number, r: number) => { const a = ((deg - 90) * Math.PI) / 180; return [Math.cos(a) * r, Math.sin(a) * r] as const; };
const star = (n: number, R: number, r: number) => Array.from({ length: n * 2 }, (_, i) => at((i * 180) / n, i % 2 ? r : R).map((x) => x.toFixed(1)).join(",")).join(" ");
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** Everything that never moves, 480×880 with the dial centred at 240,392. */
const Tower = memo(function Tower() {
  const block = (x: number, y: number, w: number, h: number) => <g><rect x={x} y={y} width={w} height={h} fill="url(#ck-stone)" stroke="#e9bd5b" strokeWidth="3" /><rect x={x + 8} y={y + 8} width={w - 16} height={h - 16} fill="none" stroke="#e9bd5b" strokeWidth="1.2" opacity=".65" /></g>;
  const flute = (x: number, y: number, h: number) => <rect x={x} y={y} width="9" height={h} fill="url(#ck-lit)" />;
  return (
    <svg className="ck-tower" width="480" height="880" viewBox="0 0 480 880" aria-hidden="true">
      <defs>
        <linearGradient id="ck-stone" x1="0" x2="1"><stop offset="0" stopColor="#0d1c4c" /><stop offset=".5" stopColor="#223a80" /><stop offset="1" stopColor="#0b1840" /></linearGradient>
        <linearGradient id="ck-lit" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#ffe9a8" /><stop offset="1" stopColor="#c98a2b" stopOpacity=".25" /></linearGradient>
        <linearGradient id="ck-gold" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stopColor="#fff0b8" /><stop offset=".45" stopColor="#e2ad48" /><stop offset="1" stopColor="#a86c1c" /></linearGradient>
        <radialGradient id="ck-face"><stop offset="0" stopColor="#fffdf0" /><stop offset=".7" stopColor="#ffeebb" /><stop offset="1" stopColor="#f3cd78" /></radialGradient>
        <radialGradient id="ck-in" cx=".5" cy=".35" r=".8"><stop offset="0" stopColor="#ffcf6b" /><stop offset=".55" stopColor="#a8601a" /><stop offset="1" stopColor="#2b1430" /></radialGradient>
      </defs>
      {block(224, 74, 32, 50)}{block(196, 112, 88, 46)}{block(152, 146, 176, 48)}{block(96, 180, 288, 70)}
      {[214, 235, 256].map((x) => flute(x, 122, 26))}{range(7).map((i) => <g key={i}>{flute(170 + i * 22, 156, 28)}</g>)}
      {block(22, 330, 60, 300)}{block(398, 330, 60, 300)}{range(3).map((i) => <g key={i}>{flute(36 + i * 12, 350, 250)}{flute(411 + i * 12, 350, 250)}</g>)}
      {block(60, 214, 360, 416)}
      {[[60, 1], [420, -1]].map(([x, k]) => <g key={x} transform={`translate(${x} 214) scale(${k} 1)`} stroke="#e9bd5b" strokeWidth="2.4" fill="none" opacity=".9">{range(6).map((i) => { const [a, b] = at(98 + i * 15, 66); return <path key={i} d={`M12 12L${12 + a} ${12 + b}`} />; })}<path d="M80 12A68 68 0 0112 80" /></g>)}
      <circle cx="240" cy="392" r="196" fill="#091233" stroke="url(#ck-gold)" strokeWidth="7" /><circle cx="240" cy="392" r="164" fill="url(#ck-face)" stroke="url(#ck-gold)" strokeWidth="9" />
      <g transform="translate(240 392)">
        <circle r="151" fill="none" stroke="#1b2b63" strokeWidth="1.5" /><circle r="104" fill="none" stroke="#c4923a" strokeWidth="1.5" />
        {range(60).map((i) => { const [x, y] = at(i * 6, 151), [u, w] = at(i * 6, i % 5 ? 144 : 138); return <path key={i} d={`M${x} ${y}L${u} ${w}`} stroke="#1b2b63" strokeWidth={i % 5 ? 2 : 5} />; })}
        {ROMAN.map((r, i) => <text key={r} className="ck-num" transform={`rotate(${i * 30}) translate(0 -107)`} textAnchor="middle">{r}</text>)}
        <polygon points={star(16, 96, 30)} fill="#e7b654" opacity=".34" /><polygon points={star(8, 62, 26)} fill="#d79a35" opacity=".38" />
      </g>
      {block(40, 824, 400, 56)}{block(66, 796, 348, 40)}
      {block(92, 606, 296, 194)}<rect x="60" y="604" width="360" height="26" fill="url(#ck-gold)" />
      {[[112, 0], [326, 0]].map(([x]) => <g key={x}><path d={`M${x} 790V690a21 21 0 0142 0v100z`} fill="url(#ck-lit)" stroke="#e9bd5b" strokeWidth="2.5" /><path d={`M${x + 21} 670v120M${x} 730h42`} stroke="#5a3513" strokeWidth="2.5" /></g>)}
      <path d="M174 798V706a66 66 0 01132 0v92z" fill="url(#ck-in)" stroke="url(#ck-gold)" strokeWidth="6" />
      {range(7).map((i) => { const [x, y] = at(-72 + i * 24, 60), [u, w] = at(-72 + i * 24, 30); return <path key={i} d={`M${240 + x} ${706 + y}L${240 + u} ${706 + w}`} stroke="#ffe6a0" strokeWidth="2" opacity=".7" />; })}
    </svg>
  );
});

const Hands = memo(function Hands({ min }: { min: number }) {
  return (
    <div className="ck-hands">
      <svg className="ck-hand" viewBox="-160 -160 320 320" style={{ transform: `rotate(${330 + min / 2}deg)` }}><path d="M-6 26L-8 -20Q-22 -52 0 -98Q22 -52 8 -20L6 26z" fill="#14235a" stroke="#c4923a" strokeWidth="2.5" /></svg>
      <svg className="ck-hand" viewBox="-160 -160 320 320" style={{ transform: `rotate(${min * 6}deg)` }}><path d="M-5 34L-7 -70Q-13 -96 0 -143Q13 -96 7 -70L5 34z" fill="#14235a" stroke="#c4923a" strokeWidth="2.5" /></svg>
      <svg className="ck-hand is-sec" viewBox="-160 -160 320 320"><path d="M-1.8 40L-1.2 -138H1.2L1.8 40z" fill="#c62845" /><circle cy="-104" r="7" fill="none" stroke="#c62845" strokeWidth="3" /><circle r="11" fill="#e2ad48" stroke="#14235a" strokeWidth="3" /></svg>
    </div>
  );
});

/** Twelve lamps around the dial, one per stroke. */
function Lamps({ lit, now }: { lit: number; now: number }) {
  return <div className="ck-lamps">{range(12).map((i) => { const [x, y] = at((i + 1) * 30, 180); return <i key={i} className={i < lit ? "is-lit" : i === now ? "is-now" : ""} style={{ transform: `translate(${x}px, ${y}px)` }} />; })}</div>;
}

/** Sleeping rooftops along the bottom edge. */
const Town = memo(function Town() {
  const houses = useMemo(() => { let x = -20, k = 7; const r = () => ((k = (k * 73 + 41) % 997) / 997), out: { x: number; w: number; h: number; t: number; win: number[] }[] = []; while (x < 1920) { const w = 90 + r() * 90, h = 95 + r() * 95; out.push({ x, w, h, t: Math.floor(r() * 3), win: range(12).map(r) }); x += w + r() * 14; } return out; }, []);
  return (
    <svg className="ck-town" width="1920" height="260" viewBox="0 0 1920 260" aria-hidden="true">
      {houses.map((b, i) => {
        const y = 260 - b.h, m = b.x + b.w / 2;
        const roof = b.t === 0 ? `M${b.x - 6} ${y}L${m} ${y - 46}L${b.x + b.w + 6} ${y}z` : b.t === 1 ? `M${b.x} ${y}h18v-16h18v-16h${b.w - 72}v16h18v16h18z` : `M${b.x} ${y}Q${m} ${y - 56} ${b.x + b.w} ${y}z`;
        return <g key={i}><path d={roof} fill="#12215a" stroke="#dbe8ff" strokeOpacity=".55" strokeWidth="3" /><rect x={b.x} y={y} width={b.w} height={b.h} fill="#0c1846" />{b.win.map((o, j) => o > 0.45 && <rect key={j} x={b.x + 16 + (j % 3) * ((b.w - 32) / 3)} y={y + 16 + Math.floor(j / 3) * 34} width="13" height="19" fill="#ffc862" opacity={0.35 + o * 0.5} />)}</g>;
      })}
      <path d="M0 260V236Q240 206 520 232T1040 226T1560 234T1920 220V260z" fill="#dce9ff" opacity=".22" />
    </svg>
  );
});

const SPARKS: [number, number, number, string][] = [[-10, 40, 0, "#ffd76e"], [430, 70, 0.35, "#ff8fa3"], [120, -60, 0.8, "#9fe8ff"], [860, -40, 1.2, "#ffd76e"], [1400, 20, 1.7, "#c9a7ff"], [40, 260, 2.2, "#fff3c4"], [1640, -30, 2.6, "#8ff0c0"], [470, 0, 3.1, "#ffd76e"], [1150, -50, 3.5, "#ff8fa3"], [-20, 90, 4.1, "#9fe8ff"]];
function Salute() {
  return <div className="ck-salute">{SPARKS.map(([x, y, d, c], i) => <span key={i} style={{ left: x, top: y, color: c }}>{range(24).map((k) => <i key={k} style={{ transform: `rotate(${k * 15}deg)` }}><b className={k % 2 ? "is-in" : ""} style={{ animationDelay: `${d}s` }} /></i>)}</span>)}</div>;
}

/** What a right answer is worth at this very moment. */
function Worth({ timer, k }: { timer: Timer; k: number }) {
  const left = useLeft(timer), speed = 1 - Math.min(Math.max(timer.total - left, 0) / 22_000, 1);
  return (
    <div className="ck-worth">
      <span>{t("A right answer now pays")}</span>
      <div className="ck-bar"><i style={{ transform: `scaleX(${0.5 + speed / 2})` }} /><u /></div>
      <b>{num((500 + Math.round(speed * 50) * 10) * k)}</b>
    </div>
  );
}

const secs = (ms: number) => t("{s} s", { s: dec(ms / 1000, 1) });

export function Tv({ g, room }: GameProps) {
  const v = g.v, open = g.phase === "reveal";
  const step = useStage(open ? [350, 1100, 2000] : [], g.key, (i) => {
    if (i === 1) sfx("reveal"); else if (i === 2) sfx("pop"); else if (v.last) { sfx("clock"); sfx("firework"); setTimeout(() => sfx("firework"), 1700); } else sfx("tick");
  });
  if (!v?.opts) return null;
  const done = open && step > 2, min = 48 + v.n - (done ? 0 : 1), midnight = min === 60, shown = open && step > 0;
  return (
    <div className="ck">
      <div className="ck-sky"><i className="ck-halo" /><Specks n={26} /><Town /></div>
      <div className={`ck-clock ${midnight ? "is-twelve" : ""}`}>
        <Tower />
        <svg className="ck-top" width="90" height="90" viewBox="-50 -50 100 100" aria-hidden="true"><polygon points={star(8, 48, 15)} fill="#ffd76e" /><polygon points={star(4, 34, 11)} fill="#fff8dc" /></svg>
        <Lamps lit={v.n - (done ? 0 : 1)} now={v.n - 1} />
        <Hands min={min} />
        <div className="ck-pend"><i /><b /></div>
        <b className="ck-time">{midnight ? "00:00" : `23:${min}`}</b>
      </div>
      <div className={`ck-r ${v.last ? "is-last" : ""}`} key={v.n}>
        <p className="ck-tag"><b>{v.last ? t("The twelfth strike") : t("Question {n} of {of}", { n: v.n, of: v.of })}</b><i /><span>{v.last ? t("Double points") : v.cat}</span></p>
        <div className="ck-q ck-frame"><Fit max={64} min={30} className="ck-qt">{glue(v.q)}</Fit></div>
        <div className="ck-opts">
          {v.opts.map((o: string, i: number) => {
            const who: string[] = open && step > 1 ? v.picks[i] : [], hit = shown && i === v.right;
            return (
              <div key={i} className={`ck-o c${i} ${hit ? "is-hit" : shown ? "is-miss" : ""}`} style={{ animationDelay: `${0.25 + i * 0.12}s` }}>
                <div className="ck-o-in"><Mark i={i} size={92} /><Fit max={44} min={28} className="ck-ot">{glue(o)}</Fit></div>
                {who.length > 0 && <div className="ck-who">{who.map((p, k) => <span key={p} className={hit && v.fast?.pid === p ? "is-fast" : ""} style={{ animationDelay: `${k * 0.09}s` }}><Avatar p={find(room, p)} size={64} /></span>)}</div>}
              </div>
            );
          })}
        </div>
        {!open ? <Worth timer={g.timer} k={v.last ? 2 : 1} /> : (
          <div className={`ck-note ${step > 1 ? "on" : ""}`}>
            <Fit max={38} min={26} className="ck-c">{glue(v.c)}</Fit>
            {v.fast ? <div className="ck-fast"><Avatar p={find(room, v.fast.pid)} size={84} /><span><em>{g.players.length > 1 ? t("Fastest of all") : t("Right answer in")}</em><b>{g.players.length > 1 ? find(room, v.fast.pid)?.name : secs(v.fast.ms)}</b>{g.players.length > 1 && <em>{secs(v.fast.ms)}</em>}</span></div> : <div className="ck-fast"><span><b>{t("Nobody got it")}</b><em>{t("At least now we know")}</em></span></div>}
          </div>
        )}
      </div>
      {midnight && <Salute />}
    </div>
  );
}
