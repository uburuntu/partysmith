import { rich, t } from "../../engine/web/i18n.ts";
import { useMemo } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { PublicPlayer } from "../../engine/shared/types.ts";
import { Avatar, Confetti, find, Fit, Icon } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { sfx, useStage } from "../../engine/web/tv/kit.tsx";
import "./style.css";

const W = 1760, H = 906;
const TILT = [-4, 3, -2, 4, -3, 2, -4, 3, -2, 3];

/** Where everybody's polaroid hangs: two side columns and a bottom row around the question. */
function layout(n: number) {
  const side = n < 6 ? 0 : n < 9 ? 2 : 3, low = n - side * 2;
  const s = n < 5 ? 330 : n === 5 ? 270 : n < 8 ? 274 : n === 8 ? 232 : 200;
  const w = s + 36, h = Math.round(s * 1.2) + 34;
  const at: { x: number; y: number }[] = [];
  const col = (x: number) => { for (let i = 0; i < side; i++) at.push({ x, y: h / 2 + 22 + (i * (H - h - 34)) / (side - 1) }); };
  col(w / 2 + 6);
  const l = side ? w + 40 : 40, r = W - l;
  for (let i = 0; i < low; i++) at.push({ x: l + ((r - l) * (i + 0.5)) / low, y: H - h / 2 - 12 });
  col(W - w / 2 - 6);
  return { at, s, w, h, box: { left: l, width: r - l, height: H - h - 62 } };
}
/** Votes stick around the frame, never over the face. */
const SPOT = [[-0.18, -0.5], [0.18, -0.5], [-0.5, -0.4], [0.5, -0.4], [-0.52, -0.08], [0.52, -0.08], [-0.52, 0.24], [-0.42, 0.52], [0.32, 0.55], [-0.05, 0.55]];

function Burst({ size, h, n = 18, deep = 0.8, fill }: { size: number; h?: number; n?: number; deep?: number; fill: string }) {
  const d = useMemo(() => Array.from({ length: n * 2 }, (_, i) => { const a = (Math.PI * i) / n, r = i % 2 ? 94 * deep : 94 - (i % 4) * 3; return `${(100 + Math.cos(a) * r).toFixed(1)},${(100 + Math.sin(a) * r).toFixed(1)}`; }).join(" "), [n, deep]);
  return <svg width={size} height={h ?? size} viewBox="0 0 200 200" preserveAspectRatio="none" aria-hidden="true"><polygon points={d} fill={fill} stroke="#17101f" strokeWidth={7} vectorEffect="non-scaling-stroke" strokeLinejoin="round" /></svg>;
}

function Polaroid({ p, size, tilt = 0, className = "", style, children }: { p?: PublicPlayer; size: number; tilt?: number; className?: string; style?: CSSProperties; children?: ReactNode }) {
  return (
    <div className={`wz-pol ${className}`} style={{ width: size + 36, height: Math.round(size * 1.2) + 34, ...style }}>
      <div className="wz-pol-in" style={{ transform: `rotate(${tilt}deg)` }}>
        <Avatar p={p} size={size} />
        <Fit max={Math.round(size * 0.2)} min={20} className="wz-name">{p?.name}</Fit>
        {children}
      </div>
    </div>
  );
}

