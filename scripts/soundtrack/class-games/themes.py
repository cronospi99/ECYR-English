"""The eight soundtracks of Bingo, Clue Hunt and Border Hop. Each keeps the tune, chords, tempo and groove it had (notes.json)
and gets real players; then the same set of moments for all: theme, calm (to explain and think), party (after a winner),
the draw of a card or a name, the winner's fanfare and the effects.   python3 themes.py check-up [cue…]"""
from kit import *
T = {}
def theme_(id, bpm, **k):
    def d(f): T[id] = dict(id=id, bpm=bpm, orch=f, **k); return f
    return d
def lvl(ps, db): [setattr(p, 'lvl', p.lvl + db) for p in ps]; return ps
E = lambda es, *n: [e for e in es if e[0] in n]
def drums(es, d, snr=38, clap=39, ks=1.0, lite=False, kn=('kick', 'lub', 'dagga')):
    play(d, E(es, *kn), (52, 100)) if kn else 0
    for (n, t, m, dd, v, x) in E(es, 'clap'): d.hit(t, clap, .2, int((56 if lite else 84) + 18 * v)); (not lite and snr) and d.hit(t, snr, .2, int(74 + 20 * v))
def hats(es, c, vel=(46, 92)): play(c, E(es, 'hat'), vel)

