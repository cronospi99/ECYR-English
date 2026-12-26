"""The shorter cues: beds to work with, the last ten seconds, the wheel, the podium… all in the same key and tempo."""
from score import *
def bass(kind='up', lvl=-3):
    lvl -= 2.5; return Part('upright', 0, 32, lvl, 0, plate=0.02, room=0.12, lo=52, hi=4200, drive=0.3, wide=0.2, hum=0.004) if kind == 'up' else Part('bass', 0, 34, lvl, 0, plate=0.02, room=0.1, lo=52, hi=3800, drive=0.35, wide=0.2, hum=0.004)
VIB = lambda l=0, pan=-0.18, n='vibes': Part(n, 0, 11, l, pan, plate=0.3, echo=0.1, room=0.08, lo=160, hi=11000)
FL = lambda l=-4: Part('flute', 0, 73, l, 0.25, plate=0.3, room=0.12, lo=250)
HM = lambda l=-6: Part('harmon', 0, 59, l, 0.4, plate=0.22, room=0.2, lo=300, hi=9000)
TP = lambda l=0: Part('trumpets', 0, 56, l, 0.18, plate=0.22, room=0.25, lo=200, hi=8500, drive=0.2)
BR = lambda l=-3: Part('section', 0, 61, l, -0.1, plate=0.2, room=0.25, lo=160, hi=8000, drive=0.2)
BN = lambda l=-5: Part('bones', 0, 57, l, -0.35, plate=0.15, room=0.25, lo=90, hi=6500, drive=0.2)
BS_ = lambda l=-8: Part('bari', 0, 67, l, -0.12, plate=0.08, room=0.2, lo=70, hi=5000, drive=0.25)
OG = lambda l=-2: Part('organ', 0, 17, l, 0.2, plate=0.15, room=0.15, lo=150, hi=6500, drive=0.45)
OC = lambda l=-9: Part('organcomp', 0, 16, l, 0.45, plate=0.12, room=0.15, lo=220, hi=5500, drive=0.4)
PZ = lambda l=-6: Part('pizz', 0, 45, l, 0.35, plate=0.25, room=0.2, lo=200)
ST = lambda l=-9: Part('strings', 20, 49, l, 0, plate=0.4, room=0.15, lo=220, hi=9000, wide=1.4)
TR = lambda l=-10: Part('tremolo', 20, 44, l, 0, plate=0.4, room=0.15, lo=220, hi=9000, wide=1.4)
HP = lambda l=-7: Part('harp', 0, 46, l, -0.45, plate=0.35, room=0.1, lo=200)
TM = lambda l=-5: Part('timpani', 0, 47, l, 0, plate=0.2, room=0.2, lo=45)
GT = lambda l=-9: Part('guitar', 0, 26, l, -0.5, plate=0.12, room=0.15, lo=180, hi=5500)
NY = lambda l=-6: Part('nylon', 0, 24, l, -0.4, plate=0.2, room=0.12, lo=130, hi=7500)
SG = lambda l=-2: Part('surf', 0, 27, l, -0.2, plate=0.5, room=0.1, lo=110, hi=6000, drive=0.3, trem=0.45)
BA = lambda l=-5: Part('ba', 0, 52, l, 0, plate=0.3, room=0.2, lo=200, hi=8000, wide=1.3)
CL = lambda l=-1: Part('clarinet', 0, 71, l, 0.2, plate=0.25, room=0.15, lo=130, hi=7000)
FG = lambda l=-2: Part('bassoon', 0, 70, l, -0.3, plate=0.15, room=0.2, lo=80, hi=5000)
CE = lambda l=-5: Part('celesta', 0, 8, l, 0.4, plate=0.35, echo=0.15, room=0.1, lo=300)
XY = lambda l=-6: Part('xylo', 0, 13, l, 0.3, plate=0.2, room=0.2, lo=300)
TH = lambda l=-4: Part('theremin', 0, 0, l, 0.12, plate=0.45, echo=0.2, room=0.05, lo=200, hi=6000)
FX = lambda l=-12, pan=0.0, n='fx', **k: Part(n, 0, 0, l, pan, plate=k.get('plate', 0.12), room=k.get('room', 0.2), lo=k.get('lo', 60), hi=12000)

