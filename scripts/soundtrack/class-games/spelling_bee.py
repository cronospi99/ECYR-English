"""Spelling Bee (it had no music): a bee in swing time. A clarinet that buzzes around the note before landing on it, a walking
bass and brushes. 120 BPM, F major. While a word is said the band goes down to a whisper (the app does it)."""
from kit import *; from word_rain import join_; CUES.clear(); FX.clear(); tempo(120)
C = ['F6', 'Dm7', 'Gm7', 'C7', 'F6', 'D7', 'Gm7', 'F6']; C2 = ['Bbmaj7', 'Bdim', 'F6', 'D7', 'Gm7', 'C7', 'F6', 'C7']; a, b_ = '.667', '.333'
T1 = f"r/1 C5/{a} B4/{b_} C5/{a} D5/{b_} F5/1' | A5/{a} G#5/{b_} A5/{a} F5/{b_} D5/2 | r/1 Bb4/{a} A4/{b_} Bb4/{a} D5/{b_} G5/1' | Bb5/{a} A5/{b_} G5/{a} E5/{b_} C5/2 | r/1 C5/{a} B4/{b_} C5/{a} D5/{b_} F5/1' | A5/{a} G#5/{b_} A5/{a} C6/{b_} F#5/2 | G5/{a} F#5/{b_} G5/{a} Bb5/{b_} D6/1' Bb5/1' | C6/{a} A5/{b_} G5/{a} E5/{b_} F5/2"
T2 = f"D6/1.5 C6/.5 Bb5/1 F5/1 | F5/{a} G#5/{b_} B5/1 D6/2 | C6/1.5 A5/.5 F5/1 D5/1 | F#5/{a} A5/{b_} C6/1 A5/2 | Bb5/{a} A5/{b_} G5/1 D5/1 G5/1 | E5/{a} G5/{b_} Bb5/1 C6/2 | A5/{a} C6/{b_} A5/{a} F5/{b_} D5/1 F5/1 | G5/{a} F#5/{b_} G5/{a} E5/{b_} C5/2"
def bed(at, cs, lv, tune=None, tv=92):
    cl = P('clarinet', 71, 0, -.1, plate=.24, lo=150, hi=9000); vb = P('vibes', 11, -5, .35, plate=.35, lo=220); gt = P('guitar', 26, -7, -.4, plate=.12, lo=160, hi=6000); b = P('upright', 32, -1, 0, plate=.04, lo=45, hi=4000, drive=.2); br = D('brush', 40, -5, .1, lo=60); tp = P('muted', 59, -6, .2, plate=.25, lo=300); pi = P('piano', 0, -7, .15, plate=.14, lo=180)
    if tune: cl.seq(at, tune, tv); lv > 2 and tp.seq(at, tune, tv - 16, -12 if tune is T2 else 0)
    for i, c in enumerate(cs):
        t = at + i * 4; nx = low(cs[(i + 1) % len(cs)], 34); r = low(c, 34); pcs = ch(c); th = next(m for m in range(r + 2, r + 12) if m % 12 == pcs[1]); wk = [r, th, r + 7 if 'dim' not in c else r + 6, nx + (1 if i % 2 else -1)]
        for j, m in enumerate(wk if lv > 1 else (r, None, wk[2], None)):
            if m: b.hit(t + j, m, .9, 90 - (j % 2) * 6)
        v = voic(c, 58, 75, 4); [gt.hit(t + j, v[:3], .3, 58 + (j % 2) * 10, "'") for j in range(4)] if lv > 1 else vb.hit(t + .667, v[:3], 2.6, 56); lv > 1 and [pi.hit(t + q, v[1:], .25, 70, "'") for q in ((.667, 2.667) if i % 2 == 0 else (1.667, 3))]
        for j in range(4): br.hit(t + j, 42 if lv < 3 else 51, .2, 62 + (j % 2) * 12); j % 2 and br.hit(t + j + .667, 42 if lv < 3 else 51, .1, 52); j % 2 and lv > 1 and br.hit(t + j, 38, .2, 66)
        lv > 1 and br.hit(t, 36, .2, 66); lv > 2 and [br.hit(t + q, 38, .1, 58) for q in (2.667,)]
    return [cl, vb, gt, b, br, pi] + ([tp] if lv > 2 else [])
def bee(p, at, m, beats, v=.5):
    """The bee itself: a tiny cello-like buzz that flies in and lands on a note."""
    t = tt(sec(beats)); u = t / t[-1]; return put(p, at, osc(hz(m), lambda k: .5 / k ** .7, sec(beats), fc=2600, q=1.2, vib=.35, vr=11, bend=lambda s: 5 * np.sin(2 * np.pi * 1.5 * s / s[-1]) * (1 - s / s[-1])) * np.sin(np.pi * np.minimum(1, u * 1.02)) ** .6, v)
@cue('loop', -16)
def theme(): z = A('bee', -17, .3, plate=.25, lo=300); bee(z, 0, 72, 1); bee(z, 16, 72, 1); bee(z, 64, 72, 1); return join_(bed(0, C, 2, T1), bed(32, C2, 3, T2), bed(64, C, 3, T1)) + [z], 96
@cue('loop', -22)
def play_():
    """Listen and spell: only bass, brushes and a vibraphone, with nothing in the range of the voice that says the word."""
    return bed(0, C + C2, 1), 64
CUES['play'] = CUES.pop('play_')
def big(c, top, d, v):
    x = P('x', 71, -1, -.1, plate=.24, lo=150); x.hit(0, under(c, top, 2), d, v); t = P('t', 59, -3, .2, plate=.25, lo=200); t.hit(0, under(c, top, 4), d, v, "'" if d < .6 else ''); p = P('p', 0, -3, .1, plate=.15, lo=100); p.hit(0, under(c, top, 4), d, v); b = P('b', 32, -1, 0, lo=45); b.hit(0, low(c, 34), d, v); q = D('dr', 40, -5, 0); q.hit(0, 36, .2, v); d > 1 and q.hit(0, 49, 2, v - 10); return [x, t, p, b, q]
arcade_fx(lambda: P('v', 11, 0, 0, plate=.35, lo=220), 65, MAJ, 'F', 'C7', big)
fx(-20, 1.1, 2, 'bee')(lambda: [bee(A('z', 0, 0, plate=.25, lo=200), 0, 72, 1.5, 1), P('v', 11, -4, 0, plate=.35).hit(1.5, 77, .5, 84)])
if __name__ == '__main__': main('spelling-bee')
