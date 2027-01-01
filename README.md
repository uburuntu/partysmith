# Partysmith

Party games about your own friends. One big screen, phones as controllers, one small server.

![A walrus, a llama and a potato shouting at a granny who mimes something on a chair, while a cat explodes out of a cake](https://raw.githubusercontent.com/uburuntu/partysmith/main/engine/public/og.jpg)

You need [Node 24](https://nodejs.org).
```sh
npx partysmith new anna-40
cd anna-40 && npm install && npm run dev
```
Open `http://localhost:8787/tv` on the big screen and scan the code with a phone. That's a party with twelve games. Now make it yours: change a few questions in `games/punchline/content/en.json`, or tell your agent about the guests.

**Without installing anything:** open https://play.partysmith.app/tv on the big screen. Our questions, our server, up to 50 games at once.

**With an agent** (Claude Code, Codex, Cursor, pi): "Read https://partysmith.app/skill.md and make a party for Anna's 40th." It will ask about the people before it asks about the software. Or keep the skill for next time: `npx skills add uburuntu/partysmith`.

## What is in it
- **Twelve games** for up to 24 people: writing, drawing, lying, miming, guessing, and thumb sports
- **A host with a voice**, in English and Russian. Any other language can be added
- **Your texts, pictures, voices and own games** in one folder. A file in it wins over ours, whatever it is
- **Works without internet** on a laptop and the home Wi-Fi
- **The cake moment:** everything stops, counts down and celebrates when you say so
- **A page with the evening** afterwards: drawings, jokes, photos. Guests save it, and after 3 days the server forgets everything
- No accounts, no app to install, no tracking, no other services

## What it costs
Nothing on a laptop. A server for a party is the smallest one you can rent for a month. Recording new host lines costs about half an ElevenLabs credit per letter, and the command shows the price before it spends. An agent costs whatever yours costs: texts are little work, a new game is a lot more.

## Documentation
[Settings](docs/settings.md), [Hosting](docs/hosting.md), [Make a game](docs/games.md), [How the engine works](docs/engine.md), [Sounds and pictures](ASSETS.md), [What has changed](CHANGELOG.md)

Something broke? [Tell us](https://github.com/uburuntu/partysmith/issues/new/choose). Want to help? [CONTRIBUTING.md](CONTRIBUTING.md). Found a security hole? [SECURITY.md](SECURITY.md)

## License
[Business Source License 1.1](LICENSE): source available, not open source. Free for private, community and in-house events with up to 100 people. Selling it, hosting it for money, running it at other people's events for pay and bigger events need a commercial license: https://partysmith.app/license. Each version becomes Apache 2.0 after four years.
