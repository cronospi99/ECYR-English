"""Too Good To Be True: its "groove" loop (A minor funk) with clavinet, slap bass and saxes, as in a detective series.
120 BPM (it was 112): the fifteen seconds of a turn are thirty beats, and the last five end on the hit."""
from kit import *; tempo(120)
G = ['Am7', 'G', 'Fmaj7', 'E7']      # the bass of the loop walks A G F E, one bar each
def orch(es, bars, lite=False, tune=True, layer=2):
    sx = P('saxes', 66, 0, .1, plate=.2, room=.22, lo=140, hi=8500, drive=.15); al = P('alto', 65, -5, .25, plate=.2, lo=250); cv = P('clavinet', 7, -4 if not lite else -7, -.4, plate=.1, lo=200, hi=9000, drive=.2); gt = P('funk', 28, -7 if not lite else -9, .45, bank=8, plate=.12, lo=250, hi=9000); sl = P('slap', 36, -1.5 if not lite else -4, 0, plate=.02, room=.05, lo=42, hi=6000, drive=.3); og = P('organ', 17, -10, .2, plate=.18, lo=200, hi=7000, drive=.35); tb = P('trombones', 57, -6, -.2, plate=.18, room=.25, lo=90, hi=7000)
    d = D('drums', 8, -1.5 if not lite else -7, lo=40, drive=.1); c = D('hats', 8, -10, .3, lo=2000); co = D('congas', 0, -9, -.35, lo=110); vs = P('vibraslap', 11, -12, .5, plate=.4, echo=.2, lo=300)
    for rep in range(bars // 4):
        o = rep * 16
        for (n, t, m, dd, v, x) in es:
            t += o
            if n == 'lead' and tune: sx.hit(t, m - 12, max(.2, dd * .9), 94, "'" if dd < .3 else ''); al.hit(t, m, max(.2, dd * .9), 86, "'" if dd < .3 else '')
            elif n == 'bass': sl.hit(t, m if m >= 28 else m + 12, max(.2, dd * .85), 98 if t % 1 == 0 else 86, "'" if m > 45 else '')
            elif n == 'kick': d.hit(t, 36, .2, 100)
            elif n == 'snare': d.hit(t, 38, .2, 100 if t % 2 == 1 else 58)
            elif n == 'hat': c.hit(t, 42, .1, 84 if t % .5 == 0 else 62)
        for b in range(4):
            nm = G[b]; w = voic(nm, 58, 74, 4); t = o + b * 4; [cv.hit(t + q, w[i % len(w)] if len(w) and False else w[:3], .18, v_, "'") for i, (q, v_) in enumerate(((0, 90), (.75, 70), (1.5, 86), (2.25, 68), (2.75, 80), (3.5, 86)))]; [gt.hit(t + q, [m + 12 for m in w[1:]], .12, 78 if q % 1 else 64, "'") for q in (.5, .75, 1.5, 2.5, 2.75, 3.5)]; og.hit(t, w, 3.9, 62, '~')
            co.pat(t, 1, 'x..xx.x. x..xx.xx', 63, 70); co.pat(t, 1, '..x..... ..x.....', 64, 80)
        not lite and tune and rep % 2 == 1 and [tb.hit(o + 14 + i * .5, under('E7', 64 + i, 3), .3, 96, "'") for i in range(4)]
    return [sx, al, cv, gt, sl, og, tb, d, c, co, vs]
@cue('loop', -16)
def theme():
    """The setup: verse, verse with trombones, a break for congas and vibraphone, and back."""
    es = ev('groove'); ps = orch(es, 16); vb = P('vibes', 11, -4, .3, plate=.35, echo=.18, lo=250)
    for p in ps:
        if p.name in ('saxes', 'alto', 'trombones'): p.ev = [e for e in p.ev if not 32 <= e[0] < 48]
        if p.name == 'drums': p.ev = [e for e in p.ev if not 32 <= e[0] < 46 or e[2] == [36]]
    vb.seq(32, "E6/.5 D6/.25 C6/.75 A5/2.5 | r/1 D6/.5 B5/.5 G5/2 | A5/.5 C6/.5 E6/1 C6/2 | r/1 G#5/.5 B5/.5 D6/.5 E6/1.5", 84); return ps + [vb], 64
@cue('loop', -19.5)
def play_():
    """A team looks for the impostor: the groove on tiptoe. Bass, clavinet and a vibraphone that whispers."""
    es = [e for e in ev('groove') if e[0] != 'lead' and not (e[0] == 'kick' and e[1] % 1)]; ps = [p for p in orch(es, 8, True, False) if p.name not in ('organ', 'trombones')]; vb = P('vibes', 11, -5, .3, plate=.4, echo=.2, lo=250); vb.seq(0, "r/2 E5/.25 D5/.25 C5/.5 A4/1 | r/4 | r/2 E5/.25 D5/.25 C5/.5 E5/1 | r/4 | r/2 E5/.25 D5/.25 C5/.5 A4/1 | r/4 | r/2 C5/.5 E5/.5 A5/1 | r/2 G#5/1 r/1", 70); return ps + [vb], 32
CUES['play'] = CUES.pop('play_')
@cue('shot', -16.5)
def hurry():
    """The last five seconds: ten beats that climb by semitones and stop dead on the hit."""
    sl = P('slap', 36, 0, 0, plate=.02, lo=42, hi=6000, drive=.3); cv = P('clavinet', 7, -3, -.35, plate=.1, lo=200, drive=.2); sx = P('saxes', 66, 0, .1, plate=.2, room=.22, lo=140, drive=.2); br = P('brass', 61, -2, .25, plate=.2, lo=180, drive=.2); d = D('drums', 8, 0, lo=40); c = D('hats', 8, -8, .3, lo=2000); wb = D('clock', 0, -4, 0, lo=300, room=.3); st = P('tremolo', 44, -6, 0, bank=20, plate=.4, lo=220)
    for i in range(10): r = 40 + i // 2 * 1; [sl.hit(i + o, r + (12 if o == .75 else 0), .2, 90 + i, "'") for o in (0, .5, .75)]; d.hit(i, 36, .2, 98); i % 2 == 1 and d.hit(i, 38, .2, 98); [c.hit(i + o, 42, .1, 84 if o in (0, .5) else 60) for o in (0, .25, .5, .75)]; cv.hit(i + .5, [r + 12 + q for q in (12, 16, 19)], .2, 80 + i * 2, "'"); i % 2 == 0 and wb.hit(i, 76, .1, 110)
    for i, (t, m) in enumerate(((0, 64), (2, 65), (4, 66), (6, 67), (7, 68), (8, 68), (8.5, 69), (9, 70), (9.5, 71))): sx.hit(t, [m, m + 4, m + 7][:2 if i < 4 else 3], .3, 88 + i * 3, "'"); i > 3 and br.hit(t, [m + 12], .3, 90 + i * 3, "'")
    st.hit(0, [64, 68, 71], 5, 60, '~'); st.hit(5, [68, 71, 76], 4.9, 88, '~'); roll(d, 8, 2, 38, 64, 112, .125); end_(10, (sx, br, sl), d); return [sl, cv, sx, br, d, c, wb, st], 10
def end_(t, ps, d): sx, br, sl = ps; sx.hit(t, under('Am7', 72, 4), 1, 112, '!'); br.hit(t, under('Am7', 81, 4), 1, 112, '!'); sl.hit(t, 33, 1.2, 112); d.hit(t, 36, .2, 112); d.hit(t, 49, 2, 104)
@cue('loop', -16)
def podium(): return orch(ev('groove'), 8), 32
# ---------------------------------------------------------------- effects
def sax(seq_, l=0): p = P('saxes', 66, l, .1, plate=.2, room=.22, lo=140, drive=.15); [p.hit(t, n, d, v, f) for t, n, d, v, f in seq_]; return p
def vib(ns, step, l=0, d=.9, v=94): p = P('vibes', 11, l, .1, plate=.35, echo=.1, lo=250); [p.hit(i * step, n, d, v) for i, n in enumerate(ns)]; return p
@fx(-16, 1.6, 2)
def caught():
    """An impostor: a siren that rises two notes, and the band says 'gotcha'."""
    s = A('siren', -8, -.2, plate=.25, echo=.1, lo=300); t = tt(sec(1)); put(s, 0, np.sin(2 * np.pi * np.cumsum(660 + 220 * (.5 - .5 * np.cos(2 * np.pi * t / sec(.5)))) / SR) * ad(len(t), .01, .05)); b = P('brass', 61, -1, .1, plate=.2, lo=180, drive=.2); b.hit(0, under('E7', 76, 4), .25, 100, "'"); b.hit(.5, under('Am7', 81, 4), .9, 112, '!v'); d = D('d', 8, -3, lo=40); [d.hit(o, n, .2, 104) for o, n in ((0, 38), (.5, 36), (.5, 49))]; return [s, b, d, vib((81, 84, 88), .25, -5)]
@fx(-17, 1.4, 2)
def real():
    """A real word: the saxes shrug."""; return [sax([(0, [64, 60], .4, 96, "'"), (.5, [63, 59], .4, 94, "'"), (1, [62, 57], .9, 92, 'v')]), P('t', 57, -6, -.2, plate=.18, lo=80).hit(0, 52, .4, 90, "'").hit(.5, 51, .4, 90, "'").hit(1, 45, .9, 92, 'v')]
@fx(-15, 1.8, 2)
def blast():
    """Let's play: the drum fill lights the fuse and the bomb goes off on the beat (one second)."""
    d = D('d', 8, -2, lo=40); [d.hit(i * .25, n, .2, 70 + i * 6) for i, n in enumerate((38, 38, 48, 38, 47, 45, 43, 41))]; f = A('fuse', -8, .2, plate=.15, lo=1500); put(f, 0, nz(1.0, 9, 2500, 11000, 3) * np.linspace(.3, 1, SR)); b = A('bomb', 0, 0, plate=.35, room=.3, lo=32); put(b, 2, mixa(boom(190, 36, .9, .2), .5 * nz(1.4, .22, 120, 7000, 5))); br = P('brass', 61, -3, 0, plate=.2, lo=180, drive=.2); br.hit(2, under('Am7', 81, 4), .8, 112, '!'); d.hit(2, 36, .2, 116); d.hit(2, 49, 2, 112); return [d, f, b, br]
fx(-18, 1.0, 2, 'swap')(lambda: [vib((69, 72, 74, 76, 79, 81), .125, 0, .3), D('d', 0, -9, 0).hit(0, 37, .1, 80), put(A('air', -8, 0, plate=.2, lo=300), 0, sweep(.4, 500, 3600, 1.6))])
fx(-24, .4, 1, 'tick')(lambda: [D('w', 0, 0, 0, lo=300).hit(0, 76, .1, 104)])
fx(-26, .3, 1, 'tap')(lambda: [P('c', 7, 0, 0, lo=200).hit(0, 69, .1, 90, "'")])
fx(-19, .9, 1, 'turn')(lambda: [P('c', 7, -2, -.1, plate=.12, lo=200).hit(0, 69, .2, 92, "'").hit(.25, 72, .2, 94, "'").hit(.5, 76, .3, 98), vib((81,), 1, -5)])
fx(-16, 1.2, 2, 'timeup')(lambda: [sax([(0, under('Am7', 72, 4), .5, 108, "'!")]), P('t', 57, -4, -.2, plate=.18, lo=80).hit(0, 45, .5, 104, "'").hit(1, 40, .8, 96, 'v'), D('d', 8, -3, lo=40).hit(0, 36, .2, 110).hit(0, 38, .2, 104)])
@fx(-14.5, 2.0, 8)
def fanfare():
    """The podium: the first bar of the groove by the whole band, and the last word."""
    b = P('brass', 61, 0, .1, plate=.22, lo=180, drive=.2); d = D('d', 8, -2, lo=40); s = P('slap', 36, -3, 0, lo=42, drive=.3); sx = P('saxes', 66, -2, -.15, plate=.2, room=.22, lo=140, drive=.15)
    for (t, m, c, l) in ((0, 69, 'Am7', .3), (.5, 72, 'Am7', .3), (1, 76, 'Am7', .3), (1.5, 74, 'G', .2), (1.75, 72, 'Am7', .3), (2.5, 69, 'Am7', .3), (3.5, 67, 'G', .3), (4, 69, 'Am7', .3), (4.5, 76, 'E7', .3), (5, 81, 'Am7', 2)): b.hit(t, under(c, m + (12 if m < 80 and t < 5 else 0), 4), l, 100 if t < 5 else 114, "'" if l < 1 else '!'); sx.hit(t, under(c, m, 3) if m < 80 else under(c, 69, 3), l, 98); s.hit(t, low(c, 33), l, 100); d.hit(t, 38 if t % 1 else 36, .2, 100)
    d.hit(5, 49, 2.5, 114); d.hit(0, 49, 2, 100); roll(d, 4.5, .5, 38, 80, 110, .125); return [b, d, s, sx]
if __name__ == '__main__': main('too-good')
