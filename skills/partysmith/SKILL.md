---
name: partysmith
description: Make party games about a group of friends, family or colleagues with Partysmith - one big screen, phones as controllers. Use when somebody wants games for a birthday, wedding, holiday or team evening, wants to change questions, voices or looks of a Partysmith party, add a game of their own, put it on a server, or rehearse the evening.
---

# Partysmith

The evening is the product. People remember the joke about Uncle Keith's boat, not the settings. So most of your work is asking about the guests and writing about them.

Partysmith already has twelve tested games, a host with a voice, pictures and music. Start from them, change texts first, and write code last.

## 1. Ask before you build
Ask in small portions, a few questions at a time, and say why. Start with what decides everything:
- **What and when:** the occasion, the date and time, is there a moment when everything must stop (cake, toast, midnight)?
- **Who:** how many, ages, languages, who doesn't know whom, who is shy, who would rather hold the phone than perform.
- **Where:** which TV or projector and how a computer connects to it, is there internet.
- **Budget:** money for a voice, pictures, a server? Zero is a fine answer.

Then collect material. This is the part that makes the party, so push gently for more:
- Who is the party about? Three things everybody teases them for. Three things only few know.
- For each guest: name as friends say it, job or passion, a habit, a story that is told every year.
- Shared places, trips, failures, pets, sayings, songs, the group chat's running jokes.
- **What not to touch:** illness, money, weight, exes, faith, politics, quarrels. Ask directly, then respect it everywhere.

If the host has a chat export, old quiz or photo captions, offer to read them. Repeat back the five best facts you heard: a wrong one is cheap to fix now.

Everything about guests stays in the party's folder. Never put it into a public repository, an issue, or an example.

## 2. Make the folder
```sh
npx partysmith new anna-40 --name "Anna turns 40" --lang en
cd anna-40 && npm install && npm run dev
```
The version is pinned. Don't update it in the week of the party.

## 3. Change texts
Order of value for the work it takes:

| Do | Where |
|---|---|
| Name, colours, the moment, choice of games | `event.json` |
| 15 to 25 prompts about these people | `games/punchline/content/en.json` with `"add": true` |
| Questions for "Which one of us" and "Top Answers" about the group | `games/which-one-of-us/content/en.json`, `games/top-answers/content/en.json` |
| Words to act out from their life | `games/charades/content/en.json` |
| True stories nobody believes, for "Fib" | `games/fib/content/en.json` |
| A game about one person: true or invented | copy `node_modules/partysmith/examples/birthday/games/truth` |

Look at our file for the shape (`node_modules/partysmith/games/<id>/content/en.json`), and run `npx partysmith check` after every change. The schemas in `schemas/` help editors; `npx partysmith schema` makes them again, also for your own games.

**How to write a line.** Read it at a glance from the sofa across the room. Ask for something specific: "What is really in Anna's blue box?" beats "Say something funny about Anna". One idea per line. In Punchline write `{name}` and the game puts in somebody from the room, so that everybody gets teased, not one person. Other games don't fill it in. Check each line: would the person it is about repeat it tomorrow? Mix: two thirds about the group, one third for anybody, so new partners and quiet guests can win too.

Show the host 10 lines early. Their "no, more like this" is worth more than 50 more lines.

**Signs of a machine, cut them:** every joke has the same build, three things in a row, "the legendary", "chaos", puns on names, explaining the joke, exclamation marks, lines that fit any party in the world.

All settings and paths: `node_modules/partysmith/docs/settings.md`, or https://partysmith.app/docs/settings.md.

## 4. Voice, pictures, sounds: reuse first
What we ship and how it was made is in `node_modules/partysmith/ASSETS.md`, or https://partysmith.app/docs/assets.md. It costs nothing to keep.

| Wish | Without money | With money |
|---|---|---|
| The host says our lines | `npx partysmith clips en` | |
| The host reads your questions | Nobody reads them, people do it themselves: often funnier | `npx partysmith voice en` shows the price, `--spend` records. Needs `ELEVENLABS_API_KEY` |
| A familiar voice | A friend records mp3s with a phone | |
| Lobby and game pictures | Photos of the group, with their consent; CSS and SVG | An image generator. Prompts of ours are in `ASSETS.md` |

Say the price before you spend, and wait for a yes. Record only after the host has approved the texts: a changed sentence is a new recording. Don't clone the voice of a person who hasn't agreed.

## 5. A game of their own
Only when the twelve don't do it and there is more than a week. Read `node_modules/partysmith/docs/games.md`, or https://partysmith.app/docs/games.md, and the example. Say the rule in one sentence to somebody who doesn't know it. If they ask two questions, simplify.

## 6. Where it runs
- **One room, a laptop and a TV:** the laptop is the server. No internet needed. `npx partysmith ready` tells what is missing.
- **Guests join from other places, or the host wants a link:** a server, see `node_modules/partysmith/docs/hosting.md`, or https://partysmith.app/docs/hosting.md. Ask before you rent, open ports or change DNS.

## 7. Test, and look with your eyes
```sh
npx partysmith check
npm i -D @playwright/test && npx playwright install chromium
node node_modules/partysmith/tools/play.mjs punchline --n 8 --fast     # every game you offer, with the real number of guests
```
Then open the pictures in `tmp/shots/<game>/`. Is every text whole? Does any line embarrass somebody? Play one round yourself with two phones: lock one, walk out of the Wi-Fi, come back.

## 8. Dress rehearsal, with the host, one or two days before
- [ ] The real TV, its cable or browser, full screen, sound from the TV and not the laptop
- [ ] Sleep, screen saver and notifications off, charger in
- [ ] The guests' Wi-Fi: an iPhone and an Android join by the code. Laptop: `npx partysmith ready`
- [ ] One full game with real people. Count how many questions they ask
- [ ] The moment: rehearse it from the host's menu on the phone
- [ ] Who is the host in the room? Show them: pause, skip, kick, more time
- [ ] Freeze. From now on only texts that are wrong

## 9. On the day
Open the lobby before the guests arrive, it is a decoration with a code. Start with a short loud game (Charades, Which One of Us), writing games after the first drink, drawing late. Three or four games are an evening. Stop while they want one more.

If something breaks: start the server again. Rooms, seats and scores are in the database, phones come back by themselves. A phone that is stuck: reload the page.

## 10. Afterwards
Send the host the link of the evening page today: after 3 days it is deleted for good. Offer to keep the folder, since next year needs only new jokes. If you fixed something in the engine, send it back: https://github.com/uburuntu/partysmith

## Be honest
Say what you tested and what you didn't. "The robots finished every game, nobody has tried it on your TV" is a good report.