W = ['F69', 'F69', 'G/F', 'G/F', 'Dm9', 'Dm9', 'Gm9', 'C13']
def stabs(p, at, cs, pat, lo=57, hi=74, v=76, n=4, tr=0, d=0.3):
    for b, c in enumerate(cs):
        for o in pat: p.hit(at + b * 4 + o, [m + tr for m in voicing(c, lo, hi, n)], d, v, "'")
def d_write():
    """Everybody writes: a quiet two-beat with typewriters in the rhythm section."""
    k = Kit(drums=-7, cymb=-15, bong=-8, shk=-13); L = 64; cs = W * 2; b = bass(lvl=-2); tumbao(b, 0, cs, 82, 'two')
    k.d.pat(0, 16, 'x....... x.......', 36, 66); k.d.pat(0, 16, '....x... ....x...', 37, 60); k.martillo(0, 16, 60); k.shake(0, 16, 48)
    ty = FX(-8, 0.35, 'typewriter', lo=500, room=0.3); keys = [key(i) for i in range(7)]
    for bar in range(16):
        for i, c in enumerate(('x.xx.xx.x.xx....', 'x.xx.x.xx.x.x...', 'xx.x.xx.x.xx.x..', 'x.xxx.x.........')[bar % 4]):
            if c == 'x': ty.audio.append((bar * 4 + i * .25, keys[(i * 5 + bar) % 7] * (1 if i % 4 == 0 else 0.62)))
    be = Part('ding', 128, 0, -16, 0.5, plate=0.3, room=0.2, lo=900); [be.hit(q * 16 + 14, 81, 1.5, 80) for q in range(4)]
    vz = VIB(-3); vz.seq(0, "r/12 r/3 C5/.5 D5/.5 | A5/1.5 G5/2.5 | r/8 r/4 | r/3 A4/.5 C5/.5 | D5/1.5 C5/2.5", 66); vz.seq(32, "r/3 C5/.5 D5/.5 | F5/1.5 E5/2.5 | r/3 C5/.5 D5/.5 | B5/1.5 A5/2.5 | r/12 | r/2 A5/.5 G5/.5 E5/.5 D5/.5", 66)
    pz = PZ(-7); stabs(pz, 0, cs, (0.5, 1.5, 3), 64, 80, 66, 3); return k.parts + [b, ty, be, vz, pz], L
DR = ['Bbmaj9', 'Bbm6', 'Am7', 'D7b9', 'Gm9', 'C13', 'F69', 'F69']
def d_draw():
    """Everybody draws: a bossa with brushes, nylon guitar and a far-away flute."""
    k = Kit(drums=-7, cymb=-13, shk=-10, cong=-10, jazz=40); L = 64; cs = DR * 2; b = bass(lvl=-2); tumbao(b, 0, cs, 80, 'bossa')
    k.d.pat(0, 16, 'x.....x. x.....x.', 36, 58); k.d.pat(0, 16, ['x..x..x. ..x..x..'], 37, 58); k.c.pat(0, 16, 'x.x.x.x. x.x.x.x.', 42, 52); k.shake(0, 16, 52); k.congas(0, 16, 54)
    ny = NY(-3)
    for i, c in enumerate(cs):
        w = voicing(c, 53, 69, 4)
        for o, d in ((0, .9), (1, .4), (1.5, .9), (2.5, .4), (3, .9)): ny.hit(i * 4 + o, w, d, 70 if o in (0, 1.5) else 62)
    fl = FL(-2); fl.seq(0, "F5/3~ D5/1 | G5/3~ F5/1 | E5/3~ C5/1 | F#5/2~ Eb5/2 | D5/3~ F5/1 | E5/1.5 A5/2.5~ | r/3 C5/.5 D5/.5 | A5/1.5 G5/2.5~", 72)
    vz = VIB(-3); vz.seq(32, "r/1 F5/.5 A5/.5 C6/2 | r/1 F5/.5 G5/.5 Db6/2 | r/1 E5/.5 G5/.5 C6/2 | r/1 Eb5/.5 F#5/.5 A5/2 | r/1 D5/.5 F5/.5 Bb5/2 | r/1 E5/.5 A5/.5 D6/2 | r/3 C5/.5 D5/.5 | A5/1.5 G5/2.5", 62)
    s = ST(-12); [s.hit(i * 4, voicing(c, 62, 79, 3), 3.95, 60, '~') for i, c in enumerate(cs)]; return k.parts + [b, ny, fl, vz, s], L
