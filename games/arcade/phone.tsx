import type { Msg } from "../../engine/shared/msg.ts";
import { dec, t } from "../../engine/web/i18n.ts";
import { msg } from "../../engine/shared/msg.ts";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PointerEvent as PE, ReactNode } from "react";
import { Avatar, find, Icon, pts } from "../../engine/web/ui/common.tsx";
import type { GameProps } from "../../engine/web/ui/common.tsx";
import { feel, LookUp, send, Waiting } from "../../engine/web/phone/kit.tsx";
import { net } from "../../engine/web/net.ts";
import { COLORS, COLOR_COUNT, FALL_LIMIT, MATH_COUNT, PAIR_COUNT, SNOW_COUNT, SNOW_MS, solution, FIVE_MAX, FIVE_MS, FIVE_TRIES, GREEN_MAX, GREEN_MIN, GREEN_TRIES, leftShare, MEMO_MAX, SHEET_W, TAP_MS } from "./parts.ts";
import type { Grid, Mini, Prompt, Shape } from "./parts.ts";
import { Cake } from "./cut.tsx";
import { INFO, INKS, PADS, Pic } from "./pic.tsx";
import { Bird, OddPic, Px } from "./sprites.tsx";
import "./style.css";

const now = () => performance.now();
/** Progress reports: silent, and not queued while the connection is down. */
const report = (a: any) => { if (net.status === "on") void net.act(a); };

/** A play area that never scrolls, zooms, selects or opens menus. Exactly as tall as the visible screen allows. */
function Arena({ children, className = "", onDown }: { children: ReactNode; className?: string; onDown?: (e: PE) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [h, setH] = useState(480);
  useLayoutEffect(() => {
    const el = ref.current!;
    const fit = () => setH(Math.max(380, Math.min(innerHeight - (el.getBoundingClientRect().top + scrollY) - 18, 680)));
    const top = document.querySelector(".ph-top"); // the header gives the top edge even while main centres its content
    const real = () => { if (top) setH(Math.max(380, Math.min(innerHeight - (top as HTMLElement).offsetHeight - 34, 680))); else fit(); };
    real();
    const stop = (e: Event) => { if (e.cancelable) e.preventDefault(); };
    addEventListener("resize", real);
    for (const n of ["touchstart", "touchmove", "touchend", "contextmenu", "selectstart", "dblclick", "gesturestart"]) el.addEventListener(n, stop, { passive: false });
    return () => { removeEventListener("resize", real); for (const n of ["touchstart", "touchmove", "touchend", "contextmenu", "selectstart", "dblclick", "gesturestart"]) el.removeEventListener(n, stop); };
  }, []);
  return <div ref={ref} className={`ar-arena ${className}`} style={{ height: h }} onPointerDown={onDown}>{children}</div>;
}
function Pips({ n, of, bad = [] }: { n: number; of: number; bad?: boolean[] }) {
  return <div className="arp-pips">{Array.from({ length: of }, (_, i) => <i key={i} className={i < n ? (bad[i] ? "bad" : "on") : i === n ? "cur" : ""} />)}</div>;
}
/** Runs `f` later, unless the screen has changed by then. */
function useLater() {
  const ts = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => ts.current.forEach(clearTimeout), []);
  return (f: () => void, ms: number) => { ts.current.push(setTimeout(f, ms)); };
}
interface P { v: any; over: () => void; timer: GameProps["g"]["timer"] }

// ---------- 1. sledges ----------
function Tap({ v, over }: P) {
  const n = useRef<number>(v.mine?.n ?? 0), t0 = useRef(0), sent = useRef(-1), end = useRef(false), bar = useRef<HTMLElement>(null);
  const [shown, show] = useState(n.current), [left, setLeft] = useState(12);
  useEffect(() => {
    t0.current = now() - (v.mine?.t ?? 0);
    const i = setInterval(() => {
      const t = now() - t0.current;
      setLeft(Math.max(Math.ceil((TAP_MS - t) / 1000), 0));
      if (bar.current) bar.current.style.transform = `scaleX(${Math.max(1 - t / TAP_MS, 0)})`;
      if (t >= TAP_MS) { clearInterval(i); end.current = true; void send({ m: "tap", n: n.current, t: TAP_MS, done: true }); setTimeout(over, 700); return; }
      if (sent.current !== n.current && Math.floor(t / 250) !== Math.floor((t - 50) / 250)) { sent.current = n.current; report({ m: "tap", n: n.current, t: Math.round(t) }); }
    }, 50);
    return () => clearInterval(i);
  }, []);
  const hit = () => { if (end.current || now() - t0.current >= TAP_MS) return; n.current++; show(n.current); feel("tick"); };
  return (
    <Arena className="arp-tap">
      <div className="arp-time"><b>{left}</b><span><i ref={bar} /></span></div>
      <button type="button" data-tap className={`arp-big ${shown % 2 ? "odd" : ""}`} onPointerDown={hit}><b>{shown}</b><span>{left ? t("Tap!") : t("Stop!")}</span></button>
    </Arena>
  );
}