# ================================================================ Bingo: health, food, travel, jobs, animals
@theme_('check-up', 116, src='checkup', key=65, steps=MAJ, I='F69', V='C9', IV='Bbmaj9', mel=lambda e: e[0] == 'marimba', end=12, chorus=(24, 32), hook=[(84, .5, 'Bbmaj9'), (86, .5, 'Bbmaj9'), (89, 1, 'F69'), (88, .5, 'C9'), (86, .5, 'C9'), (84, 1, 'F69'), (89, 3, 'F69')])
def checkup(es, lite=False):
    mar = P('marimba', 12, 1 if not lite else -3, -.12, plate=.22, lo=150); wh = P('whistle', 78, -8, .3, plate=.35, echo=.12, lo=400); ep = P('ep', 4, -7, .28, plate=.15, lo=140, hi=8000, trem=.15); bs = P('bass', 33, -2, 0, plate=.02, room=.08, lo=42, hi=4200, drive=.3); pb = P('pop', 37, -9, 0, plate=.04, lo=60, hi=6000)
    d = D('drums', 8, -2 if not lite else -8, lo=38); c = D('hats', 8, -11 if not lite else -14, .3, lo=2000); sh = D('shaker', 0, -13, -.4, lo=2500); be = A('monitor', -10, .45, plate=.3, echo=.2, lo=400); st = P('strings', 49, -13, 0, bank=20, plate=.4, wide=1.4, lo=260); ce = P('celesta', 8, -11, -.45, plate=.35, lo=400)
    play(mar, E(es, 'marimba'), (58, 104)); play(ep, E(es, 'epiano'), (50, 82), long=.95); play(bs, E(es, 'sub'), (78, 100), long=.9); drums(es, d, lite=lite); hats(es, c)
    play(pb, E(es, 'pluck'), (72, 90), long=.6); [put(be, t, beep(m), v) for (n, t, m, dd, v, x) in E(es, 'beep')]
    for (n, t, m, dd, v, x) in E(es, 'tone'): wh.hit(t, int(round(m)), .45, 84); ce.hit(t, int(round(m)), .4, 80)
    if not lite:
        for (n, t, m, dd, v, x) in E(es, 'hat'):
            if t % .5 == 0: sh.hit(t + .25, 82, .1, 60)
        bars = {}
        for (n, t, m, dd, v, x) in E(es, 'epiano'):
            if t % 4 < .1: bars.setdefault(int(t // 4), []).append(int(m) + 12)
        [st.hit(b * 4, sorted(set(ns))[:4], 3.9, 62, '~') for b, ns in bars.items() if b % 32 >= 12]
    return [mar, wh, ep, bs, pb, d, c, sh, be, st, ce]
def tutti_checkup(name, top, v, d): br = P('brass', 61, -3, -.1, plate=.2, lo=160, drive=.15); br.hit(0, under(name, top - 12), d, v); m = P('marimba', 12, -1, .1, plate=.25, lo=150); m.hit(0, [top - 12, top], .5, v); g = P('glock', 9, -8, .3, plate=.35, lo=500); g.hit(0, [top], 1, v - 8); return [br, m, g]

# ================================================================ Bingo: the royal family
@theme_('garden-party', 132, src='gardenparty', key=67, steps=MAJ, I='G6', V='D9', IV='Cmaj7', mel=lambda e: e[0] == 'pluck' and e[4] > .5 or e[0] == 'brass', end=16, chorus=(24, 32), hook=[(84, 1, 'Cmaj7'), (83, .5, 'G'), (81, .5, 'D9'), (79, 1, 'G'), (81, .5, 'D9'), (83, .5, 'G'), (86, 1, 'D9'), (91, 3, 'G6')])
def garden(es, lite=False):
    hp = P('harpsichord', 6, -1 if not lite else -4, -.25, bank=8, plate=.2, lo=160); ch_ = P('chops', 6, -9, .35, plate=.15, lo=220); be = P('bells', 14, -9, .2, plate=.4, lo=200); gl = P('glock', 9, -12, .45, plate=.4, lo=500); bs = P('upright', 32, -2.5, 0, plate=.03, lo=45, hi=4500, drive=.25); tu = P('tuba', 58, -8, -.1, plate=.1, room=.25, lo=42, hi=2500)
    tp = P('trumpets', 56, 0, .15, plate=.22, room=.28, lo=200, drive=.12); hn = P('horns', 60, -5, -.3, plate=.25, room=.25, lo=120, hi=7000); pc = P('piccolo', 72, -9, .4, plate=.3, lo=500); d = D('drums', 32, -2 if not lite else -8, lo=42); c = D('hats', 32, -13, .3, lo=2000); ta = D('tamb', 0, -11, -.35, lo=2500); ti = P('timpani', 47, -5, 0, plate=.2, room=.25, lo=45)
    ps = E(es, 'pluck'); play(hp, ps, (62, 100), when=lambda m, d, v, x: v > .5); play(ch_, ps, (60, 96), when=lambda m, d, v, x: v <= .5, long=.35)
    play(be, E(es, 'bell'), (66, 92)); play(gl, E(es, 'bell'), (60, 80), tr=12); play(bs, E(es, 'bass'), (80, 96), long=.95)
    for (n, t, m, dd, v, x) in E(es, 'bass'):
        if t % 2 == 0: tu.hit(t, m + (12 if m < 36 else 0), .7, 84)
    for (n, t, m, dd, v, x) in E(es, 'brass'): tp.hit(t, m + 12, max(.2, dd), int(80 + 16 * v), '' if dd > .6 else "'"); hn.hit(t, m, max(.2, dd), 78); v > .95 and pc.hit(t, m + 24, dd, 80)
    drums(es, d, lite=lite); play(ta, E(es, 'tamb'), (54, 90)); play(ti, E(es, 'timpani'), (76, 104), tr=0, when=lambda m, d, v, x: m >= 38)
    for (n, t, m, dd, v, x) in E(es, 'noise'): v > .3 and x == 'bandpass' and not lite and d.hit(t, 38, .15, int(48 + 40 * v))
    return [hp, ch_, be, gl, bs, tu, tp, hn, pc, d, c, ta, ti]
def tutti_garden(name, top, v, d): tp = P('trumpets', 56, 0, .15, plate=.22, room=.28, lo=200, drive=.12); tp.hit(0, under(name, top - 7 if top > 84 else top, 3), d, v); hn = P('horns', 60, -4, -.3, plate=.25, room=.25, lo=120, hi=7000); hn.hit(0, under(name, top - 12, 4), d, v - 6); h = P('harpsichord', 6, -5, -.2, bank=8, plate=.2, lo=160); h.hit(0, voic(name, 60, 84, 6), d, v); b = P('bells', 14, -8, .2, plate=.4, lo=200); b.hit(0, [top - 12], 1.5, v - 6); return [tp, hn, h, b]

# ================================================================ Bingo: Diwali
@theme_('bhangra', 100, src='bhangra', key=62, steps=[0, 2, 4, 5, 7, 9, 10], I='D', V='A7', IV='G', mel=lambda e: e[0] == 'reed', end=12, chorus=(24, 32), hook=[(83, .5, 'G'), (81, .5, 'D'), (83, 1, 'G'), (86, 1, 'D'), (84, .5, 'C'), (83, .5, 'G'), (86, 3, 'D')])
def bhangra(es, lite=False):
    sn = P('shenai', 111, 0 if not lite else -4, .05, plate=.3, echo=.1, lo=300, hi=9000); vi = P('violins', 48, -7, -.25, bank=20, plate=.35, lo=250, wide=1.3); si = P('sitar', 104, -4, -.35, plate=.22, echo=.08, lo=160); bj = P('tumbi', 105, -7, .35, plate=.15, lo=350); ha = P('harmonium', 20, -11, .15, plate=.25, lo=140, hi=6000); bs = P('bass', 38, -3, 0, plate=0, room=.03, lo=38, hi=2600, drive=.3)
    lo_ = A('dagga', -1.5 if not lite else -6, -.1, plate=.05, room=.2, lo=38, hi=6000); hi_ = A('tilli', -5 if not lite else -9, .25, plate=.08, room=.25, lo=250); cl = D('claps', 25, -7, 0, lo=400); c = D('hats', 0, -13, .4, lo=2500); ta = D('tamb', 0, -13, -.45, lo=2500); dr = P('tanpura', 104, -15, 0, plate=.45, lo=90, hi=5000)
    for (n, t, m, d, v, x) in E(es, 'reed'): sn.hit(t, m, max(.15, d * 1.06), int(78 + 20 * v), 's' if d > .7 else ''); vi.hit(t, [m, m - 12], d, 74)
    for (n, t, m, d, v, x) in E(es, 'pluck'): si.hit(t, m, .4, int(64 + 30 * v)); bj.hit(t, m, .3, int(66 + 30 * v))
    play(ha, E(es, 'pad'), (58, 80), long=.98); play(bs, E(es, 'sub'), (80, 104)); [put(lo_, t, dhol(True), .5 + .5 * v) for (n, t, m, d, v, x) in E(es, 'dagga')]; [put(hi_, t, dhol(False), v) for (n, t, m, d, v, x) in E(es, 'tilli')]
    drums(es, cl, snr=0, lite=lite, kn=()); hats(es, c); [ta.hit(t, 54, .1, 80) for (n, t, m, d, v, x) in E(es, 'clap')]
    bars = int(max([e[1] for e in es] or [0]) // 4) + 1; [dr.hit(b * 4 + o, n, 2, 66) for b in range(bars) for o, n in ((0, 57), (1, 62), (2, 62), (3, 50))]
    return [sn, vi, si, bj, ha, bs, lo_, hi_, cl, c, ta, dr]
def tutti_bhangra(name, top, v, d): s = P('shenai', 111, -2, .1, plate=.3, lo=300, hi=9000); s.hit(0, [top], d, v, '~'); vi = P('violins', 48, -2, -.2, bank=20, plate=.35, lo=250, wide=1.3); vi.hit(0, under(name, top, 4), d, v); si = P('sitar', 104, -3, -.3, plate=.25, lo=160); si.hit(0, voic(name, 62, 86, 5), d, v); l = A('dhol', -1, 0, room=.2, lo=38, hi=6000); put(l, 0, dhol(True)); put(l, 0, dhol(False), .7); return [s, vi, si, l]

# ================================================================ Bingo and Clue Hunt: the tracks they had before
@theme_('royal', 104, src='royal', key=62, steps=MAJ, I='D', V='A7', IV='G', mel=lambda e: e[0] == 'brass' or e[0] == 'pluck' and e[4] > .7, end=12, chorus=(24, 32), hook=[(86, .75, 'D'), (86, .25, 'D'), (90, 1, 'D'), (93, 1, 'A7'), (90, .5, 'G'), (91, .5, 'A7'), (93, 3, 'D')])
def royal(es, lite=False):
    tp = P('trumpets', 56, 0 if not lite else -8, .12, plate=.28, room=.28, lo=200, drive=.1); hn = P('horns', 60, -4, -.3, plate=.3, room=.25, lo=110, hi=7000); tb = P('bones', 57, -7, -.15, plate=.2, room=.25, lo=80, hi=6000); hp = P('harpsichord', 6, -6 if not lite else -3, -.4, bank=8, plate=.2, lo=160); fl = P('flute', 73, -5, .35, plate=.35, lo=350); st = P('strings', 49, -8, 0, plate=.4, wide=1.3, lo=150); tu = P('tuba', 58, -4, 0, plate=.1, room=.25, lo=40, hi=3000); cb = P('basses', 43, -7, .1, plate=.15, lo=40, hi=3000)
    ti = P('timpani', 47, -3, 0, plate=.22, room=.25, lo=40); sn = D('march', 48, -5, .1, lo=120); cy = D('cymbals', 48, -11, -.3, lo=1500)
    for (n, t, m, d, v, x) in E(es, 'brass'): tp.hit(t, m, max(.2, d), int(78 + 20 * v), '' if d > .5 else "'"); hn.hit(t, m - 12, max(.2, d), 78); v > .7 and tb.hit(t, m - 12, d, 72)
    play(hp, E(es, 'pluck'), (60, 94)); play(st, E(es, 'pad'), (60, 84), long=1.0); play(ti, E(es, 'timpani'), (70, 108))
    for (n, t, m, d, v, x) in E(es, 'tone'):
        if m < 55: tu.hit(t, m, .8, 84, "'" if d < 1 else ''); cb.hit(t, m, .8, 80)
        elif m > 70: fl.hit(t, m, d, 80, '~')
    play(sn, [('n', t, 38, .2, v, 0) for (n, t, m, d, v, x) in E(es, 'noise') if x == 'bandpass'], (52, 92)); [cy.hit(t, 49, 2, 72) for (n, t, m, d, v, x) in E(es, 'noise') if x == 'highpass' and d > .5]
    if not lite:
        for (n, t, m, d, v, x) in E(es, 'noise'):
            if x == 'bandpass' and t % 4 == 3: [sn.hit(t + o, 38, .1, 50 + 8 * i) for i, o in enumerate((.5, .625, .75, .875))]
    return [tp, hn, tb, hp, fl, st, tu, cb, ti, sn, cy]
def tutti_royal(name, top, v, d): tp = P('trumpets', 56, 0, .12, plate=.28, room=.28, lo=200, drive=.1); tp.hit(0, under(name, top - 7 if top > 86 else top, 3), d, v); hn = P('horns', 60, -3, -.3, plate=.3, room=.25, lo=110, hi=7000); hn.hit(0, under(name, top - 14, 4), d, v - 4); ti = P('timpani', 47, -2, 0, plate=.22, room=.25, lo=40); ti.hit(0, low(name, 38), 1, v); s = D('march', 48, -6, .1, lo=120); s.hit(0, 38, .2, v); return [tp, hn, ti, s]

@theme_('diwali', 124, src='diwali', key=62, steps=PHR, I='D', V='Eb', IV='Gm', mel=lambda e: e[0] == 'lead', end=16, chorus=(16, 24), calm_bars=(24, 30), hook=[(74, .75, 'D'), (75, .25, 'Eb'), (78, 1, 'D'), (79, .5, 'Gm'), (81, .5, 'D'), (82, .5, 'Eb'), (81, .5, 'D'), (86, 3, 'D')])
def diwali(es, lite=False):
    si = P('sitar', 104, 0, -.2, plate=.25, echo=.12, lo=150); sh = P('shenai', 111, -2, .2, plate=.35, echo=.12, lo=300, hi=9000); vi = P('violins', 48, -8, -.1, bank=20, plate=.4, lo=250, wide=1.3); tb = A('tabla', -3, .15, plate=.12, room=.25, lo=60); k = A('kick', -.5, 0, plate=0, room=.04, lo=36); cl = A('clap', -6, 0, plate=.2, room=.2, lo=500); ha = A('hat', -12, .3, plate=.03, lo=5000); ba = P('bass', 38, -3, 0, plate=0, room=.03, lo=40, hi=3200, drive=.35); dr = P('tanpura', 104, -11, 0, plate=.5, lo=90, hi=5000); pad_ = P('drone', 20, -16, 0, plate=.4, lo=100, hi=3000)
    play(si, E(es, 'sitar'), (72, 98)); prev = None
    for (n, t, m, d, v, x) in E(es, 'lead'): sh.hit(t, m, max(.2, d * 1.05), 92, 's' if d > .7 else ''); vi.hit(t, [m, m - 12], d, 74)
    for (n, t, m, d, v, x) in E(es, 'tone'):
        kind = 'ge' if m < 45 else 'na' if 70 < m < 75 else 'tin' if 76 < m < 82 else None; kind and put(tb, t, tabla(kind), 1 if kind == 'ge' else .7)
    [put(tb, t, tabla('ka'), .5) for (n, t, m, d, v, x) in E(es, 'noise') if d < .5]; [put(k, t, ekick(1, 160, 48)) for e in E(es, 'kick') for t in (e[1],)]; [put(cl, e[1], eclap(), .4 + .6 * e[4]) for e in E(es, 'clap')]; [put(ha, e[1], ehat(1, e[2] == 46), e[4]) for e in E(es, 'hat')]
    play(ba, E(es, 'bass'), (90, 100)); bars = int(max([e[1] for e in es] or [0]) // 4) + 1; [dr.hit(b * 4 + o, n, 2.4, 70) for b in range(bars) for o, n in ((0, 57), (1, 62), (2, 62), (3, 50))]; [pad_.hit(b * 4, [50, 57, 62], 4, 60, '~') for b in range(bars)]
    return [si, sh, vi, tb, k, cl, ha, ba, dr, pad_]
def tutti_diwali(name, top, v, d): si = P('sitar', 104, 0, -.2, plate=.3, echo=.1, lo=150); si.hit(0, voic(name, 62, 86, 5), d, v); s = P('shenai', 111, -3, .1, plate=.35, lo=300, hi=9000); s.hit(0, [top], d, v, '~'); b = P('bells', 14, -7, .3, plate=.4, lo=200); b.hit(0, [top], 2, v - 8); l = A('ge', -2, 0, room=.2, lo=38); put(l, 0, tabla('ge')); put(l, 0, tabla('na'), .5); return [si, s, b, l]

@theme_('pop', 90, src='cellphone', key=69, steps=MIN, I='Am9', V='E7', IV='Fmaj9', mel=lambda e: e[0] == 'epiano' and isinstance(e[2], int) and e[2] >= 68 and e[4] > .8, end=8, chorus=(24, 32), hook=[(81, .5, 'Fmaj9'), (84, .5, 'Fmaj9'), (83, .5, 'G6'), (79, .5, 'G6'), (81, 3, 'Am9')])
def pop(es, lite=False):
    mel_ = T['pop']['mel']; ld = P('lead', 11, -2 if not lite else -5, -.1, plate=.3, echo=.18, lo=250); vx = P('voice', 53, -8, .25, plate=.4, lo=250, wide=1.3); ep = P('keys', 4, -4, .15, bank=8, plate=.2, lo=130, hi=7500, trem=.12); gt = P('guitar', 27, -12, -.5, plate=.25, echo=.15, lo=250); pad_ = P('pad', 89, -11, 0, plate=.35, lo=120, hi=5000, wide=1.4); su = A('808', -1.5, 0, plate=0, room=0, lo=32, hi=1500); pi = P('ping', 98, -8, .5, plate=.4, echo=.25, lo=600); ce = P('celesta', 8, -9, .5, plate=.35, lo=500)
    d = D('drums', 25, -2 if not lite else -8, lo=36); c = D('hats', 25, -11, .3, lo=2500); sn = D('snap', 0, -10, -.2, lo=800)
    for e in E(es, 'epiano'):
        (n, t, m, dd, v, x) = e
        if mel_(e): ld.hit(t, m, max(.25, dd), int(76 + 16 * v)); not lite and dd > .8 and vx.hit(t, m, dd, 72, '~')
        else: ep.hit(t, m, max(.2, dd), int(52 + 36 * v))
    play(pad_, E(es, 'pad'), (60, 84), long=1.0); [put(su, t, subn(m, sec(d * .92)), .7 + .3 * v) for (n, t, m, d, v, x) in E(es, 'sub')]
    for (n, t, m, dd, v, x) in E(es, 'ping'): [q.hit(t + o, m + i, .5, 88) for q in (pi, ce) for o, i in ((0, 0), (bts(.085), 7))]
    drums(es, d, snr=40, lite=lite); hats(es, c); [sn.hit(e[1], 37, .1, 80) for e in E(es, 'clap')]
    for e in E(es, 'epiano'):
        if not lite and not mel_(e) and e[1] % 4 in (1.5, 3.5): gt.hit(e[1], e[2] + 12, .3, 64, "'")
    return [ld, vx, ep, gt, pad_, su, pi, ce, d, c, sn]
def tutti_pop(name, top, v, d): e = P('keys', 4, -1, 0, bank=8, plate=.25, lo=130); e.hit(0, voic(name, 57, 79, 5), d, v); l = P('lead', 11, -2, .1, plate=.35, echo=.15, lo=250); l.hit(0, [top, top + 7], d, v); vx = P('voice', 53, -6, 0, plate=.4, lo=250, wide=1.3); vx.hit(0, under(name, top, 3), d, v - 12); s = A('808', -2, 0, plate=0, room=0, lo=32, hi=1500); put(s, 0, subn(low(name, 33), 1.0)); return [e, l, vx, s]

@theme_('circuit', 112, src='circuit', key=69, steps=MIN, I='Am', V='E', IV='F', mel=lambda e: e[0] == 'saw' and e[5] == 'square', end=12, chorus=(24, 32), hook=[(88, .75, 'C'), (86, .25, 'C'), (84, .5, 'F'), (79, .5, 'C'), (83, 1, 'E'), (86, 1, 'E'), (88, 3, 'Am')])
def circuit(es, lite=False):
    ld = A('lead', 0 if not lite else -5, .06, echo=.24, plate=.2, lo=250); ar = A('arp', -6 if not lite else -8, -.3, echo=.14, plate=.12, lo=220); ba = A('bass', -2, 0, plate=0, room=0, lo=38, hi=5000, drive=.2); pad_ = P('pad', 50, -9, 0, plate=.35, lo=160, hi=7000, wide=1.4); k = A('kick', 0 if not lite else -5, 0, plate=0, room=.03, lo=36); sn = A('snare', -4, 0, plate=.25, room=.25, lo=150); sd = D('snare2', 24, -7, 0, lo=150); ha = A('hat', -12, .3, plate=.03, lo=5000); za = A('zap', -9, .4, plate=.3, echo=.2, lo=400); ri = A('rise', -13, 0, plate=.3, lo=300)
    for (n, t, m, d, v, x) in E(es, 'saw'):
        if x == 'square': put(ld, t, sawl(m, sec(d), 4200, 1500, 1.8, .14, 'sqr'), .9); put(ld, t, sawl(m, sec(d), 3600, 1200, 1.5, .1), .5)
        elif v > .9: put(ba, t, wob(m if m >= 31 else m + 12, sec(d) * .95, 0, 120, 1300, 2.2), 1)
        elif v > .25: put(ar, t, sawl(m, sec(.3), 3800, 700, 2.6, 0), .8 if t % 1 == 0 else .55)
    play(pad_, E(es, 'pad'), (62, 84), long=1.0); [put(k, e[1], ekick(1, 160, 48), .5 + .5 * e[4]) for e in E(es, 'kick')]; [(put(sn, e[1], eclap(), .4 + .6 * e[4]), e[4] > .7 and sd.hit(e[1], 38, .2, 92)) for e in E(es, 'clap')]; [put(ha, e[1], ehat(1, e[2] == 46), .4 + .6 * e[4]) for e in E(es, 'hat')]; [put(za, e[1], zap(hz(e[2])), .8) for e in E(es, 'zap')]
    not lite and [put(ri, e[1], rise(sec(4)), .8) for e in E(es, 'pad') if e[1] % 128 == 80 and e[2] == 64]
    return [ld, ar, ba, pad_, k, sn, sd, ha, za, ri]
def tutti_circuit(name, top, v, d): l = A('lead', 0, 0, echo=.15, plate=.25, lo=200); [put(l, 0, sawl(m, sec(d), 5000, 1500, 1.6, .1), .5) for m in under(name, top, 4)]; b = A('bass', -2, 0, lo=38); put(b, 0, wob(low(name, 33), sec(d), 0, 120, 1800)); z = A('zap', -8, .3, plate=.3, lo=400); put(z, 0, zap()); return [l, b, z]

# ================================================================ Border Hop
@theme_('glitch-hop', 110, src='glitchhop', key=62, steps=MIN, I='Dm', V='A', IV='Bb', mel=lambda e: e[0] in ('lead', 'vox'), end=12, chorus=(24, 32), hook=[(81, .75, 'Dm'), (81, .25, 'Dm'), (79, .5, 'C'), (77, .5, 'Bb'), (81, .5, 'F'), (84, .5, 'C'), (86, 3, 'Dm')])
def glitch(es, lite=False):
    ld = A('hook', 0 if not lite else -5, .05, echo=.24, plate=.14, lo=220); cv = P('clavinet', 7, -7, -.3, plate=.12, echo=.1, lo=200); wo = A('wobble', -1.5 if not lite else -6, 0, plate=.02, room=.02, lo=70, hi=6500, drive=.3); pb = A('pluckbass', -3, 0, plate=0, lo=60, hi=5000, drive=.25); su = A('sub', -3, 0, plate=0, room=0, lo=32, hi=700); st = P('brass', 61, -5, .3, plate=.2, room=.2, lo=180, drive=.2); og = P('organ', 17, -11, -.4, plate=.15, lo=180, hi=7000, drive=.3)
    k = A('kick', 0 if not lite else -5, 0, plate=0, room=.03, lo=36); sn = A('snare', -2.5 if not lite else -8, 0, plate=.12, room=.22, lo=120, drive=.2); sd = D('snare2', 16, -5, 0, lo=130); ha = A('hat', -11, .28, plate=.03, lo=5000); vo = A('vox', -4, .1, echo=.2, plate=.3, lo=250); bl = A('blip', -10, .5, echo=.2, lo=400); pa = P('pad', 90, -10, 0, plate=.35, lo=160, hi=6000, wide=1.4); ri = A('rise', -14, 0, plate=.3, lo=300); sc = A('stut', -4, -.2, plate=.1, lo=250)
    for (n, t, m, d, v, x) in es:
        if n == 'lead': put(ld, t, sawl(m, sec(d), 5200 if v > .5 else 6500, 1500, 2.2, .1, 'sqr'), .5 + .5 * v); put(ld, t, sawl(m, sec(d), 4200, 1200, 1.6, .1), .35 * v); v > .5 and cv.hit(t, m - 12, max(.2, d), int(66 + 24 * v), "'" if d < .6 else '')
        elif n == 'wob': put(wo, t, wob(m, sec(d), round(1 / x * sec(1), 4) if x else 0, 170, 2300, 3.0), .8 + .2 * v)
        elif n == 'pbass': put(pb, t, wob(m, sec(d), 0, 160, 1700, 2.6), .9)
        elif n == 'subb': put(su, t, subn(m, sec(d)), .5 + .5 * v)
        elif n == 'stab': st.hit(t, m, .28, int(72 + 24 * v), "'"); og.hit(t, m, .3, 80, "'")
        elif n == 'kick': put(k, t, ekick(1, 175, 46), v)
        elif n == 'snare': put(sn, t, esnare(1, 185, .11), v); v > .6 and sd.hit(t, 38, .2, 94)
        elif n == 'clap': put(sn, t, eclap(), .5)
        elif n == 'hat': put(ha, t, ehat(1, m == 46), .4 + .6 * v)
        elif n == 'vox': put(vo, t, vox(m, sec(d), x), .6 + .4 * v)
        elif n == 'blip': put(bl, t, pulse(m, .07, .125, 0, .03), v)
        elif n == 'pad': pa.hit(t, m, d, 72, '~')
        elif n == 'riser' and not lite: put(ri, t, rise(sec(d)), .4 + .5 * v)
        elif n == 'stutter' and not lite: [put(sc, t + i * .125, sawl(m + i // 2, sec(.11), 4800, 3000, 1.5, 0, 'sqr'), .6 + .05 * i) for i in range(8)]
        elif n == 'tapeStop' and not lite: put(pb, t, fall(m, sec(d)), .8)
    return [ld, cv, wo, pb, su, st, og, k, sn, sd, ha, vo, bl, pa, ri, sc]
def tutti_glitch(name, top, v, d): s = P('brass', 61, -1, .1, plate=.2, room=.22, lo=180, drive=.2); s.hit(0, under(name, top - 5 if top > 84 else top, 4), d, v); l = A('hook', -2, 0, echo=.18, plate=.15, lo=220); put(l, 0, sawl(top, sec(d), 5200, 1500, 2, .1, 'sqr')); w = A('wob', -3, 0, lo=60, hi=6000, drive=.3); put(w, 0, wob(low(name, 33) + 12, sec(max(.5, d)), 0)); k = A('kick', -1, 0, lo=36); put(k, 0, ekick()); sn = A('sn', -5, 0, plate=.12, room=.2, lo=120); put(sn, 0, esnare()); return [s, l, w, k, sn]

TUTTI = {'check-up': tutti_checkup, 'garden-party': tutti_garden, 'bhangra': tutti_bhangra, 'royal': tutti_royal, 'diwali': tutti_diwali, 'pop': tutti_pop, 'circuit': tutti_circuit, 'glitch-hop': tutti_glitch}
# what a pin of the wheel sounds like in each one: (program, bank) or a synthesizer
PIN = {'check-up': (12, 0), 'garden-party': (6, 0), 'bhangra': (105, 0), 'royal': (6, 8), 'diwali': (104, 0), 'pop': (8, 0), 'circuit': 'saw', 'glitch-hop': 'chip'}
SOFT = {'check-up': (12, 0), 'garden-party': (9, 0), 'bhangra': (104, 0), 'royal': (6, 8), 'diwali': (104, 0), 'pop': (98, 0), 'circuit': 'saw', 'glitch-hop': 'chip'}
def shift(ps, t):
    for p in ps: p.ev = [(e[0] + t,) + tuple(e[1:]) for e in p.ev]; p.audio = [(a + t, x) for a, x in p.audio]
    return ps
def merge(groups):
    """Joins the hits of the same player into one part (so its loudness is set once)."""
    by = {}
    for p in groups: q = by.get(p.name); by[p.name] = p if q is None else (q.ev.extend(p.ev), q.audio.extend(p.audio), q)[2]
    return list(by.values())
def make(id):
    t = T[id]; tempo(t['bpm']); src, orch, key, stp, tut = t['src'], t['orch'], t['key'], t['steps'], TUTTI[id]
    say = lambda name, lv, pan=0.0, kind=PIN, **k: (A(name, lv, pan, **{'plate': .2, 'lo': 250, **k}) if isinstance(kind[id], str) else P(name, kind[id][0], lv, pan, bank=kind[id][1], **{'plate': .25, 'lo': 200, **k}))
    def note(p, at, m, d=.3, v=.9, kind=PIN):
        if kind[id] == 'saw': put(p, at, sawl(m, max(.06, sec(d)), 5000, 1400, 1.8, 0), v)
        elif kind[id] == 'chip': put(p, at, pulse(m, max(.05, sec(d) * .8), .25, 0, .12), v)
        else: p.hit(at, m, max(.1, d), int(40 + 64 * v))
    S = lambda k: scale(key, stp, k); tone = lambda i: [0, 2, 4][i % 3] + 7 * (i // 3)      # chord notes as steps of the scale
    @cue('loop', -16)
    def theme(): return orch(ev(src)), 128
    a, b = t.get('calm_bars', (4, 12)); n = b - a
    @cue('loop', -21)
    def calm():
        """To read, explain and think: the verse with a soft rhythm section, and only a hint of the tune."""
        es = []
        for rep in range(2):
            es += [e for e in ev(src, None, a, b, at=rep * n * 4) if not (e[0] in ('clap', 'snare', 'stutter', 'tapeStop', 'crash', 'zap') or t['mel'](e) and not (n - 2) * 4 <= e[1] - rep * n * 4)]
        return orch(es, True), n * 8
    @cue('loop', -16)
    def party(): c0, c1 = t['chorus']; return orch(ev(src, None, c0, c1)), (c1 - c0) * 4
    # ------------------------------------------------ the wheel or the draw: `end` beats, and it stops on the hit
    end = t['end']
    @fx(-15.5, 2.2, end)
    def spin():
        pin = say('pins', 0, .05, echo=.06); cyc = (0, 1, 2, 3); ratchet(pin, end, lambda p, at, i, n_, v: note(p, at, S(tone(cyc[i % 4]) + (7 if n_ - i <= 10 else 0) + (0 if i < n_ - 1 else 4)), .2, v))
        r = low(t['V'], 31); bs = A('sub', -3, 0, plate=0, room=0, lo=34, hi=1200); [put(bs, i * .5, subn(r + (12 if i % 4 == 3 else 0), sec(.42)), .6 + .4 * i / (end * 2)) for i in range((end - 4) * 2)]; put(bs, end - 4, subn(r, sec(3.7)))
        k = A('kick', -3, 0, plate=.02, room=.06, lo=38); [put(k, i, ekick(.8, 150, 50)) for i in range(end - 4)]; ri = A('air', -9, 0, plate=.3, lo=250); put(ri, 0, sweep(sec(end - 3), 300, 4200, 1.4, 5, .9))
        ti = P('roll', 47, -7, 0, plate=.2, room=.25, lo=45); roll(ti, end - 4, 4, low(t['V'], 38), 46, 100, .125)
        st = P('tremolo', 44, -7, 0, bank=20, plate=.4, lo=220, wide=1.4); st.hit(0, voic(t['IV'], 60, 79, 3), end - 4, 62, '~'); st.hit(end - 4, voic(t['V'], 62, 82, 3), 3.9, 84, '~')
        return [pin, bs, k, ri, ti, st] + merge(shift(tut(t['I'], key + 24 if key < 66 else key + 12, 112, 1.6), end) + shift([crash_()], end))
    def crash_(v=100): c = D('crash', 0, -9, .2, plate=.15, lo=900); c.hit(0, 49, 3, v); return c
    top = key + 24 if key < 66 else key + 12
    @fx(-16, 2.0, 1)
    def land(): return tut(t['I'], top, 108, 1.4) + [crash_(86)]
    hk = t['hook']; hl = sum(d for _, d, _ in hk)
    @fx(-14.5, 2.4, 8)
    def win():
        """The winner: the head of the chorus shouted by everybody."""
        g, at = [], 0
        for i, (m, d, c) in enumerate(hk): g += shift(tut(c, m, 100 + (12 if i == len(hk) - 1 else i), min(d, 1.8) * (.8 if d < 1 else .95)), at); at += d
        g += shift([crash_()], 0) + shift([crash_(112)], hl - hk[-1][1]); dr = D('fill', 0, -4, 0, lo=45); roll(dr, hl - hk[-1][1] - 1, 1, 38, 70, 104); [dr.hit(o, 36, .2, 100) for o in (0, hl - hk[-1][1])]; return merge(g) + [dr]
    # ------------------------------------------------ effects
    def run(ks, step, d=.35, v=.9, lv=0, kind=SOFT, echo=.08): p = say('run', lv, .08, kind, echo=echo); [note(p, i * step, S(q), d, v, kind) for i, q in enumerate(ks)]; return p
    for i in range(3): fx(-20, 1.0, 1, f'join{i + 1}')(lambda i=i: [run((2 + i * 2, 4 + i * 2), .25)])
    for i in range(4): fx(-17.5, 1.3, 1, f'ok{i + 1}')(lambda i=i: [run([k + i for k in (4, 7, 9)] if stp in (MAJ,) else [(4, 7, 9), (5, 7, 11), (6, 9, 11), (7, 9, 14)][i], .25, .5), run([(4, 7, 9), (5, 7, 11), (6, 9, 11), (7, 9, 14)][i], .25, .3, .7, -6, PIN)])
    fx(-20, .8, 1, 'mark')(lambda: [run((4, 7), .125, .4), fx_boom()])
    def fx_boom(): p = A('thump', -4, 0, room=.1, lo=50); put(p, 0, boom(170, 80, .14, .04)); return p
    @fx(-19, .8, 1)
    def bad(): p = P('no', 70 if id not in ('circuit', 'glitch-hop') else 38, 0, 0, plate=.1, lo=60, hi=5000); r = low(t['I'], 43); p.hit(0, r + 3, .4, 96, "'"); p.hit(.5, r, .9, 92, 'v'); return [p]
    fx(-27, .2, 1, 'tap')(lambda: [run((7,), 1, .12, .7)])
    fx(-24, .4, 1, 'tick')(lambda: [run((4,), 1, .15, .9, 0, PIN, 0)])
    @fx(-21, .5)
    def pop(): p = A('pop', 0, 0, plate=.15, lo=150); put(p, 0, drop(S(0), .13, 12)); return [p, run((7,), 1, .2, .6, -8)]
    fx(-22, .4, 1, 'whoosh')(lambda: [put(A('air', 0, 0, plate=.2, lo=200), 0, sweep(.45, 380, 3400, 1.5))])
    @fx(-16.5, 1.6, 2)
    def ball():
        """The drum turns for two beats and the ball drops on the second."""
        w = D('balls', 0, -5, -.1, plate=.1, room=.3, lo=300); [w.hit(i * .125 + (.03 if i % 3 == 1 else 0), 76 if i % 2 else 77, .1, 60 + (i * 37) % 30) for i in range(14)]; p = A('pop', -3, 0, plate=.2, lo=150); put(p, 2, drop(S(0), .13, 12)); r = run((7, 11), .0, .8); return [w, p] + shift([r], 2) + [put(A('air', -10, 0, lo=200), 0, sweep(sec(2), 500, 2600, 1.4, 4, .85))]
    fx(-15.5, 1.6, 2, 'bingo')(lambda: [run((0, 2, 4, 7, 9, 11, 14), .25, .5, 1.0), run((0, 2, 4, 7, 9, 11, 14), .25, .3, .8, -5, PIN)] + shift(tut(t['I'], top, 104, 1.0), 1.75))
    @fx(-17.5, 1.8, 2)
    def unlock(): c = P('chime', 14 if id != 'pop' else 98, -2, .2, plate=.45, lo=300); [c.hit(i * .25, S(q), 1.4, 92) for i, q in enumerate((4, 7, 9, 11))]; return [c, run((4, 7, 9, 11, 14), .25, .5, .9)]
    @fx(-17, 2.0, 2)
    def lit(): c = P('bells', 14 if id != 'pop' else 98, -3, .2, plate=.45, lo=300); [c.hit(.25 + i * .25, S(q), 1.6, 90) for i, q in enumerate((7, 9, 11))]; a_ = A('fire', -4, 0, plate=.25, lo=150); put(a_, 0, sweep(.55, 250, 2600, .9, 6, .25)); return [a_, c, run((0, 4, 7, 9, 11), .125, .5, .8, -3)]
    fx(-23, .9, 1, 'boom')(lambda: [put(A('boom', 0, 0, plate=.35, room=.3, lo=40), 0, np.r_[boom(120, 45, .5, .12), np.zeros(int(.4 * SR))] + .25 * nz(.9, .22, 2500, 12000, 9)[:int(.5 * SR) + int(.4 * SR)])])
if __name__ == '__main__':
    id = sys.argv.pop(1); make(id); POCKET += ['mark', 'bad', 'bingo', 'ok1', 'ok2', 'ok3', 'ok4', 'unlock', 'lit', 'tap', 'win']; main(id)
