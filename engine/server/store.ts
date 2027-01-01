// Everything that must survive a restart, in one SQLite file: rooms, photos and a nameless log of finished games.
// Node has SQLite built in, so there is nothing to install or run next to the server.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import type { RoomState } from "./room.ts";
import type { GameId, Keep } from "../shared/types.ts";

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, touched INTEGER NOT NULL, people INTEGER NOT NULL, state TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS rooms_touched ON rooms (touched);
  CREATE TABLE IF NOT EXISTS photos (name TEXT PRIMARY KEY, room TEXT NOT NULL, data BLOB NOT NULL);
  CREATE INDEX IF NOT EXISTS photos_room ON photos (room);
  CREATE TABLE IF NOT EXISTS pages (secret TEXT PRIMARY KEY, room TEXT NOT NULL) WITHOUT ROWID;
  CREATE TABLE IF NOT EXISTS keeps (id INTEGER PRIMARY KEY, room TEXT NOT NULL, at INTEGER NOT NULL, game TEXT NOT NULL, body TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS keeps_room ON keeps (room);
  CREATE TABLE IF NOT EXISTS results (room TEXT NOT NULL, opened INTEGER NOT NULL, n INTEGER NOT NULL, game TEXT NOT NULL, at INTEGER NOT NULL, people INTEGER NOT NULL, points INTEGER NOT NULL, robot INTEGER NOT NULL, PRIMARY KEY (room, opened, n)) WITHOUT ROWID;`;

export class Store {
  private db: DatabaseSync;
  private q;
  constructor(dir: string) {
    mkdirSync(dir, { recursive: true });
    const db = (this.db = new DatabaseSync(join(dir, "rooms.sqlite")));
    // WAL with NORMAL: a commit doesn't wait for the disk. A power cut may cost the last second, never the file.
    db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 3000; PRAGMA secure_delete = ON; PRAGMA journal_size_limit = 67108864;" + SCHEMA);
    this.q = {
      put: db.prepare("INSERT INTO rooms (code, touched, people, state) VALUES (?, ?, ?, ?) ON CONFLICT (code) DO UPDATE SET touched = excluded.touched, people = excluded.people, state = excluded.state"),
      get: db.prepare("SELECT state FROM rooms WHERE code = ?"), has: db.prepare("SELECT 1 FROM rooms WHERE code = ?"), count: db.prepare("SELECT count(*) n FROM rooms"),
      drop: db.prepare("DELETE FROM rooms WHERE code = ?"), old: db.prepare("SELECT code FROM rooms WHERE (people = 0 AND touched < ?) OR touched < ?"),
      idle: db.prepare("SELECT code FROM rooms WHERE touched < ? ORDER BY people > 0, touched LIMIT ?"),
      result: db.prepare("INSERT OR IGNORE INTO results VALUES (?, ?, ?, ?, ?, ?, ?, ?)"),
      page: db.prepare("INSERT OR REPLACE INTO pages VALUES (?, ?)"), pageOf: db.prepare("SELECT room FROM pages WHERE secret = ?"), unpage: db.prepare("DELETE FROM pages WHERE room = ?"),
      keep: db.prepare("INSERT INTO keeps (room, at, game, body) VALUES (?, ?, ?, ?)"), keeps: db.prepare("SELECT at, game, body FROM keeps WHERE room = ? ORDER BY id"), unkeep: db.prepare("DELETE FROM keeps WHERE room = ?"),
      trim: db.prepare("DELETE FROM keeps WHERE room = ?1 AND id NOT IN (SELECT id FROM keeps WHERE room = ?1 ORDER BY id DESC LIMIT 400)"),
      photo: db.prepare("INSERT OR REPLACE INTO photos VALUES (?, ?, ?)"), see: db.prepare("SELECT data FROM photos WHERE name = ?"), unphoto: db.prepare("DELETE FROM photos WHERE name = ?"), unphotos: db.prepare("DELETE FROM photos WHERE room = ?"),
      // What was played stays countable, but nobody can tell in which room.
      unname: db.prepare("UPDATE results SET room = hex(randomblob(8)) WHERE room = ?"),
    };
  }

  /** All or nothing. */
  batch(f: () => void) { this.db.exec("BEGIN IMMEDIATE"); try { f(); this.db.exec("COMMIT"); } catch (e) { this.db.exec("ROLLBACK"); throw e; } }

  /** `logged`: how many finished games of this room are in the log already. Returns the new number. */
  save(st: RoomState, logged = 0, text = JSON.stringify(st)): number {
    this.q.put.run(st.code, st.touchedAt, st.players.length, text);
    if (st.page && st.history.length > logged) this.q.page.run(st.page, st.code);
    for (let n = logged; n < st.history.length; n++) { const h = st.history[n]; this.q.result.run(st.code, st.createdAt, n, h.game, h.at, h.places.length, h.places.reduce((s, p) => s + p.score, 0), st.robot ? 1 : 0); }
    return st.history.length;
  }
  load(code: string): RoomState | undefined { const r = this.q.get.get(code); return r && JSON.parse(r.state as string); }
  has(code: string): boolean { return !!this.q.has.get(code); }
  count(): number { return this.q.count.get()!.n as number; }
  forget(code: string) { this.q.drop.run(code); this.q.unphotos.run(code); this.q.unkeep.run(code); this.q.unpage.run(code); this.q.unname.run(code); }
  /** Rooms nobody has touched since `people` (or since `empty`, when nobody ever joined). */
  expired(empty: number, people: number): string[] { return this.q.old.all(empty, people).map((r) => r.code as string); }
  /** The best candidates to give their code away: empty rooms first, then the longest forgotten. */
  idle(before: number, n: number): string[] { return this.q.idle.all(before, n).map((r) => r.code as string); }

  /** Moments of the evening, and the secret that opens them. */
  keep(code: string, list: { at: number; game: string; body: string }[]) { for (const k of list) this.q.keep.run(code, k.at, k.game, k.body); if (list.length) this.q.trim.run(code); }
  keeps(code: string) { return this.q.keeps.all(code).map((k) => ({ at: k.at as number, game: k.game as GameId, x: JSON.parse(k.body as string) as Keep })); }
  pageOf(secret: string): string | undefined { return this.q.pageOf.get(secret)?.room as string | undefined; }
  putPhoto(name: string, data: Uint8Array) { this.q.photo.run(name, name.split("-")[0], data); }
  photo(name: string): Uint8Array | undefined { return this.q.see.get(name)?.data as Uint8Array | undefined; }
  dropPhoto(name: string) { this.q.unphoto.run(name); }
  close() { this.db.close(); }
}