DD = ['Dm9', 'G13', 'Dm9', 'G13', 'Bbmaj9', 'Am7', 'Gm9', 'C13']
def d_describe():
    """Everybody looks at a drawing and wonders: clarinet asks, bassoon and celesta answer."""
    k = Kit(drums=-7, cymb=-15, bong=-9, shk=-13); L = 64; cs = DD * 2; b = bass(lvl=-2); tumbao(b, 0, cs, 82, 'two')
    k.d.pat(0, 16, 'x....... ..x.....', 36, 62); k.d.pat(0, 16, '....x... ....x...', 37, 66); k.c.pat(0, 16, 'x..xx..x x..xx..x', 42, 48); k.martillo(0, 16, 56)
    cl = CL(-1); fg = FG(-3); ce = CE(-6)
    cl.seq(0, "D4/.5 F4/.5 A4/.5' r/.5 C5/1 B4/1 | r/4 | D4/.5 F4/.5 A4/.5' r/.5 D5/1 C5/1 | r/4 | D5/1 C5/.5 Bb4/.5 A4/1 F4/1 | E4/1 G4/.5 A4/.5 C5/2 | Bb4/1 A4/.5 G4/.5 F4/1 D4/1 | E4/2 r/2", 72)
    fg.seq(4, "r/1 D3/.5 F3/.5' G3/.5' B3/.5 A3/1 | r/5 D3/.5 F3/.5' B3/.5' A3/.5 G3/1", 74); fg.seq(32, "D3/.5 F3/.5 A3/.5' r/.5 C4/1 B3/1 | r/4 | D3/.5 F3/.5 A3/.5' r/.5 D4/1 C4/1 | r/4", 74)
    ce.seq(36, "r/1 D6/.5 B5/.5 A5/.5 F5/.5 G5/1 | r/5 D6/.5 F6/.5 B5/.5 A5/.5 G5/1", 66); cl.seq(48, "D5/1 C5/.5 Bb4/.5 A4/1 F4/1 | E4/1 G4/.5 A4/.5 C5/1 A4/1 | D5/1 C5/.5 Bb4/.5 D5/1 F5/1 | E5/3 r/1", 72)
    g = GT(-11); stabs(g, 0, cs, (1.5, 3.5), 55, 70, 64); return k.parts + [b, cl, fg, ce, g], L
HU = ['Dm7', 'Em7b5', 'Fmaj', 'F#dim', 'Gm7']
def hurry(game):
    """The last ten seconds: five bars that climb (D E F F# G C) and land on the exact second zero."""
    d = game == 'd'; k = Kit(drums=-2, cymb=-9, bong=-5) if d else Kit(drums=0, cymb=-8, tam=-9, jazz=8); L = 20; b = bass('up' if d else 'el', -1)
    for i, r in enumerate((38, 40, 41, 42)): [b.hit(i * 4 + j * .5, r if j % 4 != 3 else r + (7 if i != 1 else 6), .42, 84 + i * 4 + (8 if j % 4 == 0 else 0)) for j in range(8)]
    [b.hit(16 + j * .5, 43 if j < 4 else 36, .42, 104) for j in range(8)]; b.hit(20, 41, 0.5, 112)
    for i in range(20): k.b.hit(i, 60, .2, 74 + i); k.b.hit(i + .25, 60, .2, 54 + i); k.b.hit(i + .5, 61, .2, 72 + i); k.b.hit(i + .75, 60, .2, 56 + i)
    k.d.pat(0, 4, 'x...x... x...x...', 36, 78); k.d.pat(0, 4, '....x... ....x...', 38 if not d else 37, 76); k.c.pat(0, 5, 'x.x.x.x. x.x.x.x.', 42, 66)
    for i in range(16): k.d.hit(16 + i * .25, 38, .2, 52 + i * 4)
    os_ = VIB(-1) if d else OG(-2); x2 = PZ(-5) if d else SG(-4)
    for i, c in enumerate(HU + []):
        w = [m for m in range(60 + i, 86) if m % 12 in CH[c]][:5]
        for j in range(8 if i < 4 else 4): m = w[[0, 1, 2, 3, 2, 3, 1, 2][j]]; os_.hit(i * 4 + j * .5, m, .45, 72 + i * 5); x2.hit(i * 4 + j * .5, m - 12, .4, 72 + i * 5, "'")
    w = [m for m in range(66, 90) if m % 12 in CH['C7#9']]
    for j in range(4): os_.hit(18 + j * .5, w[j + 1], .45, 98); x2.hit(18 + j * .5, w[j + 1] - 12, .4, 98, "'")
    br = BR(-1); tp = HM(-3) if d else TP(-1)
    for i, c in enumerate(HU[:4]):
        for o in ((0,), (0, 1.5), (0, 1.5, 3), (0, 1.5, 2.5, 3.5))[i]: br.hit(i * 4 + o, voicing(c, 55 + i, 74 + i, 4), .4, 80 + i * 6, "'"); 
    for j, c in enumerate(('Gm7', 'Gm7', 'C7#9', 'C7#9')): br.hit(16 + j, block(c, 70 + j if c == 'Gm7' and j == 0 else (74, 74, 75, 76)[j], 4), .45, 100 + j * 3, "'!"); tp.hit(16 + j, (74, 77, 75, 76)[j], .45, 96, "'")
    tm = TM(-4); [tm.hit(16 + j * .25, 43 if j < 8 else 36, .3, 60 + j * 4) for j in range(16)]
    t = TH(-6); t.audio.append((8, theremin([(0, 4, 69, .25), (4, 4, 72, .5), (8, 2, 77, .8), (10, 1.9, 82, 1)], glide=0.5)))
    wb = Part('tictoc', 128, 0, -5, 0.1, plate=.05, room=.25, lo=300, hum=0); [wb.hit(i * 2, 76 if i % 2 == 0 else 77, .1, 104) for i in range(10)]     # the game clock: one per second
    top = block('F69', 81, 5)
    for p, ns, fl in ((br, [m - 12 for m in top], "'!"), (tp, top[:2], "'!"), (os_, [77, 81, 84], ''), (x2, [65, 69], ''), (tm, [41], '')): p.hit(20, ns, .6 if fl else 1.5, 112, fl)
    k.crash(20, 112); k.d.hit(20, 38, .3, 112); return k.parts + [b, os_, x2, br, tp, tm, wb] + ([t] if d else []), L
