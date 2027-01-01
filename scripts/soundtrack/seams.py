"""Loops: the sound after the end must be the sound at the start (compared sample by sample), with no click at the seam."""
import sys; from pack import read; from render import CUES; from band import *
BEATS = {l.split()[0]: int(l.split()[2]) for l in open('render.log') if ' beats ' in l}
for n, (k, tg, intro) in CUES.items():
    if k == 'shot': continue
    intro += 4 if intro else 0
    x = read(f'out/{n}.wav'); a = int(intro * SPB); L = int((BEATS[n] - intro) * SPB); r = int(.35 * SR); d = x[a + L:a + L + r] - x[a:a + r]
    c = np.vstack([x[a + L - 2000:a + L], x[a:a + 2000]]); hp = np.abs(np.diff(c, n=2, axis=0)).max(1); j = hp[1990:2008].max(); print(n, 'post vs start dB', round(20 * np.log10(np.sqrt((d ** 2).mean()) / np.sqrt((x[a:a + r] ** 2).mean()) + 1e-6), 1), 'jump/around', round(j / (np.percentile(hp, 99) + 1e-9), 2))
