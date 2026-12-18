#!/usr/bin/env python3
"""Crops the three 3x3 royal sheets (redrawn portraits, Dec 2026) into public/modules/events/royal/<id>.webp.
Usage: python3 scripts/crop-royal-sheets.py sheet1.png sheet2.jpg sheet3.jpg
Each cell is cut as a 240x259 head-and-shoulders portrait, centred on the figure (found against the cream
background). The sheets themselves are NOT copied into the repo."""
import sys, os
from PIL import Image

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'modules', 'events', 'royal')
SHEETS = [
  ['george-vi', 'queen-mother', 'edward-viii', 'wallis-simpson', 'elizabeth-ii', 'philip', 'margaret', 'charles-iii', 'diana'],
  ['anne', 'mark-phillips', 'andrew', 'sarah', 'edward', 'sophie', 'william', 'catherine', None],
  ['harry', 'meghan', 'peter', 'zara', 'beatrice', 'eugenie', 'louise', 'james', None],
]
OW, OH = 240, 259

def figure_cx(im, x0, y0, x1, y1, bg):
  """Horizontal centre of the non-background pixels in the top 60% of a cell (the head and shoulders)."""
  px = im.load(); cols = []
  for x in range(x0, x1, 2):
    n = 0
    for y in range(y0, y0 + int((y1 - y0) * 0.6), 3):
      p = px[x, y]
      if sum(abs(p[i] - bg[i]) for i in range(3)) > 60: n += 1
    if n > 2: cols.append(x)
  return (cols[0] + cols[-1]) / 2 if cols else (x0 + x1) / 2

def crop_sheet(path, ids):
  im = Image.open(path).convert('RGB')
  W, H = im.size; cw, ch = W / 3, H / 3
  bg = im.getpixel((W - 5, H - 5))
  done = []
  for i, pid in enumerate(ids):
    if not pid: continue
    c, r = i % 3, i // 3
    x0, y0, x1, y1 = int(c * cw), int(r * ch), int((c + 1) * cw), int((r + 1) * ch)
    h = (y1 - y0) - 2; w = round(h * OW / OH)
    cx = figure_cx(im, x0 + 4, y0 + 2, x1 - 4, y1 - 2, bg)
    left = int(max(0, min(cx - w / 2, W - w)))
    im.crop((left, y0 + 1, left + w, y0 + 1 + h)).resize((OW, OH), Image.LANCZOS) \
      .save(os.path.join(OUT, pid + '.webp'), 'WEBP', quality=84)
    done.append(pid)
  return done

if __name__ == '__main__':
  total = sum(len(crop_sheet(p, ids)) for p, ids in zip(sys.argv[1:4], SHEETS))
  print(total, 'portraits')