// ---------- 2. green light ----------
function Green({ v, over }: P) {
  const [a, setA] = useState<number[]>(v.mine?.a ?? []);
  const [st, set] = useState<"wait" | "go" | "early" | "hit">("wait");
  const t0 = useRef(0), timer = useRef<ReturnType<typeof setTimeout>>(undefined), busy = useRef(false), later = useLater();
  const arm = () => { t0.current = 0; busy.current = false; set("wait"); timer.current = setTimeout(() => set("go"), 1500 + Math.random() * 2500); };
  useEffect(() => { arm(); return () => clearTimeout(timer.current); }, []);
  // The clock starts with the frame that paints the screen green.
  useLayoutEffect(() => { if (st !== "go") return; const f = requestAnimationFrame(() => { t0.current = now(); }); return () => cancelAnimationFrame(f); }, [st]);
  const hit = () => {
    if (busy.current) return;
    const ms = t0.current ? now() - t0.current : 0, early = ms < GREEN_MIN, val = early ? GREEN_MAX : Math.min(Math.round(ms), GREEN_MAX);
    busy.current = true; clearTimeout(timer.current);
    void send({ m: "green", i: a.length, v: early ? 0 : val });
    const b = [...a, val];
    setA(b); set(early ? "early" : "hit"); feel(early ? "bad" : "pick");
    later(() => { if (b.length >= GREEN_TRIES) over(); else arm(); }, b.length >= GREEN_TRIES ? 1300 : 1700);
  };
  const last = a[a.length - 1];
  return (
    <Arena className="arp-green">
      <Pips n={a.length} of={GREEN_TRIES} bad={a.map((x) => x >= GREEN_MAX)} />
      <button type="button" data-tap className={`arp-light is-${st}`} onPointerDown={hit}>
        {st === "wait" && <><Px n="stop" size={120} /><b>{t("Wait")}</b><span>{t("Don't tap while the screen is red")}</span></>}
        {st === "go" && <><Px n="hand" size={120} /><b>{t("Tap!")}</b></>}
        {st === "early" && <><Px n="hill" size={150} /><b>{t("False start")}</b><span>{t("Too early. That counts as 1000 ms")}</span></>}
        {st === "hit" && <><b className="xl">{last}</b><b>{t("ms")}</b><span>{last < 260 ? t("Lightning!") : last < 400 ? t("Great reflexes") : last < 700 ? t("Good") : t("That counts")}</span></>}
      </button>
    </Arena>
  );
}

// ---------- 3. five seconds ----------
function Five({ v, over }: P) {
  const [a, setA] = useState<number[]>(v.mine?.a ?? []);
  const [st, set] = useState<"idle" | "run" | "stop">("idle");
  const t0 = useRef(0), lcd = useRef<HTMLElement>(null), locked = useRef(false), later = useLater();
  const stop = (raw: number) => {
    const t = Math.round(raw), b = [...a, t];
    locked.current = true; setA(b); set("stop"); feel("pick");
    void send({ m: "five", i: a.length, v: t });
    if (b.length >= FIVE_TRIES) later(over, 2200); else later(() => { locked.current = false; }, 700);
  };
  useEffect(() => {
    if (st !== "run") return;
    let f = 0;
    const tick = () => {
      const t = now() - t0.current;
      if (lcd.current) { lcd.current.textContent = t < 2000 ? dec(t / 1000, 2) : dec(0, 2).replace(/0/g, "?"); lcd.current.classList.toggle("is-hid", t >= 2000); }
      if (t >= FIVE_MAX) return stop(FIVE_MAX);
      f = requestAnimationFrame(tick);
    };
    f = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(f);
  }, [st]);
  const hit = () => {
    if (locked.current) return;
    if (st !== "run") { if (a.length < FIVE_TRIES) { t0.current = now(); set("run"); feel("pick"); } return; }
    const t = now() - t0.current;
    if (t > 350) stop(t); // the second half of a double tap isn't an answer
  };
  const last = a[a.length - 1], d = last === undefined ? 0 : (last - FIVE_MS) / 1000;
  return (
    <Arena className="arp-five">
      <Pips n={a.length} of={FIVE_TRIES} />
      <p className="arp-hint">{st === "run" ? t("Count in your head") : st === "idle" ? t("Stop at exactly 5.00") : Math.abs(d) < 0.005 ? t("Right on the second!") : d < 0 ? t("{s} s early", { s: dec(-d, 2) }) : t("{s} s late", { s: dec(d, 2) })}</p>
      <div className="arp-lcd"><b ref={lcd} key={st}>{st === "stop" ? dec(last / 1000, 2) : dec(0, 2)}</b></div>
      <button type="button" data-tap disabled={a.length >= FIVE_TRIES} className={`arp-go ${st === "run" ? "is-stop" : ""}`} onPointerDown={hit}>{st === "run" ? t("Stop") : a.length === 0 ? t("Start") : a.length < FIVE_TRIES ? t("Again") : t("Done")}</button>
    </Arena>
  );
}