def d_hurry(): return hurry('d')
def y_hurry(): return hurry('y')
def d_reveal():
    """The album opens: tiptoe bass, snaps and a muted trumpet that says 'what?'."""
    k = Kit(drums=-5, cymb=-13, bong=-8); L = 32; cs = ['Dm9', 'G13'] * 4; b = bass(lvl=0)
    for i in range(4): b.seq(i * 8, "D2/1 F2/.5' G2/.5 A2/1 C3/.5' B2/.5 | G2/1 B2/.5' D3/.5 F3/1 E3/.5' C#3/.5", 88)
    k.d.pat(0, 8, 'x....... x.....x.', 36, 64); k.d.pat(0, 8, '....X... ....X...', 37, 78); k.c.pat(0, 8, 'x..xx..x x..xx..x', 42, 54); k.martillo(0, 8, 62)
    h = HM(-5); h.seq(12, "r/1.5 F4+B4/.5' D4+A4/1.5v r/.5", 78); h.seq(28, "r/1.5 B4+F5/.5' A4+E5/1.5v r/.5", 78)
    t = TR(-11); [t.hit(i * 8, [65, 69, 76], 7.9, 58, '~') for i in range(4)]; g = GT(-9); stabs(g, 0, cs, (1.5, 3.5), 57, 72, 66)
    c = CE(-9); c.seq(4, "r/2 D6/.5 B5/.5 A5/1", 58); c.seq(20, "r/2 F6/.5 D6/.5 B5/1", 58); return k.parts + [b, h, t, g, c], L
def d_album():
    """Mission complete: the tune again, slow dance version."""
    k = Kit(drums=-5, cymb=-12, shk=-10, cong=-9, jazz=40); L = 64; cs = D_AC * 2; b = bass(lvl=-2); tumbao(b, 0, cs, 84, 'bossa')
    k.d.pat(0, 16, 'x.....x. x.....x.', 36, 62); k.d.pat(0, 16, ['x..x..x. ..x..x..'], 37, 62); k.c.pat(0, 16, 'x.x.x.x. x.x.x.x.', 51, 48); k.shake(0, 16, 56); k.congas(0, 16, 60)
    ny = NY(-5)
    for i, c in enumerate(cs):
        w = voicing(c, 53, 69, 4)
        for o, d in ((0, .9), (1, .4), (1.5, .9), (2.5, .4), (3, .9)): ny.hit(i * 4 + o, w, d, 70 if o in (0, 1.5) else 62)
    fl = FL(-1); fl.seq(0, D_A, 82); fl.seq(63, D_PICK, 78); vz = VIB(-1); vz.seq(31, D_PICK, 78); vz.seq(32, D_A, 82); st = ST(-7); [st.hit(i * 4, voicing(c, 60, 77, 4), 3.95, 66, '~') for i, c in enumerate(cs)]
    ba = Part('oohs', 0, 53, -9, 0, plate=0.4, room=0.1, lo=200, hi=8000, wide=1.4); [ba.hit(32 + i * 4, voicing(c, 57, 72, 3), 3.9, 66, '~') for i, c in enumerate(D_AC)]; ba.ev = [e for e in ba.ev if e[0] < 60]
    h = HM(-8); answers(h, 32, D_AC, 70); return k.parts + [b, ny, fl, vz, st, ba, h], L

