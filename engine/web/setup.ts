// What the server tells the screens about the event. It is written into the page, so nothing waits for it.
import type { Setup } from "../shared/event.ts";
import type { GameMeta } from "../shared/types.ts";

export const setup: Setup = (window as any).PARTY;
const byId = new Map(setup.games.map((g) => [g.id, g]));
/** An evening may remember a game that this server no longer offers. */
export const gameOf = (id: string): GameMeta => byId.get(id) ?? { id, title: id, tagline: "", rules: [], minutes: [5, 10], min: 1, max: setup.maxPlayers };
/** Colours of the event, for the screens that belong to no game. */
for (const [k, v] of Object.entries(setup.colors)) if (v) document.documentElement.style.setProperty(`--event-${k}`, v);
