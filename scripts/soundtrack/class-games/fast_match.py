"""Fast Match (it had no music): electro-pop on a clock. 120 BPM, A minor to C. play1 to play4 are the same 32 beats with more
layers, one for each multiplier; the last ten seconds are twenty beats that end on the hit."""
from kit import *; from word_rain import join_; CUES.clear(); FX.clear(); tempo(120)
C = ['Am', 'F', 'C', 'G'] * 2
T = "A4/.5' C5/.5' E5/.5' A5/.75 G5/.25 E5/.5' G5/1 | r/.5 F5/.5' E5/.5' C5/.75 D5/.25 C5/.5' A4/1 | G4/.5' C5/.5' E5/.5' G5/.75 A5/.25 G5/.5' E5/1 | r/.5 D5/.5' E5/.5' D5/.75 B4/.25 D5/.5' G5/1 | A4/.5' C5/.5' E5/.5' A5/.75 C6/.25 B5/.5' A5/1 | r/.5 A5/.5' G5/.5' F5/.75 E5/.25 F5/.5' C5/1 | E5/.5' G5/.5' C6/.5' B5/.75 A5/.25 G5/.5' E5/1 | D5/.5' E5/.5' G5/.5' B5/.75 A5/.25 G5/.5' B5/1"
def notes(s):
    out, t = [], 0
    for x in s.replace('|', ' ').split():
        n, l = x.split('/'); st = l.endswith("'"); l = float(l.strip("'"))
        if n != 'r': m = re.fullmatch(r'([A-G][#b]?)(\d)', n); out.append((t, PC[m[1]] + 12 * (int(m[2]) + 1), l * (.6 if st else .92)))
        t += l
    return out
def bed(at, lv, tune=True, tr=0):
    b = A('bass', -4, 0, plate=0, room=0, lo=38, hi=5000); s = A('sub', -6, 0, plate=0, room=0, lo=34); k = A('kick', -1, 0, plate=0, room=.02, lo=32); sn = A('snare', -5, .05, plate=.14, lo=150); h = A('hat', -13, .3, plate=.03, lo=4000); pl = A('pluck', -9, -.35, plate=.25, echo=.18, lo=250); pd = A('pad', -13, 0, plate=.35, lo=250, hi=7000, wide=1.4); ld = A('lead', -5, .05, plate=.22, echo=.14, lo=250); ch_ = P('chime', 98, -14, .4, plate=.4, lo=500); cr = A('crash', -14, 0, plate=.3, lo=1500)
    for i, c in enumerate(C):
        t = at + i * 4; r = low(c, 33); v = voic(c, 60, 77, 4); [put(b, t + j * .5, wob(r + (12 if j % 2 else 0) + 12 * (lv < 2 and 0), sec(.42), 0, 160, 1500 + 500 * lv)) for j in range(8) if lv > 1 or j in (0, 3, 6)]; put(s, t, subn(r + 12 if r < 34 else r, sec(3.4)), .6)
        ar = (0, 1, 2, 3, 1, 2, 3, 2) * 2; [put(pl, t + j * .25, pulse(v[ar[j] % len(v)] + (12 if lv > 2 and j % 4 == 3 else 0), sec(.2), .25, 0, .09), .75 if j % 2 == 0 else .5) for j in range(16) if lv > 2 or j % 2 == 0]
        [k_ for k_ in [put(k, t + q, ekick(1)) for q in ((0, 2) if lv < 2 else (0, 1, 2, 3))]]; lv > 1 and [put(sn, t + q, mixa(esnare(.8), eclap(.7))) for q in (1, 3)]; [put(h, t + q, ehat(.8 if q % 1 else .5, lv > 2 and q % 1 == .5)) for q in ([.5, 1.5, 2.5, 3.5] if lv < 3 else [j * .25 for j in range(16) if j % 4])]
        if lv > 2: [put(pd, t + .02, sawl(m, sec(3.8), 2200, 1600, .8, .06), .4) for m in v[:3]]
        if lv > 3: ch_.hit(t + 1.5, [m + 12 for m in v[1:3]], .4, 72); ch_.hit(t + 3, [m + 12 for m in v[1:3]], .4, 74)
    if tune:
        for t, m, l in notes(T): put(ld, at + t, sawl(m + tr, sec(l), 4200 if lv > 2 else 2600, 1700, 1.4, .1, 'sqr' if lv < 3 else 'saw'), 1 if lv > 1 else .6); lv > 3 and put(ld, at + t, pulse(m + 12, sec(l), .5, .1), .35)
    if lv > 2: put(cr, at, crash(1.8), .8); [put(sn, at + 31 + j * .125, esnare(.35 + .07 * j)) for j in range(8)]
    return [b, s, k, sn, h, pl, pd, ld, ch_, cr]
