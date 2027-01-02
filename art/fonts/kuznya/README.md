# Kuznya

The font of headlines in Partysmith. *Кузня* is Russian for a smithy. One weight, 538 characters: English and the other languages of Europe with Latin letters, Vietnamese, Russian, Ukrainian, Belarusian, Serbian, Kazakh, Kyrgyz. All figures are equally wide, so a timer stands still.

`Kuznya.ttf` is the font for a computer, `engine/public/fonts/Kuznya-<version>.woff2` the same one for browsers. SIL Open Font License 1.1, see `OFL.txt`: use it, change it, sell things made with it, but don't sell the font by itself.

## How it is made
| File | What it does |
| --- | --- |
| `draw.py` | draws every letter: stems, rings and strokes of a pen. No other font is a base. `sheet.svg` is its result |
| `pairs.py` | distances between letters, as rules for groups |
| `check.py` | measures the result: steps and kinks in outlines, letters that nearly touch |
| `release.py` | name and version, compares with the font in use, puts a new one into use |
| `build.sh` | all of it. Needs [Glyphry](https://github.com/uburuntu/beck-type) on PATH and uv |

## Changing it
1. Change `draw.py` or `pairs.py`.
2. `./build.sh` builds into `new/`, which isn't in git. It stops at a fault and names the letter. Otherwise it lists every letter, width and distance that differs, and writes `new/compare.html` with old beside new.
3. Look at that page. The checks know nothing about beauty. A step of 6 units can't be seen in a word at 64 px, only in a letter at 200.
4. Raise `VERSION` in `release.py`, write a line below, then `./build.sh ship`. The file gets a new name with each version, so phones don't keep the old one.
5. `npm run check && npm run e2e`, and `node tools/play.mjs charades --n 8`: it uses Kuznya more than any other game.

## When Glyphry is updated
Run `./build.sh` before anything else. The font in use stays as it is until you ship.
- **"The same letters"**: nothing to do.
- **It stops**: the new Glyphry found something the old one let through. Repair the letter in `draw.py`. If the fault is meant, like the corner in the waist of ß, say so in `MEANT` or `TIGHT` in `check.py`, with the reason.
- **Letters differ**: look at `new/compare.html` and ship only if it is better.

When Glyphry finds steps and kinks by itself, `check.py` can shrink to what Glyphry doesn't do.

## Not done
- One weight, no italic. `draw.py` draws a thinner pen without faults, but about a fifth of the letters don't yet have matching outlines in two weights.
- Nobody who reads Kazakh, Polish, Turkish or Vietnamese every day has looked at it. Ғ, Қ, Ә, Ұ and the accents come first.
- Seen in Chromium and in the engine of Safari on a Mac. Not on a real TV, on Windows or on a real phone.
- Letters that still nearly touch: see `TIGHT` in `check.py`.

## Versions
- **0.1**, 2 January 2027. The first one in use. Built with Glyphry `25179eb`.
