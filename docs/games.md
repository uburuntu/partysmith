# Make a game

A game is a folder. `examples/birthday/games/truth` is a complete one in about 120 lines: copy it, it was written to be read.

| File | What is in it |
|---|---|
| `meta.ts` | Title, one line, three short rules, minutes, how many people |
| `game.ts` | The rules, as plain functions over a JSON state |
| `tv.tsx` | The big screen, exports `Tv` |
| `phone.tsx` | One phone, exports `Phone` |
| `style.css` | Its own look. Every class starts with the game's own prefix |
| `content/<lang>.json`, `content.ts` | Questions, and a description of what they must look like |
| `lang/<lang>.json` | Translations of the texts in the code |
| `public/` | `key.webp`, `thumb.webp`, `music.1.mp3`, `start.1.mp3`. All optional |

In a party folder import from `partysmith/engine/...`.

## The rules: game.ts
```ts
const game: GameDef<State, Content> = {
  start(ctx) {},               // make the state, enter the first phase
  next(s, phase, ctx) {},      // a phase is over: enter the next one or ctx.finish()
  act(s, phase, pid, a, ctx) {}, // a phone did something; return a text to refuse
  waiting(s, phase, ctx) {},   // who still has to act; when nobody, the phase ends early
  tv(s, phase, ctx) {},        // what the big screen gets
  phone(s, phase, pid, ctx) {}, // what this one phone gets
  blob(s, id) {}               // optional: something heavy by its id, like a drawing. Screens fetch it from /api/rooms/<code>/blob/<id>
};
```
What must hold:
- **The state is plain JSON.** No `undefined`, Map, Date or functions. It is saved all the time, and a game goes on after a restart.
- **`next` always calls `ctx.phase` or `ctx.finish`.** Otherwise the evening stops.
- **`act` gets garbage.** Check everything, `a` may be `null`. A phone can also send the same thing twice or too late.
- **`tv` and `phone` leak nothing.** Anybody can read what was sent to them. Secrets go out only when the phase is over.
- **Award points after the screen has shown why.** Phones show points at once and would give the answer away.
- **People leave and come back,** and new ones join between phases. Use `ctx.players`, never a list you saved.

Useful: `ctx.fresh(pool, list, n)` picks lines this room hasn't seen. `ctx.read(text)` reads a text aloud that is on the TV. `ctx.keep(...)` saves a moment for the evening page. `cleanText`, `textAct`, `norm`, `kin` in `engine/server/kit.ts` handle written answers, also in Russian and with emoji.

## The big screen: tv.tsx
- Always 1920 x 1080, scaled as a whole. Smallest text 24 px, and that is for names.
- `<Fit max={96} min={40}>` finds the text size. Every text written by a guest needs it.
- `useStage([900, 2200], g.key, (i) => sfx("pop"))` opens a result step by step. The joke needs a pause before it.
- Animate only `transform` and `opacity`. Many TVs are slow and run a browser from 2018: no `gap` in flex boxes (use margins), no `inset`, `min()` or `clamp()` without a plain line before it, no `:has()`, no nesting, no `aspect-ratio`. Phones are newer, `min()` and `clamp()` are fine there.
- The bottom 180 px belong to the players.
- Try it with 3, 8 and 24 people.

## The phone: phone.tsx
- One thing to do per screen, and it is visible without scrolling on 360 x 640, also above the keyboard.
- `TextAnswer`, `Choices`, `DrawPad`, `Waiting`, `LookUp` from `engine/web/phone/kit.tsx` handle drafts, double taps and bad Wi-Fi.
- `feel("pick")`, `feel("good")`, `feel("bad")` from the same file make the phone answer in the hand.
- The phone never shows a result before the TV does.

## Texts
English in the code, always as `t("...")` with double quotes. In `meta.ts`, `game.ts` and constants use `msg("...")` and let the screen translate. `check` finds what was missed.

Good content is about people, not trivia. Short enough to read at a glance. Teasing that the person would repeat themselves. Leave out looks, weight, money, health, religion and ex-partners unless the host asks.

## Try it
```sh
partysmith dev                       # play it, every change is seen at once
partysmith check
node node_modules/partysmith/tools/play.mjs truth --n 8    # robots play to the podium
```
The robots need Playwright: `npm i -D @playwright/test && npx playwright install chromium`. They save pictures of every phase to `tmp/shots/<game>/`, and report errors, texts that left the screen and untranslated words. Look at the pictures: a game can finish without errors and still be ugly.
