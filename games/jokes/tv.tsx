import { t } from "../../engine/web/i18n.ts";
import { Avatar, Count, find, Fit, fitFaces } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { sfx, useStage, Who } from "../../engine/web/tv/kit.tsx";
import "./style.css";

export function Tv({ g, room }: GameProps) {
  const v = g.v;
  const step = useStage(g.phase === "reveal" ? [500, 1700] : g.phase === "freveal" ? [1300] : [], g.key, (i) => sfx(g.phase === "reveal" ? (i === 1 ? "pop" : v.sweep ? "fanfare" : "reveal") : "reveal"));
  if (g.phase === "write") return <div className="jk-write is-stage"><h1>{v.round === 1 ? t("Round one") : t("Round two")}</h1><p>{v.round === 1 ? t("Two lines are waiting in your phone") : t("Two more lines, now for double points")}</p></div>;
  if (g.phase === "fwrite") return <div className="jk-write"><p className="jk-tag">{t("The final: one line for everybody")}</p><Fit max={92} className="jk-final">{v.final}</Fit></div>;
  if (g.phase === "fvote" || g.phase === "freveal") return (
    <div className="jk-f">
      <Fit max={58} className="jk-fq">{v.final}</Fit>
      <div className={`jk-grid ${v.answers.length > 16 ? "is-crowd" : v.answers.length > 6 ? "is-many" : ""}`}>
        {v.answers.map((a: any, i: number) => (
          <div key={a.text + i} className={`jk-a ${v.show && i === 0 && a.gain ? "is-win" : ""}`} style={{ animationDelay: `${i * 0.12}s` }}>
            <Fit max={v.answers.length > 16 ? 30 : 40} min={16} className="jk-at">{a.text}</Fit>
            {v.show && <div className="jk-af"><Avatar p={find(room, a.pid)} size={v.answers.length > 16 ? 30 : 52} /><span>{find(room, a.pid)?.name}</span><b>+<Count to={a.gain} /></b></div>}
          </div>
        ))}
      </div>
    </div>
  );
  const total = v.cards?.reduce((n: number, c: any) => n + c.voters.length, 0) || 1;
  return (
    <div className="jk-duel" key={v.n + "." + v.round}>
      <p className="jk-tag">{t("Duel {n} of {of}", { n: v.n, of: v.of })}</p>
      <Fit max={66} className="jk-q">{v.text}</Fit>
      <div className="jk-cards">
        {v.cards.map((c: any, i: number) => {
          const win = v.show && step > 1 && c.gain > 0 && c.gain >= v.cards[1 - i].gain;
          return (
            <div key={i} className={`jk-card c${i} ${win ? "is-win" : ""} ${v.show && step > 1 && !win ? "is-lose" : ""}`}>
              <Fit max={64} min={26} className="jk-ct">{c.text || <i>{t("Proud silence")}</i>}</Fit>
              {v.show && step > 0 && <div className="jk-vs">{c.voters.map((p: string, k: number) => <span key={p} style={{ animationDelay: `${k * 0.12}s` }}><Avatar p={find(room, p)} size={fitFaces(c.voters.length, 620, 124)} /></span>)}</div>}
              {v.show && step > 1 && <div className="jk-by"><Who p={find(room, c.pid)} size={84} /><b>{c.voters.length ? Math.round((c.voters.length / total) * 100) + "%" : ""}</b><strong>+<Count to={c.gain} /></strong>{c.canned && <em>{t("borrowed joke, half price")}</em>}</div>}
            </div>
          );
        })}
        <span className="jk-x">{v.show && step > 1 && v.sweep ? t("Knockout!") : t("or")}</span>
      </div>
    </div>
  );
}
