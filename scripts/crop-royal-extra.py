#!/usr/bin/env python3
"""Crops the second royal sheet (11 people, 4x3 grid, 1536x1024) into public/modules/events/royal/<id>.webp.
Usage: python3 scripts/crop-royal-extra.py /path/to/familia-real-11.png
Each entry is [face centre x, cell row]; the crop is a 310x335 head-and-shoulders box inside that cell.
The PNG itself is NOT copied into the repo."""
import sys, os
from PIL import Image

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'modules', 'events', 'royal')
os.makedirs(OUT, exist_ok=True)
COLS = [(0, 384), (384, 768), (768, 1152), (1152, 1536)]
ROWS = [(0, 341), (341, 683), (683, 1024)]
GRID = [
  ['camilla', 'prince-george', 'princess-charlotte', 'prince-louis'],
  ['timothy-laurence', 'victoria', 'albert', 'george-v'],
  ['queen-mary', 'elizabeth-i', 'henry-viii', None],
]
CX = {  # horizontal centre of each face
  'camilla': 196, 'prince-george': 586, 'princess-charlotte': 970, 'prince-louis': 1336,
  'timothy-laurence': 196, 'victoria': 584, 'albert': 966, 'george-v': 1340,
  'queen-mary': 200, 'elizabeth-i': 578, 'henry-viii': 958,
}
W, H = 310, 335
im = Image.open(SRC).convert('RGB')
n = 0
for r, row in enumerate(GRID):
  for c, pid in enumerate(row):
    if not pid: continue
    x0, x1 = COLS[c]; y0, y1 = ROWS[r]
    x0 += 4; x1 -= 4; y0 += 3; y1 -= 3
    left = max(x0, min(CX[pid] - W // 2, x1 - W))
    top = y0
    crop = im.crop((left, top, left + W, min(top + H, y1)))
    s = min(240 / crop.width, 300 / crop.height)
    crop = crop.resize((round(crop.width * s), round(crop.height * s)), Image.LANCZOS)
    crop.save(os.path.join(OUT, pid + '.webp'), 'WEBP', quality=82)
    n += 1
print(n, 'portraits')
