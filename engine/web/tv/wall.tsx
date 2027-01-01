// The photo screen: the whole evening on one page, made to be photographed. After the photo it leafs through the best moments.
import { day, t } from "../i18n.ts";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { Evening, RoomView } from "../../shared/types.ts";
import { Avatar, Confetti, Drawing, find, Fit, Icon } from "../ui/common.tsx";
import { drawings, filled, jokes, lies, person, pick, ranking, titleOf, useEvening } from "../evening/parts.tsx";
import { sfx } from "./audio.ts";

const SLIDE = 8000, REST = 45_000; // a slide; how long the photo screen stands still first
function slides(ev: Evening): ReactNode[] {
  const by = (id: string | null) => { const p = person(ev, id); return <p className="wl-by"><Avatar p={p} size={92} /><b>{p?.name ?? t("The TV")}</b></p>; };
  const ds = drawings(ev).slice(0, 12).map((d) => <div className="wl-slide"><div className="wl-sheet"><Drawing strokes={d.s} size={800} ms={2600} /></div><div><Fit className="wl-big" max={84} min={34}>{d.task}</Fit>{by(d.pid)}</div></div>);
  const js = jokes(ev).slice(0, 12).map((j) => <div className="wl-slide is-text"><p>{j.q}</p><Fit className="wl-big" max={110} min={40}>{j.a}</Fit>{by(j.pid)}</div>);
  const ls = lies(ev).slice(0, 6).map((l) => <div className="wl-slide is-text"><p>{t("People believed this")}</p><Fit className="wl-big" max={84} min={36}>{filled(l.q, l.a)}</Fit>{by(l.pid)}</div>);
  const as = pick(ev, "album").map((a) => <div className="wl-slide is-album">{a.pages.map((p, i) => <figure key={i} className={"t" in p ? "is-text" : ""}>{"t" in p ? <Fit max={46} min={20}>{p.t}</Fit> : <Drawing strokes={p.s} size={310} />}<figcaption>{person(ev, p.pid)?.name ?? t("The TV")}</figcaption></figure>)}</div>);
  const all = [as, ds, js, ls], out: ReactNode[] = []; for (let i = 0; all.some((x) => i < x.length); i++) for (const x of all) if (x[i]) out.push(x[i]); return out;
}
export function Wall({ room, qr, shot }: { room: RoomView; qr: ReactNode; shot: number }) {
  const { ev } = useEvening(room.page, room.history.length), [count, setCount] = useState(0), [at, setAt] = useState(-1), [flash, setFlash] = useState(false);
  const list = ev ? slides(ev) : [];
  // "3, 2, 1" comes from the host's phone.
  useEffect(() => { if (!shot) return; setAt(-1); setCount(3); sfx("tick"); const t = [setTimeout(() => { setCount(2); sfx("tick"); }, 1100), setTimeout(() => { setCount(1); sfx("tick"); }, 2200), setTimeout(() => { setCount(0); setFlash(true); sfx("pop"); }, 3300), setTimeout(() => setFlash(false), 3900)]; return () => t.forEach(clearTimeout); }, [shot]);
  useEffect(() => { if (!list.length || count) return; const t = setTimeout(() => setAt((n) => (n + 1 >= list.length ? -1 : n + 1)), at < 0 ? (shot ? 20_000 : REST) : SLIDE); return () => clearTimeout(t); }, [at, shot, count, list.length]);
  if (!ev) return <div className="wl" />;
  const rows = ranking(ev), best = drawings(ev)[0], line = jokes(ev)[0], n = ev.history.length, big = rows.length <= 7, face = rows.length <= 5 ? 270 : big ? 208 : rows.length <= 12 ? 150 : 104;
  if (at >= 0 && list[at]) return <div className="wl"><div key={at} className="wl-in">{list[at]}</div></div>;
  return <div className="wl">
    <div className="wl-head"><h1>{t("Our night")}</h1><p>{day(ev.at)}, {t("{n} {n|game|games}", { n })}</p></div>
    <div className={`wl-people ${big ? "" : rows.length <= 12 ? "is-many" : "is-many is-crowd"}`}>{rows.map((r) => <div key={r.p.id} style={{ width: rows.length <= 5 ? 330 : big ? 246 : rows.length <= 12 ? 290 : 196 }}><span className="wl-face"><Avatar p={r.p} size={r.place === 1 && big ? face + 24 : face} />{r.place === 1 && r.stars > 0 && <Icon n="crown" s={72} />}</span><b>{r.p.name}</b><em>{t(titleOf(ev, r.p.id) ?? "") || t("{n} {n|star|stars}", { n: r.stars })}</em></div>)}</div>
    <div className="wl-foot">{best && <div className="wl-pic"><Drawing strokes={best.s} size={292} /><p><b>{best.task}</b>{person(ev, best.pid)?.name}</p></div>}{line && <div className="wl-line"><p>{line.q}</p><Fit max={62} min={26}>{line.a}</Fit><em>{person(ev, line.pid)?.name}</em></div>}<div className="wl-qr">{qr}<p>{t("Take the night home")}</p></div></div>
    {count > 0 && <b key={count} className="wl-count">{count}</b>}{flash && <><i className="wl-flash" /><Confetti n={60} /></>}
    {!shot && <p className="wl-hint">{t("{name} starts the photo countdown from the phone", { name: find(room, room.hostId)?.name ?? t("The host") })}</p>}
  </div>;
}
