"""Sentence Builder (it had no music): a tune that climbs brick by brick, for xylophone, pizzicato, clarinet and a building
site of wood blocks and hammers. 120 BPM, G major. Each word that is placed is the next note of a phrase."""
from kit import *; from word_rain import join_; CUES.clear(); FX.clear(); tempo(120)
C = ['G', 'C', 'G', 'D', 'G', 'Am7', 'D7', 'G']; C2 = ['Em', 'Bm', 'C', 'G', 'Em', 'Bm', 'A7', 'D7']
T1 = "G4/.5 B4/.5 D5/.5 E5/.5 D5/1' B4/1' | C5/.5 E5/.5 G5/.5 A5/.5 G5/1' E5/1' | D5/.5 G5/.5 B5/.5 G5/.5 E5/.5 D5/.5 B4/1' | A4/1 D5/.5 A4/.5 D5/2 | G4/.5 B4/.5 D5/.5 E5/.5 D5/1' B4/1' | C5/.5 E5/.5 G5/.5 A5/.5 C6/1' A5/1' | F#5/.5 A5/.5 C6/.5 A5/.5 F#5/.5 E5/.5 D5/1' | G5/1 D5/.5 B4/.5 G4/2"
T2 = "E5/1.5 G5/.5 B5/1 G5/1 | F#5/1.5 D5/.5 B4/2 | C5/.5 D5/.5 E5/1 G5/1 E5/1 | D5/3 r/1 | E5/1.5 G5/.5 B5/1 E6/1 | D6/.5 B5/.5 F#5/1 B5/2 | A5/.5 G5/.5 E5/.5 C#5/.5 E5/1 A5/1 | A5/.5' A5/.5' B5/.5' C6/.5' D6/1' r/1"
def bed(at, cs, lv, tune=None, solo='xylo', tv=94):
    x = P('xylo', 13, 0, -.15, plate=.2, lo=350); cl = P('clarinet', 71, -2, .2, plate=.25, lo=150, hi=8000); pz = P('pizz', 45, -3, .35, plate=.22, room=.2, lo=160); b = P('bassoon', 70, -4, -.3, plate=.15, lo=60, hi=4500); cb = P('basspizz', 32, -2, 0, plate=.04, lo=45, hi=3500); wb = D('blocks', 0, -8, .4, lo=300, room=.3); d = D('drums', 0, -3 if lv > 1 else -8, lo=42); an = A('hammer', -14, -.45, plate=.3, lo=900); tb = P('trombone', 57, -8, -.1, plate=.2, lo=90, hi=6000); gl = P('glock', 9, -9, .3, plate=.35, lo=600)
    if tune: (x if solo == 'xylo' else cl).seq(at, tune, tv); lv > 2 and (cl if solo == 'xylo' else x).seq(at, tune, tv - 14); lv > 2 and gl.seq(at, tune, tv - 16, 12)
    for i, c in enumerate(cs):
        t = at + i * 4; r = low(c, 33); f5 = r + 7 if r < 38 else r - 5; v = voic(c, 58, 76, 3); [cb.hit(t + q, z, .5, 88) for q, z in ((0, r), (1, f5) if lv > 1 else (0, r), (2, f5 if lv < 2 else r), (3, f5) if lv > 1 else (2, f5))]; b.hit(t, r + 12, .4, 78, "'"); b.hit(t + 2, f5 + 12, .4, 74, "'")
        [pz.hit(t + q, v, .2, 74 if lv > 1 else 62, "'") for q in (.5, 1.5, 2.5, 3.5)]; wb.pat(t, 1, 'x..x..x. ..x.x...' if lv > 1 else 'x......x ....x...', 76, 66); wb.pat(t, 1, '..x..... x.....x.', 77, 58)
        if lv > 1: d.pat(t, 1, 'x....... x.......', 36, 88); d.pat(t, 1, '....x..o ....x.o.', 38, 80)
        if lv > 2: put(an, t + 1, .7 * nz(.35, .05, 2500, 12000, 6) + .5 * np.sin(2 * np.pi * 2350 * tt(.35)) * np.exp(-tt(.35) / .06)); tb.hit(t, under(c, 62, 2), 1.4, 78); tb.hit(t + 2.5, under(c, 62, 2), .4, 76, "'")
    return [x, cl, pz, b, cb, wb, d] + ([an, tb, gl] if lv > 2 else [])
@cue('loop', -16)
def theme(): return join_(bed(0, C, 2, T1), bed(32, C2, 3, T2, 'cl'), bed(64, C, 3, T1)), 96
@cue('loop', -20.5)
def play_():
    """While they think: the building site at work, and a clarinet that remembers half of the tune."""
    H = T1.split('|'); q = lambda *i: ' | '.join(H[j] if j >= 0 else ' r/4 ' for j in i); return join_(bed(0, C, 1, q(0, -1, 2, -1, 4, -1, 6, -1), 'cl', 64), bed(32, C2, 1, None)), 64
CUES['play'] = CUES.pop('play_')
def big(c, top, d, v):
    x = P('x', 13, 0, -.1, plate=.2, lo=300); x.hit(0, under(c, top, 3), d, v); p = P('p', 45, -2, .2, plate=.25, lo=160); p.hit(0, under(c, top, 4), d, v); t = P('t', 57, -5, -.1, plate=.2, lo=90); t.hit(0, under(c, 62, 3), d, v, "'" if d < .6 else ''); b = P('b', 32, -2, 0, lo=45); b.hit(0, low(c, 33), d, v); q = D('dr', 0, -6, 0); q.hit(0, 36, .2, v); q.hit(0, 38, .2, v - 12); d > 1 and q.hit(0, 49, 2, v - 8); return [x, p, t, b, q]
arcade_fx(lambda: P('v', 13, 0, 0, plate=.25, lo=300), 67, MAJ, 'G', 'D7', big)
fx(-18, 1.3, 2, 'drop')(lambda: [P('t', 57, 0, 0, plate=.2, lo=80).hit(0, 50, .4, 88, "'").hit(.5, 48, .4, 86, "'").hit(1, 43, .8, 88, 'v')])
if __name__ == '__main__': main('sentence-builder')
