#!/usr/bin/env python3
"""Letters beyond English and Russian for the fonts of the games: Polish, Czech, Turkish, Kazakh, Kyrgyz and others, so that a guest's name is in one font.
Cuts them out of the original fonts into engine/public/fonts and writes the rules to engine/web/ui/fonts-more.css. A browser fetches a file only when a name needs it.
    npm pack @fontsource-variable/nunito …   (the list is in FAMILIES), unpack each into DIR/<package name without the @scope>
    python3 tools/letters.py DIR             needs fonttools and brotli
Kuznya is not in the list: it is our own and has these letters already, see art/fonts/kuznya.
"""
import glob, io, os, sys
from fontTools import subset
from fontTools.ttLib import TTFont

FAMILIES = {  # package → name here, weights: one range in a variable font, or a file for each
    "nunito": ("Nunito", ["400 900"]), "oswald": ("Oswald", ["400 700"]), "caveat": ("Caveat", ["500 700"]), "playfair-display": ("Playfair Display", ["500 900"]),
    "pt-serif": ("PT Serif", ["400", "700"]), "balsamiq-sans": ("Balsamiq Sans", ["400", "700"]), "lobster": ("Lobster", ["400"]), "yeseva-one": ("Yeseva One", ["400"]), "rubik-mono-one": ("Rubik Mono One", ["400"]), "press-start-2p": ("Press Start 2P", ["400"]), "dela-gothic-one": ("Dela Gothic One", ["400"])}
WANT = {*range(0x100, 0x180), *range(0x218, 0x21C), 0x1E9E, *range(0x400, 0x500), 0x20BD, 0x20B8, 0x20BA, 0x20B4}
HERE = os.path.join(os.path.dirname(__file__), ".."); FONTS = os.path.join(HERE, "engine/public/fonts"); css = ["/* Written by tools/letters.py */"]

for pack, (family, weights) in FAMILIES.items():
    short = family.replace(" ", ""); have = set()
    for f in glob.glob(f"{FONTS}/{short}-latin-[0-9]*") + glob.glob(f"{FONTS}/{short}-cyrillic-[0-9]*"): have |= TTFont(f).getBestCmap().keys()
    for w in weights:
        for script in ("latin", "cyrillic"):
            src = f"{sys.argv[1]}/{pack}/files/{pack}-{script}-ext-{'wght' if ' ' in w else w}-normal.woff2"
            if not os.path.exists(src): continue
            font = TTFont(src); take = sorted((WANT - have) & font.getBestCmap().keys())
            if not take: continue
            o = subset.Options(); o.flavor = "woff2"; o.layout_features = ["*"]; o.hinting = False; s = subset.Subsetter(o); s.populate(unicodes=take); s.subset(font)
            if " " in w:
                from fontTools.varLib.instancer import instantiateVariableFont
                lo, hi = map(int, w.split()); ax = next(a for a in font["fvar"].axes if a.axisTag == "wght"); instantiateVariableFont(font, {"wght": (max(lo, ax.minValue), min(hi, ax.maxValue))}, inplace=True)
            name = f"{short}-{script}-more-{w.replace(' ', '-')}.woff2"; font.flavor = "woff2"; font.save(f"{FONTS}/{name}")
            runs = []
            for c in take:
                if runs and runs[-1][1] == c - 1: runs[-1][1] = c
                else: runs.append([c, c])
            css.append(f"@font-face {{ font-family: '{family}'; font-weight: {w}; font-display: swap; src: url(/fonts/{name}) format('woff2'); unicode-range: {', '.join(f'U+{a:X}' + (f'-{b:X}' if b > a else '') for a, b in runs)}; }}")
            print(f"{name:44} {len(take):4} letters {os.path.getsize(f'{FONTS}/{name}') / 1024:6.1f} KB")
open(os.path.join(HERE, "engine/web/ui/fonts-more.css"), "w").write("\n".join(css) + "\n")
