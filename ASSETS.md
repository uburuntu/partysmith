# What everything is made of

Every sound and picture in the package: where it comes from, and what you may do with it. An event replaces a file by putting its own at the same path, so you never have to regenerate the rest.

## May I reuse this?
| What | Within Partysmith | Somewhere else |
| --- | --- | --- |
| Code, texts, rules | yes, under LICENSE | under LICENSE |
| Background music | yes, as part of the games | no: ElevenLabs forbids collections of its music that others take for their projects (https://elevenlabs.io/music-terms) |
| Pictures of games, guests and the lobby | yes | under LICENSE |
| Host's voice | yes | please don't: record your own host, see below |
| Sound effects | yes, as part of the games | no: ElevenLabs forbids passing them on as separate files or as a library (https://elevenlabs.io/creative-terms, exhibit 4) |
| Fonts | yes | yes, SIL Open Font License |
| Reaction pictures | yes | under LICENSE, they are our own |
| Emoji in guests' texts | yes | yes, Noto Emoji's own license |

This is how we read the terms on 1 January 2027, not legal advice.

## Music
ElevenLabs Music, a paid plan. 22 tracks of 45 to 75 seconds, two that take turns for most games. Your own goes to `games/<id>/public/music.1.mp3`, `music.2.mp3` and so on, or `public/audio/music/lobby.1.mp3`. Every prompt ends with "Instrumental, original melody, steady energy, no vocals, no big ending."

| Track | Prompt, shortened |
| --- | --- |
| lobby 1 | House party lobby: light swing, clarinet, ukulele, finger snaps, 112 bpm |
| lobby 2 | Cosy lounge: vibraphone, warm upright piano, soft brushes, 98 bpm |
| punchline 1, 2 | Comedy club house band with walking bass, 126 bpm. Goofy funk with slap bass and cowbell, 108 bpm |
| bad-art 1, 2 | Ukulele, toy piano and kazoo, 116 bpm. Sneaky marimba and pizzicato cello, 100 bpm |
| fib 1, 2 | Newspaper noir with a tiptoe bass, 104 bpm. 1930s hot jazz chase, 138 bpm |
| which-one-of-us 1, 2 | Disco strings and funky guitar, 118 bpm. Surf and twist, 142 bpm |
| twelve-strikes 1, 2 | Art deco quiz tension with ticking, 112 bpm. Big band quiz, 132 bpm |
| charades 1, 2 | Balkan brass polka, 152 bpm. Plasticine cartoon chase, 144 bpm |
| same-wavelength 1, 2 | 1970s radio groove, 106 bpm. Space-age lounge, 96 bpm |
| great-minds 1, 2 | 1960s cartoon orchestra, 122 bpm. Light brainy funk, 108 bpm |
| broken-telephone | 1960s novelty pop with organ and whistling, 126 bpm |
| thumb-olympics | 16-bit video game with slap bass synth, 128 bpm |
| impostor | Comic detective jazz with bass clarinet and bongos, 108 bpm |
| top-answers | 1970s family quiz show with bright brass and clavinet, 120 bpm |
| podium, finale | Happy marching band, 120 bpm. Big band and strings, 116 bpm |

## Voices
ElevenLabs, model `eleven_v4`. English: George, `JBFqnCBsd6RMkjVDRZzb`. Russian: Denis, `0BcDz9UPwL3MpsnTeUlO`.
Each clip is listed with its text, voice and model in `voices/<lang>/pack.json`; the host's lines are in `voices/<lang>/lines.json`, questions come from the games' content. A clip is named after its voice, model and text. Change a sentence and only that one is recorded again: `partysmith voice en` shows the price first. About 0.45 credits per character.

## Sound effects
ElevenLabs sound effects, a paid plan, with these prompts. The clicks, ticks and dings are made in the browser by `engine/web/tv/audio.ts`.

| File | Prompt |
| --- | --- |
| `engine/public/audio/sfx/wipe.1.mp3` | Fast airy cartoon whoosh transition with a tiny sparkle at the end, no voice |
| `games/punchline/public/start.1.mp3` | Heavy velvet theatre curtain swishing closed quickly, curtain rings rattle |
| `games/bad-art/public/start.1.mp3` | Quick energetic pencil scribble on paper |
| `games/fib/public/start.1.mp3` | Newspaper spinning towards camera, paper whirl and slap on a table |
| `games/which-one-of-us/public/start.1.mp3` | Comic book pop burst, punchy whoosh and pop |
| `games/twelve-strikes/public/start.1.mp3` | Clock mechanism winds quickly then one bright bell strike |
| `games/thumb-olympics/public/start.1.mp3` | 8-bit video game level transition swoosh |
| `games/same-wavelength/public/start.1.mp3` | Old radio tuning between stations, short static sweep, no speech |
| `games/charades/public/start.1.mp3` | Squishy wet clay splat with cartoon boing |
| `engine/public/audio/sfx/applause.1.mp3` | Small living room crowd of about ten people clapping and cheering happily, no words |
| `engine/public/audio/sfx/applause.2.mp3` | Theatre audience applause with a couple of whistles, warm |
| `engine/public/audio/sfx/cheer.1.mp3` | Group of friends erupts in joyful cheer, no words |
| `engine/public/audio/sfx/laugh.1.mp3` | Small audience bursts into natural laughter |
| `engine/public/audio/sfx/laugh.2.mp3` | Group of friends giggling then laughing out loud |
| `engine/public/audio/sfx/gasp.1.mp3` | Small audience surprised gasp, ooh |
| `engine/public/audio/sfx/aww.1.mp3` | Small audience disappointed sympathetic aww |
| `engine/public/audio/sfx/fanfare.1.mp3` | Short bright triumphant brass fanfare with cymbal, game show win |
| `engine/public/audio/sfx/lead.1.mp3` | Game show new leader stinger, rising brass and sparkling chimes |
| `engine/public/audio/sfx/coin.1.mp3` | Bright video game coin collect chime, short |
| `engine/public/audio/sfx/wrong.1.mp3` | Funny soft trombone fail, two notes down, cartoon |
| `engine/public/audio/sfx/boom.1.mp3` | Rubber stamp slams on a wooden table, deep punchy thud |
| `engine/public/audio/sfx/firework.1.mp3` | Single firework whistles up and explodes with crackle, distant |
| `engine/public/audio/sfx/storm.1.mp3` | Party poppers popping and small crowd cheering wildly |
| `games/broken-telephone/public/start.1.mp3` | Quick paper sheets shuffle with a short old telephone bell ding |
| `games/impostor/public/start.1.mp3` | Sneaky quick whoosh and snow crunch footsteps |
| `games/great-minds/public/start.1.mp3` | A match being struck and flaring up |
| `engine/public/audio/sfx/burn.1.mp3` | Paper catching fire, quick flare and crackle, cartoon puff |

## Pictures
Made with OpenAI's image generation in Codex, one prompt per picture in `art/prompts/`. Give a prompt to any image generator to make it again; `tools/art.py` cuts and compresses.

| File | Prompt |
| --- | --- |
| `games/<id>/public/key.webp`, `thumb.webp` | `art/prompts/key-<id>.txt` |
| `engine/public/art/lobby.webp` | `art/prompts/lobby.txt` |
| `engine/public/art/a0.webp` to `a26.webp` (guests) | `art/prompts/av1.txt`, `av2.txt`, `av3.txt` |
| `engine/public/art/r/*.webp` (six reactions, five of each), cut by `tools/reactcut.py` | `art/prompts/react-clay.txt`, then `react-clay-2.txt` to `-5.txt` with the first sheet as the model (`art/vary.sh`) |
| `engine/public/art/goose.webp` | `art/prompts/goose-up.txt` |

Small drawings in the games (snails, matches, the clock, the crocodile) are SVG and CSS in the code.

## Fonts
SIL Open Font License 1.1, see `engine/public/fonts/LICENSE.txt`: Balsamiq Sans, Caveat, Dela Gothic One, Lobster, Nunito, Oswald, Playfair Display, Press Start 2P, PT Serif, Rubik Mono One, Yeseva One.

Kuznya, the font of headlines, is our own and under the same license, not under the one of Partysmith: you may use and change it anywhere, also for paid work, but not sell it by itself. Every letter is drawn by a script, `art/fonts/kuznya`, with no other font as a base. Its OFL text is `art/fonts/kuznya/OFL.txt`.

## Others
- Emoji: `engine/emoji/noto.pack`, Google's Noto Emoji as small pictures. Copyright Google LLC, SIL Open Font License 1.1 (fonts) and Apache License 2.0 (pictures), flags in the public domain, https://github.com/googlefonts/noto-emoji. Packed by `tools/emoji.py`. An event replaces one with `public/emoji/<code points>.webp`.
- `engine/web/vendor/qrcode.js`: QR Code Generator for JavaScript, copyright (c) 2009 Kazuhiko Arase, MIT license. "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
- npm packages: React and React DOM, esbuild, ws. All MIT.