// ---------- 4. halves ----------
const NAMES: Record<Shape["kind"], Msg> = { pie: msg("Pie"), gift: msg("Parcel"), sausage: msg("Sausage") };
function Half({ v, over }: P) {
  const shapes = v.shapes as Shape[];
  const [i, setI] = useState<number>(v.mine?.a.length ?? 0), [x, setX] = useState(14), [cut, setCut] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null), grab = useRef(false), later = useLater();
  const sh = shapes[Math.min(i, shapes.length - 1)];
  const at = (e: PE) => { const r = box.current!.getBoundingClientRect(); setX(Math.max(1, Math.min(99, ((e.clientX - r.left) / r.width) * SHEET_W))); };
  const down = (e: PE) => { if (cut !== null) return; grab.current = true; try { box.current!.setPointerCapture(e.pointerId); } catch { /* a synthetic event */ } at(e); };
  const chop = () => {
    if (cut !== null || i >= shapes.length) return;
    const val = Math.round(x * 100) / 100;
    void send({ m: "half", i, v: val }); setCut(val); feel("send");
    later(() => { if (i + 1 >= shapes.length) over(); else { setI(i + 1); setX(i % 2 ? 14 : 86); setCut(null); } }, 2100);
  };
  const l = cut === null ? 0 : leftShare(sh.p, cut) * 100, off = Math.abs(l - 50);
  return (
    <Arena className="arp-half">
      <Pips n={i} of={shapes.length} />
      <p className="arp-hint">{cut === null ? t("{what}. Cut it in half", { what: t(NAMES[sh.kind]) }) : off < 0.6 ? t("Perfect!") : off < 2 ? t("Nearly perfect") : off < 6 ? t("Good eye") : t("Somebody got the bigger piece")}</p>
      <div ref={box} data-tap className="arp-board" onPointerDown={down} onPointerMove={(e) => { if (grab.current && cut === null) at(e); }} onPointerUp={() => { grab.current = false; }} onPointerCancel={() => { grab.current = false; }}>
        {cut === null ? <><Cake shape={sh} /><span className="arp-knife" style={{ left: x + "%" }}><i /></span></>
          : <><Cake shape={sh} to={Math.round(cut)} className="is-a" /><Cake shape={sh} from={Math.round(cut)} className="is-b" /><b className="la">{dec(l, 1)} %</b><b className="lb">{dec(100 - l, 1)} %</b></>}
      </div>
      <button type="button" data-tap disabled={cut !== null} className="arp-go" onPointerDown={chop}>{t("Cut")}</button>
    </Arena>
  );
}

