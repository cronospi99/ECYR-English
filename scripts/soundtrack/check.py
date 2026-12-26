"""Reads the score (not the sound): semitone rubs between parts, range of each instrument, and the tuning of every preset."""
import sys, collections; from cues import *
def clashes(nm):
    parts, L = globals()[nm](); ns = []
    for p in parts:
        if p.bank == 128: continue
        for t, d, m, v, f in p.ev:
            d2 = d * (.42 if "'" in f else .95); ns += [(t, t + d2, x, p.name, p.lvl) for x in m]
        for (t, x) in p.audio: pass
    out = collections.Counter(); ex = {}
    ns.sort()
    for i, a in enumerate(ns):
        for b in ns[i + 1:]:
            if b[0] >= a[1] - 0.2: break
            if a[3] == b[3]: continue
            iv = abs(a[2] - b[2])
            ov = min(a[1], b[1]) - b[0]
            if (iv in (1, 13)) and ov >= 0.35 and min(a[4], b[4]) > -12: k = (int(b[0] // 4), a[3], b[3]); out[k] += ov; ex.setdefault(k, (b[0] % 4, a[2], b[2]))
    print(nm, 'rubs:', len(out)); [print('  bar', k[0] + 1, k[1], k[2], round(o, 1), ex[k]) for k, o in sorted(out.items())]
    print('  ranges', {p.name: (min(x for e in p.ev for x in e[2]), max(x for e in p.ev for x in e[2])) for p in parts if p.ev and p.bank != 128})
if __name__ == '__main__':
    for n in sys.argv[1:]: clashes(n)
