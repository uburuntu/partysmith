import { t } from "../../engine/web/i18n.ts";
import { useEffect, useState } from "react";
import { pts, Icon } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { feel, send } from "../../engine/web/phone/kit.tsx";
import { glue, Mark } from "./deco.tsx";
import "./style.css";

function Ask({ v }: { v: any }) {
  const [tap, setTap] = useState<number | null>(null);
  useEffect(() => { if (v.picked !== null) setTap(null); }, [v.picked]);
  const mine: number | null = v.picked ?? tap, busy = mine !== null;
  return (
    <div className="cp">
      <p className="cp-n"><b>{t("{n} of {of}", { n: v.n, of: v.of })}</b><span>{v.last ? t("Double points!") : v.cat}</span></p>
      <h2 className={`cp-q ${v.q.length > 62 ? "is-long" : ""}`}>{glue(v.q)}</h2>
      <div className="cp-opts">
        {v.opts.map((o: string, i: number) => (
          <button type="button" key={i} data-tap disabled={busy} className={`cp-o c${i} ${mine === i ? "is-on" : ""} ${busy && mine !== i ? "is-dim" : ""}`}
            onClick={async () => { feel("pick"); setTap(i); if (!(await send({ v: i }))) setTap(null); }}>
            <Mark i={i} size={50} /><span>{glue(o)}</span>{mine === i && <Icon n="check" s={28} />}
          </button>
        ))}
      </div>
      <p className="cp-hint">{busy ? t("Answer in, look at the big screen") : t("One answer, and faster pays more")}</p>
    </div>
  );
}

export function Phone({ g }: GameProps) {
  const v = g.v;
  if (v.kind === "ask") return <Ask key={g.key} v={v} />;
  if (v.kind !== "reveal") return null;
  const late = v.mine === null;
  return (
    <div className={`cp-r ${v.ok ? "is-ok" : ""}`} key={g.key}>
      <h1>{v.ok ? t("Right!") : late ? t("Time's up") : t("Missed")}</h1>
      {v.ok && <p className="cp-gain">+{pts(v.gain)}</p>}
      {v.fast && <p className="cp-chip"><Icon n="star" s={18} /> {t("Fastest of all")}</p>}
      {v.streak > 1 && <p className="cp-chip"><Icon n="star" s={18} /> {t("{n} right in a row, bonus {bonus}", { n: v.streak, bonus: v.bonus })}</p>}
      <div className={`cp-a c${v.right}`}><Mark i={v.right} size={46} /><span>{glue(v.text)}</span></div>
      <p className="cp-c">{glue(v.c)}</p>
    </div>
  );
}
