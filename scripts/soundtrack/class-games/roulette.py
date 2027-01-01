"""Phrasal Verb Roulette: its own 8-bit drum and bass in A minor, now at 180 BPM so that one second is three beats."""
from kit import *; tempo(180)
def band_(lead=0, arp=-9, bass=-2, drums=-1, sub=-4):
    return dict(lead=A('lead', lead, .08, echo=.24, plate=.1, lo=200), arp=A('arp', arp, -.35, echo=.16, lo=250, hi=11000), wob=A('wob', bass, 0, plate=.03, lo=70, hi=7000, drive=.25), sub=A('sub', sub, 0, plate=0, room=0, lo=32, hi=900), kick=A('kick', drums + .5, 0, plate=.01, room=.04, lo=36), snare=A('snare', drums - 1, .04, plate=.12, room=.2, lo=130, drive=.2),
                hat=A('hat', drums - 9, .3, plate=.03, room=.08, lo=4000), cym=A('cym', drums - 10, -.2, plate=.2, lo=2500), rise=A('rise', -12, 0, plate=.3, lo=250), blip=A('blip', -8, .45, echo=.3, lo=300))
def fill(k, es, lead_tr=0, lv=1.0):
    for (n, t, m, d, v, x) in es:
        if n == 'lead': put(k['lead'], t, pulse(round(m) + lead_tr, sec(d), .25, .16), .8 * v * lv); put(k['lead'], t, pulse(round(m) + lead_tr - 12, sec(d), .5, .1), .25 * v * lv)
        elif n == 'arp': put(k['arp'], t, pulse(round(m), sec(.24), .125, 0, .09), .8)
        elif n == 'blip': put(k['blip'], t, pulse(round(m), .12, .125, 0, .05), .8)
        elif n == 'wobble': put(k['wob'], t, wob(round(m), sec(d), round(sec(x), 4), hi=3000 if x else 2600), v)
        elif n == 'sub': put(k['sub'], t, subn(round(m) if m >= 28 else round(m) + 12, sec(d) * .95), .9)
        elif n == 'kick': put(k['kick'], t, ekick(), v)
        elif n == 'snare': put(k['snare'], t, esnare(), v)
        elif n == 'hat': put(k['hat'], t, ehat(1, m == 46), v)
        elif n == 'crash': put(k['cym'], t, crash(), .9)
        elif n == 'riser': put(k['rise'], t, rise(sec(d)), .8)
    return k
