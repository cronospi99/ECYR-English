"""Word Rain (it had no music): words fall like drops, so a kalimba and a marimba play the tune among real drops of water
in the key. 120 BPM, D major. rain1, rain2 and rain3 are the same 32 beats with more players: the storm grows by waves."""
from kit import *; tempo(120)
C = ['D', 'Bm7', 'G', 'A', 'D', 'Bm7', 'G', 'D']
T1 = "F#5/.5 A5/.5 B5/1' A5/.5 F#5/.5 E5/1 | r/.5 D5/.5 E5/.5 F#5/.5 A4/2 | B4/.5 D5/.5 E5/1' D5/.5 E5/.5 F#5/1 | E5/1.5 C#5/.5 A4/2 | F#5/.5 A5/.5 B5/1' D6/.5 B5/.5 A5/1 | r/.5 F#5/.5 A5/.5 B5/.5 F#5/2 | G5/.5 F#5/.5 E5/1' D5/.5 E5/.5 F#5/1 | E5/1 F#5/.5 E5/.5 D5/2"
T2 = "B5/1.5 A5/.5 F#5/1 D5/1 | E5/.5 F#5/.5 A5/1 B5/2 | D6/1.5 B5/.5 A5/1 F#5/1 | E5/.5 F#5/.5 G5/.5 E5/.5 C#5/2 | B5/1.5 A5/.5 F#5/1 D5/1 | E5/.5 F#5/.5 A5/1 D6/2 | C#6/.5 B5/.5 A5/.5 G5/.5 F#5/1 E5/1 | A5/3 r/1"; C2 = ['Gmaj7', 'Em7', 'Bm7', 'A7', 'Gmaj7', 'D', 'A7', 'A']
def bed(at, cs, lv, tune=None, tv=92):
    k = P('kalimba', 108, 1, -.1, plate=.3, echo=.12, lo=200, hi=11000); mb = P('marimba', 12, -4, .35, plate=.22, lo=140); b = P('upright', 32, -2, 0, plate=.04, lo=45, hi=3500, drive=.2); pd = P('pad', 89, -12, 0, plate=.4, lo=200, hi=5000, wide=1.4); w = A('drops', -13, -.3, plate=.4, echo=.2, lo=400); sh = D('shaker', 0, -9, .4, lo=2500); d = D('drums', 0, -4, lo=42); s = P('strings', 48, -9, .1, plate=.35, lo=200, hi=8000, wide=1.4); f = P('flute', 73, -7, .25, plate=.35, lo=300); o = [k, mb, b, pd, w]
    if tune: k.seq(at, tune, tv); lv > 2 and f.seq(at, tune, tv - 10)
    for i, c in enumerate(cs):
        t = at + i * 4; r = low(c, 35); v = voic(c, 60, 78, 4); pd.hit(t, v[:3], 3.95, 58, '~'); [b.hit(t + q, r + z, .6, 86) for q, z in (((0, 0), (2.5, 7)) if lv < 2 else ((0, 0), (1.5, 0), (2, 7), (3, 12 if r < 40 else 5)))]
        rng = np.random.RandomState(40 + i); [put(w, t + q, drop(v[rng.randint(3)] + 12, .14 + .05 * rng.rand(), 7), .5 + .5 * rng.rand()) for q in (.75, 2.25, 3.25)[:lv + 1]]
        pat = (0, 2, 1, 3, 2, 1, 3, 2); [mb.hit(t + j * .5, v[pat[j] % len(v)], .4, (66 if lv < 2 else 76) - 8 * (j % 2)) for j in range(8) if lv > 1 or j in (1, 3, 4, 6)]
        sh.pat(t, 1, 'x.x.x.x. x.x.x.x.' if lv < 2 else 'xoxoxoxo xoxoxoxo', 82, 54 + lv * 6)
        if lv > 1: d.pat(t, 1, 'x....... x..x....' if lv < 3 else 'x...x... x...x.x.', 36, 86); d.pat(t, 1, '....x... ....x...', 37 if lv < 3 else 38, 78); lv > 2 and d.pat(t, 1, '..x...x. ..x...x.', 46, 58)
        if lv > 2: s.hit(t, v[1:4], 3.9, 74, '~'); [s.hit(t + q, v[-1] + 12, .4, 78, "'") for q in (1.5, 3.5)]
    if lv > 2: roll(d, at + len(cs) * 4 - 1, 1, 38, 50, 92)
    return o + [sh] + ([d] if lv > 1 else []) + ([s, f] if lv > 2 else [])
def join_(*groups):
    by = {}
    for g in groups:
        for p in g: q = by.get(p.name); by[p.name] = p if q is None else (q.ev.extend(p.ev), q.audio.extend(p.audio), q)[2]
    return list(by.values())
@cue('loop', -16)
def theme(): return join_(bed(0, C, 2, T1), bed(32, C2, 3, T2, 96), bed(64, C, 3, T1, 96)), 96
@cue('loop', -20)
def rain1(): return bed(0, C, 1, T1, 70), 32
@cue('loop', -18.5)
def rain2(): return bed(0, C, 2, T1, 78), 32
@cue('loop', -17.5)
def rain3(): return bed(0, C, 3, T1, 84), 32
def big(c, top, d, v):
    k = P('k', 108, 0, -.1, plate=.3, echo=.12, lo=200); k.hit(0, under(c, top, 4), d, v); s = P('s', 48, -4, .1, plate=.35, lo=200, wide=1.4); s.hit(0, under(c, top, 3), d, v - 10); b = P('b', 32, -3, 0, lo=45); b.hit(0, low(c, 35), d, v); q = D('dr', 0, -8, 0); q.hit(0, 36, .2, v - 8); d > 1 and q.hit(0, 49, 2, v - 14); return [k, s, b, q]
arcade_fx(lambda: P('v', 108, 0, 0, plate=.35, echo=.12, lo=200), 74, PENT, 'D', 'A', big)
fx(-20, 1.4, 1, 'drop')(lambda: [put(put(A('w', 0, 0, plate=.45, echo=.2, lo=150), 0, drop(74, .22, 9)), .25, drop(81, .16, 8), .6), put(A('sp', -9, .2, plate=.4, lo=500), 0, nz(.35, .07, 900, 7000, 4))])
fx(-17, 1.8, 2, 'wave')(lambda: [put(A('air', -6, 0, plate=.4, lo=200), 0, sweep(.95, 250, 4200, 1.4)), join_([P('v', 108, 0, 0, plate=.35, lo=200)])[0].hit(0, 74, .3, 80).hit(.5, 78, .3, 86).hit(1, 81, .3, 92).hit(1.5, 86, .8, 98)])
if __name__ == '__main__': main('word-rain')
