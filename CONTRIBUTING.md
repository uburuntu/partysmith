# Taking part

**Bugs** are the most useful thing you can send: what you did, which phone, which TV or browser, what you saw. Real parties find what robots don't.

**Ideas and bigger changes:** open an issue first. Much here is left out on purpose, and the reasons are in [AGENTS.md](AGENTS.md).

**A game of your own** doesn't have to be in this repository. It lives in your party's folder, and you may publish it wherever you like: [how to make one](docs/games.md).

**Texts:** a better joke is a fine pull request. Nothing about real people, holidays or religion, and no translations of jokes: write them for the language.

## A change
```sh
npm install
npm run check                          # types, tests, texts
npm run dev                            # http://localhost:8787/tv
npx playwright install chromium        # once
npm run e2e                            # every game in real browsers, half a minute
node tools/play.mjs punchline --n 8    # one game at its real pace, pictures in tmp/shots/
```
An agent may write it. You have read it, tried it, and say what you didn't test.

By sending a change you confirm that it is yours to give. You agree that it is published under this repository's [license](LICENSE), and that Ramzan Bekbulatov may also offer it under other terms, such as a commercial license. What you wrote stays yours too.

## A release
For whoever has the keys. Write what has changed under `## Next` in [CHANGELOG.md](CHANGELOG.md), then:
```sh
npm run release 0.1.3
git commit -am "0.1.3" && git push     # wait for Check
git tag v0.1.3 && git push origin v0.1.3
```
The tag publishes the npm package, the Docker image and the release page, and then updates the open server and the site.
