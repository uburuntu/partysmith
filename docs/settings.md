# Settings

Three ways, from the smallest to the biggest. They mix: a variable wins over the file.

1. **Environment variables** on the ready Docker image. No files at all.
2. **A party folder** with `event.json` and texts, pictures or sounds. `partysmith new` makes one.
3. **The same folder with code**: your own games, your own screens.

## event.json
Every field is optional. `event.ts` with `export default defineEvent({...})` does the same in code.

| Field | Variable | What it does |
|---|---|---|
| `name` | `PARTY_NAME` | The big title in the lobby |
| `tagline` | `PARTY_TAGLINE` | One line under it |
| `langs` | `LANGS=en,ru` | Languages on offer, the first is the default. The host can switch between games |
| `games` | `GAMES=charades,which-one-of-us` | Which games, in this order. Your own are added in front |
| `colors` | `COLOR_BG`, `COLOR_ACCENT`, `COLOR_INK` | `{ "bg": "#123c69", "accent": "#ffc233", "ink": "#ffffff" }` |
| `moment` | `MOMENT_AT`, `MOMENT_SOON`, `MOMENT_TITLE` | Something the whole room stops for, see below |
| `site` | `SITE_URL` | The public address, for link previews |
| `badge` | `BADGE=0` | "Powered by Partysmith" on the first page |
| `privacy` | `PRIVACY_URL` | A link to your rules and what happens to people's data. It stands where guests join, in the menu and on the evening page. You need one if strangers may use your server |
| `id` | | Short latin name, separates the phones' memory of two parties on one address |

The games: `punchline` Punchline, `broken-telephone` Broken Telephone, `charades` Charades, `bad-art` Bad Art, `fib` Fib, `top-answers` Top Answers, `which-one-of-us` Which One of Us?, `impostor` Impostor, `great-minds` Great Minds, `same-wavelength` Same Wavelength, `twelve-strikes` Twelve Strikes, `thumb-olympics` Thumb Olympics.

## The big moment
Midnight, the cake, the first dance. Games pause by themselves, everybody counts down, the screen celebrates, and the game goes on.
```json
"moment": { "at": "2027-06-12T21:00:00+02:00", "before": 60, "after": 45,
  "soon": "The cake is on its way", "title": "Happy birthday, Anna!", "phones": "Look up, there is cake" }
```
`before` and `after` are seconds. Write the time zone. The time comes from the computer that runs the server, so look at its clock if it was offline for weeks.

## Server
| Variable | Default | |
|---|---|---|
| `PORT` | 8787 | |
| `DATA_DIR` | `data` | The database and photos. In Docker `/data` |
| `ADDRESS` | found by itself | What phones should open, like `http://192.168.1.20:8787`. Needed in Docker on a home network. Several: separate with commas |
| `KEEP_DAYS` | 3 | Days without activity after which a room, its photos and its evening page are deleted |
| `MAX_PLAYING` | 0, no limit | Games running at once |
| `MAX_ROOMS` | 6000 | Rooms in the database |
| `NEW_PER_HOUR` | 60 | New rooms from one address per hour |
| `ORIGINS` | none | Other sites that may call this server |
| `CLIPS_URL` | GitHub | Where `partysmith clips` downloads voices from |
| `EVENT` | the current folder, if it has an `event.json` or `event.ts` | The party's folder, the same as `--event`. In Docker `/event` |
| `DIST_DIR` | `dist` | Where the built screens go |
| `DEBUG` | | `1` prints where an error came from |

`/healthz` answers with the version and how many games are running, for a monitor or a deploy script.

## The party folder
One rule: **a file here wins over the file at the same path in the package.**

| To change | Put |
|---|---|
| Questions and prompts | `games/<id>/content/<lang>.json`. With `"add": true` yours come first and ours follow, without it yours replace ours |
| The host's lines | `voices/<lang>/lines.json` |
| Words on buttons and screens | `engine/lang/<lang>.json`, `games/<id>/lang/<lang>.json`, only the lines you change |
| A game's picture | `games/<id>/public/key.webp` (1920 x 1080) and `thumb.webp` (500 x 300) |
| A game's music | `games/<id>/public/music.1.mp3`, `music.2.mp3` and so on |
| The lobby | `public/art/lobby.webp`, `public/audio/music/lobby.1.mp3` |
| Guests' faces | `public/art/a0.webp` to `a26.webp` (360 x 360) |
| Reactions | `public/art/r/heart.1.webp` to `heart.5.webp`, the same for `laugh`, `clap`, `fire`, `wow`, `party` (256 x 256, transparent) |
| A single emoji | `public/emoji/1f355.webp` |
| A whole page at `/<name>` | `pages/<name>.tsx`, see [engine.md](engine.md) |
| The first page, a corner of the lobby, the moment, the logo | `web.tsx`, see [engine.md](engine.md) |
| A new game | `games/<your-id>/`, see [games.md](games.md) |
| Anything else | The file itself, with no promise that it survives an update |

After every change: `partysmith check`. It explains mistakes in plain words.

## Another language
Add `engine/lang/de.json` and `games/<id>/lang/de.json` for the games you want, then `"langs": ["de"]`. Missing lines stay English, and `check` lists them. Questions go to `games/<id>/content/de.json`: write them for the language, translated jokes are rarely funny. Plurals are written `{n|point|points}` with as many forms as the language has.
