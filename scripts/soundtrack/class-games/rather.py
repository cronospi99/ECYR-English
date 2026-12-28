"""Would You Rather Arena (it had no music): the opening of a superhero comic. Horns say "would you RA-ther" over a surf guitar
and big drums. 120 BPM, E minor: the five seconds of the countdown are ten beats and the freeze is the hit."""
from kit import *; from word_rain import join_; CUES.clear(); FX.clear(); tempo(120)
C = ['Em', 'Em', 'Am', 'D', 'Em', 'G', 'Am', 'B7']; C2 = ['Am', 'D', 'G', 'C', 'Am', 'F#m7b5', 'B7', 'B7']
T1 = "r/2 B4/.5 E5/.5 G5/1 | F#5/.5 E5/1.5' r/2 | r/2 C5/.5 E5/.5 A5/1 | G5/.5 F#5/1.5' r/2 | r/2 B4/.5 E5/.5 B5/1 | A5/.5 G5/1.5' r/.5 D5/.5 G5/1 | C6/1.5 B5/.5 A5/1 E5/1 | F#5/1 G5/.5 A5/.5 B5/2"
T2 = "C6/1.5 B5/.5 A5/2 | F#5/.5 A5/.5 D6/3 | B5/1.5 A5/.5 G5/2 | E5/.5 G5/.5 C6/3 | C6/1.5 B5/.5 A5/2 | E5/.5 A5/.5 C6/3 | B5/.5' B5/.5' A5/.5 G5/.5 F#5/1 A5/1 | D#5/.5' F#5/.5' A5/.5' B5/.5' D#6/2"
def bed(at, cs, lv, tune=None, tv=100):
    hn = P('horns', 60, 0, -.15, plate=.3, room=.28, lo=120, hi=8000); br = P('brass', 61, -3, .2, plate=.24, lo=180, drive=.15); g = P('surf', 27, -4, .4, plate=.35, echo=.12, lo=180, hi=7500, drive=.35); b = P('bass', 34, -2, 0, plate=.02, lo=42, hi=4500, drive=.35); st = P('strings', 48, -8, -.3, plate=.3, lo=200, wide=1.4); d = D('drums', 16, -2 if lv > 1 else -8, lo=42); ti = P('timpani', 47, -6, 0, plate=.22, room=.28, lo=45); pz = P('pizz', 45, -5, .2, plate=.25, lo=180); tm = D('bongos', 0, -9, -.35, lo=150)
    if tune: hn.seq(at, tune, tv); lv > 2 and br.seq(at, tune, tv - 6, 0)
    for i, c in enumerate(cs):
        t = at + i * 4; r = low(c, 28); [b.hit(t + j * .5, r + (12 if j in (3, 7) else 0), .42, 92 if j % 2 == 0 else 78, "'") for j in range(8) if lv > 1 or j in (0, 3, 4, 7)]; v = voic(c, 55, 74, 4)
        if lv > 1: [g.hit(t + q, z, .3, 88, "'") for q, z in zip((0, .75, 1.5, 2, 2.75, 3.5), (r + 24, r + 24, r + 27 if 'm' in c else r + 28, r + 31, r + 28 + ('m' not in c), r + 24))]; st.hit(t, [m + 12 for m in v[:3]], 3.9, 66, '~'); d.pat(t, 1, 'x..x..x. x..x....', 36, 98); d.pat(t, 1, '....x... ....x..o', 38, 98); d.pat(t, 1, 'x.x.x.x. x.x.x.x.', 42 if lv < 3 else 51, 66); i % 4 == 0 and d.hit(t, 49, 2, 92); i % 2 == 0 and ti.hit(t, r + 12, 1, 90)
        else: [pz.hit(t + q, v[1:], .2, 66, "'") for q in (.5, 1.5, 2.5, 3.5)]; tm.pat(t, 1, 'x..x..x. x.x..x..', 60, 62); tm.pat(t, 1, '..x..x.. .x..x...', 61, 56); d.hit(t, 36, .2, 70); d.hit(t + 2, 42, .1, 60); g.hit(t, r + 24, 2, 64)
        lv > 2 and [br.hit(t + q, under(c, 71, 3), .25, 84, "'") for q in (.5, 1.25)]
    return [hn, br, g, b, st, d, ti, pz, tm]
@cue('loop', -16)
def theme(): return join_(bed(0, C, 2, T1), bed(32, C2, 3, T2), bed(64, C, 3, T1)), 96
@cue('loop', -21)
def think():
    """Two options on the screen: bongos, pizzicato and a guitar that waits. Nothing sings while they read."""
    return bed(0, ['Em', 'Em', 'Am', 'Em', 'C', 'Am', 'Em', 'B7'] * 2, 1), 64
@cue('loop', -20)
def talk():
    """Frozen: sides are taken and each one says why. The horns answer from far away."""
    H = T1.split('|'); return bed(0, C, 1, ' | '.join(h if i % 4 < 2 else ' r/4 ' for i, h in enumerate(H)), 62), 32