# ---------------------------------------------------------------- You Draw
SPIN = [i * .125 for i in range(16)] + [2, 2.25, 2.5, 2.75, 3, 3 + 1 / 3, 3 + 2 / 3, 4, 4.5, 5]   # beats at which a pin goes by: roll, then 4-3-2-1, and it stops on 6
def y_spin():
    """The wheel: two beats of roll, then 4, 3, 2 and 1 pins per beat, and it stops on the hit."""
    k = Kit(drums=-3, cymb=-10, jazz=8); L = 6; x = XY(1); wb = Part('pins', 128, 0, -1, 0.1, plate=0.05, room=0.25, lo=300, hi=9000)
    tune = [72, 74, 77, 79] * 4 + [84, 81, 79, 77, 81, 79, 77, 79, 77, 76]
    for i, t in enumerate(SPIN): v = 62 + i * 1.5 if t < 2 else 88 + (12 if t % 1 == 0 else 0); x.hit(t, tune[i], .2, v); wb.hit(t, 76 if t % 1 == 0 else 77, .1, v)
    b = bass('el', -2); [b.hit(t, m, .8, 92) for t, m in ((0, 41), (1, 39), (2, 38), (3, 37), (4, 36), (5, 36))]
    o = OG(-6); [o.hit(t, voicing(c, 60, 78, 4), .9, 76 + int(t * 5)) for t, c in ((0, 'F7'), (1, 'F7'), (2, 'D7#9'), (3, 'D7#9'), (4, 'Gm7'), (5, 'C7#9'))]
    for i in range(24): k.d.hit(i * .25, 38, .2, 40 + i * 2.6)
    br = BR(0); tp = TP(0); br.hit(5, block('C7#9', 70, 4), .5, 96, "'"); br.hit(5.5, block('C7#9', 72, 4), .4, 104, "'"); tp.hit(5.5, [72, 76], .4, 104, "'")
    bn = BN(-3); br.hit(6, block('F69', 69, 4), 1.1, 116, 'v'); tp.hit(6, block('F69', 81, 4), 1.3, 116, '!w'); bn.hit(6, [41, 53, 60], 1.1, 112); b.hit(6, 41, 1, 112); o.hit(6, [69, 74, 77, 81], 1, 104); x.hit(6, [77, 81], .4, 110)
    k.crash(6, 114); k.d.hit(6, 38, .3, 112); tm = TM(-4); tm.hit(6, 41, 1.2, 112); return k.parts + [x, wb, b, o, br, tp, bn, tm], L
def y_choose():
    """Fifteen seconds to choose: tic-toc, snaps and an organ that waits."""
    k = Kit(drums=-5, cymb=-14, bong=-9, jazz=8); L = 32; cs = ['F69', 'Dm7', 'Gm7', 'C7sus', 'F69', 'Bb9', 'Gm7', 'C7#9']; b = bass('el', -2)
    for i, c in enumerate(cs): r = bassn(CH[c][0]); b.hit(i * 4, r, .9, 88); b.hit(i * 4 + 1.5, r + 7 if r < 36 else r - 5, .4, 78, "'"); b.hit(i * 4 + 2, r, .9, 84)
    wb = Part('tictoc', 128, 0, -5, 0.25, plate=0.08, room=0.25, lo=300); [wb.hit(i * .5, 76 if i % 2 == 0 else 77, .1, 84 if i % 2 == 0 else 66) for i in range(64)]
    k.d.pat(0, 8, 'x....... x.......', 36, 66); k.d.pat(0, 8, '....X... ....X...', 37, 72); k.martillo(0, 8, 58)
    for i in range(24): k.d.hit(26 + i * .25, 38, .2, 30 + i * 2)
    o = OG(-7); [o.hit(i * 4, voicing(c, 60, 77, 4), 3.8, 66, '~') for i, c in enumerate(cs)]; pz = PZ(-3)
    for i, c in enumerate(cs): w = voicing(c, 65, 84, 4); [pz.hit(i * 4 + j * .5, w[q % len(w)], .3, 72) for j, q in ((1, 0), (2, 1), (3, 2), (5, 3), (6, 2), (7, 1))]
    s = SG(-5); s.seq(4, "r/2 C4/.5 D4/.5' F4/1", 82); s.seq(20, "r/2 F4/.5 G4/.5' Ab4/1", 82); return k.parts + [b, wb, o, pz, s], L
