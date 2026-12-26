"""Effects: the same players, the same key. Every one is short, starts on its first sample and is measured."""
from cues import *
def one(parts, beats, tail): return mix([p for p in parts], beats, 1, tail, par=False, glue=False)
def fx(name, x, lvl, **k): p = FX(lvl, n=name, **k); p.audio.append((0, x)); return p
def pad(at, x): return np.concatenate([np.zeros(int(at * SR)), x])
S = {}
def sfx(peak, tail=1.0, beats=1):
    def d(f): S[f.__name__] = (f, peak, tail, beats); return f
    return d
# --- show moments -------------------------------------------------------------------------------
@sfx(-15, 3.0, 4)
def countdown():
    """3 (beat 0) · 2 (beat 1.5) · 1 (beat 3) · go (beat 4): the old 3+3+2 of every Latin band."""
    k = Kit(drums=-1, cymb=-7, bong=-5); br = BR(0); tm = TM(-2); vz = VIB(-3); xy = XY(-4); hp = HP(-3); tp = TP(0)
    for t, c, top in ((0, 'C7sus', 65), (1.5, 'C13', 69), (3, 'C7#9', 72)): br.hit(t, voicing(c, top - 14, top, 4), .7, 96 + t * 4, "'!"); vz.hit(t, [top + 12], .9, 92); tm.hit(t, 36, .6, 92); k.d.hit(t, 36, .2, 100); k.d.hit(t, 37, .2, 96); xy.hit(t, top + 12, .2, 92)
    for i, t in enumerate((.5, 1, 2, 2.5, 3.25, 3.5, 3.75)): k.b.hit(t, 60 if i % 2 else 61, .2, 74 + i * 4)
    harp_gliss(hp, 3, 60, 93, 1.0, v=80); br.hit(4, block('F69', 69, 4), 1.4, 116, 'v'); tp.hit(4, block('G/F', 83, 4), 1.4, 116, '!'); vz.hit(4, [77, 81, 84], 2, 100); tm.hit(4, 41, 1, 112); k.crash(4, 112)
    r = fx('rocket', np.concatenate([np.zeros(int(3 * SPB)), sweep(2.6, 160, 2600, 1.1, 5, .3)]), -5, plate=.3); return [*k.parts, br, tm, vz, xy, hp, tp, r]
@sfx(-17, 2.2, 3)
def stage():
    """A new stage opens: brass flourish, the hook on the vibraphone and the tube of air."""
    k = Kit(cymb=-8, drums=-4); br = BR(-2); vz = VIB(0); hp = HP(-4); br.hit(0, block('F69', 69, 4), .8, 100, 'v'); vz.seq(0, "C5/.25 D5/.25 A5/.75 G5/1.2", 96); harp_gliss(hp, 0, 60, 91, .8, v=74); k.c.hit(0, 49, 2, 84); k.d.hit(0, 36, .2, 96)
    return [k.c, k.d, br, vz, hp, fx('air', sweep(.75, 400, 3400, 1.6), -8)]
@sfx(-14, 2.4, 8)
def finale():
    """First against last: the hook shouted by the whole band, and 'cha-cha-cha'."""
    k = Kit(drums=0, cymb=-7, bong=-5); br = BR(-1); tp = TP(0); ba = BA(-4); vz = VIB(-3); hp = HP(-5); tm = TM(-3); bn = BN(-4); b = bass(lvl=-2)
    for t, n, c, d, f in ((0, 72, 'F69', .5, "'"), (.5, 74, 'F69', .5, "'"), (1, 81, 'F69', 1, '!'), (2, 79, 'G/F', 1.4, ''), (4, 81, 'Gm9', .5, "'"), (5, 79, 'C13', .5, "'"), (5.5, 76, 'C13', .5, "'"), (6, 77, 'F69', 1.4, '!v')):
        tp.hit(t, block(c, n, 4), d, 104, f); br.hit(t, block(c, n - 12, 4), d, 100, f); ba.hit(t, [n], d, 100, f); vz.hit(t, [n], d, 96); r = bassn(CH[c][0]); b.hit(t, r, d, 100); bn.hit(t, [r + 12], d, 96, f); k.d.hit(t, 38, .2, 100); k.d.hit(t, 36, .2, 104)
    k.crash(1, 104); k.crash(6, 112); tm.hit(6, 41, 1, 108); harp_gliss(hp, 2, 60, 93, 1.8); [k.b.hit(3 + i * .25, 60 if i % 3 else 61, .2, 86) for i in range(4)]; return [*k.parts, br, tp, ba, vz, hp, tm, bn, b]
@sfx(-16, 1.6, 1)
def go():
    """On air: two notes, 'you-DRAW!'."""
    k = Kit(drums=-2, cymb=-9); br = BR(0); og = OG(-3); br.hit(0, block('C13', 60, 3), .25, 100, "'"); br.hit(.5, block('F69', 69, 4), .9, 110, '!v'); og.hit(0, 72, .25, 96); og.hit(.5, [77, 81], .9, 100); [k.d.hit(t, 38, .2, 104) for t in (0, .5)]; k.crash(.5, 100); return [*k.parts, br, og]
@sfx(-17, 1.4, 4)
def womp():
    """Nobody got it: a muted trumpet that shrugs."""
    h = HM(0); bn = BN(-4); h.seq(0, "C5/.75s B4/.75s Bb4/.75s A4/1.6sv", 96); bn.seq(0, "E4/.75 Eb4/.75 D4/.75 Db4/1.6v", 88); return [h, bn]
