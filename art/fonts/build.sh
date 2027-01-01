#!/bin/bash
# Builds the four fonts from people.py with Glyphry (https://github.com/uburuntu/beck-type), which has to be on PATH together with
# its Python packages (`glyphry doctor` tells what is missing). uv is used for the spacing step.
set -euo pipefail; cd "$(dirname "$0")"; w=$(mktemp -d); cp people.py kern.py "$w"; here=$PWD; cd "$w"
python3 people.py | while IFS=: read -r k family; do
  glyphry init "$k" "$family" --outline --empty --page -140 870 --cap-height 700 --space 240 >/dev/null
  glyphry propose "$k" --sheet "$k.svg" --cutout white --tabular 0123456789 > "$k.patch"; glyphry apply "$k" "$k.patch" >/dev/null
  ttf=$(basename "$k"/*.ttf); gap=44; [ "$k" = fizz ] && gap=40
  uv run -q --with pillow --with fonttools==4.61.1 python kern.py "$k" "$ttf" $gap </dev/null
  glyphry kern "$k" "$k-kern.json" > "$k.patch"; glyphry apply "$k" "$k.patch" >/dev/null
  glyphry clearance "$k" --all-pairs --min-gap 20 | python3 -c 'import json,sys; d=json.load(sys.stdin); print("  pairs too close:", d["concerns"], "of", d["coverage"]["checked"]); sys.exit(d["concerns"]>0)'
  cp "$k/$ttf" "$k.svg" "$here/"
done
