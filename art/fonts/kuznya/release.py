"""The last steps of ./build.sh: names and version, what differs from the font that is in use, and putting a new one into use.
    python release.py finish RAW.ttf NEW.ttf
    python release.py compare OLD.ttf NEW.ttf PAGE.html      every letter that differs, old beside new
    python release.py ship NEW.ttf"""
import base64, io, re, shutil, sys
from pathlib import Path
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

VERSION = "0.1"   # raise it for every change that people will see: the file on the server is named after it, and phones keep a file for weeks
HERE = Path(__file__).parent; ROOT = HERE.parents[2]; FONTS = ROOT / "engine/public/fonts"; CSS = ROOT / "engine/web/ui/fonts.css"
NAMES = {0: "Copyright 2027 Ramzan Bekbulatov (https://github.com/uburuntu/partysmith)", 3: f"{VERSION};Kuznya-Regular", 5: f"Version {VERSION}", 9: "Ramzan Bekbulatov", 11: "https://partysmith.app",
         13: "This Font Software is licensed under the SIL Open Font License, Version 1.1. This license is available with a FAQ at: https://openfontlicense.org", 14: "https://openfontlicense.org"}
load = lambda p: TTFont(p, recalcTimestamp=False)

def finish(raw, new):
    f = load(raw); f["head"].unitsPerEm = 900   # one size up: at 40px it is as tall as others at 44. In the file, because old TVs know no size-adjust
    for k, v in NAMES.items(): f["name"].removeNames(k); f["name"].setName(v, k, 3, 1, 0x409)
    f["OS/2"].fsType = 0; f["head"].fontRevision = float(VERSION); f.save(new)   # 0: may be embedded anywhere, as the license says

def letters(f):
    gs, out = f.getGlyphSet(), {}
    for u, n in f.getBestCmap().items(): p = DecomposingRecordingPen(gs); gs[n].draw(p); out[chr(u)] = (gs[n].width, str(p.value))
    return out

def kerning(f):
    """Every pair with its distance. A pair in a list of single pairs comes before one in a rule for groups."""
    out = {}
    for look in f["GPOS"].table.LookupList.Lookup if "GPOS" in f else []:
        for t in look.SubTable:
            t = getattr(t, "ExtSubTable", t)
            if t.LookupType != 2: continue
            x = lambda v: v.XAdvance if v and hasattr(v, "XAdvance") else 0
            if t.Format == 1:
                for a, s in zip(t.Coverage.glyphs, t.PairSet):
                    for r in s.PairValueRecord: out.setdefault((a, r.SecondGlyph), x(r.Value1))
            else:
                second = {}
                for g in f.getGlyphOrder(): second.setdefault(t.ClassDef2.classDefs.get(g, 0), []).append(g)
                for a in t.Coverage.glyphs:
                    for c, r in enumerate(t.Class1Record[t.ClassDef1.classDefs.get(a, 0)].Class2Record):
                        for b in second.get(c, []) if x(r.Value1) else []: out.setdefault((a, b), x(r.Value1))
    name = {n: chr(u) for u, n in reversed(f.getBestCmap().items())}; return {name[a] + name[b]: v for (a, b), v in out.items() if v and a in name and b in name}

def compare(old, new, page):
    a, b = load(old), load(new); A, B, P, Q = letters(a), letters(b), kerning(a), kerning(b)
    drawn = [c for c in B if c in A and A[c][1] != B[c][1]]; wide = [c for c in B if c in A and A[c][0] != B[c][0]]; pairs = [p for p in {**P, **Q} if P.get(p, 0) != Q.get(p, 0)]
    for what, l in (("new letters", [c for c in B if c not in A]), ("letters gone", [c for c in A if c not in B]), ("other drawings", drawn), ("other widths", wide), ("other distances", pairs)):
        if l: print(f"{what}: {len(l)}   {' '.join(l[:60])}{' …' if len(l) > 60 else ''}")
    show = [c for c in B if A.get(c) != B[c]]
    if not show and not pairs: print(f"The same letters as in version {a['name'].getDebugName(5).split()[1]}"); return
    face = lambda n, p: f"@font-face{{font-family:{n};src:url(data:font/ttf;base64,{base64.b64encode(Path(p).read_bytes()).decode()})}}"
    rows = [(c, 230) for c in show] + [(p, 110) for p in pairs[:300]]
    Path(page).write_text(f"<!doctype html><meta charset=utf-8><title>Kuznya, old and new</title><style>{face('old', old)}{face('new', new)}body{{margin:30px;font:16px sans-serif;background:#fff8ea;color:#2a1a0c;display:flex;flex-wrap:wrap;gap:14px}}div{{background:#fff;padding:0 24px;white-space:nowrap}}.o{{font-family:old;color:#a89a88;margin-right:.15em}}.n{{font-family:new}}</style>"
                          + "".join(f'<div style="font-size:{s}px"><span class=o>{t}</span><span class=n>{t}</span></div>' for t, s in rows))
    print("Look at them, old in grey:", page)

def ship(new):
    now = HERE / "Kuznya.ttf"; d = Path(new).read_bytes()
    if now.exists() and now.read_bytes() != d and load(now)["name"].getDebugName(5) == f"Version {VERSION}": sys.exit(f"The font has changed and is still called {VERSION}. Raise VERSION in release.py and write in README.md what is new")
    now.write_bytes(d); shutil.copy(Path(new).with_name("sheet.svg"), HERE)
    for f in FONTS.glob("Kuznya-*.woff2"): f.unlink()
    f = load(new); f.flavor = "woff2"; f.save(FONTS / f"Kuznya-{VERSION}.woff2"); css, n = re.subn(r"/fonts/Kuznya-[\d.]+\.woff2", f"/fonts/Kuznya-{VERSION}.woff2", CSS.read_text()); assert n == 1, CSS
    CSS.write_text(css); print(f"Kuznya {VERSION} is in use, {(FONTS / f'Kuznya-{VERSION}.woff2').stat().st_size / 1000:.0f} KB")

if __name__ == "__main__": {"finish": finish, "compare": compare, "ship": ship}[sys.argv[1]](*sys.argv[2:])
