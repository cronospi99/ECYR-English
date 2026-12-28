"""Two Truths & a Lie: the "sunny" loop of the game and its three extra parts, played by a cheerful TV band of
whistles, ukulele, upright piano and tuba. 120 BPM: a second is two beats (it was 124)."""
from kit import *; tempo(120)
C_ = {0: ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'C'], 2: ['F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'], 4: ['Am', 'F', 'C', 'G'], 5: ['Dm', 'G', 'C', 'Am', 'F', 'G', 'G', 'G7']}
def H(part, bar):
    c = C_[part]; return c[int(bar * len(c) / 4) % len(c)] if len(c) == 4 else c[int(bar * 2)]
def orch(es, bars, lite=False, chords=None, tune=True):
    wh = P('whistle', 78, 0 if not lite else -4, .1, plate=.28, echo=.1, lo=450, hi=11000); gl = P('glock', 9, -9, .4, plate=.35, lo=600); pi = P('piano', 3, -5, -.2, plate=.12, lo=180, hi=8500); uk = P('ukulele', 24, -5, -.45, bank=8, plate=.18, lo=220); tu = P('tuba', 58, -3, 0, plate=.06, room=.22, lo=42, hi=2600, drive=.2); ub = P('upright', 32, -5, 0, plate=.03, lo=45, hi=4000, drive=.25)
    d = D('drums', 40 if lite else 0, -2.5 if not lite else -8, lo=42); c = D('hats', 40, -10, .3, lo=1500); cl = D('claps', 0, -9, -.15, lo=500); wb = D('blocks', 0, -10, .35, lo=300); ac = P('accordion', 21, -11, .25, bank=8, plate=.25, lo=220, hi=7000)
    if tune:
        for (n, t, m, dd, v, x) in E(es, 'lead'): wh.hit(t, m + 12 if m < 74 else m, max(.2, dd * .95), 92, 's' if dd >= .75 else ''); gl.hit(t, m + 12, .3, 84); pi.hit(t, [m, m - 12], max(.2, dd * .8), 82)
    for (n, t, m, dd, v, x) in E(es, 'bass'): tu.hit(t, m if m >= 36 else m + 12, max(.25, dd * .9), 92, "'" if dd < .4 else ''); ub.hit(t, m if m >= 36 else m + 12, .4, 86)
    for (n, t, m, dd, v, x) in es:
        if n == 'kick': d.hit(t, 36, .2, 92)
        elif n == 'snare': d.hit(t, 38, .2, 92 if t % 1 == 0 else 74); not lite and t % 2 == 1 and cl.hit(t, 39, .2, 88)
        elif n == 'hat': c.hit(t, 42, .1, 80 if t % 1 == .5 else 62)
    for b in range(bars * 2):
        nm = chords[b]; w = voic(nm, 60, 77, 4); t = b * 2
        for o, dn in ((.5, 1), (1.5, 1), (1.75, 0)) if not lite else ((.5, 1), (1.5, 1)): [uk.hit(t + o + (i if dn else 3 - i) * .012, n, .3, 74 if dn else 58, "'") for i, n in enumerate(w)]
        ac.hit(t, w[:3], 1.9, 60, '~'); not lite and wb.hit(t + 1.5, 76, .1, 70)
    return [wh, gl, pi, uk, tu, ub, d, c, cl, wb, ac]