// ---------- 5. bullfinches ----------
function CountBirds({ v, over }: P) {
  const [n, set] = useState<string>(v.mine && v.mine.n >= 0 ? String(v.mine.n) : "");
  const key = (d: string) => () => { const s = d === "" ? n.slice(0, -1) : (n === "0" ? d : n + d).slice(0, 2); set(s); feel("tick"); if (s) void send({ m: "count", n: Number(s) }); };
  const ok = async () => { if (n && (await send({ m: "count", n: Number(n), done: true }))) over(); };
  return (
    <Arena className="arp-count">
      <p className="arp-hint">{t("How many red birds were there?")}</p>
      <div className="arp-say"><Bird k={0} size={76} still /><b>{n || "?"}</b></div>
      <div className="arp-keys">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => <button type="button" data-tap key={d} onPointerDown={key(d)}>{d}</button>)}
        <button type="button" className="soft" aria-label={t("Erase")} onPointerDown={key("")}><Icon n="back" s={30} /></button>
        <button type="button" data-tap onPointerDown={key("0")}>0</button>
        <button type="button" data-tap className="ok" disabled={!n} aria-label={t("Done")} onPointerDown={() => void ok()}><Px n="check" size={38} pal={{ l: "#1b0a33" }} /></button>
      </div>
    </Arena>
  );
}

// ---------- 6. lights ----------
function Memo({ v, over }: P) {
  const seq = v.seq as number[];
  const best = useRef<number>(v.mine?.n ?? 0), miss = useRef<number>(v.mine?.miss ?? 0), at = useRef(0), later = useLater(), live = useRef(true);
  const [len, setLen] = useState(Math.min(Math.max(best.current + 1, 2), MEMO_MAX)), [st, set] = useState<"show" | "play" | "good" | "bad" | "end">("show");
  const [lit, light] = useState(-1), [typed, setTyped] = useState(0), [round, again] = useState(0);
  const flash = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { live.current = true; return () => { live.current = false; clearTimeout(flash.current); }; }, []);
  // Short sequences are shown slowly, long ones faster.
  useEffect(() => {
    const step = len <= 3 ? 620 : len <= 5 ? 500 : 400, ts: ReturnType<typeof setTimeout>[] = [];
    at.current = 0; setTyped(0); set("show"); light(-1);
    for (let i = 0; i < len; i++) { ts.push(setTimeout(() => light(seq[i]), 750 + i * step), setTimeout(() => light(-1), 750 + i * step + step * 0.68)); }
    ts.push(setTimeout(() => set("play"), 750 + len * step - 60));
    return () => ts.forEach(clearTimeout);
  }, [len, round]);
  const hit = (c: number) => () => {
    if (st !== "play") return;
    feel("tap"); light(c); clearTimeout(flash.current); flash.current = setTimeout(() => light(-1), 190);
    if (seq[at.current] !== c) {
      miss.current++; feel("bad");
      const out = miss.current >= 2;
      void send({ m: "memo", n: best.current, miss: miss.current, done: out });
      set(out ? "end" : "bad"); later(() => (out ? over() : again((r) => r + 1)), 1500);
      return;
    }
    at.current++; setTyped(at.current);
    if (at.current < len) return;
    best.current = len;
    const full = len >= MEMO_MAX;
    void send({ m: "memo", n: len, miss: miss.current, done: full });
    set("good"); later(() => (full ? over() : setLen(len + 1)), full ? 1300 : 650);
  };
  return (
    <Arena className="arp-memo">
      <div className="arp-mh"><span>{[0, 1].map((i) => <Px key={i} n="heart" size={30} style={{ opacity: i < 2 - miss.current ? 1 : 0.22 }} />)}</span><b>{best.current ? t("Best {n}", { n: best.current }) : t("Two tries")}</b></div>
      <p className={`arp-hint is-${st}`}>{st === "show" ? t("Watch") : st === "play" ? t("Repeat it") : st === "good" ? t("Right!") : st === "bad" ? t("Wrong. Once more") : t("Great memory")}</p>
      <div className="arp-pips sm">{Array.from({ length: len }, (_, i) => <i key={i} className={i < typed ? "on" : ""} />)}</div>
      <div className={`arp-pads ${st === "play" ? "is-on" : ""}`}>{PADS.map((n, c) => <button type="button" data-tap key={n} className={`m${c} ${lit === c ? "lit" : ""}`} onPointerDown={hit(c)}><Px n={n} box /></button>)}</div>
    </Arena>
  );
}