def y_draw():
    """Drawing on air: the go-go keeps going, nobody sings, so the class can shout."""
    k = Kit(drums=-3, cymb=-12, tam=-12, cong=-8, jazz=8); L = 64; cs = Y_AC * 2; b = bass('el', -1); tumbao(b, 0, cs, 88, 'gogo'); k.gogo(0, 16, 82); k.tamb(0, 16, 62); k.congas(0, 16, 66)
    oc = OC(-6); stabs(oc, 0, cs, (0.5, 1.5, 2.5, 3.5), 58, 73, 74); cv = Part('clav', 0, 7, -6, -0.45, plate=0.1, room=0.12, lo=200, hi=6000, drive=0.3)
    for i, c in enumerate(cs): w = voicing(c, 53, 69, 4); [cv.hit(i * 4 + o, w[q], .2, v) for o, q, v in ((0, 0, 84), (.75, 1, 70), (1.25, 2, 74), (1.5, 1, 80), (2.25, 0, 70), (2.75, 2, 78), (3.25, 3, 72), (3.5, 2, 80))]
    h = HM(-7); h.seq(31.5, "C5/.5' | A5/2 r/1.5 D5/.5' | r/4", 74); h.seq(39.5, "D5/.5' | Bb5/2", 74); v = VIB(-6, 0.35); v.seq(4, "r/.5 C5/.5 D5/.5 A5/.5 G5/2", 70); v.seq(12, "r/.5 C5/.5 D5/.5 Ab5/.5 G5/2", 70); v.seq(52, "r/.5 C6/.5 A5/.5 F#5/.5 A5/2", 70)
    s = SG(-6); s.seq(24, "D4/.5 F4/.5 G4/.5 Bb4/.5 A4/1 G4/1 | E4/.5 G4/.5 Bb4/.5 D5/.5 C5/2", 78); s.seq(56, "D4/.5 F4/.5 G4/.5 Bb4/.5 A4/1 G4/1 | E4/.5 G4/.5 Bb4/.5 D5/.5 C5/2", 78); return k.parts + [b, oc, cv, h, v, s], L
def y_result():
    """The word was…: a brass tag and three bars that lead back to the wheel; then four calmer ones, for a host who waits."""
    k = Kit(drums=-1, cymb=-10, tam=-10, jazz=8); L = 32; cs = ['F69', 'D7#9', 'Gm7', 'C7#9'] * 2; b = bass('el', -1); tumbao(b, 0, cs, 92, 'gogo'); k.gogo(0, 8, 88); k.tamb(0, 8, 72); k.crash(0, 98)
    br = BR(-1); tp = TP(-1); og = OG(-3); oc = OC(-8); vz = VIB(-3); stabs(oc, 0, cs, (0.5, 1.5, 2.5, 3.5), 58, 73, 74); br.hit(0, block('F69', 69, 4), .8, 106, 'v'); tp.hit(0, block('F69', 77, 3), .8, 104, 'v')
    og.seq(1.5, "C5/.5' D5/.5' A5/.5 G5/1 | A5/.5' F#5/.5 r/1 A5/.5 C6/1.5 | Bb5/.5 A5/.5' G5/.5 F5/1 D5/.5' F5/1 | G5/1 Eb5/.5' E5/1.5", 88)
    for t, c in ((7, 'D7#9'), (11, 'Gm7')): br.hit(t, voicing(c, 57, 74, 4), .4, 92, "'")
    for h in (0, 16): br.hit(h + 13.5, block('C7#9', 70, 4), .4, 98, "'"); br.hit(h + 14, block('C7#9', 72, 4), 1.4, 104, '^'); k.tomfill(h + 15, 92, 4)
    vz.seq(17.5, "C5/.5 D5/.5 A5/.5 G5/1 | A5/.5 F#5/.5 r/1 A5/.5 C6/1.5 | Bb5/.5 A5/.5 G5/.5 F5/1 D5/.5 F5/1", 78); return k.parts + [b, br, tp, og, oc, vz], L