E = lambda es, *n: [e for e in es if e[0] in n]
def section(i, n=1): return ev('sunny', None, i * 4, (i + n) * 4)
def chords_of(parts): return [H(p, b / 2) if len(C_[p]) == 8 else C_[p][b // 2] for p in parts for b in range(8)]
@cue('loop', -16)
def theme(): return orch(ev('sunny'), 24, chords=chords_of((0, 0, 2, 2, 4, 5))), 96
@cue('loop', -20.5)
def write():
    """Everybody writes: ukulele, brushes and a very soft tune that comes and goes."""
    es = [e for e in ev('sunny', None, 0, 4) + ev('sunny', None, 16, 20, at=16) if e[0] != 'lead'] ; ps = orch(es, 8, True, chords_of((0, 4))); v = P('vibes', 11, -5, .2, plate=.35, lo=250); [v.hit(t, m, max(.4, d), 66) for (n, t, m, d, vv, x) in ev('sunny', 'lead', 16, 20, at=16)]; [v.hit(t, m, max(.3, d), 62) for (n, t, m, d, vv, x) in ev('sunny', 'lead', 0, 1, at=0)]; return ps + [v], 32
@cue('loop', -20)
def vote():
    """Which one is the lie? The same tune in A minor on tiptoe: pizzicato, bassoon and a wood-block clock."""
    pz = P('pizz', 45, -2, .25, plate=.25, room=.2, lo=180); fg = P('bassoon', 70, -2, -.25, plate=.18, lo=80, hi=5000); cb = P('basspizz', 32, -2, 0, plate=.04, lo=45, hi=3500); wb = D('clock', 0, -9, .1, lo=300, room=.3); br = D('brush', 40, -10, .2, lo=200); ce = P('celesta', 8, -8, .45, plate=.4, echo=.12, lo=400)
    P_ = ['Am', 'Am', 'Dm', 'E7', 'Am', 'F', 'Dm', 'E7']
    for b in range(16):
        nm = P_[b % 8]; t = b * 4; r = low(nm, 33); [cb.hit(t + o, r + q, .5, 88) for o, q in ((0, 0), (1.5, 7), (2, 0), (3, 7 if r < 40 else -5))]; w = voic(nm, 60, 76, 3); [pz.hit(t + o, w, .2, 72, "'") for o in (.5, 1.5, 2.5, 3.5)]; [wb.hit(t + o, 76 if o == 0 else 77, .1, 84 if o == 0 else 66) for o in (0, 2)]; br.pat(t, 1, 'x.xxx.xx x.xxx.xx', 42, 58)
    a = "A3/.5 C4/.5' E4/.5' C4/.5' F4/.5 E4/.5 D4/1 | r/4 | D4/.5 F4/.5' A4/.5' F4/.5' G#4/1 B3/1 | E4/1.5 r/2.5"; fg.seq(0, a, 86); fg.seq(32, a, 86); ce.seq(20, "r/.5 E6/.5 C6/.5 B5/.5 A5/1 r/1", 76); ce.seq(28, "r/2 G#5/.5 B5/.5 E6/1", 76); ce.seq(52, "r/.5 E6/.5 C6/.5 B5/.5 A5/1 r/1", 76); ce.seq(60, "r/2 G#5/.5 B5/.5 E6/1", 76); return [pz, fg, cb, wb, br, ce], 64
CL = ['Am', 'B5', 'C', 'D', 'E7']
@cue('shot', -17)
def hurry():
    """The last ten seconds of the vote: five bars that climb from A to E, and the hit on zero."""
    pz = P('pizz', 45, -1, .25, plate=.25, lo=180); xy = P('xylo', 13, -5, -.25, plate=.2, lo=400); st = P('tremolo', 44, -4, 0, bank=20, plate=.4, lo=220, wide=1.3); cb = P('bass', 32, -1, 0, plate=.03, lo=45, hi=4000, drive=.3); tu = P('tuba', 58, -5, 0, room=.2, lo=42, hi=2600); wb = D('clock', 0, -4, .1, lo=300, room=.3); d = D('drums', 0, -3, lo=42); ti = P('timpani', 47, -4, 0, plate=.2, room=.25, lo=45); br = P('brass', 61, -3, -.1, plate=.2, lo=160, drive=.15)
    for i, c in enumerate(('Am', 'Dm', 'F', 'Dm', 'E7')):
        w = [m for m in range(64 + i * 2, 92) if m % 12 in ch(c)][:5]; r = low(c, 33)
        for j in range(8): m = w[(0, 1, 2, 3, 2, 3, 1, 2)[j]]; pz.hit(i * 4 + j * .5, m, .3, 78 + i * 6, "'"); i > 1 and xy.hit(i * 4 + j * .5, m + 12, .2, 72 + i * 5); cb.hit(i * 4 + j * .5, r + (12 if j % 4 == 3 else 0), .4, 84 + i * 5)
        st.hit(i * 4, voic(c, 64 + i * 2, 86, 3), 3.95, 58 + i * 11, '~'); tu.hit(i * 4, r if r > 35 else r + 12, 1.5, 84 + i * 5); d.pat(i * 4, 1, 'x...x... x...x...', 36, 74 + i * 6); d.pat(i * 4, 1, '....x... ....x...', 38, 60 + i * 9)
    [wb.hit(i * 2, 76 if i % 2 == 0 else 77, .1, 106) for i in range(10)]; roll(d, 16, 4, 38, 50, 108); roll(ti, 16, 4, 40, 50, 108); [br.hit(16 + i, under('E7', 76 + (0, 4, 7, 10)[i], 3), .4, 92 + i * 5, "'") for i in range(4)]
    for p, n in ((br, under('C', 84, 4)), (pz, [72, 76, 79]), (tu, [36]), (cb, [36]), (ti, [36]), (xy, [84, 88])): p.hit(20, n, .8, 112, '!')
    d.hit(20, 49, 2, 108); d.hit(20, 36, .3, 112); return [pz, xy, st, cb, tu, wb, d, ti, br], 20
@cue('loop', -19)
def reveal():
    """The answer is on screen: back to sunny, light."""
    return orch(ev('sunny', None, 8, 12), 4, True, chords_of((2,))), 16
@cue('loop', -23)
def talk():
    """The class discusses: only a ukulele and a brushed cymbal, far away."""
    ps = orch([e for e in ev('sunny', 'bass hat', 16, 20) if e[0] != 'lead'], 4, True, chords_of((4,)), tune=False); return [p for p in ps if p.name in ('ukulele', 'upright', 'hats', 'accordion')], 16
@cue('loop', -16)
def podium(): return orch(ev('sunny', None, 8, 16) + [], 8, chords=chords_of((2, 2))), 32
# ---------------------------------------------------------------- effects
def bell(ns, step, v=92, l=0, pr=11, d=.9): p = P('b', pr, l, .05, plate=.35, echo=.08, lo=250); [p.hit(i * step, n, d, v) for i, n in enumerate(ns)]; return p
def wh_(ns, step, l=-4, d=.3): p = P('w', 78, l, -.05, plate=.3, lo=450); [p.hit(i * step, n, d, 92) for i, n in enumerate(ns)]; return p
def band_hit(name, top, d=1.2, v=108): b = P('brass', 61, -1, -.1, plate=.22, lo=160, drive=.15); b.hit(0, under(name, top, 4), d, v, '!'); t = P('timpani', 47, -4, 0, plate=.2, room=.25, lo=45); t.hit(0, low(name, 36), 1, v); g = P('glock', 9, -6, .3, plate=.35, lo=500); g.hit(0, [top, top + 12], 1, v - 10); c = D('cr', 0, -9, 0, plate=.15); c.hit(0, 49, 2.5, v); c.hit(0, 36, .2, v); return [b, t, g, c]
def shift(ps, t):
    for p in ps: p.ev = [(e[0] + t,) + tuple(e[1:]) for e in p.ev]; p.audio = [(a + t, x) for a, x in p.audio]
    return ps
@fx(-15, 2.2, 12)
def charge():
    """Six seconds of atomic sphere: three bars that speed up (one, two, four, eight per beat) and burst on the hit."""
    v = P('vibes', 11, -2, -.2, plate=.35, echo=.12, lo=250); x = P('xylo', 13, -3, .25, plate=.2, lo=400); st = P('tremolo', 44, -4, 0, bank=20, plate=.4, lo=220, wide=1.4); d = D('drums', 0, -4, lo=42); ti = P('timpani', 47, -4, 0, plate=.2, room=.25, lo=45); a = A('air', -6, 0, plate=.35, lo=200); s = A('sub', -5, 0, plate=0, lo=34)
    for b, (c, dv) in enumerate((('F', 2), ('G', 4), ('G7', 8))):
        w = [m for m in range(67 + b * 3, 100) if m % 12 in ch(c)]; n = 4 * dv; [(v if i % 2 else x).hit(b * 4 + i / dv, w[(i % 5) + (i * 4 // n)], .4, 60 + b * 14 + i * 12 // n) for i in range(n)]; st.hit(b * 4, voic(c, 62 + b * 3, 84, 3), 3.95, 60 + b * 18, '~')
    put(a, 0, sweep(6.0, 180, 5200, 1.3, 5, .96)); t = tt(6.0); put(s, 0, np.sin(2 * np.pi * np.cumsum(41 * 2 ** (t / 6)) / SR) * (t / 6) ** .7 * ad(len(t), .01, .02)); roll(ti, 4, 8, 43, 40, 108); roll(d, 8, 4, 38, 40, 108, .125); [d.hit(i, 36, .2, 80 + i * 2) for i in range(12)]
    return [v, x, st, d, ti, a, s] + shift(band_hit('C', 84), 12) + shift([put(A('burst', -4, 0, plate=.4, lo=60), 0, .7 * nz(1.2, .25, 200, 9000, 4) + np.r_[boom(170, 40, .7, .18), np.zeros(int(1.2 * SR))][:int(1.2 * SR)])], 12)
for i in range(5): fx(-20, 1.0, 1, f'piece{i + 1}')(lambda i=i: [bell([72 + [0, 2, 4, 7, 9][i]], .25), bell([84 + [0, 2, 4, 7, 9][i]], .25, 80, -5, 8), put(A('dr', -8, 0, plate=.2, lo=200), 0, drop(60 + [0, 2, 4, 7, 9][i], .12, 12))])
for i, n in enumerate(((76, 79), (79, 84), (81, 84))): fx(-20, 1.0, 1, f'join{i + 1}')(lambda n=n: [wh_(n, .25, 0), bell(n, .25, 80, -4)])
fx(-18, 1.2, 2, 'cards')(lambda: [bell((79, 84, 88), .5, 96, 0, 12, .4), D('sn', 0, -8, 0).hit(0, 37, .1, 90).hit(.5, 37, .1, 94).hit(1, 37, .1, 98)])
fx(-24, .6, 1, 'vote_in')(lambda: [bell((88,), 1, 84, 0, 8)])
fx(-22, .4, 1, 'tick')(lambda: [D('w', 0, 0, 0, lo=300).hit(0, 76, .1, 104)])
fx(-15, 1.8, 2, 'reveal')(lambda: band_hit('C', 84) + shift([wh_((79, 81, 84), .25, -5)], .5))
fx(-17, 1.2, 1, 'win')(lambda: [bell((72, 76, 79, 84), .25, 98), wh_((84, 88, 91, 96), .25, -6)])
fx(-18, 1.2, 2, 'lose')(lambda: [P('t', 58, 0, 0, plate=.12, room=.2, lo=45).hit(0, 48, .4, 96, "'").hit(.5, 47, .4, 92, "'").hit(1, 45, .9, 92, 'v'), P('f', 70, -5, 0, plate=.15).hit(0, 60, .4, 90, "'").hit(.5, 59, .4, 88, "'").hit(1, 57, .9, 88, 'v')])
@fx(-14.5, 2.2, 8)
def fanfare():
    """The podium: the head of the tune, by the whole band."""
    g = []; seq_ = ((0, 76, 'C', .4), (.5, 79, 'C', .4), (1, 84, 'C', .4), (1.5, 79, 'C', .4), (2, 81, 'F', .7), (3, 83, 'G', .4), (3.5, 86, 'G', .4), (4, 88, 'C', 2.6)); by = {}
    for (t, m, c, d) in seq_:
        for p in shift(band_hit(c, m, d, 112 if t == 4 else 98), t): q = by.get(p.name); by[p.name] = p if q is None else (q.ev.extend(p.ev), q)[1]
    by['cr'].ev = [e for e in by['cr'].ev if e[2] != [49] or e[0] in (0, 4)]; w = wh_((), 1, -4); [w.hit(t, m + 12 if m < 84 else m, d, 96) for (t, m, c, d) in seq_]; return list(by.values()) + [w]
fx(-27, .3, 1, 'tap')(lambda: [bell((84,), 1, 80, 0, 13, .1)])
fx(-18, 1.2, 1, 'sent')(lambda: [bell((76, 83, 88), .125, 94), put(A('air', -9, 0, plate=.2, lo=300), 0, sweep(.4, 600, 4000, 1.6))])
fx(-19, 1.6, 2, 'discuss')(lambda: [bell((67, 74, 79), .5, 88, 0, 14, 1.4)])
POCKET += ['cards', 'win', 'lose', 'tap', 'sent']
if __name__ == '__main__': main('two-truths')
