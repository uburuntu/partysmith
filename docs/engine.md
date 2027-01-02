# How the engine works

For people and agents who change Partysmith itself. Decisions and their reasons are in `AGENTS.md`.

```
phone  ──act──▶  room (rules, JSON state)  ──whole view──▶  TV and every phone
                      │
                      └── SQLite, in batches
```

- **One process, one database.** Node 24, `engine/server/index.ts`. No Redis, no queue, no build step on the server.
- **The server decides everything.** Screens only draw the last view they received. Every message is a full snapshot, so a lost one never matters. Actions are numbered and repeated after a reconnect, and the server ignores repeats.
- **Three screens** in `engine/web/`: `tv`, `phone`, `evening`. Built by `engine/build.ts` with esbuild for Chromium 68 (LG TVs of 2020) and Safari 14. An older browser gets a page that says so instead of an empty one. The `old-tv` job plays every game on Chromium 68.

| Where | What |
|---|---|
| `engine/server/room.ts` | A room: seats, host, phases, timers, pause, pace, scores |
| `engine/server/hall.ts`, `store.ts` | All rooms: opening, falling asleep, saving, deleting after `KEEP_DAYS` |
| `engine/server/sockets.ts`, `api.ts`, `site.ts` | The live line, requests, pages and files |
| `engine/server/event.ts`, `paths.ts`, `overlay.ts` | The party folder, and the rule that its files win |
| `engine/server/content.ts`, `texts.ts`, `voice.ts` | Questions, translations, recorded clips |
| `engine/server/kit.ts` | What a game sees of the engine |
| `engine/server/address.ts` | Where phones find this computer in a home network |
| `engine/web/net.ts` | The only door to the server on the screens |
| `engine/web/i18n.ts` | `t("...")` |
| `engine/web/jsx/` | React's own function plus one thing: emoji in any text become our pictures |
| `engine/cli/` | The commands |

## Files that win
`find(path)` looks in the party folder, then in the package. Imports follow the same rule: on the server through a module hook, on the screens through an esbuild plugin. A replacement that imports the original gets the original, so a file can wrap ours instead of copying it.

## web.tsx
A party's own pieces of the screens, all optional:
```tsx
export default {
  Home,    // the first page on the phone, around the code field
  Corner,  // a small thing in the corner of the lobby
  Moment,  // the show of the big moment
  Logo,    // instead of the name
};
```

## Pages of your own
`pages/<name>.tsx` in the party's folder is served at `/<name>`. It is a whole page: it renders into `#root` itself, and may import from `partysmith/engine/...`. Ёлка has a tower clock this way. `/api/time` tells the server's time, for clocks on TVs that are minutes off.

## The voice
A clip is named after a hash of voice, model and text. Change a sentence and it is silent until it is recorded; nothing else has to be done again. `ctx.say("punchline.vote")` plays a random take of a line, `ctx.read(text)` the recording of a question. The index ships with the package, the sound files are downloaded.

## Emoji
`engine/emoji/noto.pack` holds Google's Noto Emoji as 128 px pictures. Old TVs don't know new emoji, and phones of different makers draw them differently, so every screen shows these. An unknown one falls back to its first part, then to a question mark. An emoji counts as two characters in a limit and is never cut in half. Text in `<textarea>`, `<input>` and on canvas stays as the system draws it.

## Haptics
`feel("good")` in `engine/web/phone/feel.ts` names what a phone does in the hand: `tick`, `tap`, `pick`, `send`, `good`, `win`, `bad`, `turn`, `hurry`. Any button ticks by itself. Guests can switch it off in the menu.

| Browser | What happens |
|---|---|
| Android: Chrome, Samsung Internet, Opera, Edge | Real patterns |
| Android: Firefox | Nothing, though it claims to vibrate |
| iPhone, any browser | No vibration for web pages. A system switch under a real finger gives one tick, so our buttons carry an invisible one. It works only on screens that fit without scrolling and on reactions, because a switch stops the page from scrolling (WebKit bug 321591) |

## Checks
`npm run check`: types, tests, texts. The tests play every game hundreds of times with a fake clock, people dropping out, garbage from phones and restarts in the middle. `tools/play.mjs` plays in real browsers.

## Limits we know
- A room holds 24 people. Every phone gets the whole room on every change, so traffic grows with the square of the crowd.
- One process uses one core. Measured on 1 January 2027: 50 games with 8 phones each took about 9% of one core and 155 MB. Full rooms of 24 cost more per phone and were not measured in this number.
- Nothing is backed up. Rooms live for three days on purpose.
