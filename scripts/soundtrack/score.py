"""The score. Two games, one family: F major, 120 BPM, straight eighths.
Pass the Doodle: a space-age boogaloo for vibraphone, flute, muted trumpets and theremin. Its hook says
the title: "Pass-the-DOO-dle" (C D | A . G). You Draw: a TV show go-go for organ, surf guitar and brass.
Its hook is the same leap in two notes: "you-DRAW!" (C | A), answered by the doodle."""
from band import *

CH = {  # pitch classes from the bass up (first one is the bass)
 'F69': [5, 9, 0, 2, 7], 'G/F': [5, 7, 11, 2, 9], 'Gm9': [7, 10, 2, 5, 9], 'C13': [0, 4, 10, 2, 9], 'Bbmaj9': [10, 2, 5, 9, 0], 'Bbm6': [10, 1, 5, 7], 'Eb9': [3, 7, 1, 5, 10],
 'Am7': [9, 0, 4, 7, 2], 'D7b9': [2, 6, 0, 3, 9], 'C7#9': [0, 4, 10, 3, 7], 'C7sus': [0, 5, 7, 10, 2], 'Dm9': [2, 5, 9, 0, 4], 'G13': [7, 11, 5, 9, 4], 'F7': [5, 9, 0, 3, 7], 'Bb9': [10, 2, 5, 8, 0],
 'D7#9': [2, 6, 0, 5, 9], 'Gm7': [7, 10, 2, 5, 0], 'A7#9': [9, 1, 7, 0, 4], 'Dm7': [2, 5, 9, 0, 7], 'G9': [7, 11, 2, 5, 9], 'Em7b5': [4, 7, 10, 2, 9], 'F#dim': [6, 9, 0, 3, 9], 'Fmaj': [5, 9, 0, 4, 7]}
def voicing(ch, lo=53, hi=70, n=4):
    """Rootless close voicing between lo and hi."""
    pcs = CH[ch][1:]; ns = []
    for m in range(lo, hi + 1):
        if m % 12 in pcs and (not ns or m - ns[-1] >= 2): ns.append(m)     # never two notes a semitone apart
    return ns[:n]
def block(ch, top, n=4):
    """Melody note with chord notes right under it (big band sax-section style)."""
    out = [top]; pcs = set(CH[ch]); m = top - 3
    while len(out) < n and m > top - 17:
        if m % 12 in pcs and out[-1] - m >= 2: out.append(m); m -= 2
        m -= 1
    return out
