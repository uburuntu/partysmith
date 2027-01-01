// What an event may show in its own way: put a web.tsx with `export default { ... }` into the event's folder.
// Anything it leaves out looks as usual.
import type { ComponentType } from "react";
import mine from "virtual:event";

export interface EventScreens {
  /** The first page for people without a room. Call `onCode` with six digits. */
  Home?: ComponentType<{ onCode: (code: string) => void; err?: string }>;
  /** The big moment on the TV: counts down to `at`, then celebrates. `test` is set when the host rehearses it. */
  Moment?: ComponentType<{ at: number; test: boolean; onDone: () => void }>;
  /** Something small for the corner of the lobby: a clock, a dress code, a photo. `tv` says which screen it is. */
  Corner?: ComponentType<{ tv: boolean }>;
  /** The name of the event on the lobby, as a picture or lettering. */
  Logo?: ComponentType;
}
export const screens: EventScreens = mine;
