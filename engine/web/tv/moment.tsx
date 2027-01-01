// The big moment: the whole room stops and looks at one number. An event may bring its own show (engine/web/event.ts).
import { useEffect, useState } from "react";
import { t } from "../i18n.ts";
import { net } from "../net.ts";
import { setup } from "../setup.ts";
import { Confetti } from "../ui/common.tsx";
import { screens } from "../event.ts";
import { music, say, sfx } from "./audio.ts";

const TICKS = 10; // the last seconds are counted aloud
function Show({ at }: { at: number }) {
  const [, tick] = useState(0), left = at - net.now(), s = Math.ceil(left / 1000), on = left <= 0;
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 200); return () => clearInterval(i); }, []);
  useEffect(() => { if (!on) sfx(s <= TICKS ? "clock" : "tick"); }, [s, on]);
  useEffect(() => { if (!on) return; sfx("cheer"); void music("finale"); const i = setInterval(() => sfx("firework"), 2600); return () => clearInterval(i); }, [on]);
  return <div className={`mo ${on ? "is-on" : ""}`}>
    {on ? <><Confetti n={120} /><h1>{setup.moment!.title || t("Hooray!")}</h1></> : <><p>{setup.moment!.soon || t("Everybody look here")}</p><b key={s}>{s}</b><p>{s <= TICKS ? t("All together!") : t("Get your glasses ready")}</p></>}
  </div>;
}
/** `test`: a rehearsal that counts from ten, started by the host. */
export function MomentShow({ at, test, onDone }: { at: number; test?: number; onDone: () => void }) {
  const [, tick] = useState(0), m = setup.moment;
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 500); return () => clearInterval(i); }, []);
  const goal = test ?? at, left = goal - net.now(), live = !!m && !!goal && left < (test ? 11 : m.before) * 1000 && left > -(test ? 15 : m.after) * 1000, over = !!test && left <= -15_000;
  useEffect(() => { if (over) onDone(); }, [over]);
  if (!live) return null;
  const Own = screens.Moment;
  return Own ? <Own at={goal} test={!!test} onDone={onDone} /> : <Show at={goal} />;
}
export function MomentChip({ at }: { at: number }) {
  const [, tick] = useState(0), ms = at - net.now();
  useEffect(() => { const i = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(i); }, []);
  if (!setup.moment || ms <= 0 || ms > 3600_000) return null;
  const s = Math.ceil(ms / 1000);
  return <span className="mo-chip">{setup.moment.title || t("The big moment")} <b>{Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}</b></span>;
}
