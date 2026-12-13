#!/usr/bin/env python3
"""Draws the iPhone/iPad launch screens (public/icon-splash/*.png) and prints the
<link rel="apple-touch-startup-image"> tags for index.html.

The launch screen is the first frame of the intro curtain in index.html: the same
five navy panels, so opening the app from the home screen flows straight into the
curtain with no white flash. Re-run after changing the curtain colours:

    python3 scripts/make-ios-splash.py
"""
from pathlib import Path
from PIL import Image, ImageDraw

PANELS = ["#0b1026", "#0e1433", "#121a40", "#161e4a", "#1a2154"]  # .intro-panels span colours

# (css width, css height, device pixel ratio) in portrait, newest first.
DEVICES = [
    (440, 956, 3),   # iPhone 16/17 Pro Max
    (420, 912, 3),   # iPhone Air
    (402, 874, 3),   # iPhone 16/17 Pro, iPhone 17
    (430, 932, 3),   # iPhone 14 Pro Max, 15 Plus/Pro Max, 16 Plus
    (393, 852, 3),   # iPhone 14 Pro, 15, 15 Pro, 16
    (428, 926, 3),   # iPhone 12/13 Pro Max, 14 Plus
    (390, 844, 3),   # iPhone 12, 13, 14, 12/13 Pro, 16e
    (375, 812, 3),   # iPhone X, XS, 11 Pro, 12/13 mini
    (414, 896, 3),   # iPhone XS Max, 11 Pro Max
    (414, 896, 2),   # iPhone XR, 11
    (414, 736, 3),   # iPhone 6/7/8 Plus
    (375, 667, 2),   # iPhone 6/7/8, SE 2nd/3rd gen
    (320, 568, 2),   # iPhone SE 1st gen
    (1032, 1376, 2), # iPad Pro 13" (M4), iPad Air 13"
    (1024, 1366, 2), # iPad Pro 12.9"
    (834, 1210, 2),  # iPad Pro 11" (M4)
    (834, 1194, 2),  # iPad Pro 11"
    (820, 1180, 2),  # iPad Air 10.9", iPad 10th gen
    (834, 1112, 2),  # iPad Air 10.5"
    (810, 1080, 2),  # iPad 9th gen
    (768, 1024, 2),  # iPad mini 5, older iPads
    (744, 1133, 2),  # iPad mini 6/7
]

root = Path(__file__).resolve().parent.parent
out = root / "public" / "icon-splash"
out.mkdir(parents=True, exist_ok=True)
for old in out.glob("*.png"):
    old.unlink()

tags = []
for w, h, r in DEVICES:
    for orient, (cw, ch) in (("portrait", (w, h)), ("landscape", (h, w))):
        pw, ph = cw * r, ch * r
        img = Image.new("RGB", (pw, ph), PANELS[0])
        d = ImageDraw.Draw(img)
        for i, c in enumerate(PANELS):  # five equal columns, like the curtain's flex panels
            d.rectangle([round(i * pw / 5), 0, round((i + 1) * pw / 5) - 1, ph], fill=c)
        name = f"{pw}x{ph}.png"
        img.convert("P", palette=Image.ADAPTIVE, colors=8).save(out / name, optimize=True)  # 5 colours: tiny file
        tags.append(
            f'    <link rel="apple-touch-startup-image" href="/icon-splash/{name}" '
            f'media="(device-width: {w}px) and (device-height: {h}px) and '
            f'(-webkit-device-pixel-ratio: {r}) and (orientation: {orient})" />'
        )

print("\n".join(tags))
