"""Cuts a generated sheet of six reactions (3 x 2 on pure green) into small transparent pictures.
The sheets become heart.1.webp, heart.2.webp and so on, in this order.
  uv run --with pillow,numpy,scipy python tools/reactcut.py engine/public/art/r art/raw/react-clay.png art/raw/react-clay-2.png ..."""
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
NAMES = ["heart", "laugh", "clap", "fire", "wow", "party"]

def cut(path, size=256):
    a = np.asarray(Image.open(path).convert("RGB")).astype(float)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    over = g - np.maximum(r, b)  # how much greener than anything else
    alpha = np.clip(1 - (over - 24) / 96, 0, 1)
    a[..., 1] = np.minimum(g, np.maximum(r, b) + 12 * (alpha > .98))  # no green glow on the edges
    # The drawing doesn't keep to the grid, so every loose piece goes to the character whose cell holds its middle.
    H, W = alpha.shape; parts, n = ndimage.label(ndimage.binary_dilation(alpha > .15, iterations=2)); out = {}
    middle = ndimage.center_of_mass(alpha, parts, range(1, n + 1))
    for i, name in enumerate(NAMES):
        mine = [k + 1 for k, (y, x) in enumerate(middle) if min(int(y * 2 // H), 1) * 3 + min(int(x * 3 // W), 2) == i]
        im = Image.fromarray(np.dstack([a, np.where(np.isin(parts, mine), alpha, 0) * 255]).astype("uint8"), "RGBA")
        c = im.crop(im.getchannel("A").point(lambda v: 255 if v > 90 else 0).getbbox())
        k = (size - 4) / max(c.size); c = c.resize((max(1, round(c.width * k)), max(1, round(c.height * k))), Image.LANCZOS)
        t = Image.new("RGBA", (size, size)); t.paste(c, ((size - c.width) // 2, (size - c.height) // 2)); out[name] = t
    return out
if __name__ == "__main__":
    d = Path(sys.argv[1]); d.mkdir(parents=True, exist_ok=True); total = 0
    for k, sheet in enumerate(sys.argv[2:], 1):
        for n, t in cut(sheet).items(): f = d / f"{n}.{k}.webp"; t.save(f, quality=78, method=6, alpha_quality=88); total += f.stat().st_size
    print((len(sys.argv) - 2) * 6, "pictures,", total // 1024, "KB")
