// The evening page: what the games have left behind. Opened by a secret after the #, which browsers never send anywhere by themselves.
import { day, lang, onLang, t } from "../i18n.ts";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Evening } from "../../shared/types.ts";
import { Avatar, Drawing, Icon } from "../ui/common.tsx";
import { guard } from "../ui/guard.tsx";
import { guessLang, setLang } from "../i18n.ts";
import { gameOf, setup } from "../setup.ts";
import { film, give } from "./film.ts";
import { drawings, filled, jokes, lies, person, pick, ranking, titleOf, useEvening } from "./parts.tsx";
import type { Of } from "./parts.tsx";
import { bundle } from "./save.ts";
import "../ui/fonts.css";
import "../ui/base.css";
import "./evening.css";

const secret = location.hash.slice(1).match(/^[\w-]{22}$/)?.[0];
const site = location.host.replace(/^www\./, "");

function By({ ev, id, children }: { ev: Evening; id: string | null; children?: ReactNode }) { const p = person(ev, id); return <span className="ev-by"><Avatar p={p} size={34} /><b>{p?.name ?? t("The TV")}</b>{children}</span>; }
function Album({ a, ev, n }: { a: Of<"album">; ev: Evening; n: number }) {
  const [k, set] = useState<number | null>(null), [err, setErr] = useState("");
  const make = async () => { if (k !== null) return; set(0); setErr(""); try { await give(await film(a, ev, site, set), `telephone-${n + 1}.gif`); } catch (e) { console.error(e); setErr(t("That didn't work. Try again")); } set(null); };
  return <article className="ev-album"><div className="ev-pages">{a.pages.map((p, i) => <figure key={i} className={"t" in p ? "is-text" : ""}>{"t" in p ? <p>{p.t}</p> : p.s.length ? <Drawing strokes={p.s} size={230} /> : <p>{t("This drawing got lost")}</p>}<figcaption><By ev={ev} id={p.pid} /></figcaption></figure>)}</div>
    <button className="ev-btn no-save" onClick={() => void make()}>{k === null ? t("Make a GIF") : t("Making it, {k}%", { k: Math.round(k * 100) })}</button>{err && <p className="ev-err">{err}</p>}</article>;
}
function Page({ ev }: { ev: Evening }) {
  const rows = ranking(ev), js = jokes(ev).slice(0, 12), ds = drawings(ev), ls = lies(ev).slice(0, 8), cs = pick(ev, "crown"), as = pick(ev, "album"), n = ev.history.length;
  const [busy, setBusy] = useState(false), save = async () => { setBusy(true); try { await give(await bundle(day(ev.at)), "our-night.html"); } catch (e) { console.error(e); alert(t("Couldn't save it. Try again")); } setBusy(false); };
  const until = new Date(ev.until);
  return <main className="ev">
    <header><p>{day(ev.at)}</p><h1>{t("Our night")}</h1><p>{t("{n} {n|game|games}", { n })}, {t("{n} {n|player|players}", { n: ev.players.length })}</p></header>
    <section className="ev-rank">{rows.map((r) => <div key={r.p.id} className={`p${r.place}`}><i>{r.place}</i><Avatar p={r.p} size={r.place === 1 ? 84 : 60} /><span><b>{r.p.name}</b>{titleOf(ev, r.p.id) && <em>{t(titleOf(ev, r.p.id)!)}</em>}</span><strong>{r.stars}<Icon n="star" s={20} /></strong></div>)}</section>
    {as.length > 0 && <section><h2>{t("Broken Telephone")}</h2>{as.map((a, i) => <Album key={i} a={a} ev={ev} n={i} />)}</section>}
    {ds.length > 0 && <section><h2>{t("Drawings")}</h2><div className="ev-draw">{ds.map((d, i) => <figure key={i}><Drawing strokes={d.s} size={300} /><figcaption><b>{d.task}</b><By ev={ev} id={d.pid}>{d.of > 0 && <em>{d.liked ? t("{n} of {of} got it", { n: d.liked, of: d.of }) : t("nobody got it")}</em>}</By></figcaption></figure>)}</div></section>}
    {js.length > 0 && <section><h2>{t("The funniest answers")}</h2>{js.map((j, i) => <blockquote key={i}><p>{j.q}</p><b>{j.a}</b><By ev={ev} id={j.pid}><em>{t("{n} of {of} votes", { n: j.votes, of: j.of })}</em></By></blockquote>)}</section>}
    {ls.length > 0 && <section><h2>{t("People believed this")}</h2>{ls.map((l, i) => <blockquote key={i} className="is-lie"><b>{filled(l.q, l.a)}</b><p>{t("The truth: {truth}", { truth: l.truth })}</p><By ev={ev} id={l.pid}><em>{t("fooled {n}", { n: l.fooled })}</em></By></blockquote>)}</section>}
    {cs.length > 0 && <section><h2>{t("Which One of Us?")}</h2><div className="ev-who">{cs.map((c, i) => <div key={i}><p>{c.q}?</p>{c.pids.map((id) => <By key={id} ev={ev} id={id} />)}<em>{t("{n} of {of}", { n: c.votes, of: c.of })}</em></div>)}</div></section>}
    <section><h2>{t("What we played")}</h2><ol className="ev-games">{ev.history.map((h, i) => { const w = h.places[0]; return <li key={i}><span>{t(gameOf(h.game).title)}</span>{w && <By ev={ev} id={w.pid} />}</li>; })}</ol></section>
    <footer className="no-save"><p>{t("This page and everything on it will be deleted on {day} at {time}. Play again and it stays longer. Only people with the link can see it.", { day: day(+until), time: until.toLocaleTimeString(lang(), { hour: "2-digit", minute: "2-digit" }) })}</p>{setup.privacy && <p><a href={setup.privacy} target="_blank" rel="noreferrer">{t("Rules, privacy, report")}</a></p>}</footer>
    <div className="ev-bar no-save"><button className="ev-btn is-main" disabled={busy} onClick={() => void save()}>{busy ? t("Packing it up") : t("Save everything")}</button></div>
  </main>;
}
function App() {
  const { ev, err } = useEvening(secret, 0), [, again] = useState(0);
  useEffect(() => onLang(() => again((x) => x + 1)), []);
  useEffect(() => { if (ev) void setLang(ev.lang); }, [ev]);
  if (ev) return <Page ev={ev} />;
  return <main className="ev is-empty"><h1>{secret && !err ? t("Opening your night") : t("Nothing here")}</h1>{(!secret || err) && <p>{err || t("The end of the link is missing. Ask whoever sent it to send it again.")}</p>}</main>;
}
void setLang(guessLang()).then(() => guard("evening", () => createRoot(document.getElementById("root")!), <App />));
