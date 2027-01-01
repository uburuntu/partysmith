import { t } from "../../engine/web/i18n.ts";
import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { Avatar, find, Fit, Icon, pts } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { feel, LookUp, send } from "../../engine/web/phone/kit.tsx";
import "./style.css";

export function Phone({ g, room }: GameProps) {
  if (g.v.kind === "vote") return <Vote key={g.key} g={g} room={room} />;
  if (g.v.kind === "reveal") return <Reveal key={g.key} g={g} room={room} />;
  return <LookUp />;
}

function Vote({ g, room }: GameProps) {
  const v = g.v, n = g.players.length, cols = n < 5 ? 2 : n < 10 ? 3 : 4;
  const [mine, set] = useState<string | null>(null);
  useEffect(() => set(null), [v.picked]);
  const cur = mine ?? v.picked;
  const pick = async (id: string) => { feel("pick"); set(id); if (!(await send({ v: id }))) set(null); };
  return (
    <div className="wp">
      <div className="wp-q"><span>{v.n === v.of ? t("Last question") : t("Question {n} of {of}", { n: v.n, of: v.of })}</span><h2>{t("Which one of us")} {v.text}?</h2></div>
      <p className="wp-h">{cur ? t("Vote is in. You can change your mind") : t("Pick one person, even yourself")}</p>
      <div className="wp-grid" style={{ "--c": cols, "--r": Math.ceil(n / cols) } as CSSProperties}>
        {g.players.map((id) => {
          const p = find(room, id), on = cur === id;
          return (
            <button type="button" key={id} className={`choice wp-p ${on ? "is-on" : ""}`} aria-pressed={on} onClick={() => void pick(id)}>
              <Avatar p={p && { ...p, online: true }} size={88} />
              <Fit max={18} min={10} className="wp-n">{p?.name}</Fit>
              {on ? <i className="wp-ok"><Icon n="check" s={24} /></i> : id === room.you && <i className="wp-me">{t("you")}</i>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** The phone keeps the secret until the TV has shown the winner. */
function Reveal({ g, room }: GameProps) {
  const v = g.v;
  const [on, set] = useState(false);
  useEffect(() => { const t = setTimeout(() => { set(true); if (v.crown) feel("win"); }, v.silent ? 300 : 3900); return () => clearTimeout(t); }, []);
  if (!on) return <LookUp title={t("Votes are flying")} sub={t("Look at the big screen")} />;
  const why = v.silent ? t("This time nobody said a word") : v.split ? t("All over the place, so every vote scores") : v.gain ? v.all ? t("Everybody agrees") : t("You voted with the majority") : v.voted ? t("You have a mind of your own") : t("This one went on without your vote");
  return (
    <div className="wp-res">
      {v.crown ? <>
        <div className="wp-pol"><Avatar p={find(room, room.you)} size={112} /><b>{find(room, room.you)?.name}</b></div>
        <span className="wp-rib">{t("Your new title")}</span>
        <h2 className="wp-t">{v.title}</h2>
      </> : <LookUp title={v.gain ? t("Yes!") : t("Look at the big screen")} />}
      {v.gain > 0 && <strong className="wp-gain">+{pts(v.gain)}</strong>}
      <p className="wp-why">{v.crown ? (v.self ? t("{n} {n|vote|votes} for you, one of them yours: a bonus for honesty", { n: v.got }) : t("{n} {n|vote|votes} for you", { n: v.got })) : why}</p>
    </div>
  );
}
