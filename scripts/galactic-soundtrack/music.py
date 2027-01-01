"""Star Galactic Trivia - the score. Space disco for a TV quiz show, 120 BPM (one second of the clock = two beats),
G minor / B flat major. The hook sings the title, "Star ga-LAC-tic TRI-vi-a", and the band answers with two claps.
Everything the game plays (music, stingers, effects) is written here with the same band."""
from cosmic import *
_ = None
CH = {'Gm7': [7, 10, 2, 5, 9], 'Gm9': [7, 10, 2, 5, 9], 'Ebmaj7': [3, 7, 10, 2, 5], 'Bb': [10, 2, 5, 0, 7], 'F': [5, 9, 0, 7, 2], 'Cm7': [0, 3, 7, 10, 2], 'Cm9': [0, 3, 7, 10, 2], 'D7': [2, 6, 9, 0, 0], 'Dm7': [2, 5, 9, 0, 0],
      'D7sus': [2, 7, 9, 0, 0], 'D7b9': [2, 6, 9, 0, 3], 'G': [7, 11, 2, 9, 2], 'Eb': [3, 7, 10, 5, 10], 'Abmaj7': [8, 0, 3, 7, 3], 'Bb6': [10, 2, 5, 7, 0], 'Am7b5': [9, 0, 3, 7, 3], 'Gm': [7, 10, 2, 2, 2]}
def voic(ch, lo=55, hi=74, n=4, rootless=True):
    pcs = set(CH[ch][1:] if rootless else CH[ch]); out = []
    for m in range(lo, hi + 1):
        if m % 12 in pcs and not (out and m - out[-1] == 1): out.append(m)     # no semitone clusters
    return tuple(out[:n])
def root(ch, lo=31): return next(m for m in range(lo, lo + 12) if m % 12 == CH[ch][0])
def under(ch, top, n=3):                                # chord notes hanging under a melody note
    out = [top]; pcs = set(CH[ch]); m = top - 3
    while len(out) < n and m > top - 16:
        if m % 12 in pcs: out.append(m); m -= 2
        m -= 1
    return out
def parse(at, text, vel=1.0, tr=0):
    """'D5/1.5 r/.5 | ...' -> [(beat, dur, midi, vel)] ; ! accent, ' short"""
    t, out = at, []
    for tok in text.replace('|', ' ').split():
        n, d = tok.split('/'); sh = "'" in d; ac = '!' in d; d = float(eval(d.strip("!'")))
        if n != 'r': out.append((t, d * (.5 if sh else .94), midi(n) + tr, vel * (1.12 if ac else 1)))
        t += d
    return out
def length(text): return sum(float(eval(k.split('/')[1].strip("!'"))) for k in text.replace('|', ' ').split())

A1 = "D5/1.5! Bb4/.5 C5/.75 D5/.75 F5/1! | r/.5 D5/.5 C5/1.5 r/1 | D5/1.5! Bb4/.5 C5/.75 D5/.75 C5/1! | r/.5 A4/.5 Bb4/.5 A4/.5 F4/1 r/.5"
A2 = "D5/1.5! Bb4/.5 C5/.75 D5/.75 G5/1! | r/.5 F5/.5 D5/1.5 r/.5 Bb4/.25 C5/.25 | Eb5/.75! D5/.75 C5/.5 Eb5/.75 D5/.75 C5/1! | r/.5 D5/1 C5/.5 A4/1 r/.5"
A3 = "D5/1.5! Bb4/.5 C5/.75 D5/.75 G5/1! | r/.5 F5/.5 D5/1.5 r/.5 D5/.25 F5/.25 | Eb5/.75! F5/.75 G5/.5 F5/.75 Eb5/.75 D5/1! | r/.5 F#4/.5 A4/.5 C5/.5 D5/1 r/.5"
B1 = "G5/2 F5/1 Eb5/1 | F5/1.5! C5/2 r/.5 | F5/1.5 D5/.5 C5/1 A4/1 | Bb4/1.5! D5/2 r/.5"
B2 = "Bb4/1 C5/1 D5/1 Eb5/1 | F5/1.5! G5/.5 A5/2 | Bb5/1.5! A5/.5 G5/.75 F5/.75 D5/.5 | F#5/1.5! A5/.5 C6/1 r/1"
AC = ['Gm7', 'Ebmaj7', 'Bb', 'F', 'Gm7', 'Ebmaj7', 'Cm7', 'D7']; BC = ['Ebmaj7', 'F', 'Dm7', 'Gm7', 'Ebmaj7', 'F', 'Gm7', 'D7']; CC = ['Gm9', 'Gm9', 'Ebmaj7', 'Ebmaj7', 'Cm9', 'Cm9', 'D7sus', 'D7']
SEQ = [0, 2, 1, 3, 2, 1, 3, 2, 0, 3, 1, 2, 3, 1, 2, 3]
def S(name, lvl, pan=0, **k): return Part(name, 0, 0, lvl, pan, hum=0, **k)            # synth part (audio only)
def P(name, prog, lvl, pan=0, bank=0, **k): return Part(name, bank, prog, lvl, pan, **k)

