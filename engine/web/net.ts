// The only door to the server. Survives backgrounding, dead sockets and server restarts:
// state is always a full snapshot, and unacknowledged actions are sent again after a reconnect.
import { lang, onLang, setLang, t } from "./i18n.ts";
import { useSyncExternalStore } from "react";
import type { Msg } from "../shared/msg.ts";
import type { Command, RoomView, ServerMsg } from "../shared/types.ts";

export const API = location.origin;
export const asset = (url: string) => (url.startsWith("/photo/") ? API + url : url);

/** A POST is repeated only when `again` says that is safe. */
export async function api<T>(path: string, init?: RequestInit, again = init?.method !== "POST"): Promise<T> {
  let last: unknown;
  for (let i = 0; i < 3; i++) {
    try {
      const ctl = new AbortController();
      const kill = setTimeout(() => ctl.abort(), again && i < 2 ? 5000 : 15_000);
      const r = await fetch(API + path, { ...init, signal: ctl.signal }).finally(() => clearTimeout(kill));
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(t((j as { err?: Msg }).err || "The server didn't answer")), { code: r.status });
      return j as T;
    } catch (e) {
      last = e;
      if ((e as { code?: number }).code || !again) break;
      await new Promise((ok) => setTimeout(ok, 500 * (i + 1)));
    }
  }
  throw (last as { code?: number }).code ? last : new Error(t("No connection. Check the Wi-Fi and try again"));
}

export type Status = "idle" | "connecting" | "on" | "gone";
type Ack = { ok: boolean; err?: Msg };
type Out = { msg: any; ok: (r: Ack) => void };

class Net {
  state: RoomView | null = null;
  status: Status = "idle";
  why = "";
  /** server clock minus ours */
  offset = 0;
  private best = Infinity;
  private ws: WebSocket | null = null;
  private url = "";
  private tries = 0;
  private heard = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private out = new Map<string, Out>();
  private subs = new Set<() => void>();
  private snap = { state: this.state, status: this.status as Status };
  private seq = 0;
  private readonly me = Math.random().toString(36).slice(2, 8);

  constructor() {
    onLang(() => this.emit());
    setInterval(() => this.beat(), 3000);
    const wake = () => this.wake();
    document.addEventListener("visibilitychange", () => { if (!document.hidden) wake(); });
    for (const e of ["pageshow", "online", "focus"]) window.addEventListener(e, wake);
  }

  open(q: Record<string, string>) {
    this.url = API.replace(/^http/, "ws") + "/ws?" + new URLSearchParams(q);
    this.status = "connecting"; this.why = ""; this.tries = 0;
    this.dial();
    this.emit();
  }
  shut() { this.url = ""; this.drop(); this.state = null; this.status = "idle"; this.emit(); }

  private drop() { clearTimeout(this.timer); const w = this.ws; this.ws = null; if (w) { w.onopen = w.onmessage = w.onclose = w.onerror = null; try { w.close(); } catch { /* already closed */ } } }

  private dial() {
    this.drop();
    if (!this.url) return;
    const w = (this.ws = new WebSocket(this.url));
    this.heard = Date.now();
    w.onopen = () => {
      this.tries = 0; this.heard = Date.now(); this.best = Infinity;
      this.ping();
      for (const o of this.out.values()) w.send(JSON.stringify(o.msg));
    };
    w.onmessage = (e) => this.hear(JSON.parse(String(e.data)) as ServerMsg);
    w.onclose = w.onerror = () => this.retry();
  }
  private retry() {
    this.drop();
    if (!this.url || this.status === "gone") return;
    if (this.status !== "connecting") { this.status = "connecting"; this.emit(); }
    this.timer = setTimeout(() => this.dial(), Math.min(250 * 2 ** this.tries++, 3000));
  }
  private ping() { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t: "ping", c: Date.now() })); }
  private beat() {
    if (!this.url || this.status === "gone" || document.hidden) return;
    if (this.ws && Date.now() - this.heard > (this.ws.readyState ? 10_000 : 5000)) return this.dial();
    this.ping();
  }
  /** Back from the background: phones often keep a socket that looks open but is dead. */
  private wake() {
    if (!this.url || this.status === "gone") return;
    this.tries = 0;
    if (!this.ws || this.ws.readyState > 1) return this.dial();
    const asked = Date.now();
    this.ping();
    setTimeout(() => { if (this.heard < asked && this.url) this.dial(); }, 1500);
  }

  private hear(m: ServerMsg) {
    this.heard = Date.now();
    if (m.t === "pong") {
      const rtt = Date.now() - m.c;
      if (rtt <= this.best + 20) { this.best = Math.min(this.best, rtt); this.offset = m.now + rtt / 2 - Date.now(); }
      return;
    }
    if (m.t === "ack") {
      const o = this.out.get(m.id);
      this.out.delete(m.id);
      return o?.ok({ ok: m.ok, err: m.err });
    }
    if (m.t === "gone") {
      this.status = "gone"; this.why = m.why; this.url = ""; this.drop();
      for (const o of this.out.values()) o.ok({ ok: false, err: "late" });
      this.out.clear();
      return this.emit();
    }
    if (this.best === Infinity) this.offset = m.s.now - Date.now();
    this.show(m.s);
  }

  /** Puts a room on the screen. The demo calls it with a recorded evening instead of a server. */
  show(s: RoomView) { this.state = s; this.status = "on"; if (s.lang !== lang()) void setLang(s.lang); this.emit(); }

  private push(msg: any): Promise<Ack> {
    const id = `${this.me}-${++this.seq}`;
    return new Promise((ok) => {
      const m = { ...msg, id };
      this.out.set(id, { msg: m, ok });
      if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m));
    });
  }
  act = (a: any) => this.push({ t: "act", key: this.state?.game?.key ?? "", a });
  cmd = (c: Command) => this.push({ t: "cmd", c });
  react = (r: number, k: number, s: number) => { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t: "react", r, k, s })); };
  now = () => Date.now() + this.offset;

  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f); }; };
  private emit() { this.snap = { state: this.state, status: this.status }; for (const f of this.subs) f(); }
  getSnap = () => this.snap;
}

export const net = new Net();
(window as any).party = net; // for the playtest robot and for poking around in the console
export const useNet = () => useSyncExternalStore(net.subscribe, net.getSnap);
