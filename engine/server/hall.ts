// All rooms of this server: wakes them from the database, saves them, moves their clocks and lets go of the old ones.
import { randomInt } from "node:crypto";
import { msg } from "../shared/msg.ts";
import { DATA, MAX_PLAYING, MAX_ROOMS } from "./config.ts";
import { EVENT, KEEP_DAYS } from "./event.ts";
import { Room } from "./room.ts";
import { Store } from "./store.ts";

const SAVE_MS = 25; // of every 200: saving never holds up the games
const DAY = 86400_000, HOUR = 3600_000;
export const store = new Store(DATA);
/** Rooms in use. The rest sleep in the database until somebody comes back. */
export const rooms = new Map<string, Room>();

const empty = (r: Room) => !r.tvs.size && !r.phones.size;
export const playing = () => { let n = 0; for (const r of rooms.values()) if (r.st.screen === "game" && r.phones.size) n++; return n; };
/** Asked by a room before it starts a game. */
const full = () => (MAX_PLAYING && playing() >= MAX_PLAYING ? msg("This server is full: {n} games are running. Try again in a few minutes, or run your own server, it's free for parties", { n: MAX_PLAYING }) : undefined);

function wake(r: Room): Room { r.full = full; rooms.set(r.st.code, r); return r; }
export function room(code: string): Room | undefined {
  const here = rooms.get(code); if (here) return here;
  const st = store.load(code); if (!st) return;
  const r = new Room(st); r.logged = st.history.length; r.unsaved = false;
  return wake(r);
}
/** A new room, or null when there is no space even after cleaning up. */
export function open(lang: string, robot: boolean): Room | null {
  if (store.count() >= MAX_ROOMS) { sweep(); if (store.count() >= MAX_ROOMS) return null; }
  let code = "";
  do code = String(randomInt(100_000, 1_000_000)); while (store.has(code)); // digits only: a number pad, no keyboard to switch, no l or O
  const r = wake(new Room(Room.create(code, Date.now(), EVENT.langs.includes(lang) ? lang : EVENT.langs[0])));
  if (robot) r.st.robot = true;
  save([r]);
  return r;
}

export function save(list: Room[], budget = Infinity) {
  const t = performance.now(), done: [Room, string][] = [], logged = new Map<Room, number>();
  for (const r of list) { if (performance.now() - t > budget) break; done.push([r, JSON.stringify(r.st)]); }
  try {
    store.batch(() => { for (const [r, text] of done) { logged.set(r, store.save(r.st, r.logged, text)); store.keep(r.st.code, r.kept); } });
    for (const [r] of done) { r.kept = []; r.unsaved = false; r.logged = logged.get(r)!; r.savedAt = Date.now(); }
  } catch (e) { console.error("save failed", done.length, e); for (const [r] of done) r.savedAt = Date.now(); }
}
function forget(code: string) { const r = rooms.get(code); if (r && !empty(r)) return; rooms.delete(code); store.forget(code); }
/** The room behind an evening page. A guest may open it in the very second the game ends, before the room was saved. */
export function pageOf(secret: string): string | undefined {
  for (const r of rooms.values()) if (r.st.page === secret && r.st.history.length) { if (r.unsaved) save([r]); return r.st.code; }
  return store.pageOf(secret);
}
/** Deletes a room now, also one in use, with its photos and its evening page. For reports: see `partysmith forget`. */
export function erase(code: string): boolean {
  const had = store.has(code); rooms.get(code)?.shut(); rooms.delete(code);
  if (had) store.batch(() => store.forget(code));
  return had;
}
function sweep() {
  const now = Date.now();
  store.batch(() => {
    for (const c of store.expired(now - DAY, now - KEEP_DAYS * DAY)) forget(c);
    const over = store.count() - MAX_ROOMS + 200;
    if (over > 0) for (const c of store.idle(now - 2 * HOUR, over)) forget(c);
  });
}
/** Lets go of rooms nobody looks at. A running game is paused by then. */
function rest() { const now = Date.now(); for (const [code, r] of rooms) if (empty(r) && !r.unsaved && now - r.st.touchedAt > 300_000 && (!r.st.game || r.st.paused)) rooms.delete(code); }

/** One beat of the clock for everybody. One broken room must never stop it for the others. */
function beat() {
  const now = Date.now(), due: Room[] = [];
  for (const r of rooms.values()) {
    try { r.tick(); r.flush(); } catch (e) {
      console.error("room failed", r.st.code, r.st.game?.id, r.st.game?.phase, e);
      try { r.rescue(); r.flush(); } catch (e2) { console.error("rescue failed", r.st.code, e2); }
    }
    if (r.unsaved && now - r.savedAt > 1000 + rooms.size * 8) due.push(r); // a full house saves every few seconds
  }
  if (due.length) save(due.sort((a, b) => a.savedAt - b.savedAt), SAVE_MS);
}
/** Answers come in flocks: everybody is told about them once, a blink later. */
const queued = new Set<Room>();
export function soon(r: Room) {
  if (!queued.size) setTimeout(() => { const all = [...queued]; queued.clear(); for (const x of all) try { x.flush(); } catch (e) { x.dirty = true; console.error("flush failed", x.st.code, e); } }, 30);
  queued.add(r);
}

export function start() { sweep(); setInterval(sweep, HOUR); setInterval(rest, 60_000); setInterval(beat, 200); }
export function stop() { save([...rooms.values()].filter((r) => r.unsaved)); store.close(); }
