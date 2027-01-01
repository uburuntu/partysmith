import { letters, num, t } from "../../engine/web/i18n.ts";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Avatar, Drawing, find, Fit, fitFaces, Icon } from "../../engine/web/ui/common.tsx";
import type { GameProps, Stroke } from "../../engine/web/ui/common.tsx";
import { sfx, useStage } from "../../engine/web/tv/kit.tsx";
import { usePic } from "./pic.ts";
import "./style.css";

// ---------- sample masterpieces, drawn over and over while everybody is busy ----------
const oval = (c: string, w: number, x: number, y: number, rx: number, ry: number): Stroke => ({ c, w, p: Array.from({ length: 34 }, (_, i) => { const a = -1.7 + i * 0.196, k = 1 + 0.035 * Math.sin(i * 0.55); return [Math.round(x + Math.cos(a) * rx * k), Math.round(y + Math.sin(a) * ry * k)]; }).flat() });
const line = (c: string, w: number, ...p: number[]): Stroke => ({ c, w, p });
const INK = "#1d1d2b", BLUE = "#2b7fff", RED = "#e63946", ORANGE = "#ff8c1a", GREEN = "#2fa84f", BROWN = "#8a5a3c";
const SAMPLES: Stroke[][] = [
  [ // a cat with more legs than usual
    oval(ORANGE, 18, 430, 560, 260, 130), ...[230, 320, 410, 500, 590].map((x, i) => line(ORANGE, 18, x, 665, x - 12 + i * 4, 760, x - 8 + i * 4, 840, x + 34, 846)),
    oval(ORANGE, 18, 720, 380, 150, 130), line(ORANGE, 18, 610, 295, 610, 180, 690, 255), line(ORANGE, 18, 760, 255, 840, 180, 840, 300),
    line(ORANGE, 18, 180, 530, 90, 470, 80, 350, 150, 300, 190, 350, 150, 390), oval(INK, 14, 670, 360, 26, 34), oval(INK, 14, 780, 355, 34, 42), line(INK, 22, 676, 368, 678, 372), line(INK, 22, 784, 366, 786, 370),
    line(RED, 16, 712, 420, 736, 420, 724, 434, 712, 420), line(INK, 12, 724, 436, 700, 466, 670, 456), line(INK, 12, 724, 436, 750, 466, 782, 452),
    ...[0, 1, 2].map((i) => line(INK, 8, 835, 400 + i * 22, 950, 380 + i * 36)), ...[320, 400, 480].map((x) => line(BROWN, 16, x, 445, x - 14, 500, x, 545)),
  ],
  [ // a cake that ran away from its own party
    line(RED, 18, 250, 420, 250, 690, 750, 690, 750, 420, 250, 420), line(RED, 18, 250, 470, 310, 520, 370, 470, 430, 530, 500, 470, 570, 530, 630, 470, 690, 520, 750, 470),
    line(BLUE, 22, 400, 415, 400, 300), line(BLUE, 22, 600, 415, 600, 300), oval(ORANGE, 14, 400, 245, 20, 34), oval(ORANGE, 14, 600, 245, 20, 34),
    oval(INK, 14, 430, 580, 28, 34), oval(INK, 14, 560, 575, 34, 42), line(INK, 22, 438, 588, 440, 590), line(INK, 22, 570, 586, 572, 588), line(INK, 12, 470, 645, 500, 660, 535, 640),
    line(BROWN, 20, 380, 695, 350, 790, 260, 850, 210, 830), line(BROWN, 20, 620, 695, 660, 790, 760, 830, 780, 890), line(GREEN, 16, 755, 560, 860, 500, 900, 420), line(GREEN, 16, 245, 560, 150, 610, 90, 560),
    line(BLUE, 12, 40, 400, 170, 400), line(BLUE, 12, 20, 690, 150, 690), line(BLUE, 12, 60, 780, 160, 780),
  ],
  [ // a fish that learned to cycle
    oval(BLUE, 18, 480, 400, 230, 130), line(BLUE, 18, 260, 400, 120, 290, 130, 400, 110, 520, 260, 410), oval(INK, 14, 600, 360, 30, 36), line(INK, 22, 608, 368, 610, 370), line(RED, 14, 640, 450, 600, 470, 560, 460),
    line(BLUE, 16, 420, 275, 470, 190, 560, 270), ...[330, 400, 470].map((x) => line(GREEN, 12, x, 350, x + 34, 400, x, 450)),
    oval(INK, 16, 270, 760, 120, 120), oval(INK, 16, 720, 760, 120, 120), line(RED, 18, 270, 760, 430, 610, 660, 610, 480, 760, 270, 760), line(RED, 18, 430, 610, 480, 760), line(RED, 18, 720, 760, 650, 560, 740, 540), line(INK, 18, 380, 585, 470, 585),
    line(ORANGE, 24, 560, 250, 610, 110, 680, 240, 560, 250), oval(ORANGE, 14, 612, 92, 18, 18),
  ],
];
function Samples() {
  const [i, set] = useState(0);
  // The first one waits for the cover to open: drawing under it costs the TV frames.
  useEffect(() => { const t = setInterval(() => set((x) => (x + 1) % SAMPLES.length), 9000); return () => clearInterval(t); }, []);
  return <Drawing strokes={SAMPLES[i]} size={600} ms={5000} wait={i ? 0 : 1300} />;
}

