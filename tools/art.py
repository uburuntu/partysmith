"""Turns raw pictures from art/raw into what the screens load. Run with any Python that has Pillow: python tools/art.py"""
from pathlib import Path
from PIL import Image
raw, art = Path("art/raw"), Path("engine/public/art")
art.mkdir(parents=True, exist_ok=True)
# Where somebody interesting stands in the key art: centre x, centre y and width, as shares of the picture.
FACES = {"punchline": (.20, .70, .44), "bad-art": (.14, .30, .40), "fib": (.77, .33, .46), "which-one-of-us": (.14, .24, .42), "twelve-strikes": (.84, .30, .44), "thumb-olympics": (.20, .78, .44),
         "same-wavelength": (.16, .58, .42), "charades": (.15, .44, .46), "broken-telephone": (.82, .50, .44), "impostor": (.20, .74, .44), "great-minds": (.84, .42, .44), "top-answers": (.14, .42, .44)}
def wide(im, w, h):
    W, H = im.size; t = min(W / w, H / h); a, b = w * t, h * t
    return im.crop((round((W - a) / 2), round((H - b) / 2), round((W + a) / 2), round((H + b) / 2))).resize((w, h), Image.LANCZOS)
def light(im, to, most=165_000):
    """The best quality that stays light: a TV loads all of these on the living room's Wi-Fi."""
    for q in range(80, 64, -3):
        im.save(to, quality=q, method=6)
        if to.stat().st_size <= most: break
    print(to, q, to.stat().st_size // 1024, "KB")
n = 0
for s in ("av1", "av2", "av3"):
    im = Image.open(raw / f"{s}.png").convert("RGB"); t = im.width / 3
    for r in range(3):
        for c in range(3):
            i = 6
            im.crop((round(c*t)+i, round(r*t)+i, round((c+1)*t)-i, round((r+1)*t)-i)).resize((360, 360), Image.LANCZOS).save(art / f"a{n}.webp", quality=84); n += 1
light(wide(Image.open(raw / "lobby.png").convert("RGB"), 1920, 1080), art / "lobby.webp", 130_000)
for g, (x, y, w) in FACES.items():
    f = raw / f"key-{g}.png"; out = Path("games") / g / "public"
    if not f.exists(): continue
    out.mkdir(parents=True, exist_ok=True)
    im = wide(Image.open(f).convert("RGB"), 1920, 1080); light(im.resize((1600, 900), Image.LANCZOS), out / "key.webp")
    a, b = w * 1920, w * 1920 * 3 / 5; l = min(max(x * 1920 - a / 2, 0), 1920 - a); u = min(max(y * 1080 - b / 2, 0), 1080 - b)
    im.crop((round(l), round(u), round(l + a), round(u + b))).resize((500, 300), Image.LANCZOS).save(out / "thumb.webp", quality=80)
def cut(name, size):
    """A figure drawn on pure green: the green becomes transparent and its glow on the edges goes."""
    im = Image.open(raw / f"{name}.png").convert("RGBA"); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, _ = px[x, y]; k = g - max(r, b)
            if k > 24: a = max(0, 255 - (k - 24) * 3); px[x, y] = (r, max(r, b), b, a)
    im = im.crop(im.getbbox()); im.thumbnail((size, size), Image.LANCZOS); return im
goose = cut("goose-up", 1100); goose.save(art / "goose.webp", quality=84)
head = Image.open(art / "a0.webp").resize((180, 180), Image.LANCZOS); head.save("engine/public/icon-180.png"); head.resize((64, 64), Image.LANCZOS).save("engine/public/icon-64.png")
wide(Image.open(raw / "site-feast.png").convert("RGB"), 1200, 630).save("engine/public/og.jpg", quality=84)
feast = Image.open(raw / "site-feast.png").convert("RGB"); light(wide(feast, 1920, 1080).resize((1600, 900), Image.LANCZOS), art / "own-key.webp")  # for games made by others that have no pictures yet
W, H = feast.size; feast.crop((round(W * .30), round(H * .60), round(W * .58), round(H * .60 + W * .28 * .6))).resize((500, 300), Image.LANCZOS).save(art / "own-thumb.webp", quality=80)
