// Building blocks for the phone half of a game.
import { t } from "../i18n.ts";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent as KE, PointerEvent as PE, ReactNode } from "react";
import { cut, sizeOf } from "../../shared/emoji.ts";
import type { GameFrame, RoomView } from "../../shared/types.ts";
import { net } from "../net.ts";
import { Avatar, find, Icon, newSheet, paint } from "../ui/common.tsx";
import type { Stroke } from "../ui/common.tsx";
import { toast } from "./toast.ts";

export { feel } from "./feel.ts";
import { feel } from "./feel.ts";

/** Sends an action and shows the server's objection, if any. Resolves to success. */
export async function send(a: any): Promise<boolean> {
  const r = await net.act(a);
  if (!r.ok) toast(r.err === "late" ? t("Too late, time's up") : t(r.err ?? "That didn't work"));
  return r.ok;
}

export function Btn({ children, onClick, kind = "main", disabled, big, className = "" }: { children: ReactNode; onClick: () => void; kind?: "main" | "soft" | "ghost" | "danger"; disabled?: boolean; big?: boolean; className?: string }) {
  return <button type="button" className={`btn b-${kind} ${big ? "is-big" : ""} ${className}`} disabled={disabled} onClick={() => { feel("tap"); onClick(); }}>{children}</button>;
}

/** A panel over the page. It takes the focus and keeps it, Esc or a tap outside closes it, and then the focus goes back where it was. */
export function Sheet({ name, at = "", kind = "sheet", onClose, children }: { name: string; /** Another page of the same panel */ at?: string; kind?: "sheet" | "crop"; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const was = document.activeElement as HTMLElement | null; return () => was?.focus({ preventScroll: true }); }, []);
  useEffect(() => box.current!.focus({ preventScroll: true }), [at]);
  const key = (e: KE) => {
    if (e.key === "Escape") { e.stopPropagation(); onClose(); }
    if (e.key !== "Tab") return;
    // By hand, because Safari leaves links out and would walk out of the panel behind the last button.
    const all = [...box.current!.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], input")].filter((x) => x.offsetParent), on = all.indexOf(document.activeElement as HTMLElement);
    e.preventDefault(); all[e.shiftKey ? (on < 1 ? all.length : on) - 1 : (on + 1) % all.length]?.focus();
    e.stopPropagation();
  };
  return <div className="sheet-bg" onKeyDown={key} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}><div ref={box} className={kind} role="dialog" aria-modal="true" aria-label={name} tabIndex={-1}>{children}</div></div>;
}

/** Big friendly "look at the TV" state. */
export function LookUp({ title = t("Look at the big screen"), sub, children }: { title?: string; sub?: ReactNode; children?: ReactNode }) {
  return <div className="look"><div className="look-tv"><i /><i /></div><h2>{title}</h2>{sub && <p>{sub}</p>}{children}</div>;
}

/** After answering: who we're still waiting for. */
export function Waiting({ g, room, title = t("Got it"), onEdit, children }: GameFrameProps & { title?: string; onEdit?: () => void; children?: ReactNode }) {
  const w = g.waiting.filter((id) => id !== room.you);
  return (
    <div className="waitbox">
      <span className="wait-ok"><Icon n="check" s={44} /></span>
      <h2>{title}</h2>
      {children}
      {w.length > 0 && <><p>{t("Waiting for the others")}</p><div className="wait-ps">{w.map((id) => <span key={id}><Avatar p={find(room, id)} size={48} /><em>{find(room, id)?.name}</em></span>)}</div></>}
      {onEdit && <Btn kind="ghost" onClick={onEdit}><Icon n="pencil" s={20} /> {t("Change it")}</Btn>}
    </div>
  );
}
type GameFrameProps = { g: GameFrame; room: RoomView };

/**
 * One text answer. Every keystroke is saved as a draft on the server, so a phone call, a closed tab
 * or the end of the timer never loses it. `value` is the server's copy, used after a reload.
 */