def bassn(pc, lo=29): return next(m for m in range(lo, lo + 12) if m % 12 == pc)
def harmonise(p, at, text, chords, vel, tr=0, n=4, bars0=0):
    t = at
    for tok in text.replace('|', ' ').split():
        a, d = tok.split('/'); fl = ''.join(c for c in d if c in "!'v^sw~"); dur = float(eval(re.sub(r"[!'v^sw~]", '', d).replace('t', '/3')))
        if a != 'r': bar = int((t + 0.5) // 4) % len(chords) if True else 0; p.hit(t, block(chords[bar], midi(a) + tr, n), dur, vel + (14 if '!' in fl else 0), fl)
        t += dur
    return t

class Kit:
    """The rhythm section shared by every cue (each cue decides who plays)."""
    def __init__(s, drums=-1.5, cymb=-9.5, cong=-7, bong=-7.5, shk=-10.5, gui=-13, bell=-12, tam=-11, jazz=32):
        P = lambda nm, lvl, pan, **k: Part(nm, 128, jazz if nm in ('drums', 'cymb') else 0, lvl, pan, plate=k.pop('plate', 0.06), room=k.pop('room', 0.28), hum=k.pop('hum', 0.005), **k)
        s.d = P('drums', drums, 0, lo=45, hi=9000, drive=0.12); s.c = P('cymb', cymb, 0.25, lo=350, hi=11000); s.co = P('congas', cong, -0.35, lo=110, hi=8000); s.b = P('bongos', bong, 0.42, lo=180, hi=9000)
        s.s = P('shaker', shk, -0.5, lo=1500, hi=11000); s.g = P('guiro', gui, 0.55, lo=600, hi=8500); s.w = P('bell', bell, 0.3, lo=300, hi=7000); s.t = P('tamb', tam, -0.25, lo=1500, hi=11000)
    @property
    def parts(s): return [s.d, s.c, s.co, s.b, s.s, s.g, s.w, s.t]
    def boogaloo(s, at, bars, k=88, full=True):
        s.d.pat(at, bars, ['X.....x. ..x.....', 'X.....x. ..x...o.'], 36, k)
        s.d.pat(at, bars, ['....x..o .o..x...', '....x..o .o..x..o'], 38 if full else 37, k - 6 if full else k - 14)
        s.c.pat(at, bars, 'x.x.x.x. x.x.x.x.' if not full else 'x.xoX.x. x.xoX.xo', 42, 70)
    def chacha(s, at, bars, v=74):
        s.g.pat(at, bars, 'X... .... X... ....', 74, v, dur=0.8); s.g.pat(at, bars, '.... x.x. .... x.x.', 73, v)
    def congas(s, at, bars, v=80):
        s.co.pat(at, bars, 'o.o. ...o o.o. ....', 62, v - 6); s.co.pat(at, bars, '.... X... .... ....', 62, v + 6); s.co.pat(at, bars, ['.... .... .... x.x.', '.... ..x. .... x.x.'], 63, v); s.co.pat(at, bars, ['.... .... ..x. ....', '.... .... .... ....'], 64, v)
    def martillo(s, at, bars, v=74):
        s.b.pat(at, bars, 'Xoxo .oxo Xoxo .oxo', 60, v); s.b.pat(at, bars, '.... x... .... x...', 61, v + 6)
    def shake(s, at, bars, v=66): s.s.pat(at, bars, 'xoXo xoXo xoXo xoXo', 82, v)
    def gogo(s, at, bars, k=92, open_=True):
        s.d.pat(at, bars, ['X.....x. X.......', 'X.....x. X.....x.'], 36, k); s.d.pat(at, bars, ['....X... ....X...', '....X... ....X..o'], 38, k - 4)
        s.c.pat(at, bars, 'x.x.x.x. x.x.x.x.', 42, 74)
        if open_: s.c.pat(at, bars, ['.... .... .... ..x.', '.... .... .... ....'], 46, 66)
    def tamb(s, at, bars, v=74): s.t.pat(at, bars, 'o.ooX.oo o.ooX.oo', 54, v)
    def bongofill(s, at, v=92):
        """One bar of sixteenths running down the drums."""
        for i, (n, a) in enumerate([(60, 1), (60, 0), (61, 0), (60, 1), (60, 0), (61, 0), (60, 1), (61, 0), (63, 1), (63, 0), (64, 0), (63, 1)]): (s.b if n < 62 else s.co).hit(at + i * 0.25, n, 0.2, v + 14 * a - 6)
    def tomfill(s, at, v=96, n=8):
        for i, nn in enumerate([50, 50, 48, 48, 47, 47, 43, 43][-n:]): s.d.hit(at + i * 0.25, nn, 0.24, v + (10 if i % 2 == 0 else -6) + i)
    def crash(s, at, v=100): s.c.hit(at, 49, 3.5, v); s.d.hit(at, 36, 0.3, 104)

def tumbao(p, at, chords, v=92, feel='boog'):
    """Bass line: root, a push on the 'and' of 2, and a step into the next root."""
    n = len(chords)
    for b, c in enumerate(chords):
        r = bassn(CH[c][0]); fifth = next((x for x in range(r + 5, r + 9) if x % 12 in CH[c][2:3]), r + 7); nx = bassn(CH[chords[(b + 1) % n]][0]); t = at + b * 4
        nx = min((nx, nx + 12, nx - 12), key=lambda x: abs(x - fifth)); nx = nx if nx >= 28 else nx + 12
        if feel == 'boog':
            p.hit(t, r, 1.3, v + 8); p.hit(t + 1.5, fifth, 0.9, v); p.hit(t + 2.5, r + 12 if r < 36 else fifth, 0.5, v - 6, "'"); p.hit(t + 3, fifth, 0.45, v - 2); p.hit(t + 3.5, nx + (1 if nx > fifth else -1) if abs(nx - fifth) != 1 else fifth, 0.45, v)
        elif feel == 'bossa':
            p.hit(t, r, 1.4, v + 4); p.hit(t + 1.5, fifth, 0.45, v - 10); p.hit(t + 2, fifth, 1.4, v); p.hit(t + 3.5, nx if abs(nx - r) < 13 else r, 0.45, v - 6)
        elif feel == 'two': p.hit(t, r, 1.7, v + 4); p.hit(t + 2, fifth, 1.2, v - 4); p.hit(t + 3.5, fifth, 0.4, v - 12)
        elif feel == 'gogo':
            q = [(0, r, 0.9, 8), (1.5, r + 4 if c in ('F7', 'Bb9', 'C7#9', 'G9', 'D7#9', 'F69') else r + 3, 0.45, -4), (2, fifth, 0.45, 2), (2.5, fifth + 2, 0.45, 2), (3.5, fifth, 0.45, -2)]
            for (o, m, d, a) in q: p.hit(t + o, m, d, v + a)
        elif feel == 'eighths':
            for i in range(8): p.hit(t + i * 0.5, r if i != 7 else fifth, 0.42, v + (8 if i % 4 == 0 else -6))

# ================================================================ PASS THE DOODLE
D_A = "A5/1.5!~ G5/1.5 r/.5 r/.5 | r/3 C5/.5 D5/.5 | B5/1.5!~ A5/1.5 r/1 | r/3 C5/.5 D5/.5 | D6/1.5!~ C6/.5 A5/1 F5/1 | G5/1.5~ F5/.5 Db5/1 C5/.5 D5/.5 | A5/.5 G5/.5' E5/.5 C5/1 E5/.5 G5/.5 E5/.5 | F5/1!"
D_AC = ['F69', 'F69', 'G/F', 'G/F', 'Bbmaj9', 'Bbm6', 'C13', 'F69']
D_BC = ['Bbmaj9', 'Eb9', 'Am7', 'D7b9', 'Gm9', 'C13', 'F69', 'C7#9']
D_PICK = "C5/.5 D5/.5"
def answers(p, at, chords, v, octave=0, n=4, last=False):
    """The band answers 'you-DRAW': short, long."""
    for b in (1, 3, 5, 7):
        if b == 5: continue
        ns = voicing(chords[b], 57 + octave, 74 + octave, n); p.hit(at + b * 4 + 1.5, ns, 0.5, v, "'!"); p.hit(at + b * 4 + 2, ns, 0.9, v + 4, 'v')

def doodle_theme():
    k = Kit(); L = 128
    vib = Part('vibes', 0, 11, 0, -0.18, plate=0.3, echo=0.1, room=0.08, lo=160, hi=11000); fl = Part('flute', 0, 73, -5, 0.22, plate=0.3, room=0.12, lo=250); 
    hm = Part('harmon', 0, 59, -4, 0.4, plate=0.22, room=0.2, lo=300, hi=9000); bn = Part('bones', 0, 57, -4, -0.35, plate=0.15, room=0.25, lo=90, hi=6500, drive=0.2); bari = Part('bari', 0, 67, -9, -0.1, plate=0.08, room=0.2, lo=70, hi=5000, drive=0.25)
    tp = Part('trumpets', 0, 56, 0.5, 0.18, plate=0.22, room=0.25, lo=200, hi=8500, drive=0.2); br = Part('section', 0, 61, -3.5, -0.1, plate=0.2, room=0.25, lo=160, hi=8000, drive=0.2)
    bs = Part('upright', 0, 32, -4, 0, plate=0.02, room=0.12, lo=42, hi=4200, drive=0.3, wide=0.2, hum=0.004); gt = Part('guitar', 0, 26, -10, -0.55, plate=0.12, room=0.15, lo=180, hi=5500); pn = Part('piano', 0, 3, -13, 0.5, plate=0.08, room=0.2, lo=250, hi=7500)
    st = Part('strings', 20, 49, -8, 0.0, plate=0.4, room=0.15, lo=220, hi=9000, wide=1.4); pz = Part('pizz', 0, 45, -10, 0.35, plate=0.25, room=0.2, lo=200); hp = Part('harp', 0, 46, -9, -0.45, plate=0.35, room=0.1, lo=200)
    ooh = Part('oohs', 0, 53, -9, 0.0, plate=0.4, room=0.1, lo=200, hi=8000, wide=1.4); ba = Part('ba', 0, 52, -6, 0.0, plate=0.3, room=0.2, lo=200, hi=8000, wide=1.3); th = Part('theremin', 0, 0, -1.5, 0.12, plate=0.45, echo=0.22, room=0.05, lo=200, hi=6000); tm = Part('timpani', 0, 47, -8, 0, plate=0.2, room=0.2)
    xy = Part('xylo', 0, 13, -12, 0.45, plate=0.2, room=0.2, lo=300)
    form = [(0, D_AC), (32, D_AC), (64, D_BC), (96, D_AC)]
    tumbao(bs, 0, D_AC); tumbao(bs, 32, D_AC); tumbao(bs, 64, D_BC[:7] + ['C7#9'], feel='bossa'); tumbao(bs, 96, D_AC[:7] + ['F69'])
    # comping guitar and piano
    for at, cs in form:
        for b, c in enumerate(cs):
            if (at, b) in ((64, 7), (96, 7), (96, 6)): continue
            t = at + b * 4; v = voicing(c, 55, 70)
            for o, d, a in ((0.5, .4, 0), (1.5, .4, 6), (3, .5, -2)) if at != 64 else ((0, 1.2, 0), (1.5, .4, -6), (2.5, 1.0, 4)): gt.hit(t + o, v, d, 74 + a, "'" if d < .6 else '')
            if at in (32, 96):
                for o in (0, 0.5, 1.5, 2, 3, 3.5): pn.hit(t + o, [m + 12 for m in v[-2:]] if int(o * 2) % 2 else [v[0] + 12, v[0] + 24], 0.4, 78, "'")
    # A1: vibraphone and flute, muted answers
    k.boogaloo(0, 8, 84, full=False); k.chacha(0, 8); k.martillo(0, 8, 68); k.congas(0, 8, 74); k.shake(0, 8, 54)
    vib.seq(0, D_A, 96); fl.seq(0, D_A, 84); answers(hm, 0, D_AC, 88); answers(bn, 0, D_AC, 70, -12, 3)
    for b in (0, 2, 4): 
        for i, m in enumerate(voicing(D_AC[b], 60, 80, 4)): pz.hit(b * 4 + 3 + i * 0.25, m + 12, 0.25, 74)
    vib.seq(31, D_PICK, 92); fl.seq(31, D_PICK, 84); k.bongofill(28)
    # A2: trumpets take it, saxes and trombones answer
    k.boogaloo(32, 8); k.congas(32, 8); k.martillo(32, 8, 74); k.shake(32, 8, 62); k.tamb(32, 8, 62); k.w.pat(32, 8, 'x...x.x. x...x.x.', 56, 62); k.crash(32, 90)
    harmonise(tp, 32, D_A, D_AC, 92, -12, 3); vib.seq(32, D_A, 88); answers(br, 32, D_AC, 96); answers(bari, 32, D_AC, 90, -20, 1)
    for b in (0, 2): xy.seq(32 + b * 4 + 3, "C6/.25 D6/.25 F6/.25 G6/.25", 80)
    br.hit(60 + 1.5, voicing('F69', 57, 74), 0.4, 100, "'"); harp_gliss(hp, 62, 53, 89, 2.0)
    # bridge: theremin over a bossa, strings and voices behind
    k.d.pat(64, 7, 'x.....x. x.....x.', 36, 70); k.d.pat(64, 7, ['x..x..x. ..x..x..'], 37, 66); k.shake(64, 7, 66); k.congas(64, 7, 66); k.c.pat(64, 7, 'x.x.x.x. x.x.x.x.', 51, 58)
    mel = [(0, 3, 81), (3, 1, 77), (4, 3, 79), (7, 1, 77), (8, 3, 79), (11, 1, 76), (12, 3, 78), (15, 1, 75), (16, 2, 77), (18, 1, 74), (19, 1, 70), (20, 1.5, 81), (21.5, 1.5, 79), (23, 1, 76), (24, 3.4, 77)]
    th.audio.append((64, theremin([(t, d, m, 0.95 if d > 1 else 0.8) for t, d, m in mel])))
    for b, c in enumerate(D_BC[:7]):
        t = 64 + b * 4; v = voicing(c, 60, 77, 4); st.hit(t, v, 4, 74, '~'); ooh.hit(t, voicing(c, 57, 72, 3), 3.9, 70, '~')
        for i in range(8): vib.hit(t + i * 0.5, (v + [v[-1] + 0])[[0, 2, 1, 3][i % 4] % len(v)] + 0, 0.5, 48 + (8 if i % 4 == 0 else 0))
    # break: the brass climbs and the drums answer
    for i, tp_ in enumerate((70, 72, 75, 76)): br.hit(92 + i * 0.75, block('C7#9', tp_, 4), 0.6, 92 + i * 6, "'!"); bari.hit(92 + i * 0.75, 48 + [0, 0, 3, 4][i] - 12, 0.6, 96, "'")
    k.bongofill(92, 96); k.tomfill(94, 92, 8); harp_gliss(hp, 93, 60, 91, 2.0); tm.hit(92, 36, 1, 90); tm.hit(94, 43, 1, 96)
    vib.seq(95, D_PICK, 100); tp.seq(95, D_PICK, 100, -12); ba.seq(95, D_PICK, 96); fl.seq(95, D_PICK, 90)
    # A3: everybody, with voices singing "ba"
    k.boogaloo(96, 7, 94); k.congas(96, 7); k.martillo(96, 7, 78); k.shake(96, 7, 66); k.tamb(96, 7, 74); k.w.pat(96, 7, 'X.x.X.x. X.x.X.x.', 56, 70); k.crash(96, 104); k.crash(112, 92)
    a3 = D_A.rsplit('|', 1)[0]
    harmonise(tp, 96, a3, D_AC, 100, 0, 4); ba.seq(96, a3, 96); vib.seq(96, a3, 92); fl.seq(96, a3, 92, 12); answers(br, 96, D_AC[:7] + ['F69'], 104, -5); answers(bn, 96, D_AC, 96, -12, 3); answers(bari, 96, D_AC, 96, -20, 1)
    for b in range(4): st.hit(96 + b * 4, [m + 12 for m in voicing(D_AC[b], 60, 77, 3)], 3.8, 80, '~')
    br.ev = [e for e in br.ev if not (124 <= e[0] < 128)]; bn.ev = [e for e in bn.ev if not (124 <= e[0] < 128)]; bari.ev = [e for e in bari.ev if not (124 <= e[0] < 128)]; bs.ev = [e for e in bs.ev if not (124.1 <= e[0] < 128)]
    # tag: F … cha-cha-cha, then the pick-up brings the tune back
    for p, ns in ((tp, block('F69', 77, 4)), (br, block('F69', 65, 4)), (ba, [77, 72]), (vib, [77, 81]), (bari, [41]), (bs, [41]), (bn, [53, 57, 60])):
        p.hit(124, ns, 0.6, 104, "'!")
        for o in (1.5, 2, 2.5): p.hit(124 + o, ns, 0.4, 96 + o * 4, "'")
    for o in (0, 1.5, 2, 2.5): k.d.hit(124 + o, 38, 0.2, 100); k.d.hit(124 + o, 36, 0.2, 104); k.t.hit(124 + o, 54, 0.2, 96); k.w.hit(124 + o, 56, 0.2, 90)
    k.b.seq(124.5, '', 0); [k.b.hit(124.5 + i * 0.25, 60 if i % 3 else 61, 0.2, 84) for i in range(4)]
    vib.seq(127, D_PICK, 92); fl.seq(127, D_PICK, 84)
    return k.parts + [vib, fl, hm, bn, bari, tp, br, bs, gt, pn, st, pz, hp, ooh, ba, th, tm, xy], L

def harp_gliss(p, at, lo, hi, dur, up=True, v=78, pcs=(5, 7, 9, 0, 2)):
    ns = [m for m in range(lo, hi + 1) if m % 12 in pcs]; ns = ns if up else ns[::-1]
    for i, m in enumerate(ns): p.hit(at + dur * i / len(ns), m, 1.2, v + int(18 * i / len(ns)))

# ================================================================ YOU DRAW
Y_A = "A5/2.5!w r/1.5 | r/.5 C5/.5' D5/.5' A5/.5 G5/1 r/.5 D5/.5' | Bb5/2.5!w r/1.5 | r/.5 C5/.5' D5/.5' Ab5/.5 G5/1 r/.5 E5/.5' | C6/2.5!w r/1.5 | r/.5 C6/.5' A5/.5 F#5/.5 A5/1.5 r/.5 | Bb5/.5 A5/.5' G5/.5 F5/1 G5/.5' A5/.5 F5/.5 | G5/1.5! E5/.5 r/1.5 C5/.5'"
Y_AC = ['F7', 'F7', 'Bb9', 'Bb9', 'F7', 'D7#9', 'Gm7', 'C7#9']
Y_B = "F4/1.5s A4/.5 D5/1 B4/1 | A4/.5 B4/.5' G4/2 r/1 | F4/1.5s A4/.5 D5/1 F5/1 | E5/.5 D5/.5' B4/2 r/1 | D5/1.5s C5/.5 Bb4/1 Ab4/1 | A4/1.5s C#5/.5 E5/1 G5/1 | F5/3s r/1 | r/4"
Y_BC = ['Dm7', 'G9', 'Dm7', 'G9', 'Bb9', 'A7#9', 'Dm7', 'C7#9']
def youdraw_theme():
    k = Kit(drums=-0.5, tam=-9.5, jazz=8); L = 128
    og = Part('organ', 0, 17, -1, 0.2, plate=0.15, room=0.15, lo=150, hi=6500, drive=0.45); oc = Part('organcomp', 0, 16, -10, 0.45, plate=0.12, room=0.15, lo=220, hi=5500, drive=0.4)
    tp = Part('trumpets', 0, 56, 0, 0.15, plate=0.2, room=0.28, lo=200, hi=8500, drive=0.25); br = Part('section', 0, 61, -3, -0.12, plate=0.18, room=0.28, lo=160, hi=8000, drive=0.25); bn = Part('bones', 0, 57, -6, -0.4, plate=0.12, room=0.25, lo=90, hi=6500, drive=0.25); ts = Part('tenor', 0, 66, -5, -0.3, plate=0.15, room=0.22, lo=140, hi=7000, drive=0.25); bari = Part('bari', 0, 67, -8, -0.15, plate=0.08, room=0.2, lo=70, hi=5000, drive=0.3)
    bs = Part('bass', 0, 34, -4, 0, plate=0.02, room=0.1, lo=42, hi=3800, drive=0.35, wide=0.2, hum=0.004); sg = Part('surf', 0, 27, 0, -0.2, plate=0.5, room=0.1, lo=110, hi=6000, drive=0.3, trem=0.45); mg = Part('mute', 0, 27, -12, -0.5, plate=0.2, room=0.12, lo=160, hi=6000)
    vib = Part('vibes', 0, 11, -7, 0.35, plate=0.3, echo=0.08, room=0.1, lo=200); ba = Part('ba', 0, 52, -6, 0, plate=0.3, room=0.2, lo=200, hi=8000, wide=1.3); tm = Part('timpani', 0, 47, -8, 0, plate=0.2, room=0.2); st = Part('strings', 20, 49, -9, 0, plate=0.4, room=0.15, lo=240, wide=1.4); hp = Part('harp', 0, 46, -9, -0.45, plate=0.35, room=0.1, lo=200)
    tumbao(bs, 0, Y_AC, 94, 'gogo'); tumbao(bs, 32, Y_AC, 94, 'gogo'); tumbao(bs, 64, Y_BC[:7], 90, 'eighths'); tumbao(bs, 96, Y_AC[:7], 98, 'gogo')
    def comp_(at, cs, v=78):
        for b, c in enumerate(cs):
            w = voicing(c, 58, 73)
            for o in (0.5, 1.5, 2.5, 3.5): oc.hit(at + b * 4 + o, w, 0.3, v, "'")
            for o in (0, 0.75, 1, 1.75, 2, 2.75, 3, 3.75): mg.hit(at + b * 4 + o, [w[1] - 0, w[-1]], 0.2, 74 + (10 if o % 1 == 0 else 0))
    comp_(0, Y_AC); comp_(32, Y_AC); comp_(64, Y_BC[:7], 66); comp_(96, Y_AC[:7], 82)
    # A1: organ calls, tenor and vibes answer
    k.gogo(0, 8, 88); k.tamb(0, 8, 70); k.shake(0, 8, 52); k.crash(0, 92)
    og.seq(0, Y_A, 98); ts.seq(0, Y_A, 88, -12)
    for b in (0, 2, 4): vib.seq(b * 4 + 2.5, {0: "C6/.25 A5/.25 F5/.25 C6/.25 r/.5", 2: "D6/.25 Bb5/.25 F5/.25 D6/.25 r/.5", 4: "C6/.25 A5/.25 F5/.25 C6/.25 r/.5"}[b], 86)
    for b in (0, 2, 4, 7): bn.hit(b * 4 + 3, voicing(Y_AC[b], 50, 64, 3), 0.4, 88, "'"); 
    # A2: brass
    k.gogo(32, 8, 96); k.tamb(32, 8, 80); k.congas(32, 8, 78); k.w.pat(32, 8, 'x.x.x.x. x.x.x.x.', 56, 64); k.crash(32, 102)
    harmonise(tp, 32, Y_A, Y_AC, 96, 0, 3); ts.seq(32, Y_A, 92, -12); br.ev += []
    for b in (0, 2, 4):
        w = voicing(Y_AC[b], 55, 72, 4)
        for o, f in ((2.5, "'"), (3, "'"), (3.5, "v")): br.hit(32 + b * 4 + o, w, 0.45, 96, f); bari.hit(32 + b * 4 + o, bassn(CH[Y_AC[b]][0], 36), 0.45, 92, f)
    br.hit(60, block('C7#9', 70, 4), 1.4, 104, '!'); k.tomfill(62, 98)
    # bridge: surf guitar, secret-agent style
    k.d.pat(64, 7, ['X...x.x. x...x...', 'X...x.x. x...x.x.'], 36, 88); k.d.pat(64, 7, ['..x.X..x ..x.X...'], 38, 74); k.c.pat(64, 7, 'x.x.x.x. x.x.x.x.', 51, 70); k.martillo(64, 7, 72)
    sg.seq(64, Y_B, 100); 
    for b, c in enumerate(Y_BC[:7]): st.hit(64 + b * 4, voicing(c, 62, 79, 3), 3.9, 70, '~')
    for b in (1, 3): br.hit(64 + b * 4 + 3, voicing(Y_BC[b], 55, 72, 4), 0.4, 90, "'"); br.hit(64 + b * 4 + 3.5, voicing(Y_BC[b], 55, 72, 4), 0.4, 96, "v")
    for i, n in enumerate((60, 63, 64, 67)): br.hit(92 + i * 0.75, block('C7#9', n + 7 if n > 60 else 67, 4), 0.55, 94 + 5 * i, "'!"); bari.hit(92 + i * 0.75, 36, 0.5, 96, "'")
    for i in range(12): k.d.hit(92 + i * 0.25, 38, 0.2, 60 + i * 5)
    k.tomfill(95, 104, 4); og.hit(95, [m for m in (72, 74, 76, 77, 79)][:1], 0.4, 90)
    for i, m in enumerate(range(60, 72)): og.hit(94 + i / 8, m, 0.14, 80 + i * 2)
    tp.seq(95.5, "C5/.5'", 104); ba.seq(95.5, "C5/.5'", 100)
    # A3: full band and voices
    k.gogo(96, 7, 100); k.tamb(96, 7, 88); k.congas(96, 7); k.w.pat(96, 7, 'X.x.X.x. X.x.X.x.', 56, 72); k.crash(96, 108); k.crash(112, 98)
    a3 = Y_A.rsplit('|', 1)[0]
    harmonise(tp, 96, a3, Y_AC, 104, 0, 4); og.seq(96, a3, 96); ba.seq(96, a3, 98); ts.seq(96, a3, 96, -12)
    for b in (0, 2, 4):
        w = voicing(Y_AC[b], 55, 72, 4)
        for o, f in ((2.5, "'"), (3, "'"), (3.5, "v")): br.hit(96 + b * 4 + o, w, 0.45, 104, f); bari.hit(96 + b * 4 + o, bassn(CH[Y_AC[b]][0], 36), 0.45, 98, f); bn.hit(96 + b * 4 + o, [m - 12 for m in w[1:]], 0.45, 94, f)
    # tag: "you-DRAW!" twice, and the pick-up
    for o, d, f, m in ((0, .45, "'", 72), (0.5, 1.2, 'v!', 77), (2, .45, "'", 72), (2.5, .7, "'!", 77)):
        c = 'C13' if m == 72 else 'F69'
        for p, ns in ((tp, block(c, m + (0 if m == 77 else 0), 4)), (br, block(c, m - 12, 4)), (og, [m, m + 12]), (ba, [m, m - 5 if m == 77 else m - 3]), (bn, [m - 24 + (0 if m == 77 else 0), m - 17]), (bs, [36 if m == 72 else 41]), (bari, [36 if m == 72 else 41])): p.hit(124 + o, ns, d, 104, f)
        k.d.hit(124 + o, 38, 0.2, 104); k.d.hit(124 + o, 36, 0.2, 104); k.t.hit(124 + o, 54, 0.2, 100)
    tm.hit(124.5, 41, 1, 100); tm.hit(126.5, 41, 1, 100); tp.seq(127.5, "C5/.5'", 96); og.seq(127.5, "C5/.5'", 92); ts.seq(127.5, "C4/.5'", 88)
    return k.parts + [og, oc, tp, br, bn, ts, bari, bs, sg, mg, vib, ba, tm, st, hp], L