Q = lambda k: list(k.values())
@cue('loop', -16)
def theme(): return Q(fill(band_(), ev('chiptune'))), 160
AM = [45, 41, 36, 43]; ARPS = [(0, 3, 7, 12), (-4, 0, 3, 8), (3, 7, 10, 15), (-2, 2, 5, 10)]
@cue('loop', -18.5)
def board():
    """Between turns: the drop without its tune, so the class can talk over it."""
    k = band_(arp=-6, bass=-3.5, drums=-3, sub=-3); fill(k, ev('chiptune', 'kick snare hat wobble sub crash', 8, 16), lv=.9)
    for i in range(128):
        c = ARPS[i // 32 % 4]; put(k['arp'], i * .25, pulse(69 + c[(0, 2, 1, 3, 2, 1, 3, 2)[i % 8]], sec(.22), .125, 0, .08), .8 if i % 4 == 0 else .5)
    for b, ns in ((14, (76, 79, 81)), (30, (83, 81, 76))): [put(k['lead'], b + i * .5, pulse(n, sec(.42), .25, .1), .5) for i, n in enumerate(ns)]     # the end of the hook, as an answer
    return Q(k), 32
@cue('loop', -21.5)
def think():
    """A phrasal verb to use: half the speed, a soft clock and a long bass, out of the way of the voice."""
    k = band_(lead=-9, arp=-7, sub=0, drums=-8); L = 48
    for b in range(12):
        c, r = ARPS[b // 3 % 4], AM[b // 3 % 4]; put(k['sub'], b * 4, subn(r, sec(3.4)), .9)
        for i in range(8): put(k['arp'], b * 4 + i * .5, pulse(57 + c[(0, 1, 2, 1, 3, 2, 1, 2)[i]] , sec(.42), .25, 0, .13), (.9, .5)[i % 2])
        put(k['kick'], b * 4, ekick(.7)); put(k['hat'], b * 4 + 2, ehat()); put(k['snare'], b * 4 + 3, esnare(.18, 330, .02, .1)); put(k['hat'], b * 4 + 3.5, ehat(.5))
    for b, n in ((8, 76), (20, 79), (32, 76), (44, 74)): put(k['lead'], b, pulse(n, sec(2.6), .5, .2), .6)
    return Q(k), L
@cue('shot', -17)
def hurry():
    """The last five seconds: fifteen beats that climb and end on zero."""
    k = band_(lead=-2, arp=-5, drums=-1, bass=-2)
    for i in range(15):
        put(k['kick'], i, ekick()); put(k['snare'], i + .5, esnare(.35 + .04 * i)); [put(k['hat'], i + j * .25, ehat(.9 if j == 2 else .5)) for j in range(4)]
        r = (33, 34, 36, 38, 40)[i // 3]; put(k['wob'], i, wob(r + 12, sec(.9), round(sec(.5 if i < 9 else .25), 4)), .9); put(k['sub'], i, subn(r, sec(.8)))
        for j in range(4): put(k['arp'], i + j * .25, pulse(57 + i + (0, 3, 7, 12)[j], sec(.2), .125, 0, .07), .8)
        if i % 3 == 0: put(k['lead'], i, pulse(76 + i // 3 * 2, sec(.45), .25, .1), .9); put(k['lead'], i + .5, pulse(76 + i // 3 * 2, sec(.3), .25, .1), .6)
    [put(k['snare'], 12 + i * .25, esnare(.35 + .05 * i)) for i in range(12)]; put(k['rise'], 9, rise(sec(6), 500, 9000), .9)
    end(k, 15, 'low'); return Q(k), 15
def end(k, t, kind='win'):
    """The hit that closes: an A in every voice."""
    put(k['kick'], t, ekick(1.2)); put(k['cym'], t, crash(2.0)); put(k['sub'], t, subn(33, sec(2.4))); put(k['wob'], t, wob(45, sec(1.6), 0), 1)
    ns = (81, 88, 93) if kind == 'win' else (69, 72, 76); [put(k['lead'], t, pulse(n, sec(1.8), .25, .2, .5), .6) for n in ns]; put(k['snare'], t, esnare(.9))
@cue('loop', -17.5)
def results():
    """The final board: the half-time section, with the hook held back."""
    k = band_(lead=-3, bass=-3, drums=-2.5); fill(k, ev('chiptune', 'kick snare hat wobble sub', 16, 24)); fill(k, ev('chiptune', 'arp', 0, 4)); fill(k, ev('chiptune', 'arp', 0, 4, at=16)); return Q(k), 32
@cue('intro', -15.5, 20)
def prize():
    """Four beats of riser, the prize on the hit, and the hook dancing around it."""
    k = band_(); put(k['rise'], 0, rise(sec(4), 300, 9000), 1.1); [put(k['snare'], i * .25, esnare(.25 + .045 * i)) for i in range(16)]; [put(k['arp'], i * .25, pulse(57 + i, sec(.2), .125, 0, .07)) for i in range(16)]; end(k, 4)
    for i, (n, d) in enumerate(((81, .5), (84, .5), (88, 1), (86, .5), (84, .5), (81, 1), (79, .5), (81, .5), (84, 1), (88, .5), (86, .5), (93, 3))): put(k['lead'], 5 + sum((.5, .5, 1, .5, .5, 1, .5, .5, 1, .5, .5, 3)[:i]), pulse(n, sec(d) * .9, .25, .15), .85)
    for b in range(1, 4): [put(k['kick'], 4 + b * 4 + o, ekick()) for o in (0, 2.5)]; [put(k['snare'], 4 + b * 4 + o, esnare(.8)) for o in (1, 3)]; r = (45, 41, 43)[b - 1]; [put(k['wob'], 4 + b * 4 + o, wob(r, sec(.8), 0), .9) for o in (0, 1.5, 2.5)]; put(k['sub'], 4 + b * 4, subn(r - 12 if r > 43 else r, sec(3)))
    fill(k, ev('chiptune', None, 24, 32, at=20)); return Q(k), 52
# ---------------------------------------------------------------- effects: the ones it had, with the same notes, from the same console
def chip(ns, step, d=.12, w=.25, last=None, v=.9, lv=0, echo=.2):
    p = A('chip', lv, .05, echo=echo, plate=.12, lo=150); n = len(ns); [put(p, i * step, pulse(m, last if last and i == n - 1 else d, w, .1 if last and i == n - 1 else 0, (last or d) * .5), v) for i, m in enumerate(ns)]; return p
@fx(-15.5, 2.0, 12)
def spin():
    """Four seconds of wheel: the pins climb, thin out to 4, 3, 2 and 1 per beat, and it stops on the hit."""
    k = band_(arp=-1, drums=-3); put(k['rise'], 0, rise(sec(8), 250, 5200), .9); C_ = (0, 3, 7, 10)
    ratchet(k['arp'], 12, lambda p, t, i, n, a: put(p, t, pulse(64 + C_[i % 4] + (12 if n - i <= 10 else 0), .06 if n - i > 10 else .11, .125, 0, .04), a))
    for b in range(8): put(k['kick'], b, ekick(.8)); put(k['wob'], b, wob(40, sec(.45), 0), .4 + .06 * b)
    [put(k['kick'], 8 + o, ekick(.7)) for o in (0, 1, 2, 3)]; put(k['sub'], 8, subn(40, sec(3.6)), .8); end(k, 12); return Q(k)
@fx(-17, 1.0)
def coin(): return [chip((83, 88), .25, .09, last=.5)]
@fx(-17, 1.0)
def wrong(): p = A('w', 0, 0, lo=60, plate=.1); put(p, 0, wob(55, .2, 0)); put(p, .5, wob(50, .42, 0)); return [p, chip((67, 62), .5, .16, .5, .3, .5, -9)]
fx(-18, .8, 1, 'pass_')(lambda: [chip((72, 76, 79), .25, .1, .5, .22)])
fx(-26, .15, 1, 'click')(lambda: [chip((76,), 1, .05, .5, echo=0)])
fx(-18, .8, 1, 'aid')(lambda: [chip((79, 83, 86), .25, .1, .5, .25)])
fx(-19, .8, 1, 'time')(lambda: [chip((76, 81), .5, .14, .5, .25)])
fx(-16.5, 1.2, 2, 'jackpot')(lambda: [chip((84, 88, 91, 96), .25, .12, .25, .6), chip((72, 76, 79, 84), .25, .12, .5, .5, .5, -6)])
fx(-17, 1.0, 1, 'start')(lambda: [chip((81, 86, 91), .25, .1, .25, .4)])
fx(-24, .3, 1, 'tick')(lambda: [chip((81,), 1, .06, .5, echo=0)])
if __name__ == '__main__': main('roulette')