// ---------- 7. odd one out ----------
function Odd({ v, over }: P) {
  const grids = v.grids as Grid[];
  const [i, setI] = useState<number>(v.mine?.n ?? 0), [bad, setBad] = useState(-1), [ok, setOk] = useState(false);
  const miss = useRef<number>(v.mine?.miss ?? 0), spent = useRef<number>(v.mine?.t ?? 0), t0 = useRef(now()), busy = useRef(false), later = useLater();
  const g = grids[Math.min(i, grids.length - 1)], side = Math.max(260, Math.min(innerWidth - 32, 528, innerHeight - 230));
  const hit = (c: number) => () => {
    if (busy.current || i >= grids.length) return;
    busy.current = true;
    const t = Math.round(spent.current + now() - t0.current);
    if (c !== g.at) { // a second and a half of thinking it over
      miss.current++; setBad(c); feel("bad"); report({ m: "odd", n: i, t, miss: miss.current });
      later(() => { setBad(-1); busy.current = false; }, 1500);
      return;
    }
    spent.current = t; setOk(true); feel("pick");
    const last = i + 1 >= grids.length;
    void send({ m: "odd", n: i + 1, t, miss: miss.current, done: last });
    later(() => { if (last) return over(); t0.current = now(); setOk(false); setI(i + 1); busy.current = false; }, last ? 900 : 420);
  };
  return (
    <Arena className="arp-odd">
      <Pips n={i + (ok ? 1 : 0)} of={grids.length} />
      <p className={`arp-hint ${bad >= 0 ? "is-bad" : ok ? "is-good" : ""}`}>{bad >= 0 ? t("Not that one. Minus 1.5 seconds") : ok ? t("That's it!") : t("Which one is different?")}</p>
      <div key={i} className={`arp-grid ${bad >= 0 ? "is-bad" : ""}`} style={{ width: side, height: side }}>
        {Array.from({ length: g.n * g.n }, (_, c) => <button type="button" data-tap key={c} className={`${bad === c ? "no" : ""} ${ok && c === g.at ? "yes" : ""}`} style={{ width: 100 / g.n + "%", height: 100 / g.n + "%" }} onPointerDown={hit(c)}><span><OddPic pic={g.pic} tier={g.tier} odd={c === g.at} /></span></button>)}
      </div>
    </Arena>
  );
}

// ---------- 8. snowdrifts ----------
function Snow({ v, timer, over }: P) {
  const slot = () => Math.max(0, Math.floor((timer.total - ((timer.endsAt ?? net.now()) - net.now())) / SNOW_MS));
  const [i, set] = useState(slot), [hit, setHit] = useState<number>(v.mine?.a.slice(-1)[0] ?? -1);
  useEffect(() => {
    const id = setInterval(() => {
      const current = slot();
      if (current < SNOW_COUNT) set(current);
      else { clearInterval(id); report({ m: "snow", i: SNOW_COUNT, v: 0 }); over(); }
    }, 30);
    return () => clearInterval(id);
  }, [timer.endsAt]);
  const cell = v.seq[i] % 9, cat = v.seq[i] >= 9;
  const tap = (pos: number) => {
    if (i === hit || cell !== pos || slot() !== i) return;
    setHit(i); feel(cat ? "bad" : "pick"); report({ m: "snow", i, v: pos });
  };
  return <Arena className="arp-snow">
    <div className="arp-mh"><span><Px n="mole" size={38} /> +1</span><b>{(v.mine?.n ?? 0) - (v.mine?.miss ?? 0)}</b><span><Px n="cat" size={40} /> −1</span></div>
    <div className="arp-drifts">{Array.from({ length: 9 }, (_, j) => <button type="button" data-tap key={j} onPointerDown={() => tap(j)}>
      {cell === j && (i === hit ? <b className={cat ? "bad" : ""}>{cat ? "−1" : "+1"}</b> : <Px key={i} n={cat ? "cat" : "mole"} box />)}
      <Px n="hill" />
    </button>)}</div>
    <p className="arp-hint">{t("{s} s left", { s: Math.max(0, SNOW_COUNT - i) })}</p>
  </Arena>;
}