@cue('loop', -16)
def theme():
    g = bed(32, 1, False); return join_(bed(0, 3), g, bed(64, 4)), 96
for n_, tg in ((1, -19.5), (2, -18.5), (3, -17.5), (4, -16.5)):
    def mk(n_=n_): return lambda: (bed(0, n_), 32)
    CUES[f'play{n_}'] = (mk(), 'loop', tg, 0)
@cue('shot', -16)
def hurry():
    """Ten seconds: the bass climbs a semitone every bar and the snare fills up until the hit on zero."""
    b, s, k, sn, h, pl, pd, ld, ch_, cr = bed(200, 1); ps = [b, k, sn, h, pl, pd, ld, cr]; up = A('rise', -9, 0, plate=.3, lo=300)
    for p in ps: p.audio = []; p.ev = []
    for i, c in enumerate(('Am', 'Bb', 'C', 'D', 'E7')):
        t = i * 4; r = low(c, 33); v = voic(c, 64 + i, 84, 3); [put(b, t + j * .5, wob(r + (12 if j % 2 else 0), sec(.42), 0, 180, 1800 + 500 * i)) for j in range(8)]; [put(k, t + q, ekick(1)) for q in range(4)]; [put(sn, t + q, mixa(esnare(.8), eclap(.7))) for q in (1, 3)]; [put(h, t + j * .25, ehat(.8 if j % 2 else .5)) for j in range(16)]
        [put(pl, t + j * .25, pulse(v[j % 3] + (12 if j % 8 > 4 else 0), sec(.2), .25, 0, .09), .6 + .1 * i) for j in range(16)]; [put(pd, t, sawl(m, sec(3.9), 1400 + 700 * i, 1200 + 600 * i, .9, .06), .45) for m in v]
    for q, m in ((0, 69), (4, 70), (8, 72), (12, 74), (14, 76), (16, 76), (17, 77), (18, 80), (19, 83)): put(ld, q, sawl(m, sec(.8), 4600, 2000, 1.5, .1), .9)
    [put(sn, 16 + j * .25, esnare(.3 + .04 * j)) for j in range(8)]; [put(sn, 18 + j * .125, esnare(.5 + .03 * j)) for j in range(16)]; put(up, 12, rise(sec(8), 300, 9000)); put(cr, 20, crash(2.2)); put(k, 20, ekick(1.2, d=.5)); put(b, 20, wob(33, sec(1.5), 0, 150, 3000)); [put(ld, 20, sawl(m, sec(1), 4800, 1500, 1.4, .1), .55) for m in (69, 72, 76, 81)]; return ps + [up], 20
def big(c, top, d, v):
    g = (v / 110) ** 1.5; x = A('x', -4, 0, plate=.25, echo=.12, lo=200); [put(x, 0, sawl(m, sec(max(.4, d)), 4800, 1800, 1.4, .1), .55 * g) for m in under(c, top, 4)]; b = A('b', -5, 0, plate=0, lo=38); put(b, 0, wob(low(c, 33), sec(max(.4, d)), 0, 150, 2600), g); k = A('k', -3, 0, room=.02, lo=32); put(k, 0, ekick(1), g); y = A('y', -12, 0, plate=.3, lo=1500); d > 1 and put(y, 0, crash(2), g); return [x, b, k, y]
class V(Part):
    """The lead synthesizer as a player, so that the effects can be written like the ones of the other games."""
    def hit(p, t, m, d=.4, v=90, f=''): return put(p, t, mixa(sawl(m, sec(min(d, .5)), 4200, 1700, 1.4, .1, 'sqr'), .4 * beep(m + 12, .06)), v / 96)
def voice(): return V('v', 0, 0, 0, 0, plate=.25, echo=.14, lo=250, hi=13000)
arcade_fx(voice, 69, MPENT, 'Am', 'E7', big)
if __name__ == '__main__': main('fast-match')