@cue('shot', -16)
def hurry():
    """Five, four, three, two, one: the drums double, the horns climb, and FREEZE is the hit on zero."""
    hn = P('horns', 60, 0, -.15, plate=.3, room=.28, lo=120); br = P('brass', 61, -1, .2, plate=.24, lo=180, drive=.2); g = P('surf', 27, -3, .4, plate=.3, lo=180, drive=.4); b = P('bass', 34, -1, 0, lo=42, drive=.35); d = D('drums', 16, 0, lo=42); ti = P('timpani', 47, -3, 0, plate=.22, room=.28, lo=45); st = P('tremolo', 44, -3, 0, bank=20, plate=.4, lo=220, wide=1.3); wb = D('clock', 0, -4, .1, lo=300, room=.3)
    for i, (c, m) in enumerate((('Em', 64), ('F', 65), ('F#m7b5', 66), ('G', 67), ('B7', 71))):
        t = i * 2; r = low(c, 28); [b.hit(t + j * .5, r + (12 if j % 2 else 0), .4, 90 + i * 4, "'") for j in range(4)]; [g.hit(t + j * .25, r + (24, 31, 24, 28 if 'm' not in c else 27)[j % 4], .2, 80 + i * 5, "'") for j in range(8)]; hn.hit(t, under(c, m, 3), 1.6, 88 + i * 5); br.hit(t + 1.5, under(c, m + 12, 3), .3, 88 + i * 5, "'"); st.hit(t, voic(c, 64 + i * 2, 88, 3), 1.95, 62 + i * 11, '~'); d.hit(t, 36, .2, 104); d.hit(t + 1, 38, .2, 104); d.hit(t + 1.5, 36, .2, 90); wb.hit(t, 76, .1, 112); wb.hit(t + 1, 77, .1, 84)
    roll(d, 8, 2, 38, 66, 112, .125); roll(ti, 6, 4, 35, 56, 112)
    for p, n in ((hn, under('Em', 71, 4)), (br, under('Em', 83, 4)), (b, 28), (ti, 40), (g, [52, 59, 64])): p.hit(10, n, 1, 114, '!')
    d.hit(10, 36, .2, 118); d.hit(10, 49, 2.5, 114); return [hn, br, g, b, d, ti, st, wb], 10
def hits(c, top, d=1.0, v=110): b = P('brass', 61, 0, .1, plate=.24, lo=170, drive=.2); b.hit(0, under(c, top, 4), d, v, '!'); h = P('horns', 60, -2, -.2, plate=.3, lo=110); h.hit(0, under(c, top - 12, 3), d, v); t = P('timp', 47, -3, 0, plate=.22, lo=45); t.hit(0, low(c, 35), 1, v); q = D('dr', 16, -3, 0); q.hit(0, 36, .2, v); q.hit(0, 49, 2.2, v - 4); return [b, h, t, q]
def shift(ps, t):
    for p in ps: p.ev = [(e[0] + t,) + tuple(e[1:]) for e in p.ev]; p.audio = [(a + t, x) for a, x in p.audio]
    return ps
SPIN = [0, .25, .5, .75, 1, 1.25, 1.5, 1.75, 2, 2.333, 2.667, 3, 3.5]
@fx(-16, 2.0, 4)
def spin():
    """Whose turn: thirteen names in two seconds, slower and slower, and the chosen one on the hit."""
    g = P('surf', 27, 0, .1, plate=.3, lo=180, drive=.3); q = D('snare', 16, -5, 0); ns = [m for m in range(64, 100) if m % 12 in ch('B7')]; [g.hit(t, ns[i % 4 + i // 3], .2, 84 + i * 2, "'") for i, t in enumerate(SPIN)]; [q.hit(t, 38, .1, 60 + i * 4) for i, t in enumerate(SPIN)]; return [g, q] + shift(hits('Em', 83), 4)
fx(-15, 1.8, 2, 'freeze')(lambda: hits('Em', 83, .9, 114) + [put(A('air', -6, 0, plate=.4, lo=300), 0, nz(1.2, .3, 1800, 13000, 4))])
fx(-24, .5, 1, 'tick')(lambda: [D('w', 0, 0, 0, lo=300).hit(0, 76, .1, 104)])
fx(-20, 1.0, 1, 'whoosh')(lambda: [put(A('air', 0, 0, plate=.25, lo=200), 0, sweep(.45, 350, 4200, 1.5)), P('v', 27, -5, .1, plate=.3, lo=180).hit(0, 64, .2, 80).hit(.25, 71, .2, 86).hit(.5, 76, .4, 92)])
fx(-22, .6, 1, 'thwip')(lambda: [put(A('air', 0, .1, plate=.15, lo=400), 0, sweep(.2, 2800, 900, 1.8)), P('v', 27, -7, 0, plate=.25, lo=180).hit(0, 76, .15, 84, "'")])
fx(-21, .7, 1, 'pop')(lambda: [put(A('p', 0, 0, plate=.2, lo=250), 0, drop(76, .12, 12)), P('v', 27, -5, 0, plate=.25, lo=180).hit(0, 83, .2, 84, "'")])
if __name__ == '__main__': main('would-you-rather')