class Band:
    """The show band. Lvl is loudness while playing, so the balance is the same in every piece."""
    def __init__(b):
        b.kick = S('kick', -2.5, room=.03, plate=0, wide=0, lo=34); b.clap = S('clap', -9, plate=.18, room=.2, lo=300); b.hat = S('hats', -14.5, .2, plate=.03, room=.1, lo=3000, hi=15000)
        b.kit = Part('kit', 128, 16, -8, 0, plate=.1, room=.25, lo=70, hi=12000); b.perc = Part('perc', 128, 0, -15, -.35, plate=.1, room=.2, lo=300, hi=12000)
        b.syn = S('syndrums', -9, 0, plate=.3, echo=.15, lo=70)
        b.bass = S('bass', -3.5, wide=.25, plate=0, room=.03, lo=38, hi=5200, drive=.25); b.sub = S('sub', -5, wide=0, plate=0, room=0, lo=30, hi=300)
        b.seq = S('sequencer', -14, 0, plate=.12, echo=.4, lo=280, hi=9000, wide=1.3); b.pad = S('pad', -13, 0, plate=.3, room=.05, lo=180, hi=8000, wide=1.4)
        b.ep = P('epiano', 4, -13, -.3, bank=8, plate=.12, room=.15, lo=160, hi=8000); b.gtr = P('funk guitar', 28, -15, .5, bank=8, plate=.1, room=.15, lo=250, hi=8000)
        b.lead = S('lead', 0, 0, plate=.22, echo=.22, room=.05, lo=180, hi=11000); b.tp = P('trumpets', 56, -5, .22, plate=.22, room=.25, lo=220, hi=9000, drive=.15); b.br = P('brass', 61, -5, -.2, plate=.22, room=.28, lo=120, hi=8500, drive=.15)
        b.hn = P('horns', 60, -7, -.4, plate=.3, room=.25, lo=90, hi=6000); b.tb = P('trombones', 57, -6, -.3, plate=.18, room=.25, lo=60, hi=6000, drive=.15)
        b.st = P('violins', 48, -7, .1, bank=20, plate=.35, room=.15, lo=250, hi=11000, wide=1.4); b.vc = P('celli', 48, -9, -.2, bank=40, plate=.25, room=.2, lo=60, hi=6000); b.trm = P('tremolo', 44, -9, 0, bank=20, plate=.35, room=.15, lo=200, hi=10000, wide=1.4)
        b.pz = P('pizz', 45, -9, .35, bank=20, plate=.25, room=.2, lo=180); b.vib = P('vibes', 11, -7, -.15, plate=.32, echo=.18, room=.08, lo=180, hi=11000); b.cel = P('celesta', 8, -9, .3, plate=.35, echo=.2, lo=300)
        b.ch = P('choir', 52, -9, 0, plate=.45, room=.1, lo=180, hi=9000, wide=1.4); b.ti = P('timpani', 47, -6, 0, plate=.2, room=.3, lo=40, hi=4000); b.bel = P('tubular', 14, -12, 0, plate=.4, lo=200)
        b.fx = S('fx', -7, 0, plate=.25, room=.05, lo=60, hi=14000); b.tick = S('tick', -13, 0, plate=.12, room=.12, lo=350, hi=9000); b.kicks = []
    def parts(b): return [x for x in b.__dict__.values() if isinstance(x, Part)]
    def four(b, at, bars, v=1.0, skip=()):
        for i in range(bars * 4):
            if i % 4 in skip: continue
            b.kick.audio.append((at + i, kick(v))); b.kicks.append(at + i)
    def backbeat(b, at, bars, v=1.0):
        for i in range(bars):
            for q in (1, 3): b.clap.audio.append((at + i * 4 + q, clap(v))); b.kit.hit(at + i * 4 + q, 38, .3, int(70 * v))
    def hats(b, at, bars, v=1.0, open_=True, sixt=True):
        for i in range(bars * 16):
            o = open_ and i % 4 == 2; 
            if not sixt and i % 2: continue
            b.hat.audio.append((at + i * .25, hat(v * (1.0 if o else [.55, .28, 0, .34][i % 4] or .5), .085 if o else .02, 4 + i % 3)))
    def disco(b, at, chords, v=1.0, busy=True):          # octave bass with a push into the next bar
        for i, c in enumerate(chords):
            r = root(c); t = at + i * 4; nx = root(chords[(i + 1) % len(chords)])
            pat = [(0, 0, .45, 1), (.5, 12, .3, .8), (1, 0, .4, .9), (1.5, 12, .3, .85), (1.75, 12, .2, .6), (2, 0, .45, 1), (2.5, 12, .3, .8), (3, 0, .4, .9), (3.5, None, .45, .9)] if busy else [(0, 0, .8, 1), (1.5, 0, .4, .8), (2.5, 12, .4, .8), (3.5, 0, .4, .8)]
            for (o, s, d, a) in pat:
                m = r + s if s is not None else (r + 7 if nx == r else (nx + (2 if nx < r else -1) if abs(nx - r) > 2 else r + 12)); m = m if s is not None or m % 12 in SCALE else m - 1
                b.bass.audio.append((t + o, pluck(m, d * .5, a * v, 1900, 180, .11, 1.8, 4, .5) * a))
    def arp(b, at, chords, v=1.0, lo=62, gate=.16, cut=2600):
        for i, c in enumerate(chords):
            ns = voic(c, lo, lo + 22, 4)
            for k in range(16): b.seq.audio.append((at + i * 4 + k * .25, pluck(ns[SEQ[k] % len(ns)], gate * .5, v * [1, .6, .8, .55][k % 4], cut, 380, .07, 1.5, 6, .2) * [1, .55, .8, .5][k % 4]))
    def pads(b, at, chords, c0=500, c1=1300, beats=4, lo=57):
        for i, c in enumerate(chords): b.pad.audio.append((at + i * beats, pad(voic(c, lo, lo + 19, 4), beats * .5, c0, c1)))
    def comp(b, at, chords, v=70):
        for i, c in enumerate(chords):
            ns = voic(c, 58, 76, 4)
            for o, d in ((.5, .3), (1.5, .3), (2.75, .3)): b.gtr.hit(at + i * 4 + o, ns[-3:], d, v, "'")
            b.ep.hit(at + i * 4 + .5, ns, 1.0, v - 6); b.ep.hit(at + i * 4 + 2.5, ns, .4, v - 12, "'")
    def answer(b, at, ch, v=100, brass=True):            # clap-clap!
        for o in (0, .5):
            b.clap.audio.append((at + o, clap(1.5, 8 + int(o * 2)))); 
            if brass: b.br.hit(at + o, voic(ch, 58, 77, 4, False), .4, v, "'!"); b.tb.hit(at + o, [root(ch) + 12], .4, v, "'")
    def pew(b, at, m, dur=.32, drop=17, v=1.0): b.syn.audio.append((at, zap(m, m - drop, dur, v, 6)))
    def crash(b, at, v=100): b.kit.hit(at, 49, 4, v)
    def roll(b, at, beats, v0=38, v1=104, step=.125, n=38):
        k = int(round(beats / step))
        for i in range(k): b.kit.hit(at + i * step, n, step, int(v0 + (v1 - v0) * (i / max(1, k - 1)) ** 1.3))
