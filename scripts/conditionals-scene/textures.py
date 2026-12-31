#!/usr/bin/env python3
# Tileable textures of the river scene (numpy + Pillow). Red and green = slope, blue = tone.
# The packing and the spectrum noise follow the game-creator skill's tex.py:
# Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT
import os
import numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../src/features/conditionals/scene/tex/')
def freq(n):
    f = np.fft.fftfreq(n) * n
    return f[:, None], f[None]
def noise(n, power, seed, sx=1., sy=1., hi=1e9, lo=0):
    r = np.random.default_rng(seed); fy, fx = freq(n); k = np.hypot(fx * sx, fy * sy); k[0, 0] = 1
    a = k ** -power * (k < hi) * (k > lo); a[0, 0] = 0
    x = np.fft.ifft2(np.fft.fft2(r.normal(size=(n, n))) * a).real
    return x / x.std()
def blur(h, s):
    n = len(h); fy, fx = freq(n)
    return np.fft.ifft2(np.fft.fft2(h) * np.exp(-2 * (np.pi * s / n) ** 2 * (fx ** 2 + fy ** 2))).real
unit = lambda x, a=.5, b=99.5: ((x - np.percentile(x, a)) / (np.percentile(x, b) - np.percentile(x, a))).clip(0, 1)
def save(name, chans, q=93):
    a = (np.stack(chans, -1).clip(0, 1) * 255 + .5).astype(np.uint8)
    Image.fromarray(a).save(OUT + name + '.webp', quality=q, method=6); print(name, os.path.getsize(OUT + name + '.webp') // 1024, 'KB')
def pack(name, h, k, tone, q=93):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * .5 * k; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5 * k
    save(name, [gx * .5 + .5, gy * .5 + .5, tone], q)
def cells(n, m, seed, warp, power=2.2):
    r = np.random.default_rng(seed); c = r.uniform(0, 1, (m, 2)); C = np.vstack([c + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]) * n
    C = C[((C > -n * .3) & (C < n * 1.3)).all(1)]
    yy, xx = np.mgrid[:n, :n]; X = xx + warp * noise(n, power, seed + 1); Y = yy + warp * noise(n, power, seed + 2)
    f1 = np.full((n, n), 1e9); f2 = f1.copy()
    for cx, cy in C:
        d = np.hypot(X - cx, Y - cy); f2 = np.where(d < f1, f1, np.minimum(f2, d)); f1 = np.minimum(f1, d)
    return f1 / (n / np.sqrt(m)), (f2 - f1) / (n / np.sqrt(m))
os.makedirs(OUT, exist_ok=True)
n = 512
# ripples: ruffles from 5 cm to 1 m on a 4 m tile, with sharpened crests
fy, fx = freq(n); k = np.hypot(fx, fy); k[0, 0] = 1
r = np.random.default_rng(7); ang = np.abs(fy) / k
amp = k ** -1.75 * np.exp(-(3.2 / k) ** 4) * np.exp(-(k / 90) ** 2) * (.35 + .65 * ang ** 2); amp[0, 0] = 0
h = np.fft.ifft2(np.fft.fft2(r.normal(size=(n, n))) * amp).real; h /= h.std()
h = h + .28 * (h * h - 1); h = blur(h, .7); h /= h.std()
pack('water', h, 3.2, unit(h))
# foam: torn webs, fine bubbles, slow patches
_, e1 = cells(n, 44, 3, 13); _, e2 = cells(n, 190, 9, 6); f3, _ = cells(n, 1500, 21, 1.5)
web = np.exp(-(e1 / .13) ** 1.3) * .9 + np.exp(-(e2 / .12) ** 1.2) * .55
web = unit(blur(web, .8) * (.55 + .45 * unit(noise(n, 1.6, 31))) + .16 * unit(noise(n, .8, 33)), 1, 99.6)
save('foam', [web, unit(1 - f3 + .25 * noise(n, .8, 5), 2, 98), unit(noise(n, 2.1, 12, hi=24), 1, 99)], 90)
# cast stone: pits, grain, hairlines, stains
big = noise(n, 2.2, 41); fine = noise(n, 1.0, 42, hi=200); pits = np.minimum(noise(n, 1.1, 43, hi=70, lo=4) + 1.5, 0)
_, c = cells(n, 9, 47, 26); hair = np.exp(-(c / .012) ** 2) * (noise(n, 1.8, 48) > .1)
h = .22 * big + .16 * fine + 1.1 * pits - .9 * blur(hair, .8); h = blur(h, .6)
pack('stone', h, 1.5, unit(.55 * big + .25 * noise(n, 1.3, 44) + .10 * fine + .9 * pits - 1.1 * hair))
# weathered wood, grain running along v
g1 = noise(n, 1.15, 51, sy=16); g2 = noise(n, .75, 52, sy=40, hi=1200); knots = noise(n, 2.4, 53, sy=2.2)
split = np.minimum(noise(n, .95, 54, sy=26) + 1.35, 0)
h = .6 * g1 + .35 * g2 + 1.4 * split; h = blur(h, .55)
pack('wood', h, 1.05, unit(.45 * g1 + .3 * g2 + .35 * knots + 1.2 * split))
# dark marble: red = veins, green = clouds, blue = verdigris patches for the bronze
_, v1 = cells(n, 7, 61, 60, 1.75); _, v2 = cells(n, 26, 67, 34, 1.7)
veins = np.exp(-(v1 / .022) ** .9) * unit(noise(n, 1.8, 71)) + .45 * np.exp(-(v2 / .02) ** .9) * unit(noise(n, 1.7, 72)) ** 2
save('marble', [unit(blur(veins, .5), 1, 99.7), unit(noise(n, 1.9, 73)), unit(noise(n, 1.5, 74) + .5 * noise(n, .9, 75))], 90)
