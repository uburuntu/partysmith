# Partysmith

A toolkit for party games: one big screen, phones as controllers, one small server. https://partysmith.app

- **Making a party?** You are in the wrong file: read [skills/partysmith/SKILL.md](skills/partysmith/SKILL.md).
- **Making a game?** [docs/games.md](docs/games.md)
- **Changing Partysmith itself?** Read on, then [docs/engine.md](docs/engine.md).

## Vision: check every decision against it
- **The evening is the product.** People in one room, looking at each other and at one big screen. Phones are only controllers.
- **Temporary on our side, permanent on theirs.** Guests leave with the memories: a saved page, GIFs, a photo in front of the TV. We delete everything after 3 days, so there is little to store, protect or leak.
- **Personal beats generic.** The best evening is about the people in it. A host describes the guests to an agent, and the agent makes the games about them. No coding needed to start.
- **Yours to run.** One cheap server, one process, one database file, no accounts with anybody. Simple enough that an agent can set it up in one go and a person can understand it.
- **Freedom over compatibility.** An event may replace anything. Events pin a version, and we break things when that makes the toolkit better.
- **Honest.** Say what it costs and what was not tested. No slop in texts, pictures or on the site.
- **Free for friends, paid for business.** https://elka.rmbk.me, a New Year's Eve party, is the proof that it works.

## Decisions and why
- **Three levels, one folder.** Environment variables on the ready image, then a mounted folder with texts and pictures, then the same folder with code. A party grows from one to the next without being rewritten.
- **A file in the party's folder wins over ours,** including engine files. We don't promise that a replaced file survives an update, so parties pin an exact version. This buys simplicity: no plugin interface, no settings for everything.
- **English in the code,** `t("...")`, one JSON per language. The server sends English and the screens translate, so the rules of a game know nothing about languages. Questions and voices are chosen on the server by the room's language, because answers must not reach the phones.
- **Questions are written for a language,** not translated.
- **One process, one SQLite file, no backups.** Several processes were built and thrown away: a party doesn't need them, and a person couldn't understand them.
- **Everything is deleted after 3 days** without activity.
- **Up to 24 people.** Each game says how many it takes and copes in its own way.
- **No holidays and no religion** in the base. Parties add their own.
- **Each game has its own look.** No shared template with another colour.
- **Generated things are listed** with their prompt or text, model and voice: `ASSETS.md`, `voices/*/pack.json`. Change one and only that one is made again.
- **Source available,** never "open source": Business Source License 1.1 with a grant for friends.

## Possible later: a stage for 1000+ people (not now)
It would be an explicit mode, not a room that grows. Today every phone receives the whole room on every change, so traffic grows with the square of the crowd. A stage needs phones that receive only the question and their own result, totals about once a second, generated nicknames and no free text. Twelve Strikes, Same Wavelength, polls and Top Answers fit; written and drawn games don't. The hard part is running it: venue Wi-Fi, abuse, cheating, privacy, someone on call. What keeps the door open: games declare their room size, and `tv()` and `phone()` views stay separate.

## Rules for the work
- `npm run check` and `npm run e2e` before a commit. When a screen or its timing changed, also `node tools/play.mjs <game> --n 8`, and with `--n 24` and `--emoji` when a screen changed. Look at the pictures in `tmp/shots/`.
- TVs are slow, and the oldest we support (LG, 2020) has a browser from 2018. Animate only `transform` and `opacity`; measure before calling something smooth.
- All games share one stylesheet: every class starts with the game's prefix. `check` finds the others.
- Texts: short, warm, plain. No slogans, filler or exclamation marks for energy. In Russian no gendered past tense.
- Say what was not tested.
- Nothing in this repository contains real guests, rooms, codes or addresses.
