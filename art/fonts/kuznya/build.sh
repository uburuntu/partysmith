#!/bin/bash
# Builds Kuznya from its drawings and says what differs from the font in use. Changes nothing outside new/.
#   ./build.sh          build, check, compare. Do this after every change and with every new Glyphry
#   ./build.sh ship     the same, then put it into use: Kuznya.ttf, sheet.svg, the file in engine/public/fonts and its line in fonts.css
# Needs Glyphry (https://github.com/uburuntu/beck-type) on PATH and uv.
set -euo pipefail; cd "$(dirname "$0")"; rm -rf new; mkdir new; w=new/glyphry
py() { uv run -q --no-project --with fonttools==4.61.1 --with brotli==1.2.0 python "$@"; }
python3 draw.py > new/sheet.svg; python3 pairs.py > new/pairs.json
glyphry init $w Kuznya --outline --empty --page -290 945 --cap-height 700 --ascent 1000 --space 230 > /dev/null
glyphry sketch $w new/sheet.svg --cutout white --tabular 0123456789 --kern new/pairs.json --strict --proof new/proof.png --samples words.json --sizes 24,64 --patch new/1.json > new/look.json || { python3 look.py new/look.json; exit 1; }
glyphry apply $w new/1.json > /dev/null
glyphry clearance $w --all-pairs --min-gap 10 > new/gaps.json
py check.py $w/Kuznya.ttf new/gaps.json
py release.py finish $w/Kuznya.ttf new/Kuznya.ttf
[ ! -f Kuznya.ttf ] || py release.py compare Kuznya.ttf new/Kuznya.ttf new/compare.html
[ "${1:-}" != ship ] || py release.py ship new/Kuznya.ttf