// ---------- 9, 10. ink and arithmetic ----------
function Sum({ terms }: { terms: number[] }) {
  return <div className="arp-sum">{terms.map((n, j) => <div key={j}>
    <b>{j ? n < 0 ? "−" : "+" : ""}</b>{Array.from({ length: Math.abs(n) }, (_, k) => <Px key={k} n={["orange", "ball", "gift"][j]} box />)}
  </div>)}</div>;
}
function Quiz({ v, over }: P) {
  const m = v.mini, count = m === "color" ? COLOR_COUNT : MATH_COUNT;
  const [feedback, show] = useState<{ p: Prompt; i: number; picked: number } | null>(null);
  const [bad, mark] = useState<boolean[]>([]), later = useLater();
  // Display the last question briefly. The server, not a local counter, advances
  // to the next one so even a rejected tap or a reconnect can be retried.
  const i = feedback?.i ?? v.mine?.a.length ?? 0, picked = feedback?.picked ?? -1;
  const p: Prompt = feedback?.p ?? v.prompt;
  useEffect(() => { if (!p) over(); }, [p]);
  if (!p) return null;
  const correct = solution(p), color = "ink" in p;
  const tap = (j: number) => {
    if (feedback) return;
    const right = j === correct;
    show({ p, i, picked: j }); feel(right ? "pick" : "bad");
    void send({ m, i, v: j });
    later(() => show(null), right ? 300 : 550);
    const errors = bad.slice(); errors[i] = !right; mark(errors);
  };
  return <Arena className="arp-quiz">
    <Pips n={i + Number(picked >= 0)} of={count} bad={bad} />
    <p className="arp-hint">{color ? t("What colour are the letters?") : t("How much is it?")}</p>
    <div className="arp-question" key={i}>{color ? <b style={{ color: INKS[p.ink] }}>{t(COLORS[p.word])}</b> : <Sum terms={p.terms} />}</div>
    <div className="arp-answers">{[0, 1, 2, 3].map((j) => <button type="button" data-tap key={j} disabled={picked >= 0}
      aria-label={color ? t(COLORS[j]) : String(p.options[j])} style={color ? { background: INKS[j] } : {}}
      className={picked < 0 ? "" : j === correct ? "yes" : "dim"} onPointerDown={() => tap(j)}>
      {!color && p.options[j]}{picked >= 0 && (j === correct || j === picked) && <Px n={j === correct ? "check" : "cross"} size={32} />}
    </button>)}</div>
  </Arena>;
}

// ---------- 11. behind the curtain ----------
function Catch({ v, over }: P) {
  const [i, set] = useState<number>(v.mine?.a.length ?? 0), [error, show] = useState<number | null>(null);
  const fruit = useRef<HTMLDivElement>(null), start = useRef(0), locked = useRef(false), later = useLater();
  const flight: number = v.flight;
  const stop = (ms: number) => {
    if (locked.current || ms < 300 || !flight) return;
    locked.current = true;
    const t = Math.min(Math.round(ms), flight + FALL_LIMIT);
    void send({ m: "catch", i, v: t }); show(t - flight); feel("pick");
    later(() => { if (i === 2) over(); else { show(null); set(i + 1); } }, 1450);
  };
  useLayoutEffect(() => {
    if (error !== null || (v.mine?.a.length ?? 0) !== i) return;
    // The fruit's centre travels from 10% to 76% of the stage at a constant speed.
    const distance = fruit.current!.parentElement!.clientHeight * .66;
    start.current = now() + 1050; locked.current = false;
    let frame = 0;
    const tick = () => {
      if (locked.current) return;
      const ms = Math.max(0, now() - start.current);
      fruit.current!.style.transform = `translateY(${distance * ms / flight}px)`;
      if (ms >= flight + FALL_LIMIT) stop(flight + FALL_LIMIT);
      else frame = requestAnimationFrame(tick);
    };
    tick(); return () => cancelAnimationFrame(frame);
  }, [i, error, flight, v.mine?.a.length]);
  return <Arena className="arp-catch">
    <Pips n={i + Number(error !== null)} of={3} />
    <p className="arp-hint">{error === null ? t("Catch it on the line") : error >= FALL_LIMIT ? t("Missed!") : Math.abs(error) <= 20 ? t("Right on the line!") : error < 0 ? t("{n} ms early", { n: -error }) : t("{n} ms late", { n: error })}</p>
    <div className="arp-fall"><i className="ar-curtain" /><i className="ar-line" /><div ref={fruit} className={error !== null ? "caught" : ""}><Px n="orange" size={54} /></div></div>
    <button type="button" data-tap disabled={error !== null} className="arp-go" onPointerDown={() => stop(now() - start.current)}>{t("Catch")}</button>
  </Arena>;
}