// ---------- pieces ----------
function Sheet({ children, small }: { children: ReactNode; small?: boolean }) {
  return <div className={`dd-sheet ${small ? "is-small" : ""}`}><i className="dd-tape t1" /><i className="dd-tape t2" />{children}</div>;
}
function People({ ids, room, size = 92 }: { ids: string[]; room: GameProps["room"]; size?: number }) {
  if (ids.length > 7) return <div className="dd-people is-crowd">{ids.map((id, k) => <span key={id} style={{ animationDelay: `${k * 0.06}s` }}><Avatar p={find(room, id)} size={fitFaces(ids.length, 960, 180, size)} /></span>)}</div>;
  return <div className="dd-people">{ids.map((id, k) => <span key={id} style={{ animationDelay: `${k * 0.12}s` }}><Avatar p={find(room, id)} size={size} /><em>{find(room, id)?.name}</em></span>)}</div>;
}

function Fakes({ g, room }: GameProps) {
  const { fakes, per } = g.v as { fakes: { text: string; by: string[]; voters: string[] }[]; per: number };
  const step = useStage(fakes.flatMap((_, i) => [i * per * 1000 + 150, (i * per + per * 0.45) * 1000]), g.key, (n) => sfx(n % 2 ? "pop" : "laugh"));
  const i = Math.max(Math.ceil(step / 2) - 1, 0), f = fakes[i];
  if (!step || !f) return null;
  return (
    <div className="dd-spot" key={i}>
      <p className="dd-tag">{t("Who fell for it")}</p>
      <div className="dd-slip"><Fit max={92} min={40} className="dd-slip-t">{f.text}</Fit></div>
      <People ids={f.voters} room={room} />
      <div className={`dd-by ${step >= i * 2 + 2 ? "on" : ""}`}>
        {f.by.length ? <><span>{t("{n|Author|Authors}", { n: f.by.length })}</span>{f.by.map((p) => <b key={p}><Avatar p={find(room, p)} size={76} />{find(room, p)?.name}</b>)}<strong>+{num(f.voters.length * 500)}</strong></> : <span>{t("The TV made that one up")}</span>}
      </div>
    </div>
  );
}

