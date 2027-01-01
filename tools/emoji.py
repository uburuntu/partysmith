"""Packs Google's Noto Emoji into one file, engine/emoji/noto.pack: an index in JSON on the first line, then the pictures.
  git clone --depth 1 https://github.com/googlefonts/noto-emoji /tmp/noto-emoji
  uv run --with pillow,resvg-py python tools/emoji.py /tmp/noto-emoji
A picture is named by its code points without the invisible fe0f: 1f468-200d-1f373."""
import io, json, re, sys
from pathlib import Path
import resvg_py
from PIL import Image

src, out = Path(sys.argv[1]), Path(__file__).parent.parent / "engine/emoji"
key = lambda s: "-".join(c.lstrip("0") for c in re.split(r"[-_]u?", s.lower().removeprefix("emoji_").removeprefix("u")) if c != "fe0f")
index, blob, seen = {}, io.BytesIO(), {}
# The ready pictures lack the flags, those are drawn from third_party/region-flags.
for f in sorted((src / "2D/png/128").glob("*.png")) + sorted((src / "third_party/region-flags/waved-svg").glob("*.svg")):
    k = key(f.stem)
    if k in index: continue
    im = Image.open(f if f.suffix == ".png" else io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_path=str(f), width=128)))).convert("RGBA")
    b = io.BytesIO(); im.save(b, "WEBP", quality=70, method=6, alpha_quality=80); data = b.getvalue()
    if data not in seen: seen[data] = [blob.tell(), len(data)]; blob.write(data)
    index[k] = seen[data]
for line in (src / "emoji_aliases.txt").read_text().splitlines():
    m = re.match(r"([0-9a-f_]+);([0-9a-f_]+)", line)
    if m and key(m[1]) not in index and key(m[2]) in index: index[key(m[1])] = index[key(m[2])]
out.mkdir(exist_ok=True)
(out / "noto.pack").write_bytes(json.dumps(index, separators=(",", ":")).encode() + b"\n" + blob.getvalue())
print(len(index), "emoji,", round((out / "noto.pack").stat().st_size / 1e6, 1), "MB")
