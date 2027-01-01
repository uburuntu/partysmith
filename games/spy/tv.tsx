import { rich, t } from "../../engine/web/i18n.ts";
import { Avatar, Confetti, find, Fit } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { sfx, useStage } from "../../engine/web/tv/kit.tsx";
import "./style.css";

interface Clue { pid: string; text: string; by?: string[] }
function Words({ g, small, word, pick }: { g: GameProps["g"]; small?: boolean; word?: number; pick?: number | null }) {
  return <div className={`sy-words ${small ? "is-small" : ""}`}>{g.v.words.map((w: string, i: number) => <div key={w} className={word === undefined ? "" : i === word ? "is-it" : i === pick ? "is-wrong" : "is-off"} style={{ animationDelay: `${i * 0.05}s` }}><Fit max={small ? 34 : 50} min={small ? 20 : 26}>{w}</Fit></div>)}</div>;
}
function Head({ g, children }: { g: GameProps["g"]; children: string }) {
  return <div className="sy-head"><p>{rich("Case {n} of {of}. Topic: {topic}", { n: g.v.round, of: g.v.of, topic: <b key="t">{g.v.topic}</b> })}</p><h1>{children}</h1></div>;
}
function Clues({ g, room, votes }: GameProps & { votes?: boolean }) {
  const c: Clue[] = g.v.clues, crowd = c.length > 12, cols = crowd ? 4 : c.length > 6 ? 3 : 2;
  return <div className={`sy-clues ${crowd ? "is-crowd" : c.length > 8 ? "is-many" : ""}`}>{c.map((x, i) => <div key={x.pid} className={votes && g.v.accused === x.pid ? "is-hot" : ""} style={{ width: `calc(${100 / cols}% - 20px)`, animationDelay: `${i * 0.12}s` }}>
    <p><Avatar p={find(room, x.pid)} size={crowd ? 32 : 56} />{find(room, x.pid)?.name}</p>
    <Fit className={x.text ? "" : "is-none"} max={crowd ? 32 : 46} min={18}>{x.text || t("No hint")}</Fit>
    {votes && x.by!.length > 0 && <span className="sy-by">{x.by!.map((id, k) => <Avatar key={id} p={find(room, id)} size={x.by!.length > 8 ? 22 : crowd ? 30 : 46} style={{ animationDelay: `${0.4 + k * 0.18}s` }} />)}</span>}
  </div>)}</div>;
}
function Unmask({ g, room }: GameProps) {
  const v = g.v, step = useStage([400, 3200, 5200], g.key, (n) => sfx(n === 1 ? "pop" : n === 2 ? "drum" : v.caught ? "fanfare" : "wrong"));
  const who = find(room, v.accused);
  if (step < 2) return <div className="sy"><Head g={g}>{t("The votes are in")}</Head><Clues g={g} room={room} votes /></div>;
  return <div className="sy sy-un">
    {who ? <><p className="sy-q">{t("Most votes")}</p><div className="sy-face"><Avatar p={who} size={330} />{step > 2 && <strong className={v.caught ? "is-spy" : ""}>{v.caught ? t("The impostor!") : t("Not the impostor")}</strong>}</div><h1>{who.name}</h1></> : <><h1>{t("The vote is split")}</h1><p className="sy-q">{t("Nobody was caught")}</p></>}
    {step > 2 && !v.caught && <p className="sy-real">{t("And the impostor all along was")} <Avatar p={find(room, v.spy)} size={84} /><b>{find(room, v.spy)?.name}</b></p>}
    {step > 2 && v.caught && <Confetti n={50} />}
  </div>;
}
function Result({ g, room }: GameProps) {
  const v = g.v, step = useStage([900, 2000], g.key, (n) => sfx(n === 1 ? "reveal" : "coin"));
  const rows = Object.entries(v.gain as Record<string, number>).sort((a, b) => b[1] - a[1]), name = find(room, v.spy)?.name;
  if (v.fled) return <div className="sy sy-un"><h1>{t("The impostor left the game")}</h1><p className="sy-q">{t("This case doesn't count")}</p></div>;
  return <div className="sy"><Head g={g}>{!v.caught ? t("The impostor got away: {name}", { name }) : v.pick === v.word ? t("The impostor guessed the word!") : v.pick === null ? t("The impostor said nothing") : t("The impostor guessed wrong")}</Head>
    {step ? <Words g={g} word={v.word} pick={v.pick} /> : <Words g={g} />}
    <div className="sy-gain">{step > 1 && rows.map(([id, n], i) => <span key={id} style={{ animationDelay: `${i * 0.1}s` }}><Avatar p={find(room, id)} size={64} /><b>+{n}</b></span>)}</div>
  </div>;
}
export function Tv({ g, room }: GameProps) {
  if (g.phase === "clue") return <div className="sy"><Head g={g}>{t("Write a hint for the secret word")}</Head><Words g={g} /><p className="sy-foot">{t("Everybody has the word in their phone except the impostor. Keep your screen to yourself!")}</p></div>;
  if (g.phase === "talk" || g.phase === "vote") return <div className="sy" key={g.v.round}><Head g={g}>{g.phase === "talk" ? t("Whose hint smells funny? Argue out loud") : t("Who is the impostor? Vote on your phone")}</Head><div className="sy-two"><Words g={g} small /><Clues g={g} room={room} /></div></div>;
  if (g.phase === "unmask") return <Unmask key={g.key} g={g} room={room} />;
  if (g.phase === "steal") return <div className="sy"><Head g={g}>{t("The impostor's last chance: {name}", { name: find(room, g.v.spy)?.name ?? "" })}</Head><Words g={g} /><p className="sy-foot">{t("A right guess still wins the points. Don't help!")}</p></div>;
  return <Result key={g.key} g={g} room={room} />;
}