function Truth({ g, room }: GameProps) {
  const v = g.v;
  const step = useStage([Math.max(v.lag - 1.25, 0) * 1000, v.lag * 1000, v.lag * 1000 + 1100, v.lag * 1000 + 2400], g.key, (n) => { if (n === 1) sfx("drum"); if (n === 2) sfx("reveal"); if (n === 3) sfx(v.right.length ? "right" : "wrong"); });
  return (
    <div className="dd-spot is-top">
      <p className="dd-tag">{t("And it really is")}</p>
      <div className={`dd-slip is-true ${step > 1 ? "on" : ""}`}>{step > 1 ? <Fit max={104} min={44} className="dd-slip-t">{v.truth}</Fit> : <span className="dd-dots"><i /><i /><i /></span>}</div>
      {step > 2 && (v.right.length
        ? <div className="dd-right"><p>{t("Who got it")} <strong>+1 000</strong></p><People ids={v.right} room={room} /></div>
        : <p className="dd-none">{t("Nobody got it")}</p>)}
      {step > 3 && v.rest.length > 0 && <div className="dd-rest"><p>{t("Fooled nobody")}</p><div>{v.rest.slice(0, 4).map((o: { text: string; by: string[] }, i: number) => <span key={i} style={{ animationDelay: `${i * 0.12}s` }}><Avatar p={find(room, o.by[0])} size={48} /><em>{o.text}</em></span>)}</div></div>}
    </div>
  );
}

export function Tv({ g, room }: GameProps) {
  const v = g.v;
  const strokes = usePic(room.code, v.pic);
  if (g.phase === "draw") return (
    <div className="dd-two">
      <Sheet small><Samples /><span className="dd-note">{t("A masterpiece, for example")}</span></Sheet>
      <div className="dd-side is-mid">
        {v.rounds > 1 && <p className="dd-tag">{t("Round {n} of {of}", { n: v.round, of: v.rounds })}</p>}
        <h1 className="dd-h">{t("Draw!")}</h1>
        <ul className="dd-tips"><li>{t("Your secret task is in your phone")}</li><li>{t("Use your finger, ugly is fine")}</li><li>{g.players.length > 10 ? t("We play ten of them, the rest go to the page of the night") : t("No letters, no hints")}</li></ul>
      </div>
    </div>
  );
  if (!v.pic) return null;
  const artist = find(room, v.by);
  return (
    <div className="dd-two">
      <Sheet key={v.pic}><Drawing strokes={strokes} size={680} ms={g.phase === "guess" ? 6500 : 0} /></Sheet>
      <div className="dd-side" key={g.key}>
        {g.phase === "guess" && <div className="dd-ask">
          <p className="dd-tag">{t("Drawing {n} of {of}", { n: v.n, of: v.of })}</p>
          <h1 className="dd-h">{t("What is this?")}</h1>
          <p className="dd-p">{t("Invent a title everybody will believe")}</p>
          <div className="dd-artist"><Avatar p={artist} size={120} /><span><em>{t("The artist")}</em><b>{artist?.name}</b></span></div>
        </div>}
        {g.phase === "vote" && <>
          <h2 className="dd-h2">{t("Which title is the real one?")}</h2>
          <div className={`dd-opts ${v.options.length > 8 ? "is-two" : ""}`} style={{ height: Math.min(Math.ceil(v.options.length / (v.options.length > 8 ? 2 : 1)) * 122, 650) }}>{v.options.map((o: string, i: number) => <div key={i} className={`dd-opt c${i % 5}`} style={{ animationDelay: `${i * Math.min(0.13, 1.2 / v.options.length)}s` }}><b>{letters()[i]}</b><Fit max={v.options.length > 7 ? 38 : 46} min={20} className="dd-opt-t">{o}</Fit></div>)}</div>
        </>}
        {g.phase === "reveal" && (v.fakes ? <Fakes g={g} room={room} /> : <Truth g={g} room={room} />)}
      </div>
      {g.phase !== "guess" && <span className="dd-sign"><span><Icon n="pencil" s={28} /> {artist?.name}</span>{v.bonus > 0 && <b style={{ animationDelay: `${v.lag + 1.1}s` }}>+{num(v.bonus)}</b>}</span>}
    </div>
  );
}
