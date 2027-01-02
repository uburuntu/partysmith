"""What is measured in every build. Outlines: steps, where two parts miss each other by a little, and kinks, where a curve bends. At 300 px the eye sees them. Spacing: pairs of letters that nearly touch.
    python check.py FONT.ttf GAPS.json      GAPS: what `glyphry clearance` printed. Fails on a step, on a kink over LIMIT degrees and on a tight pair that isn't in TIGHT
    python check.py FONT.ttf LETTERS        says where the faults of these letters are
A fault that is meant goes into MEANT or TIGHT, with the reason."""
import json, math, sys
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont
LIMIT = 8; MEANT = {"ß": 20}   # the waist of ß is a corner
TIGHT = set("Qj fï fĩ fī rť ŕť ŗť řť ỵj".split())   # no name or word with these has turned up yet
f = TTFont(sys.argv[1]); gs = f.getGlyphSet(); gaps = sys.argv[2].endswith(".json"); only = None if gaps else sys.argv[2]
def segs(n):
    p = DecomposingRecordingPen(gs); gs[n].draw(p); cs = []; cur = None
    for op, a in p.value:
        if op == "moveTo": cur = [a[0]]; cs.append([]); start = a[0]
        elif op == "lineTo": 
            if a[0] != cur[0]: cs[-1].append([cur[0], a[0]]); cur = [a[0]]
        elif op == "qCurveTo":
            pts = list(a); on = cur[0]
            for i, c in enumerate(pts[:-1]):
                e = pts[-1] if i == len(pts) - 2 else ((c[0] + pts[i+1][0]) / 2, (c[1] + pts[i+1][1]) / 2); cs[-1].append([on, c, e]); on = e
            cur = [pts[-1]]
        elif op == "closePath" and cur[0] != start: cs[-1].append([cur[0], start])
    return cs
ang = lambda a, b: math.degrees(math.atan2(b[1]-a[1], b[0]-a[0])); ln = lambda s: math.dist(s[0], s[-1])
seen = set(); bad = 0
for u, n in sorted(f.getBestCmap().items()):
    c = chr(u); K, S = [], []; outline = segs(n)
    if (only and c not in only) or str(outline) in seen: continue
    seen.add(str(outline))
    for s in outline:
        for i in range(len(s)):
            a, b = s[i - 1], s[i]; t = (ang(b[0], b[1]) - ang(a[-2], a[-1]) + 180) % 360 - 180; at = (round(b[0][0]), round(b[0][1]))
            if (len(a) == 3 or len(b) == 3) and 2.5 < abs(t) < 28: K.append((round(abs(t)), *at))
            if len(b) == 2 and ln(b) < 22:   # a short straight piece between two real corners
                z = s[(i + 1) % len(s)]
                if abs(t) > 45 and abs((ang(z[0], z[1]) - ang(b[0], b[1]) + 180) % 360 - 180) > 45: S.append((round(ln(b)), *at))
    worst = max(K, default=(0,))[0]
    if only: print(c, "steps", S, "kinks", sorted(K, reverse=True)[:6])
    if S or worst > MEANT.get(c, LIMIT): bad += 1; print(f"{c}: " + ", ".join([f"a step of {x} at {y}, {z}" for x, y, z in S] + [f"a kink of {x}° at {y}, {z}" for x, y, z in sorted(K, reverse=True) if x > MEANT.get(c, LIMIT)]))
if gaps:
    tight = {p["pair"] for l in json.load(open(sys.argv[2]))["lines"] for p in l["pairs"] if p["pair"].isalpha() and p["current"].get("concern")}
    if tight - TIGHT: bad += 1; print("nearly touching:", *sorted(tight - TIGHT))
    if TIGHT - tight: print("no longer tight, take them out of TIGHT:", *sorted(TIGHT - tight))
print(len(seen), "drawings measured,", bad or "no", "faults"); sys.exit(bool(bad))