export function Tv({ g, room }: GameProps) {
  const v = g.v, res = v.res as { title: string; votes: Record<string, string>; tops: string[]; all: boolean; split: boolean; self: string[] } | undefined;
  const crown = !!res && res.tops.length > 0 && !res.split;
  const step = useStage(!res ? [] : res.tops.length ? [450, 800, 1150, 2300, 3500, 4900] : [300], g.key, (i) => {
    if (!res) return;
    if (!res.tops.length) return sfx("slide");
    if (i < 4) return sfx("pop");
    if (i === 4) return sfx("ding");
    if (i === 5) return sfx(res.split ? "laugh" : res.all ? "fanfare" : "reveal");
    if (crown) sfx(res.self.length ? "laugh" : "right");
  });
  const { at, s, w, h, box } = layout(g.players.length);
  const spot = (id: string) => at[g.players.indexOf(id)];
  const votes = res ? Object.entries(res.votes).filter(([a, b]) => spot(a) && spot(b)) : [];
  const count = (id: string) => votes.filter((x) => x[1] === id).length;
  const slot: Record<string, number> = {};
  const final = crown && step >= 5;
  const say = res && !res.tops.length ? [t("Silence in the studio!"), t("Nobody voted. Moving on")] : res?.split && step >= 5 ? [t("All over the place!"), t("700 for every vote")] : null;
  return (
    <div className="wz" key={v.n}>
      <div className={`wz-ring ${final ? "is-out" : ""}`}>
        <div className="wz-talk" style={box}>
          <div className={`wz-bub ${say ? "is-say" : ""}`} key={say ? "say" : "q"}>
            <svg className="wz-tail" width="120" height="86" viewBox="0 0 120 86" aria-hidden="true"><path d="M10 0L34 78L104 0" fill="#fffdf5" stroke="#17101f" strokeWidth="8" strokeLinejoin="round" /><path d="M0 0H120" stroke="#fffdf5" strokeWidth="9" /></svg>
            {say ? <><Fit max={84} min={40} className="wz-q">{say[0]}</Fit><p className="wz-sub">{say[1]}</p></> : <Fit max={86} min={36} className="wz-q">{v.text}?</Fit>}
          </div>
          {!say && <span className="wz-who">{t("Which one of us")}</span>}
          <span className="wz-no">{v.n === v.of ? t("Last question") : t("Question {n} of {of}", { n: v.n, of: v.of })}</span>
          {!res && <span className="wz-cnt">{rich("Votes: {n} of {of}", { n: <b key={v.voted}>{v.voted}</b>, of: g.players.length })}</span>}
        </div>
        {g.players.map((id, i) => {
          const c = count(id), done = !res && !g.waiting.includes(id);
          return (
            <Polaroid key={id} p={find(room, id)} size={s} tilt={TILT[i % 10]} className={`${done ? "is-done" : ""} ${res && step >= 4 && !res.split && res.tops.includes(id) ? "is-hot" : ""}`} style={{ left: at[i].x - w / 2, top: at[i].y - h / 2, animationDelay: `${0.15 + i * 0.07}s` }}>
              {done && <span className="wz-ok"><Icon n="check" s={46} /></span>}
              {res && step >= 4 && c > 0 && <span className="wz-num"><Burst size={132} n={12} deep={0.76} fill="#ffe600" /><b>{c}</b></span>}
            </Polaroid>
          );
        })}
        {votes.map(([from, to], i) => {
          const k = (slot[to] = (slot[to] ?? -1) + 1), a = spot(from), b = spot(to), [dx, dy] = SPOT[k % 10];
          return <span key={from} className="wz-vote" style={{ "--x0": `${a.x - 42}px`, "--y0": `${a.y - 42}px`, "--x1": `${b.x + dx * w - 42}px`, "--y1": `${b.y + dy * h - 42}px`, animationDelay: `${0.35 + i * 0.13}s` } as CSSProperties}><Avatar p={find(room, from)} size={84} /></span>;
        })}
      </div>
      {final && <Winner room={room} text={v.text} res={res!} step={step} total={votes.length} of={(id) => votes.filter((x) => x[1] === id).map((x) => x[0])} />}
    </div>
  );
}

function Winner({ room, text, res, step, total, of }: { room: GameProps["room"]; text: string; res: { title: string; tops: string[]; all: boolean; self: string[] }; step: number; total: number; of: (id: string) => string[] }) {
  const n = res.tops.length, one = n === 1;
  const size = one ? 420 : n === 2 ? 290 : n === 3 ? 270 : n === 4 ? 240 : 200;
  const faces = (id: string, s: number) => of(id).map((x, i) => <span key={x} style={{ animationDelay: `${0.5 + i * 0.07}s` }}><Avatar p={find(room, x)} size={s} /></span>);
  const c = of(res.tops[0]).length;
  const chips = (
    <div className={`wz-chips ${step >= 6 ? "on" : ""}`}>
      <span className="wz-chip">{res.all ? t("Unanimous") : t("With the majority")} <b>+{res.all ? "1 000" : "700"}</b></span>
      {res.self.length > 0 && <span className="wz-chip is-self">{t("Self-criticism")} <b>+300</b></span>}
    </div>
  );
  return (
    <div className={`wz-win ${one ? "is-one" : "is-tie"}`}>
      {res.all && <Confetti n={50} />}
      <div className="wz-wq"><Fit max={42} min={28} className="wz-wt">{t("Which one of us")} {text}?</Fit></div>
      <div className="wz-stand">
        <div className="wz-rays"><Burst size={one ? 830 : n === 2 ? 1300 : 1720} h={one ? 830 : 660} n={22} deep={0.78} fill="#ffe600" /></div>
        {res.tops.map((id, i) => (
          <div key={id} className="wz-hero" style={{ animationDelay: `${i * 0.18}s` }}>
            <Polaroid p={find(room, id)} size={size} tilt={one ? -4 : TILT[i]}>{one && <span className="wz-crown"><Icon n="crown" s={150} /></span>}</Polaroid>
            {!one && <div className="wz-faces">{faces(id, n > 3 || c > 3 ? 56 : 68)}</div>}
          </div>
        ))}
      </div>
      <div className="wz-info">
        <span className="wz-rib">{one ? (res.all ? t("Unanimous!") : t("The title goes to")) : n === 2 ? t("One title for two") : n === 3 ? t("One title for three") : t("One title for everybody")}</span>
        <div className="wz-title"><Fit max={one ? 98 : 72} min={36} className="wz-tt">{res.title}</Fit></div>
        {one && <div className="wz-by"><p>{t("{n} of {of} think so", { n: c, of: total })}</p><div className={`wz-faces ${c > 7 ? "is-many" : ""}`}>{faces(res.tops[0], c > 7 ? 74 : 96)}</div></div>}
        {chips}
      </div>
    </div>
  );
}