# --- people ---------------------------------------------------------------------------------------
def vibs(ns, step=.125, v=92, x=0, d=.9): z = VIB(0); [z.hit(i * step, n, d, v) for i, n in enumerate(ns)]; return z
@sfx(-20, 1.2)
def join1(): return [vibs((72, 77)), fx('air', sweep(.22, 1900, 600, 2), -12)]
@sfx(-20, 1.2)
def join2(): return [vibs((74, 79)), fx('air', sweep(.22, 1900, 600, 2), -12)]
@sfx(-20, 1.2)
def join3(): return [vibs((77, 81)), fx('air', sweep(.22, 1900, 600, 2), -12)]
@sfx(-20, 1.2)
def join4(): return [vibs((79, 84)), fx('air', sweep(.22, 1900, 600, 2), -12)]
def got(i): ns = [(72, 77, 81), (74, 77, 82), (77, 81, 84), (77, 82, 86), (79, 84, 89), (81, 84, 89, 93)][i]; x = XY(-6); [x.hit(j * .125, n, .2, 92) for j, n in enumerate(ns)]; return [vibs(ns, .125, 98, d=1.4), x]
for i in range(6): exec(f"@sfx(-17, 1.6)\ndef ok{i + 1}(): return got({i})")
@sfx(-19, 1.0)
def close(): h = HM(-3); h.seq(0, "G4/.5' B4/.75s^", 92); return [h, vibs((79, 83), .5, 88)]
@sfx(-16, 1.8, 2)
def turn():
    """Your turn: the two notes of the show."""
    t = TP(-2); o = OG(-4); t.seq(0, "C5/.5' A5/1.2!", 100); o.seq(0, "C5/.5' A5/1.2", 92); return [t, o, vibs((72, 72, 81, 84), .25, 92)]
@sfx(-16, 1.8, 1)
def land(): b = BR(-3); b.hit(0, block('F69', 69, 4), .9, 108, 'v'); return [b, vibs((77, 81, 84), .06, 100, d=1.6), XY(-6).hit(0, [77, 81], .3, 100)]
# --- things ---------------------------------------------------------------------------------------
@sfx(-18, .9, 1)
def tube():
    """A capsule goes up: valve, air, and a cork that pops in key."""
    n = int(.14 * SR); t = np.arange(n) / SR; pop = np.sin(2 * np.pi * np.cumsum(349 + 520 * (t / .14) ** 1.6) / SR) * env(n, .004, .045)
    return [fx('valve', np.r_[boom(190, 80, .09, .02) + .2 * key(2)[:int(.09 * SR)]], -3), fx('air', pad(.03, sweep(.42, 320, 3000, 1.8, 4, .7)), -1), fx('pop', pad(.42, pop), -2, plate=.2), ]
def ky(i): return [fx('key', key(i + 20), 0, room=.25, lo=400)]
for i in range(4): exec(f"@sfx(-26, .12)\ndef key{i + 1}(): return ky({i})")
def wood(n, v): p = Part('wood', 128, 0, 0, 0, plate=.05, room=.25, lo=250, hum=0); p.hit(0, n, .1, v); return p
@sfx(-22, .4)
def tick(): return [wood(76, 104)]
@sfx(-22, .4)
def tock(): return [wood(77, 104)]
@sfx(-22, 1.0)
def ping1(): c = CE(0); c.hit(0, [84], .6, 88); return [c]
@sfx(-22, 1.0)
def ping2(): c = CE(0); c.hit(0, [86], .6, 88); return [c]
@sfx(-22, 1.0)
def ping3(): c = CE(0); c.hit(0, [89], .6, 88); return [c]
@sfx(-20, 1.0, 2)
def draw():
    """A drawing develops: dots of ink climbing the scale in sixteenths."""
    x = XY(-2); [x.hit(i * .125, n, .12, 70 + i * 4) for i, n in enumerate((65, 67, 69, 72, 74, 77, 79, 81))]; return [x, fx('air', sweep(.6, 700, 3600, 2.2), -8), VIB(-4).hit(1, [77, 84], .9, 86)]
@sfx(-20, .5)
def page(): return [fx('flip', sweep(.12, 2600, 900, 1.4, 8), -4), wood(76, 80)]
def render_all():
    out = {}
    for n, (f, pk, tail, beats) in S.items():
        for p in (ps := f()): p.hum = min(p.hum, .003)
        y = one(ps, beats, tail); i = int(np.argmax(np.abs(y).max(1) > np.abs(y).max() * .02)); y = y[max(0, i - 20):] if n not in ('countdown',) else y
        f_ = min(int(.25 * SR), len(y) // 3); y[-f_:] *= np.linspace(1, 0, f_)[:, None] ** 2; mom = lufs(np.vstack([y, np.zeros((SR // 2, 2))]), False).max(); y = limiter(y * 10 ** ((pk + 0 - mom) / 20), .8); out[n] = y
    return out
if __name__ == '__main__':
    os.makedirs('out/sfx', exist_ok=True); t = 0
    import shutil; shutil.copy('out/y_spin.wav', 'out/sfx/spin.wav')      # the wheel is an effect for the app: it must sound with the music off too
    for n, y in render_all().items(): save(f'out/sfx/{n}.wav', y); t += len(y) / SR; print(f'{n} {len(y)/SR:.2f}s mom {lufs(np.vstack([y, np.zeros((SR//2,2))]),False).max():.1f} pk {20*np.log10(np.abs(y).max()):.1f}', end=' | ')
    print('total', round(t, 1))
