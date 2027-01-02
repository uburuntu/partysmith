# Our own fonts

[Kuznya](kuznya/) is the font of headlines in the lobby, on phones and in Charades. The four below are toys for big words.

## Fonts that are people

Every letter is the person. Capitals, digits and basic punctuation, English and Russian. For big words only: under about 40 px the faces turn into dots.

| File | Who | State |
| --- | --- | --- |
| `CousinFizz.ttf` | skinny, wide awake, every letter has its own legs | good to use |
| `AuntieBun.ttf` | round and delighted to see you | good to use |
| `MisterGrump.ttf` | square, heavy lids, a hat he never takes off | draft: hat, lids and glasses get in the way of reading |
| `MisterGrumpParty.ttf` | the same man after he learns the party is for him | draft, same reason |

Ramzan looked at them on 1 January 2027: Fizz and Bun feel fun, Grump is a miss for now. If somebody returns to Grump, give him fewer lines per face, as few as Bun has, before changing anything else.

One skeleton for all of them in `people.py`; a person is a thickness, a roundness, eyes, a mouth and maybe legs. Change one and run `./build.sh`.
Eyes never sit on top of a letter: in Russian Е with two dots is Ё and И with anything above is Й. Ё is the exception, its dots are the eyes.
Ш, Щ and Ц share one bottom line, only the tails go below it. Fizz is the exception: his bars are raised because he stands on legs.
The SVG sheets are generated. Own drawings, nothing taken from other fonts. Not used by any page yet.
