#!/usr/bin/env python3
"""Crops the royal family tree portraits into public/modules/events/royal/<id>.webp.
Usage: python3 scripts/crop-royal-portraits.py /path/to/royal-tree.png   (1536x1024)
Coordinates [x,y,w,h] of each portrait (no label). People missing from this tree come from a second sheet:
scripts/crop-royal-extra.py. The PNG itself is NOT copied into the repo."""
import sys, os
from PIL import Image

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'modules', 'events', 'royal')
os.makedirs(OUT, exist_ok=True)
BOX = {
  'elizabeth-ii': [656,210,182,198], 'charles-iii': [88,548,126,97], 'diana': [269,548,113,97], 'anne': [431,548,123,98],
  'andrew': [818,548,108,98], 'edward': [1227,548,108,98], 'philip': [900,448,118,78], 'george-vi': [651,12,90,90],
  'queen-mother': [846,12,93,90], 'edward-viii': [34,230,101,104], 'wallis-simpson': [162,230,103,104], 'margaret': [1241,230,110,104],
  'william': [38,771,94,76], 'catherine': [158,771,113,76], 'harry': [316,769,103,77], 'meghan': [443,769,108,78],
  'peter': [586,769,93,77], 'zara': [719,769,102,77], 'beatrice': [867,769,103,77], 'eugenie': [1015,769,103,77],
  'sarah': [994,548,113,98], 'sophie': [1394,548,118,98], 'louise': [1194,769,103,79], 'james': [1356,769,108,79],
  'mark-phillips': [628,548,109,97],
}
im = Image.open(SRC).convert('RGB')
for k, (x, y, w, h) in BOX.items():
  c = im.crop((x + 2, y + 2, x + w - 2, y + h - 2))
  s = min(240 / c.width, 300 / c.height)
  c = c.resize((round(c.width * s), round(c.height * s)), Image.LANCZOS)
  c.save(os.path.join(OUT, k + '.webp'), 'WEBP', quality=80)
print(len(BOX), 'portraits')
