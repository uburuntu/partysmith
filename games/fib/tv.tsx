import { day, t } from "../../engine/web/i18n.ts";
import { Avatar, Count, find, Fit, fitFaces } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { sfx, useStage } from "../../engine/web/tv/kit.tsx";
import { Gap, glue } from "./gap.tsx";
import "./style.css";

/** Words shrink to fit instead of breaking in the middle, unless they are absurdly long. */
const long = (s: string) => (/\S{20}/.test(s) ? "is-long" : "");
const Kicker = ({ v }: { v: any }) => <p className="lt-kick"><span>{v.final ? t("Last page, double points") : t("Story {n} of {of}", { n: v.n, of: v.of })}</span></p>;

function People({ ids, room, pay }: { ids: string[]; room: GameProps["room"]; pay?: number | ((id: string) => number) }) {
  const small = ids.length > 3, crowd = ids.length > 4;
  if (ids.length > 7) return <span className="lt-people">{ids.map((id, i) => <span key={id} style={{ margin: 4, animation: `pop .4s ${i * 0.06}s both` }}><Avatar p={find(room, id)} size={fitFaces(ids.length, 800, 190, 84, 8)} /></span>)}{typeof pay === "number" && <b className="lt-each">+<Count to={pay} /></b>}</span>;
  return (
    <span className={`lt-people ${crowd ? "is-crowd" : small ? "is-small" : ""}`}>
      {ids.map((id, i) => (
        <span key={id} className="lt-man" style={{ animationDelay: `${i * 0.12}s` }}>
          <Avatar p={find(room, id)} size={crowd ? 84 : small ? 74 : 92} />
          <span><b>{find(room, id)?.name}</b>{pay !== undefined && <em>+<Count to={typeof pay === "number" ? pay : pay(id)} /></em>}</span>
        </span>
      ))}
    </span>
  );
}

function Lies({ g, room }: GameProps) {
  const v = g.v, T: number = v.pace;
  // Two beats per lie: who believed it, then the stamp and the author.
  const step = useStage(v.lies.flatMap((_: unknown, i: number) => (i ? [i * T, i * T + T * 0.45] : [T * 0.45])), g.key, (i) => sfx(i % 2 ? "boom" : "whoosh"));
  const i = Math.min(Math.floor(step / 2), v.lies.length - 1), l = v.lies[i], shown = step % 2 === 1 || step >= v.lies.length * 2 - 1;
  return (
    <div className="lt-page">
      <Fit max={50} min={30} className="lt-top"><Gap text={v.text} /></Fit>
      <div key={i} className={`lt-clip is-big r${i % 3}`}>
        <Fit max={104} min={44} className={`lt-big ${long(l.text)}`}>{glue(l.text)}</Fit>
        {shown && <span className="lt-stamp">{t("Lie")}</span>}
      </div>
      <div className="lt-foot" key={"f" + i}>
        <div className="lt-half"><i>{t("Who believed it")}</i><People ids={l.voters} room={room} /></div>
        <div className="lt-half">{shown && <><i>{t("Who made it up")}</i>{l.by.length ? <People ids={l.by} room={room} pay={(id) => (l.voters.length * v.lies[i].pay) / (l.canned.includes(id) ? 2 : 1)} /> : <span className="lt-ed">{t("The editors")}</span>}</>}</div>
      </div>
    </div>
  );
}

function Truth({ g, room }: GameProps) {
  const v = g.v, step = useStage([900, 2900], g.key, (i) => sfx(i === 1 ? "reveal" : v.voters.length ? "right" : "pop"));
  return (
    <div className="lt-page">
      <Kicker v={v} />
      <div className={`lt-clip is-truth ${step ? "is-on" : ""}`}>
        <Fit max={84} min={38} className="lt-big"><Gap text={v.text} fill={step ? v.truth : undefined} /></Fit>
        {step > 0 && <span className="lt-stamp is-true">{t("Truth")}</span>}
      </div>
      <div className="lt-foot is-truth">
        {step > 1 && <>
          <Fit max={42} min={30} className="lt-why">{glue(v.why)}</Fit>
          <div className="lt-found">{v.voters.length ? <><i>{v.voters.length === v.all && v.all > 1 ? t("Everybody found the truth") : t("Who found the truth")}</i><People ids={v.voters} room={room} pay={v.pay} /></> : <span className="lt-ed">{t("Nobody found the truth")}</span>}</div>
        </>}
      </div>
    </div>
  );
}

export function Tv({ g, room }: GameProps) {
  const v = g.v;
  if (!v?.text) return null;
  if (g.phase === "write") return (
    <div className="lt-front" key={v.n}>
      <header className="lt-mast"><span>{day(room.now)}<br /><b>{t("Late edition")}</b></span><h1>{t("Fib")}</h1><span>{t("Circulation:")}<br /><b>{t("{n} {n|copy|copies}", { n: g.players.length })}</b></span></header>
      <div className="lt-cols">
        <figure className="lt-photo"><div /><figcaption>{t("Our reporter")}<br />{t("saw everything")}</figcaption></figure>
        <article>
          <Kicker v={v} />
          <Fit max={92} min={48} className="lt-head"><Gap text={v.text} /></Fit>
          <p className="lt-call">{t("Write a lie people will believe")}</p>
        </article>
      </div>
    </div>
  );
  if (g.phase === "vote") {
    const n = v.options.length, cols = n > 6 ? 4 : 3;
    return (
      <div className="lt-page">
        <Fit max={62} min={36} className="lt-top is-vote"><Gap text={v.text} /></Fit>
        <div className={`lt-grid c${cols} ${n > 8 ? "is-many" : ""}`}>
          {v.options.map((o: string, i: number) => (
            <div key={i} className={`lt-clip r${i % 3} t${i % 4}`} style={{ animationDelay: `${0.15 + i * 0.13}s` }}><b className="lt-num">{i + 1}</b><Fit max={54} min={26} className={`lt-opt ${long(o)}`}>{glue(o)}</Fit></div>
          ))}
        </div>
      </div>
    );
  }
  if (g.phase === "lies") return <Lies key={g.key} g={g} room={room} />;
  return <Truth key={g.key} g={g} room={room} />;
}
