"""Makes the pictures and fonts of the site from art/, games/ and the staged screenshots (tmp/site, made by site/shots/play.mjs).
  uv run --with pillow,numpy,scipy,fonttools,brotli python site/images.py        everything, from tmp/site and tmp/site-ru
  uv run --with pillow,numpy,scipy,fonttools,brotli python site/images.py ru     only the Russian screens, from tmp/site-ru
  uv run --with pillow,numpy,scipy,fonttools,brotli python site/images.py tv-join charades-1-ru …     only these screens
Every picture comes in several widths, and its name contains a hash of what is in it, so browsers may keep it for a year.
src/data/pics.json tells components/Pic.astro what there is. Only the pictures for link previews (img/og*.jpg) keep plain names."""
import hashlib, io, json, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image
R = Path(__file__).parent.parent; out = R / "site/public/img"
GAMES = "punchline broken-telephone charades bad-art fib top-answers which-one-of-us impostor great-minds same-wavelength twelve-strikes thumb-olympics".split(); PICS = {}; LIST = R / "site/src/data/pics.json"; ONLY_RU = sys.argv[1:] == ["ru"]
def fit(im, w, h=None):
    if not h: return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    k = min(im.width / w, im.height / h); a, b = w * k, h * k
    return im.crop((round((im.width - a) / 2), round((im.height - b) / 2), round((im.width + a) / 2), round((im.height + b) / 2))).resize((w, h), Image.LANCZOS)
def put(name, im, widths, quality=78, avif=0):
    """One picture in several widths, never wider than it is. avif: also in that format, for the few that decide how fast a page feels."""
    im = im if im.mode == "RGBA" else im.convert("RGB"); ws = sorted({min(w, im.width) for w in widths}); big = fit(im, ws[-1]); files = {}
    for w in ws:
        small = fit(im, w)
        for kind, q in (("webp", quality),) + ((("avif", avif),) if avif else ()):
            b = io.BytesIO(); small.save(b, kind.upper(), quality=q, **({"method": 6} if kind == "webp" else {"speed": 4})); d = b.getvalue()
            f = f"{name}-{w}.{hashlib.sha256(d).hexdigest()[:8]}.{kind}"; (out / f).write_bytes(d); files.setdefault(kind, []).append([w, f])
    PICS[name] = {"w": big.width, "h": big.height, **files}
def green(name):
    a = np.asarray(Image.open(R / f"art/raw/{name}.png").convert("RGB")).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    alpha = np.clip(1 - (g - np.maximum(r, b) - 14) / 70, 0, 1); a[..., 1] = np.minimum(g, np.maximum(r, b) + np.where(alpha < 1, 0, 14))
    im = Image.fromarray(np.dstack([a, alpha * 255]).astype("uint8"), "RGBA"); return im.crop(im.getchannel("A").point(lambda v: 255 if v > 60 else 0).getbbox())
raw = lambda n: Image.open(R / f"art/raw/{n}.png").convert("RGB")
shot = lambda n, to="site": Image.open(R / f"tmp/{to}/{n}.png").convert("RGB")
SCREENS = {**{f"{g}-{i}": (f"{g}/{i}", (480, 800, 1100, 1560)) for g in GAMES for i in (1, 2)}, **{n: (f, (480, 800, 1100, 1560)) for n, f in (("tv-join", "lobby/1"), ("tv-lie", "fib/caught"), ("tv-night", "evening/tv"))}, **{n: (f, (260, 520)) for n, f in (("phone-join", "lobby/phone"), ("phone-lie", "fib/phone"), ("phone-night", "evening/phone"))}}
def screen(n): f, ws = SCREENS[n.removesuffix("-ru")]; put(n, shot(f, "site-ru" if n.endswith("-ru") else "site"), ws)
def russian():
    for n in [f"{g}-{i}" for g in GAMES for i in (1, 2)] + ["tv-join"]: screen(n + "-ru")
if ONLY_RU:
    PICS = {n: p for n, p in json.loads(LIST.read_text()).items() if not n.endswith("-ru")}
    for f in out.glob("*-ru-*.webp"): f.unlink()
    russian(); LIST.write_text(json.dumps(PICS, indent=1) + "\n"); sys.exit()
if sys.argv[1:]:
    PICS = json.loads(LIST.read_text())
    for n in sys.argv[1:]:
        for kind in ("webp", "avif"):
            for _, f in PICS[n].get(kind, []): (out / f).unlink(missing_ok=True)
        screen(n)
    LIST.write_text(json.dumps(PICS, indent=1) + "\n"); sys.exit()
shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True); russian()
put("hero", raw("site-hero"), (1000, 1440, 1774), 78, 58)
tall = raw("tall-room"); put("tall", tall.crop((0, 0, tall.width, round(tall.width * 1.12))), (480, 780, 1080), 76, 55)
fit(raw("site-hero"), 1200, 630).save(out / "og.jpg", quality=80, progressive=True)
for n, ws in (("site-receipt", (340, 680)), ("site-smallprint", (480, 900)), ("site-interview", (480, 800, 1160)), ("site-cake", (420, 840)), ("site-sofa", (480, 800, 1160))): put(n.removeprefix("site-"), green(n), ws)
for g in GAMES:
    k = Image.open(R / f"games/{g}/public/key.webp").convert("RGB"); put(g, k, (480, 800, 1100, 1560), 74); fit(k, 1200, 630).save(out / f"og-{g}.jpg", quality=78, progressive=True)
    put(f"{g}-s", Image.open(R / f"games/{g}/public/thumb.webp").convert("RGB"), (300, 500))
for n in SCREENS: screen(n)
for f in ("granny", "which", "impostor"): put(f"film-{f}", Image.open(R / f"films/{f}/out/{f}.jpg"), (360, 720), 72)
# Reactions: big ones to fly, small ones for the bar
r = out / "r1"; r.mkdir(exist_ok=True)
for f in (R / "engine/public/art/r").glob("*.webp"): shutil.copy(f, r)
for n in ("heart", "laugh", "clap", "fire", "wow", "party"): put(f"r-{n}", Image.open(R / f"engine/public/art/r/{n}.1.webp").convert("RGBA"), (132,))
LIST.write_text(json.dumps(PICS, indent=1) + "\n")
fonts = R / "site/public/fonts"; shutil.rmtree(fonts, ignore_errors=True); fonts.mkdir()
from fontTools.ttLib import TTFont
f = TTFont(R / "art/fonts/CousinFizz.ttf"); f["name"].setName("Copyright 2027 Ramzan Bekbulatov, https://partysmith.app", 0, 3, 1, 0x409); f.flavor = "woff2"; f.save(fonts / "fizz.1.woff2")
# The number goes up when a font changes: browsers keep the old file for a year.
for n, to in (("Nunito-latin-400-900", "nunito.1"), ("DelaGothicOne-latin-400", "dela.1"), ("Nunito-cyrillic-400-900", "nunito-cyr.1"), ("DelaGothicOne-cyrillic-400", "dela-cyr.1")): shutil.copy(R / f"engine/public/fonts/{n}.woff2", fonts / f"{to}.woff2")
print(sum(f.stat().st_size for f in out.rglob("*") if f.is_file()) // 1024, "KB")