def y_podium():
    """Drum roll, the curtain, third (beat 9), second (beat 10), first (beat 12): and the tune."""
    k = Kit(drums=0, tam=-9, cymb=-8, jazz=8); I, L = 12, 64; b = bass('el', -2); sn = Part('roll', 128, 48, -3, 0, plate=0.12, room=0.3, lo=150, hi=9000, hum=0.003)
    for i in range(64): sn.hit(i * .125, 38, .12, 26 + i * .95 + (6 if i % 4 == 0 else 0))
    tm = TM(-4); [tm.hit(i * .25, 41 if i < 24 else 36, .3, 36 + i * 1.6) for i in range(32)]; hp = HP(-4); harp_gliss(hp, 6, 53, 93, 2.0, v=84)
    og = OG(-1); og.hit(2, [53, 60], 5.8, 60, '~'); br = BR(-2); tp = TP(0); bn = BN(-4); ba = BA(-5); ts = Part('tenor', 0, 66, -5, -0.3, plate=0.15, room=0.22, lo=140, hi=7000, drive=0.25); bari = BS_(-8)
    for t, c, top, d in ((8, 'F69', 72, .8), (9, 'Bb9', 74, .8), (10, 'C13', 76, .8)): tp.hit(t, block(c, top, 4), d, 104, "!'"); br.hit(t, block(c, top - 12, 4), d, 104, "!'"); bn.hit(t, [bassn(CH[c][0]) + 12], d, 104, "'"); b.hit(t, bassn(CH[c][0]), .5, 108); k.d.hit(t, 38, .3, 108); k.d.hit(t, 36, .3, 108); tm.hit(t, 36 + (CH[c][0] - 0) % 12, .6, 100); ba.hit(t, [top], .5, 100, "'")
    k.crash(8, 108)
    for i in range(3): tp.hit(11 + i / 3, block('C13', 76 + (0, 0, 3)[i], 3), .28, 104 + i * 3, "'"); k.d.hit(11 + i / 3, 38, .15, 96 + i * 6)
    at = 12; a = Y_A.rsplit('|', 1)[0]; tumbao(b, at, Y_AC * 2, 96, 'gogo'); k.gogo(at, 16, 96); k.tamb(at, 16, 82); k.congas(at, 16, 74); k.crash(at, 114); k.crash(at + 32, 98)
    harmonise(tp, at, a, ['?', '?', '?'] and Y_AC[-3:] + Y_AC, 102, 0, 4) if False else None
    t = at
    for tok in a.replace('|', ' ').split():       # brass block voicings over the A section
        n, d = tok.split('/'); fl = ''.join(c for c in d if c in "!'vw~"); du = float(re.sub(r"[!'vw~]", '', d))
        if n != 'r': tp.hit(t, block(Y_AC[int((t - at + .5) // 4) % 8], midi(n), 4), du, 100, fl)
        t += du
    og.seq(at, a, 94); ba.seq(at, a, 96); ts.seq(at, a, 92, -12); tp.hit(at + 28, block('C7#9', 75, 4), 1.4, 104); br.hit(at + 28, block('C7#9', 58, 4), 1.4, 104)
    og.seq(at + 31.5, "C5/.5'", 92); og.seq(at + 32, Y_A, 92); ts.seq(at + 32, Y_A, 88, -12)
    for q in (0, 2, 4):
        w = voicing(Y_AC[q], 55, 72, 4)
        for h in (0, 32):
            for o, f in ((2.5, "'"), (3, "'"), (3.5, 'v')): br.hit(at + h + q * 4 + o, w, .45, 98, f); bari.hit(at + h + q * 4 + o, bassn(CH[Y_AC[q]][0], 36), .45, 94, f)
    k.tomfill(at + 30, 96); k.tomfill(at + 62, 96); oc = OC(-9)
    for i, c in enumerate(Y_AC * 2): [oc.hit(at + i * 4 + o, voicing(c, 58, 73), .3, 74, "'") for o in (.5, 1.5, 2.5, 3.5)]
    return k.parts + [b, sn, tm, hp, og, br, tp, bn, ba, ts, bari, oc], I + L