export function TextAnswer({ k, value, max = 60, placeholder = t("Your answer"), onSend, onDraft, extra, label = t("Send"), upper }: {
  k: string; value?: string; max?: number; placeholder?: string; label?: string; upper?: boolean;
  onSend: (t: string) => Promise<unknown> | void; onDraft?: (t: string) => void; extra?: ReactNode;
}) {
  const [text, set] = useState(value ?? "");
  const [busy, setBusy] = useState(false);
  const typed = useRef(false), timer = useRef<ReturnType<typeof setTimeout>>(undefined), latest = useRef(text);
  latest.current = text;
  useEffect(() => { typed.current = false; set(value ?? ""); }, [k]);
  useEffect(() => { if (!typed.current && value !== undefined) set(value); }, [value]);
  useEffect(() => {
    const now = () => { if (document.hidden && typed.current) onDraft?.(latest.current); };
    document.addEventListener("visibilitychange", now);
    return () => { document.removeEventListener("visibilitychange", now); clearTimeout(timer.current); };
  }, [k]);
  const change = (v: string) => {
    typed.current = true; set(cut(v, max));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onDraft?.(cut(v, max)), 500);
  };
  const go = async () => { if (!text.trim() || busy) return; clearTimeout(timer.current); setBusy(true); try { await onSend(text.trim()); } finally { setBusy(false); } };
  return (
    <div className="answer">
      <textarea value={text} rows={3} placeholder={placeholder} autoCapitalize={upper ? "characters" : "sentences"} enterKeyHint="send"
        onChange={(e) => change(e.target.value.replace(/\n/g, " "))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void go(); } }} />
      <span className={`answer-c ${max - sizeOf(text) < 8 ? "low" : ""}`}>{max - sizeOf(text)}</span>
      <Btn big disabled={!text.trim() || busy} onClick={go}>{label}</Btn>
      {extra}
    </div>
  );
}

export interface Choice { id: string; label: ReactNode; off?: boolean; note?: string }
/** A list of big buttons; the picked one stays highlighted at once, before the server answers. */
export function Choices({ items, picked, onPick, className = "" }: { items: Choice[]; picked?: string | null; onPick: (id: string) => Promise<boolean> | boolean | void; className?: string }) {
  const [mine, set] = useState<string | null>(null);
  useEffect(() => set(null), [picked]);
  const cur = mine ?? picked ?? null;
  return (
    <div className={`choices ${className}`}>
      {items.map((c) => (
        <button type="button" key={c.id} disabled={c.off} className={`choice ${cur === c.id ? "is-on" : ""} ${cur && cur !== c.id ? "is-dim" : ""}`}
          onClick={async () => { feel("pick"); set(c.id); if ((await onPick(c.id)) === false) set(null); }}>
          <span>{c.label}</span>{c.note && <em>{c.note}</em>}{cur === c.id && <Icon n="check" s={26} />}
        </button>
      ))}
    </div>
  );
}

