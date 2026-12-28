"""The cards a teacher gives: a short fanfare for each rank, longer and brighter as it goes up. All in C, 120 BPM; the last
note is the card landing."""
from kit import *; tempo(120); cue
def rank(seq_, tone, tail):
    by = {}
    def add(p):
        q = by.get(p.name); by[p.name] = p if q is None else (q.ev.extend(p.ev), q)[1]
    for (t, c, m, d, v) in seq_:
        g = P('glock', 9, -4, .3, plate=.4, echo=.1, lo=500); g.hit(t, [m, m + 12], d, v - 8); add(g); h = P('harp', 46, -2, -.3, plate=.4, lo=200); [h.hit(t + i * .06, n, d, v - 12) for i, n in enumerate(under(c, m, 4)[::-1])]; add(h)
        if tone > 0: b = P('brass', 61, -2, 0, plate=.28, lo=180); b.hit(t, under(c, m, 4), d, v, '!' if d > 1 else ''); add(b)
        if tone > 1: s = P('strings', 48, -4, .1, plate=.35, lo=200, wide=1.4); s.hit(t, under(c, m + 12, 3), d, v - 10); add(s); k = P('timp', 47, -4, 0, plate=.22, lo=45); k.hit(t, low(c, 36), .8, v); add(k)
        if tone > 2: o = P('choir', 52, -6, 0, plate=.45, lo=200, wide=1.4); o.hit(t, under(c, m, 4), d, v - 6); add(o)
    t = seq_[-1][0]; q = D('cym', 0, -8, 0, plate=.25); tone and q.hit(t, 49, 2.5, 96); add(q); return list(by.values())
fx(-18, 1.6, 2, 'bronze')(lambda: rank([(0, 'C', 76, .4, 86), (.5, 'C', 79, .4, 90), (1, 'C', 84, 1, 98)], 0, 1))
fx(-17, 1.9, 3, 'silver')(lambda: rank([(0, 'C', 76, .4, 88), (.5, 'F', 77, .4, 90), (1, 'G', 79, .8, 94), (2, 'C', 84, 1.4, 102)], 1, 1))
fx(-16, 2.2, 4, 'gold')(lambda: rank([(0, 'C', 72, .4, 90), (.5, 'C', 76, .4, 92), (1, 'F', 81, .8, 98), (2, 'G', 83, .8, 102), (3, 'C', 84, 2, 110)], 2, 1))
fx(-15, 2.6, 6, 'diamond')(lambda: rank([(0, 'C', 72, .4, 88), (.5, 'C', 76, .4, 90), (1, 'Am', 81, .8, 94), (2, 'F', 81, .8, 98), (3, 'G', 83, .8, 104), (4, 'C', 88, 2.4, 114)], 3, 1))
fx(-25, .4, 1, 'tick')(lambda: [P('h', 46, 0, 0, plate=.2, lo=250).hit(0, 84, .15, 80)])
if __name__ == '__main__': main('cards')