// ---------- 12. memory cards ----------
function Pairs({ v, over }: P) {
  const r = v.mine, found: number[] = r?.found ?? [], i = r?.a.length ?? 0;
  const two = i > 0 && i % 2 === 0, mismatch = two && !found.includes(r.a[i - 1]);
  const [closed, close] = useState(-1);
  useEffect(() => {
    if (two) feel(mismatch ? "bad" : "pick");
    if (!mismatch && !r?.done) return;
    const id = setTimeout(() => r?.done ? over() : close(i), 560);
    return () => clearTimeout(id);
  }, [i]);
  const busy = mismatch && closed !== i;
  return <Arena className="arp-pairs">
    <Pips n={found.length / 2} of={PAIR_COUNT} />
    <p className="arp-hint">{busy ? t("Different") : two && !mismatch ? t("That's a pair!") : i % 2 ? t("Where's the other one?") : t("Find the pairs")}</p>
    <div className="arp-deck">{v.cards.map((face: string | null, j: number) => {
      const matched = found.includes(j), up = face && (matched || !two || busy);
      return <button type="button" data-tap key={j} disabled={!!up || busy} className={matched ? "found" : up ? "up" : ""}
        onPointerDown={() => { if (!up && !busy) { feel("tick"); void send({ m: "pairs", i, v: j }); } }}>
        {up ? <Px n={face} box /> : "?"}
      </button>;
    })}</div>
  </Arena>;
}

const PLAY: Record<Mini, (p: P) => ReactNode> = { tap: Tap, green: Green, five: Five, half: Half, count: CountBirds, memo: Memo, odd: Odd, snow: Snow, math: Quiz, color: Quiz, catch: Catch, pairs: Pairs };

function Play({ g, room }: GameProps) {
  const v = g.v, m = v.mini as Mini, [over, setOver] = useState<boolean>(!!v.mine?.done), Game = PLAY[m];
  if (!over) return <Game v={v} timer={g.timer} over={() => setOver(true)} />;
  return <Waiting g={g} room={room} title={t("Done!")} onEdit={m === "count" ? () => { void send({ m: "count", edit: true }); setOver(false); } : undefined}>{m === "count" && v.mine && <p>{t("Your answer: {n}", { n: v.mine.n })}</p>}</Waiting>;
}

export function Phone({ g, room }: GameProps) {
  const v = g.v, m = v?.mini as Mini;
  const own = (m === "tap" || m === "snow") && g.phase === "play";
  useEffect(() => { document.documentElement.classList.toggle("ar-own-clock", own); return () => document.documentElement.classList.remove("ar-own-clock"); }, [own]);
  if (!m) return null;
  if (g.phase === "ready") return <div className="arp-ready"><p className="arp-n">{t("Event {n} of {of}", { n: v.i + 1, of: v.of })}</p><Pic m={m} /><h1>{t(INFO[m].title)}</h1><p>{t(INFO[m].how)}</p></div>;
  if (g.phase === "go") return <Arena className="arp-tap"><div className="arp-time"><b>12</b><span><i /></span></div><div className="arp-big is-off"><b>0</b><span>{t("Ready?")}</span></div></Arena>;
  if (g.phase === "show") return <div className="arp-ready"><Bird k={0} size={170} /><h1>{t("Look at the big screen")}</h1><p>{t("Count the ones with the red breast. We'll ask afterwards")}</p></div>;
  if (g.phase === "result") return <Verdict key={g.key} g={g} room={room} />;
  // A pause restarts the current attempt from what the server has saved, exactly like a reload.
  return room.paused ? null : <Play key={g.key} g={g} room={room} />;
}

/** Keeps the secret until the TV has shown the whole table. */
function Verdict({ g, room }: GameProps) {
  const v = g.v, m = v.mini as Mini, r = v.row, [on, show] = useState(false);
  useEffect(() => { const t = setTimeout(() => show(true), 3400); return () => clearTimeout(t); }, []);
  if (!on) return <LookUp title={t("Adding up")} sub={t("Results are on the big screen")} />;
  if (!r?.tried) return <div className="arp-ready"><Avatar p={find(room, room.you)} size={110} /><h1>{t("Didn't try")}</h1><p>{t("No points for this event")}</p></div>;
  return <div className={`arp-ready is-res ${r.place === 1 ? "is-top" : ""}`}>{r.place === 1 && r.pts > 100 && <Px n="crown" size={92} />}<p className="arp-n">{t("Place {n} of {of}", { n: r.place, of: v.total })}</p><h1>{m === "count" ? t("Answer {n}", { n: r.val }) : t(r.val)}</h1>{m === "count" ? <p>{t("There were {n} red birds", { n: v.truth })}</p> : r.note && <p>{t(r.note)}</p>}<b className="arp-pts">+{pts(r.pts)}</b></div>;
}
