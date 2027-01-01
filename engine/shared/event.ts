// What an event tells the engine. It lives in the event's folder as event.ts or event.json; every field is optional.
// Environment variables win over the file, so a ready Docker image can be set up without one (engine/server/event.ts).
import type { GameMeta } from "./types.ts";

/** Something the whole room stops for: midnight, the cake, the first dance. Games pause by themselves and go on after it. */
export interface Moment {
  /** When it happens: an ISO time ("2027-06-12T20:00:00+02:00") or, in code, a function that gives the next one. Must not change until `after` has passed. */
  at: string | ((now: number) => number);
  /** Seconds of countdown before it and of celebration after it. */
  before?: number; after?: number;
  /** What the screen says: before, during, and on the phones. In the event's language. */
  soon?: string; title?: string; phones?: string;
}
export interface EventConfig {
  /** Short latin id: names the database and the browser storage. */
  id?: string;
  name?: string;
  /** One line under the name on the big screen. */
  tagline?: string;
  /** Languages on offer, the default first. */
  langs?: string[];
  /** Which games, in this order. Own games in games/<id>/ are added at the front unless the list names them. */
  games?: string[];
  /** The public address of the site. */
  site?: string;
  /** Three colours are enough for the lobby to look like yours. */
  colors?: { bg?: string; accent?: string; ink?: string };
  moment?: Moment;
  /** Show "powered by Partysmith" on the first page. */
  badge?: boolean;
  /** Address of a page that says what happens to guests' data */
  privacy?: string;
}
/** The part of it that the screens need, plus the games they can offer. */
export interface Setup {
  id: string; name: string; tagline: string; langs: string[]; games: GameMeta[];
  colors: { bg?: string; accent?: string; ink?: string };
  moment: { before: number; after: number; soon: string; title: string; phones: string } | null;
  badge: boolean; privacy: string; keepDays: number; maxPlayers: number;
}
export const defineEvent = (e: EventConfig): EventConfig => e;