const INKS = ["#1d1d2b", "#e63946", "#ff8c1a", "#ffd21f", "#2fa84f", "#2b7fff", "#8b46ff", "#ff6fb5", "#8a5a3c", "#ffffff"];
/** Finger drawing on a 1000×1000 sheet. Strokes are saved to the server after every line. */
export function DrawPad({ k, value, onDraft, onSend, busyLabel = t("Done") }: { k: string; value?: Stroke[]; onDraft: (s: Stroke[]) => void; onSend: (s: Stroke[]) => Promise<unknown>; busyLabel?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>(value ?? []);
  const cur = useRef<Stroke | null>(null), pid = useRef(-1);
  const [ink, setInk] = useState(INKS[0]);
  const [w, setW] = useState(16);
  const [fill, setFill] = useState(false);
  const sheet = useRef<ReturnType<typeof newSheet>>(undefined);
  const [n, bump] = useState(strokes.current.length);
  const [sure, setSure] = useState(false);
  const redraw = () => { const c = ref.current, g = c?.getContext("2d"); if (!c || !g) return;
    // The line under the finger is unfinished: it is drawn over the sheet, not on it.
    const s = cur.current, done = strokes.current.reduce((a, x) => a + x.p.length / 2, 0);
    sheet.current ??= newSheet();
    paint(g, s ? [...strokes.current, { ...s, p: [...s.p, s.p[s.p.length - 2], s.p[s.p.length - 1]] }] : strokes.current, c.width, sheet.current, s ? done + s.p.length / 2 : Infinity);
  };
  useEffect(() => { strokes.current = value ?? []; bump(strokes.current.length); redraw(); }, [k]);
  useEffect(() => {
    const c = ref.current!;
    const fit = () => { const px = Math.round(c.clientWidth * Math.min(devicePixelRatio || 1, 2)); if (px && c.width !== px) { c.width = c.height = px; } redraw(); };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(c);
    // Safari would scroll or zoom the page under the finger.
    const stop = (e: Event) => e.preventDefault();
    c.addEventListener("touchstart", stop, { passive: false }); c.addEventListener("touchmove", stop, { passive: false });
    return () => { ro.disconnect(); c.removeEventListener("touchstart", stop); c.removeEventListener("touchmove", stop); };
  }, []);
  const at = (e: PE) => { const r = ref.current!.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.height) * 1000)]; };
  const commit = () => { bump(strokes.current.length); setSure(false); onDraft(strokes.current); };
  const down = (e: PE) => {
    if (cur.current) return;
    if (fill) { strokes.current = [...strokes.current, { c: ink, w: 16, p: at(e).map((v) => Math.min(Math.max(v, 0), 1000)), f: 1 }]; feel("send"); redraw(); commit(); return; }
    pid.current = e.pointerId; ref.current!.setPointerCapture(e.pointerId); cur.current = { c: ink, w, p: at(e) }; redraw(); };
  const move = (e: PE) => {
    const s = cur.current;
    if (!s || e.pointerId !== pid.current) return;
    const [x, y] = at(e), l = s.p.length;
    if (Math.hypot(x - s.p[l - 2], y - s.p[l - 1]) < 5) return;
    s.p.push(x, y); redraw();
  };
  const up = (e: PE) => { if (!cur.current || e.pointerId !== pid.current) return; strokes.current = [...strokes.current, cur.current]; cur.current = null; commit(); };
  return (
    <div className="pad">
      <canvas ref={ref} className="pad-c" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div className="pad-inks">{INKS.map((c) => <button type="button" key={c} aria-label={t("Colour")} aria-pressed={c === ink} className={c === ink ? "on" : ""} style={{ background: c }} onClick={() => { setInk(c); feel("tick"); }} />)}</div>
      <div className="pad-tools">
        {[8, 16, 34, 70].map((x) => <button type="button" key={x} aria-label={t("Thickness")} aria-pressed={x === w && !fill} className={x === w && !fill ? "on" : ""} onClick={() => { setW(x); setFill(false); }}><i style={{ width: 5 + x * 0.36, height: 5 + x * 0.36, background: ink === "#ffffff" ? "#bbb" : ink }} /></button>)}
        <button type="button" aria-label={t("Fill")} aria-pressed={fill} className={`pad-fill ${fill ? "on" : ""}`} onClick={() => { setFill(!fill); feel("tick"); }}><Icon n="bucket" s={26} /><i style={{ background: ink }} /></button>
        <button type="button" aria-label={t("Undo")} disabled={!n} onClick={() => { strokes.current = strokes.current.slice(0, -1); redraw(); commit(); }}><Icon n="undo" s={24} /></button>
        <button type="button" aria-label={t("Erase everything")} className={sure ? "sure" : ""} disabled={!n} onClick={() => { if (!sure) { setSure(true); return; } strokes.current = []; redraw(); commit(); }}>{sure ? t("Erase?") : <Icon n="trash" s={24} />}</button>
      </div>
      <Btn big disabled={!n} onClick={() => void onSend(strokes.current)}>{busyLabel}</Btn>
    </div>
  );
}