SCALE = {7, 9, 10, 0, 2, 3, 5}
def sing(part, notes, beats, **k): part.audio.append((0, lead(notes, beats, **k)))
def smp(part, notes, vel=88, tr=0, ch=None, n=1, fl=''):
    for (t, d, m, v) in notes: part.hit(t, under(ch[int((t + .5) // 4) % len(ch)], m + tr, n) if ch else m + tr, d, int(min(125, vel * v)), fl)

# ================================================================ theme (32 bars, loops)
def theme():
    L = 128; g, u = Band(), Band()                      # g: groove, u: tune
    ch = AC + AC + BC + CC
    g.four(0, 23); g.four(92, 1, skip=(2, 3)); g.backbeat(0, 23); g.hats(0, 23)
    g.disco(0, ch[:23]); g.disco(92, ['D7'], busy=False); g.arp(0, ch[:8], .8); g.arp(32, ch[8:24], 1.0, cut=3200); g.pads(0, ch[:24], 450, 1300); g.comp(32, ch[8:23])
    for t in (0, 32, 64): g.crash(t, 92)
    for t, m in ((14.5, 62), (14.75, 62), (15, 57), (15.5, 50)): g.pew(t, m)
    for i, m in enumerate((69, 69, 65, 65, 62, 62, 57, 57)): g.pew(30 + i * .25, m, .22, 12, .8)
    for i, m in enumerate((74, 69, 65, 62)): g.pew(62 + i * .5, m, .4, 19)
    # breakdown: the disco floor drops out, stars and a clock are left; then it builds back
    g.pads(96, CC, 420, 1500, lo=55); g.arp(96, CC, .7, cut=1700)
    for i, c in enumerate(CC): g.sub.audio.append((96 + i * 4, pluck(root(c), 1.7, .6, 260, 120, .5, .9, 2, 1.6)))
    g.four(112, 2, .8, skip=(1, 3)); g.four(120, 1, .9); g.hats(104, 4, .6, sixt=False); g.hats(120, 2, .8)
    for i in range(8): g.kick.audio.append((124 + i * .5, kick(.6 + .04 * i))); g.kicks.append(124 + i * .5)
    g.roll(124, 3.5, 34, 92, .25); g.fx.audio.append((120, riser(3.75, 50, 74, .7)))
    # tune
    tune = parse(0, A1) + parse(16, A2) + parse(32, A1, 1.0) + parse(48, A3, 1.0)
    hi = parse(64, B1) + parse(80, B2)
    sing(u.lead, tune + hi, L)
    for t, c in ((7, 'Ebmaj7'), (15, 'F'), (23, 'Ebmaj7'), (39, 'Ebmaj7'), (47, 'F'), (55, 'Ebmaj7')): u.answer(t, c, 96, brass=t > 8)
    smp(u.tp, parse(32, A1) + parse(48, A3), 84, 0, ch, 3)
    for t, ns in ((30, "F#4/.25 A4/.25 C5/.25 D5/.25 r/.25 D5/.25' F#5/.5'!"),): smp(u.br, parse(t, ns), 100)
    smp(u.st, parse(32, "Bb5/4 | G5/2 Bb5/1.75 r/.25 | F5/4 | A5/2 C6/2 | D6/4 | Bb5/2 G5/2 | G5/2 Eb5/2 | A4/.25 C5/.25 D5/.25 F#5/.25 A5/.25 C6/.25 D6/.25 F#6/.25 A6/1.5 r/.5"), 78)
    smp(u.st, hi, 88, 12); smp(u.st, hi, 80); smp(u.hn, hi, 86, -12); smp(u.vc, parse(64, "Bb3/4 | A3/4 | F3/2 A3/2 | G3/2 D4/2 | G3/4 | A3/2 C4/2 | Bb3/2 D4/2 | C4/2 A3/2"), 80)
    for i, c in enumerate(BC[:7]):
        for o in (1.5, 2.5) if i % 2 else (): u.br.hit(64 + i * 4 + o + 1, voic(c, 58, 76, 4, False), .4, 92, "'")
    for o in (0, 1.5, 3, 3.5): u.br.hit(92 + o, voic('D7', 60, 79, 4, False), .4, 104, "'!"); u.tb.hit(92 + o, [38, 50], .4, 104, "'")
    slow = "D5/3 Bb4/1 | C5/1.5 D5/1.5 F5/1 | r/1 D5/1 C5/2 | r/4 | Eb5/3 D5/1 | C5/1.5 Eb5/1.5 G5/1 | r/1 F5/1 D5/2 | r/4"
    smp(u.vib, parse(96, slow), 92); smp(u.cel, parse(96, slow), 70, 12)
    for i, c in enumerate(CC): 
        if i % 2 == 0: u.ch.hit(96 + i * 4, voic(c, 58, 75, 3), 7.8, 66)
    smp(u.st, parse(124, "D5/.25 F#5/.25 A5/.25 C6/.25 D6/.25 C6/.25 A5/.25 F#5/.25 D5/.25 F#5/.25 A5/.25 C6/.25 D6/1"), 84)
    return dict(base=(g, L), lead=(u, L))

# ================================================================ question: 12 bars to think + 3 bars of countdown (30 s)
def think():
    b = Band(); L = 60; ch = ['Gm9', 'Gm9', 'Ebmaj7', 'Ebmaj7', 'Cm9', 'Cm9', 'D7sus', 'D7', 'Ebmaj7', 'F', 'Gm9', 'D7b9']
    for s in range(24): b.tick.audio.append((s * 2, tock(s % 2)))                          # one per second: tic, toc
    for i, c in enumerate(ch):
        t = i * 4; r = root(c); q = i // 4
        for (o, m, d, a) in ((0, 0, .9, 1), (1.5, 0, .3, .7), (2.5, 7 if c not in ('D7', 'D7b9') else 0, .3, .6), (3, 12, .3, .75), (3.5, 0, .3, .6)): b.bass.audio.append((t + o, pluck(r + m, d * .5, a * .7, 900 + q * 350, 150, .14, 1.4, 3, .5) * a))
        ns = voic(c, 62, 84, 4)
        for k in range(16):
            if q == 0 and k % 2: continue
            b.seq.audio.append((t + k * .25, pluck(ns[SEQ[k] % len(ns)], .07, .7, 1100 + q * 500 + i * 40, 320, .05, 1.4, 4, .3) * [1, .4, .7, .45][k % 4]))
        b.pad.audio.append((t, pad(voic(c, 55, 74, 4), 2, 330 + q * 120, 520 + q * 260)))
        if q >= 1: b.kick.audio.append((t, kick(.7))); b.kicks.append(t); b.perc.pat(t, 1, 'o.x.o.x.o.x.o.xo', 70, 60)
        if q >= 1: b.kick.audio.append((t + 2.5, kick(.45)))
        if q >= 2: b.pz.pat(t, 1, '..x...x...x...x.', ns[1], 70); b.kick.audio.append((t + 2, kick(.6)))
        if q >= 2: b.vc.hit(t, [r + 12, r + 19], 3.9, 50 + 6 * (i - 8))
    smp(b.vib, parse(12, "r/.5 F5/1 D5/.5 C5/2") + parse(28, "r/.5 A5/1 F#5/.5 D5/2") + parse(32, "Bb5/1.5 G5/.5 F5/2 | A5/1.5 C6/.5 A5/2 | Bb5/1.5 D6/.5 A5/2 | C6/1 A5/1 F#5/2"), 66)
    # the last six seconds: a pick-up, then every second a step higher
    b.roll(48, 2, 30, 84, .25); b.fx.audio.append((48, riser(1.0, 50, 62, .6))); step = [(50, 'Gm7'), (52, 'Ebmaj7'), (54, 'F'), (56, 'F'), (58, 'D7b9')]; top = [74, 75, 77, 78, 81]
    b.tick.audio.append((48, tock(0)))
    for i, (t, c) in enumerate(step):
        r = [31, 27, 29, 30, 26][i] + 12; u = i / 4; c = ['Gm7', 'Ebmaj7', 'F', 'D7', 'D7b9'][i]
        b.tick.audio.append((t, tock(1, 1.3 + .1 * i))); b.kick.audio += [(t, kick(1)), (t + 1, kick(.8))]; b.kicks += [t, t + 1]; b.ti.hit(t, [r + 12 if r < 40 else r], 1.5, 84 + 7 * i)
        for k in range(8): b.bass.audio.append((t + k * .25, pluck(r + (12 if k % 2 else 0), .1, .8, 1300 + 450 * i, 200, .08, 2, 4, .5) * (1 if k % 2 == 0 else .7)))
        nn = voic(c, 60, 80, 4)
        b.br.hit(t, nn, .45, 84 + 6 * i, "'"); b.trm.hit(t, [top[i], top[i] - 12], 1.95, 62 + 11 * i); b.st.hit(t, [top[i]], .3, 96, "'"); b.hats(t, 0)
        for k in range(8): b.hat.audio.append((t + k * .25, hat(.3 + .1 * i, .02, 4 + k % 3)))
        if i >= 3: [b.tick.audio.append((t + o, tock(0, .9))) for o in ((1,) if i == 3 else (.5, 1, 1.5))]
    b.roll(56, 4, 26, 98, .25); b.fx.audio.append((56, riser(2.0, 50, 74, .6)))
    return dict(think=(b, L))
def tock(hi, v=1.0):
    n = int(.12 * SR); t = np.arange(n) / SR; f = 1480 if hi else 1108; x = np.sin(2 * np.pi * f * t) * np.exp(-t / .016) + .5 * np.sin(2 * np.pi * f * 2.42 * t) * np.exp(-t / .007) + .25 * noise(n, 9) * np.exp(-t / .002); return x * .5 * v

# ================================================================ the trap: a villain's strut (8 bars, loops)
def trap():
    b = Band(); L = 32
    for i in range(8):
        t = i * 4; q = i % 4; r = 31
        riff = [(0, 0), (.75, 0), (1.5, 1), (2, 0), (2.75, -2), (3.25, -1)] if q < 3 else [(0, 5), (.75, 5), (1.5, 3), (2, 1), (2.5, 0), (3, -1), (3.5, -2)]
        for o, s in riff: b.bass.audio.append((t + o, pluck(r + s, .19, 1, 1500, 170, .13, 2.4, 6, .5))); b.tb.hit(t + o, [r + s + 12], .35, 74, "'")
        b.kick.audio += [(t, kick(1)), (t + 1.5, kick(.6)), (t + 2.75, kick(.6))]; b.kicks += [t]; b.clap.audio.append((t + 2, clap(1)))
        b.hats(t, 1, .7, open_=False); b.perc.hit(t + 3.5, 56, .2, 60)
        for o in (.5, 1.25, 2.5, 3.5): b.gtr.hit(t + o, [62, 67, 70] if q != 3 else [63, 68, 72], .2, 66, "'")
        b.pad.audio.append((t, pad((55, 58, 62) if q != 2 else (56, 60, 63), 2, 300, 900)))
    mel = "r/2 D5/.5 Eb5/.5 D5/.5 Bb4/.5 | G4/1.5 r/2.5 | r/2 C5/.5 D5/.5 C5/.5 Ab4/.5 | F#4/1.5 r/2.5"
    for k in (0, 16): smp(b.vib, parse(k, mel), 76); smp(b.pz, parse(k, mel), 84)
    b.trm.hit(28, [62, 66], 3.9, 60); b.pew(15, 60, .5, 20, .7); b.pew(31, 67, .5, 24, .7)
    return dict(trap=(b, L))

# ================================================================ one-shot pieces of the show
def opening():                                           # launch, impact, fanfare; the theme comes in at beat 9
    b = Band(); L = 9
    b.fx.audio.append((0, riser(.5, 43, 67, 1.1))); b.roll(0, 1, 50, 110, .125); b.ti.hit(0, [38], .9, 80); hit(b, 1, 'Gm7', 112)
    for i, m in enumerate((67, 70, 74, 77, 79, 82, 86, 89)): b.cel.hit(2 + i * .25, [m], .6, 80); b.vib.hit(2 + i * .25, [m], .6, 70)
    smp(b.tp, parse(3, "D5/.75! F5/.75! G5/.5 Bb5/1.5! A5/.5 | F#5/.5' A5/.5' D6/1!"), 104, 0, ['Gm7', 'Gm7', 'D7'], 3); smp(b.tb, parse(3, "G3/1.5 Eb3/.5 F3/1.5 F3/.5 | D3/.5' D3/.5' D3/1"), 100); b.ch.hit(1, [62, 67, 70, 74], 3.5, 86); b.st.hit(5, [70, 77, 82], 2, 84)
    for t in (3, 4, 5, 6, 7, 7.5): b.kick.audio.append((t, kick(.9)))
    for t in (4, 6): b.clap.audio.append((t, clap(1)))
    b.roll(8, 1, 50, 104, .125); b.pew(8, 74, .24); b.pew(8.5, 67, .24)
    return b, L
def hit(b, t, ch, v=112, long=2.0, low=True):
    b.kick.audio.append((t, kick(1.1))); b.crash(t, min(120, v)); ns = voic(ch, 58, 77, 4, False); b.br.hit(t, ns, long, v, '!'); b.hn.hit(t, [n - 12 for n in ns[1:3]], long, v); 
    if low: b.ti.hit(t, [root(ch) + (12 if root(ch) < 36 else 0)], 2, v); b.bass.audio.append((t, pluck(root(ch), long * .4, 1, 1400, 200, .3, 1.4, 4, .8)))
def qopen():                                             # 2 s: tile, flight, card, lamps, and the clock starts on the next downbeat
    b = Band(); L = 4
    b.vib.hit(0, [74], .4, 100); b.vib.hit(.25, [79], 1, 104); b.fx.audio.append((0, zap(86, 55, .55, .5, 3)[:, None] * [[1, 1]])); b.fx.audio.append((0, sweep(.7, 3200, 300, 1.4, 5, .3)[:, None] * [[.8, 1]])); b.pew(0, 79, .3, 24, .8)
    b.kick.audio.append((1.25, kick(.9))); b.br.hit(1.25, voic('Gm7', 58, 75, 4), .4, 92, "'"); b.ch.hit(1.25, [62, 67, 70], 2, 62)
    for i, m in enumerate((62, 65, 67, 70, 72, 74, 77)): b.cel.hit(1.5 + i * .25, [m + 12], .4, 66 + 4 * i); b.seq.audio.append((1.5 + i * .25, pluck(m, .1, .8, 2400, 400, .07)))
    b.kit.hit(3.5, 38, .2, 60); b.kit.hit(3.75, 38, .2, 78); b.bass.audio.append((3.5, pluck(38, .2, .7, 900, 150)))
    return b, L
def suspense():                                          # 1.5 s: climbs for 2.5 beats and leaves half a beat of nothing
    b = Band(); L = 3
    b.roll(0, 2.5, 22, 118, .125); b.fx.audio.append((0, riser(1.25, 50, 74, 1.15)))
    for i in range(20): b.ti.hit(i * .125, [38], .125, 44 + 3 * i)
    b.trm.hit(0, [62, 69], 1.2, 62); b.trm.hit(1.25, [66, 74], 1.2, 104); b.vc.hit(0, [38, 45], 2.45, 90)
    for i in range(10): b.bass.audio.append((i * .25, pluck(38 + (i // 2), .1, .8, 700 + 260 * i, 200, .08, 2)))
    return b, L
def reveal():
    b = Band(); hit(b, 0, 'Bb6', 100, 1.5); b.ch.hit(0, [65, 70, 74, 77], 2.4, 92)
    for i, m in enumerate((74, 77, 82, 86, 89)): b.cel.hit(i * .125, [m], 1, 92); b.vib.hit(i * .125, [m - 12], 2, 84)
    b.fx.audio.append((0, zap(62, 86, .3, .5, 4))); return b, 4
def correct():                                           # pick-up in sixteenths, and "TRI-vi-a!" lands when the points explode (beat 1)
    b = Band()
    smp(b.tp, parse(0, "D5/.25 F5/.25 G5/.25 A5/.25"), 100); smp(b.vib, parse(0, "D5/.25 F5/.25 G5/.25 A5/.25"), 96); b.roll(0, 1, 40, 84, .25)
    hit(b, 1, 'Bb6', 108, .7); smp(b.tp, parse(1, "D5/.75! F5/.75! Bb5/2!"), 112, 0, ['Bb6'], 3); smp(b.st, parse(1, "D6/.75 F6/.75 Bb6/2"), 90); smp(b.tb, parse(1, "Bb3/.75 F3/.75 Bb2/2"), 104); smp(b.br, parse(1.75, "F4/.75 Bb4/2"), 100)
    b.kick.audio.append((2.5, kick(1))); b.crash(2.5, 92); b.answer(3.5, 'Bb6', 0, brass=False)
    for i, m in enumerate((82, 86, 89, 94)): b.cel.hit(2.5 + i * .25, [m], .8, 84)
    return b, 5
def wrong():                                             # the robot runs out of battery
    b = Band(); p = b.fx
    for t, a, c, d in ((0, 67, 66, .22), (.5, 65, 64, .22), (1, 63, 50, .75)): p.audio.append((t, zap(a, c, d, .9, 2, .5)))
    b.tb.hit(0, [55, 58], .4, 92); b.tb.hit(.5, [53, 57], .4, 90); b.tb.hit(1, [48, 51], 1.3, 92, 'v'); b.pz.hit(0, [67], .3, 80); b.pz.hit(.5, [65], .3, 80); b.pz.hit(1, [63], .3, 80); b.kick.audio.append((1, kick(.7))); b.bass.audio.append((1, pluck(31, .6, .8, 600, 140, .2, 1.2)))
    return b, 3.5
def timeup():                                            # final hit of the countdown: two alarm calls and a gong
    b = Band(); hit(b, 0, 'Gm', 112, .6); b.bel.hit(0, [55, 67], 3, 104)
    for t in (0, .75): b.fx.audio.append((t, pluck(63, .26, 1, 3500, 900, .4, 1.6, 12, .9, .6) * .9)); b.fx.audio.append((t + .375, pluck(62, .1, 1, 3000, 900, .3, 1.6, 12, .9, .6) * .9))
    b.tb.hit(1.5, [43, 50], 1.8, 104, 'v'); b.kick.audio.append((1.5, kick(1))); return b, 4
def traphit():
    b = Band(); b.kick.audio.append((0, kick(1.2, .3))); b.crash(0, 104); b.ti.hit(0, [31], 3, 118); b.tb.hit(0, [31, 38, 43], 2.6, 118, 'v'); b.hn.hit(0, [56, 61, 67], 2.4, 108); b.ch.hit(0, [55, 56, 61], 3, 96); b.trm.hit(0, [67, 68, 73], 3, 92)
    b.fx.audio.append((0, zap(88, 31, 1.1, .9, 3, .5))); b.bass.audio.append((0, pluck(31, 1.4, 1, 1800, 120, .5, 2, 9, 1.2))); b.roll(3, 1, 30, 80, .25, 43); return b, 4
def wheel():                                             # 4.5 s: lever, spin that loses speed with the wheel, stop on beat 8, one beat of silence
    b = Band(); L = 9
    b.kit.hit(0, 37, .2, 120); b.perc.hit(0, 56, .2, 110); b.fx.audio.append((0, riser(.5, 43, 62, .8))); b.vib.hit(0, [74, 79], .5, 96); b.pew(0, 50, .4, -12, .8); b.roll(.5, .5, 50, 90, .125)
    pos = [1 + .25 * i for i in range(12)] + [4 + .375 * i for i in range(4)] + [5.5, 6, 6.5, 7.25]; up = (67, 70, 74, 77, 69, 72, 75, 79, 70, 74, 77, 81, 72, 75, 79, 82, 74, 78, 81, 84)
    for k, (t, m) in enumerate(zip(pos, up)): b.seq.audio.append((t, pluck(m, .11, 1, 3400, 500, .08, 1.6, 6, .2))); b.pz.hit(t, [m], .2, 92); b.cel.hit(t, [m + 12], .3, 60)
    for t in (1, 2, 3, 4, 5.5, 7.25): b.kick.audio.append((t, kick(1)))
    for t in (2, 4): b.clap.audio.append((t, clap(1.1)))
    for i in range(12): b.hat.audio.append((1 + i * .25, hat(.6, .02, 4 + i % 3)))
    for t, r in ((1, 31), (2, 33), (3, 34), (4, 36), (5.5, 38), (7.25, 38)): b.bass.audio.append((t, pluck(r, .2, 1, 1500, 180, .12, 2))); 
    b.trm.hit(1, [67, 74], 1.9, 60); b.trm.hit(3, [69, 75], 1.9, 74); b.trm.hit(5, [70, 77], 1.4, 88); b.trm.hit(6.5, [72, 78], 1.45, 104); b.roll(5, 3, 24, 92, .125)
    b.perc.hit(8, 76, .2, 127); b.kit.hit(8, 37, .2, 120); b.kick.audio.append((8, kick(.8))); b.vib.hit(8, [74], .25, 100)      # clack
    return b, L
def wagerwin():
    b = Band(); hit(b, 0, 'Bb6', 112, .6); smp(b.tp, parse(0, "Bb5/.75! A5/.25 Bb5/.5' D6/2!"), 114, 0, ['Bb6'], 3); smp(b.st, parse(0, "Bb6/1 r/.5 D6/2"), 92); b.kick.audio.append((1.5, kick(1))); b.crash(1.5, 100); b.tb.hit(1.5, [46, 53], 2, 104); b.answer(3, 'Bb6', 0, brass=False)
    for i in range(10): b.cel.hit(1.5 + i * .125, [(82, 86, 89, 94)[i % 4]], .4, 90 - 3 * i)
    return b, 5
def wagerlose():
    b = Band(); hit(b, 0, 'D7b9', 100, .5); smp(b.tb, parse(.75, "F#3/.5 F3/.5 E3/.5"), 100); b.tb.hit(2.25, [39, 46], 1.5, 104, 'v'); b.hn.hit(2.25, [51, 55], 1.4, 90, 'v'); b.fx.audio.append((.75, zap(74, 43, 1.3, .7, 2, .4))); b.kick.audio.append((2.25, kick(.8))); return b, 5
def dbl(n):                                              # x2 has two hits, x3 has three; then the glitter
    b = Band(); tops = [74, 77, 82][-n:]
    for i, m in enumerate(tops): hit(b, i * .75, 'Bb6', 108, .5 if i < n - 1 else 2, i in (0, n - 1)); b.tp.hit(i * .75, under('Bb6', m, 3), .5 if i < n - 1 else 2, 112, '!'); b.pew(i * .75, 79 + 3 * i, .25, 12, .6)
    e = (n - 1) * .75
    for i in range(12): b.cel.hit(e + .25 + i * .125, [(74, 77, 79, 82, 86, 89, 91, 94)[min(7, i)]], .4, 92 - 3 * i)
    b.ch.hit(e, [65, 70, 74], 2.5, 84); return b, e + 4
def steal():                                             # tiptoe, grab, and away
    b = Band()
    for t, m in ((0, 55), (.5, 56), (1, 55), (1.5, 54)): b.pz.hit(t, [m, m + 12], .3, 100); b.bass.audio.append((t, pluck(m - 24, .1, .8, 900, 150)))
    b.fx.audio.append((1.9, zap(60, 91, .35, .8, 2, .3))); b.br.hit(2.75, voic('Gm7', 60, 78, 4, False), .4, 108, "'!"); b.kick.audio.append((2.75, kick(1))); b.clap.audio.append((2.75, clap(1.3))); b.vib.hit(3, [79], .3, 90); b.vib.hit(3.25, [82], .8, 90); return b, 5
def finale():                                            # 1.5 s of climb, the trophy lands on beat 3, eight bars in glory
    b = Band(); L = 35; ch = ['Eb', 'F', 'Gm7', 'Gm7', 'Eb', 'F', 'G', 'G']
    b.roll(0, 3, 40, 116, .125); b.fx.audio.append((0, riser(1.5, 43, 67, 1.0))); smp(b.tp, parse(0, "Bb4/.5 C5/.5 D5/.5 F5/.5 G5/.5 A5/.5"), 104); smp(b.hn, parse(0, "Bb3/.5 C4/.5 D4/.5 F4/.5 G4/.5 A4/.5"), 100)
    for i in range(24): b.ti.hit(i * .125, [41], .125, 50 + 2 * i)
    m1 = "Bb5/1.5! G5/.5 F5/.75 G5/.75 A5/1! | r/.5 F5/.5 C5/1.5 r/1 | D5/1.5! Bb4/.5 C5/.75 D5/.75 F5/1! | r/.5 D5/.5 G5/1.5 r/1 | Bb4/1! C5/1 D5/1 Eb5/1 | F5/1.5! G5/.5 A5/2 | B5/1.5! D5/.5 G5/.75 A5/.75 D6/5!"
    nt = [(t, d, m, v) for t, d, m, v in parse(3, m1)]; cc = lambda t: ch[min(7, int((t - 3 + .5) // 4))]
    sing(b.lead, nt, L)
    for (t, d, m, v) in nt: b.tp.hit(t, under(cc(t), m, 3), d, int(104 * v)); b.st.hit(t, [m, m + 12], d, 92); b.hn.hit(t, [m - 12], d, 94)
    b.four(3, 6); b.backbeat(3, 6); b.hats(3, 6); b.disco(3, ch[:6]); b.arp(3, ch[:6], 1, cut=3200); b.pads(3, ch, 700, 2200)
    for t in (3, 11, 19, 27): b.crash(t, 104)
    for i, c in enumerate(ch): b.ch.hit(3 + i * 4, voic('Gm' if c == 'Gm7' else c, 60, 77, 4), 3.9, 86); b.ti.hit(3 + i * 4, [root(c) + (12 if root(c) < 36 else 0)], 1.5, 100)
    b.answer(10, 'F'); b.answer(18, 'Gm7')
    for o in (0, 1.5, 2.25, 3): b.br.hit(27 + o, [59, 62, 67, 71], .4 if o < 3 else 4, 112, '!'); b.tb.hit(27 + o, [43, 50], .4 if o < 3 else 4, 110); b.kick.audio.append((27 + o, kick(1.1)))
    b.bass.audio += [(27, pluck(31, 1, 1, 1500, 180, .3)), (30, pluck(31, 2, 1, 1500, 180, .5, 1.4, 4, 1.5))]; b.roll(27, 3, 40, 100, .125); b.crash(30, 116)
    for i in range(24): b.cel.hit(30 + i * .125, [(79, 83, 86, 91, 95, 91, 86, 83)[i % 8]], .3, 86 - i)
    return b, L
SHOW = dict(opening=opening, qopen=qopen, suspense=suspense, reveal=reveal, correct=correct, wrong=wrong, timeup=timeup, traphit=traphit, wheel=wheel, wagerwin=wagerwin, wagerlose=wagerlose, x2=lambda: dbl(2), x3=lambda: dbl(3), steal=steal, finale=finale)

# ================================================================ effects: same instruments, notes of the same key
def ui(f):
    def g(): b = Band(); L = f(b); return b, L or 1
    return g
def _vib(b, ns, v=90, gap=.125, cel=True):
    for i, m in enumerate(ns): b.vib.hit(i * gap * 2, [m], .5, v); cel and b.cel.hit(i * gap * 2, [m + 12], .4, v - 20)
@ui
def select(b): _vib(b, (74, 79), 84, .06); b.seq.audio.append((0, pluck(74, .05, .8, 3000, 500, .04))); return 1
@ui
def close(b): _vib(b, (79, 74), 74, .06); return 1
@ui
def turn1(b): _vib(b, (74, 79), 88, .125); b.pz.hit(0, [62], .3, 80); return 1.5
@ui
def turn2(b): _vib(b, (77, 82), 88, .125); b.pz.hit(0, [65], .3, 80); return 1.5
@ui
def bet(b):                                             # a team dares to bet
    for i, m in enumerate((62, 67, 70, 74)): b.seq.audio.append((i * .25, pluck(m, .1, 1, 3200, 400, .08))); b.vib.hit(i * .25, [m + 12], .4, 90)
    b.br.hit(1, voic('Gm7', 60, 77, 3), .4, 88, "'"); return 2
@ui
def chip(b): b.vib.hit(0, [67], .3, 86); b.perc.hit(0, 76, .1, 60); return .5
@ui
def peg(b): b.tick.audio.append((0, tock(0, 1.2))); b.seq.audio.append((0, pluck(74, .045, 1, 3600, 700, .03, 1.4, 3))); return .5
@ui
def tick1(b): b.tick.audio.append((0, tock(1, 1.2))); b.kick.audio.append((0, kick(.7))); b.pz.hit(0, [74], .2, 84); return .5
@ui
def swap(b): b.fx.audio.append((0, sweep(.35, 2800, 600, 1.4, 5, .3))); b.fx.audio.append((.7, sweep(.3, 600, 2600, 1.4, 6, .5))); [b.vib.hit(.5 + i * .25, [m], .5, 88) for i, m in enumerate((70, 74, 77))]; b.kit.hit(1.5, 38, .1, 60); b.kit.hit(1.75, 38, .1, 80); return 2
@ui
def reset(b): b.fx.audio.append((0, zap(86, 43, .7, .8, 3))); b.fx.audio.append((0, sweep(.7, 5000, 300, 1.2, 7, .2))); [b.cel.hit(.75 + i * .125, [m], .3, 80) for i, m in enumerate((67, 70, 74, 79, 82))]; return 2
@ui
def pick(b): b.vib.hit(0, [74], .4, 100); b.vib.hit(.25, [79], 1, 104); b.pew(0, 79, .3, 24, .8); return 1
@ui
def card(b): _vib(b, (70, 74, 77), 88, .0625); b.ch.hit(0, [62, 67, 70], 1, 60); b.kit.hit(.5, 38, .1, 56); b.kit.hit(.75, 38, .1, 76); return 1
@ui
def spinstart(b): b.kit.hit(0, 37, .2, 120); b.perc.hit(0, 56, .2, 110); b.vib.hit(0, [74, 79], .5, 96); b.pew(0, 50, .4, -12, .8); return 1
@ui
def applause(b):
    c = Part('crowd', 0, 126, -6, 0, plate=.12, room=.3, lo=250, hi=9500, wide=1.5, hum=0); c.hit(0, [60, 64, 57], 8, 110); b.crowd = c; return 8
FX = dict(select=select, close=close, turn1=turn1, turn2=turn2, bet=bet, chip=chip, peg=peg, tick1=tick1, swap=swap, reset=reset, pick=pick, card=card, spinstart=spinstart, applause=applause)
