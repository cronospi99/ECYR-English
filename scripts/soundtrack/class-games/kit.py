"""The studio of the class games: what every game shares. The notes of each tune come from the soundtrack the game
already had (notes.json, written by capture.mjs); here they get players, and around each tune go the pieces for the
moments of the game (a bed to think, the wheel, the last seconds, the winner) and the effects, all in its key and tempo.
One process per game, because each game has its own tempo (band.SPB)."""
import os, sys, json, functools; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..'))
import band; from band import *
NOTES = json.load(open(os.path.join(HERE, 'notes.json')))
def tempo(b): band.BPM = b; band.SPB = SR * 60 / b; band.VERSION = (3, b)
def sec(beats): return beats * band.SPB / SR
def bts(s): return s * SR / band.SPB
# ---------------------------------------------------------------- players
def P(name, prog, lvl, pan=0.0, bank=0, **k):
    d = dict(plate=0.18, room=0.18, lo=120, hi=10000); d.update(k); return Part(name, bank, prog, lvl, pan, **d)
def D(name, kit, lvl, pan=0.0, **k):
    d = dict(plate=0.05, room=0.24, lo=45, hi=12000, hum=0.004); d.update(k); return Part(name, 128, kit, lvl, pan, **d)
def A(name, lvl, pan=0.0, **k):
    """A part made of written sound (synthesizers of this file) instead of samples."""
    d = dict(plate=0.12, room=0.1, lo=40, hi=13000); d.update(k); return Part(name, 0, 0, lvl, pan, **d)
def put(p, beat, x, g=1.0): p.audio.append((beat, np.asarray(x, np.float64) * g)); return p
def mixa(*xs): out = np.zeros(max(len(x) for x in xs)); [out.__setitem__(slice(0, len(x)), out[:len(x)] + x) for x in xs]; return out
# ---------------------------------------------------------------- the notes the game already had
def ev(theme, names=None, a=0, b=None, at=0, dyn=None):
    """Events of the old soundtrack between two bars, moved to beat `at`: (name, beat, midi, beats, 0..1, extra)."""
    n = NOTES[theme]; b = n['beats'] / 4 if b is None else b; names = names.split() if isinstance(names, str) else names; out = []
    top = {}
    for e in n['notes']: top[e[0]] = max(top.get(e[0], 0), e[4])
    for e in n['notes']:
        if (names is None or e[0] in names) and a * 4 - 1e-3 <= e[1] < b * 4 - 1e-3: out.append((e[0], e[1] - a * 4 + at, e[2], e[3], e[4] / top[e[0]], e[5]))
    return out
def play(p, evs, vel=(62, 104), tr=0, long=1.0, short=0.08, fl='', when=None, keep=None):
    for (n, t, m, d, v, x) in evs:
        if when and not when(m, d, v, x): continue
        ns = [q + tr for q in m] if isinstance(m, list) else [int(round(m)) + tr]
        p.hit(t, ns, max(short, d * long), int(vel[0] + (vel[1] - vel[0]) * v), fl)
    return p
# ---------------------------------------------------------------- harmony
PC = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'Eb': 3, 'D#': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'Bb': 10, 'A#': 10, 'B': 11}
QUAL = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 10, 7], 'm7': [0, 3, 10, 7], 'maj7': [0, 4, 7, 11], 'm9': [0, 3, 10, 2, 7], '9': [0, 4, 10, 2, 7], 'maj9': [0, 4, 11, 2, 7], '6': [0, 4, 7, 9], '69': [0, 4, 9, 2, 7], 'sus': [0, 5, 7], '7sus': [0, 5, 10, 7], 'm6': [0, 3, 7, 9], 'dim': [0, 3, 6, 9], 'b9': [0, 4, 10, 1, 7], '7#9': [0, 4, 10, 3], '5': [0, 7], 'aug': [0, 4, 8], 'm7b5': [0, 3, 6, 10]}
def ch(name):
    m = re.fullmatch(r'([A-G][#b]?)(.*)', name); return [(PC[m[1]] + i) % 12 for i in QUAL[m[2]]]
def voic(name, lo=55, hi=74, n=4):
    pcs = ch(name); pcs = pcs[1:] + pcs[:1] if len(pcs) > 3 else pcs; ns = []
    for m in range(lo, hi + 1):
        if m % 12 in pcs and (not ns or m - ns[-1] >= 2): ns.append(m)
    return ns[:n]
def under(name, top, n=4):
    out = [top]; pcs = set(ch(name)); m = top - 3
    while len(out) < n and m > top - 18:
        if m % 12 in pcs and out[-1] - m >= 2: out.append(m); m -= 2
        m -= 1
    return out
def low(name, lo=31): r = ch(name)[0]; return next(m for m in range(lo, lo + 12) if m % 12 == r)
def scale(root, steps, k):
    """k-th note of a scale from a root (k may be negative)."""
    return root + 12 * (k // len(steps)) + steps[k % len(steps)]
MAJ, MIN, PENT, MPENT, BLUES, PHR = [0, 2, 4, 5, 7, 9, 11], [0, 2, 3, 5, 7, 8, 10], [0, 2, 4, 7, 9], [0, 3, 5, 7, 10], [0, 3, 5, 6, 7, 10], [0, 1, 4, 5, 7, 8, 10]
# ---------------------------------------------------------------- synthesizers (additive: no aliasing, filters that really move)
def tt(d): return np.arange(int(d * SR)) / SR
def ad(n, a=0.004, r=0.02):
    e = np.ones(n); i = max(1, int(a * SR)); j = max(1, int(r * SR)); e[:i] = np.linspace(0, 1, i); e[-j:] *= np.linspace(1, 0, j); return e
def lp(r, q): return 1 / np.sqrt((1 - r * r) ** 2 + (r / q) ** 2)
def osc(f, amp, d, fc=None, q=0.8, det=(0,), vib=0, vr=5.8, top=15000, bend=None):
    """Sum of harmonics. amp(k): level of each one; fc: cutoff in Hz over time (array or number)."""
    t = tt(d); x = np.zeros(len(t))
    for c in det:
        fr = f * 2 ** (c / 1200) * np.ones(len(t))
        if vib: fr = fr * 2 ** (vib * np.minimum(1, t / 0.25) * np.sin(2 * np.pi * vr * t) / 12)
        if bend is not None: fr = fr * 2 ** (bend(t) / 12)
        ph = 2 * np.pi * np.cumsum(fr) / SR + (c % 7)
        for k in range(1, max(2, min(70, int(top / f)))):
            a = amp(k)
            if abs(a) < 1e-4: continue
            x += np.sin(k * ph) * a * (1 if fc is None else lp(k * fr / fc, q))
    return x / len(det)
SAW = lambda k: 0.6 / k
SQR = lambda k: 0.8 / k if k % 2 else 0
TRI = lambda k: 0.8 / k ** 2 if k % 2 else 0
def PUL(w): return lambda k: 1.1 / k * np.sin(np.pi * k * w)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
@functools.lru_cache(4096)
def pulse(m, d, w=0.25, vib=0.0, dec=0.0): x = osc(hz(m), PUL(w), d + 0.02, vib=vib); return x * ad(len(x), .003, .02) * (np.exp(-tt(d + .02) / dec) if dec else 1)
@functools.lru_cache(4096)
def sawl(m, d, fc=3200, f2=1200, q=1.6, vib=0.12, kind='saw'): d += .03; t = tt(d); x = osc(hz(m), SAW if kind == 'saw' else SQR, d, fc=f2 + (fc - f2) * np.exp(-t / .16), q=q, det=(-7, 7), vib=vib); return x * ad(len(x), .004, .03) * (.55 + .45 * np.exp(-t / .12))
@functools.lru_cache(4096)
def wob(m, d, period, lo=150, hi=2400, q=3.2):
    """Bass whose filter opens and shuts every `period` seconds (0: one falling pluck)."""
    d += .02; t = tt(d); fc = lo + (hi - lo) * (np.exp(-t / (d * .28)) if not period else (.5 - .5 * np.cos(2 * np.pi * t / period)) ** 1.4)
    x = osc(hz(m), SAW, d, fc=fc, q=q, det=(-9, 8), top=7000) + .5 * osc(hz(m), PUL(.25), d, fc=fc, q=q, top=7000); return np.tanh(1.7 * x) * ad(len(x), .005, .02)
@functools.lru_cache(512)
def subn(m, d): d += .02; t = tt(d); x = np.sin(2 * np.pi * np.cumsum(hz(m) * (1 + .5 * np.exp(-t / .02))) / SR) + .18 * np.sin(4 * np.pi * hz(m) * t); return np.tanh(1.3 * x) * ad(len(x), .006, .05)
@functools.lru_cache(512)
def vox(m, d, v='eh'):
    F = {'ah': (800, 1150, 2900), 'eh': (560, 1750, 2600), 'oh': (450, 800, 2830)}[v]; d += .06; A_ = lambda k: 1 / k * sum(g * np.exp(-((k * hz(m) - f) / (90 + f * .07)) ** 2) for f, g in zip(F, (1.6, 1.1, .6))) * k ** .4
    x = sum(osc(hz(m), A_, d, det=(-9, 0, 10), vib=.1, bend=lambda t: -2 * np.exp(-t / .03)) for _ in (0,)); return x * ad(len(x), .015, .06)
def nz(d, dec, lo, hi, seed=1, att=0.001): n = int(d * SR); x = noise(n, seed); return filt(x, sos('high', lo), sos('low', hi)) * np.exp(-tt(d)[:n] / dec) * np.minimum(1, np.arange(n) / (att * SR + 1))
@functools.lru_cache(64)
def ekick(v=1.0, f0=170, f1=45, dec=.11, d=.3): t = tt(d); return (np.sin(2 * np.pi * np.cumsum(f1 + (f0 - f1) * np.exp(-t / .028)) / SR) * np.exp(-t / dec) * 1.2 + .25 * nz(d, .004, 1500, 9000, 3)) * v
@functools.lru_cache(64)
def esnare(v=1.0, tone=190, dec=.09, d=.28): t = tt(d); return (.55 * np.sin(2 * np.pi * np.cumsum(tone + 90 * np.exp(-t / .015)) / SR) * np.exp(-t / .05) + .75 * nz(d, dec, 700, 9500, 5) + .4 * nz(d, .02, 3500, 13000, 6)) * v
@functools.lru_cache(64)
def ehat(v=1.0, open_=False, s=7): d = .3 if open_ else .08; return nz(d, .11 if open_ else .018, 6800, 15000, s) * v
@functools.lru_cache(64)
def eclap(v=1.0): x = np.zeros(int(.3 * SR)); [x.__setitem__(slice(int(o * SR), None), x[int(o * SR):] + nz(.3, dd, 900, 6500, 11 + i)[:len(x) - int(o * SR)]) for i, (o, dd) in enumerate(((0, .006), (.011, .006), (.023, .07)))]; return x * v
@functools.lru_cache(64)
def crash(d=1.8, v=1.0): return nz(d, d * .28, 3200, 15000, 9) * v
@functools.lru_cache(32)
def rise(d, f0=400, f1=7000, v=1.0): x = sweep(d, f0, f1, 1.6, 7, .92); return x * v
@functools.lru_cache(64)
def tabla(kind):
    if kind == 'ge': t = tt(.5); f = 78 + 55 * (1 - np.exp(-t / .12)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / .16) + .2 * nz(.5, .008, 200, 1600, 3)
    m, dd, br = {'na': (540, .10, .9), 'tin': (760, .07, .6), 'ka': (900, .02, .2)}[kind]; t = tt(.35); x = sum(a * np.sin(2 * np.pi * m * r * t) * np.exp(-t / (dd / (1 + i * .5))) for i, (r, a) in enumerate(((1, 1), (2.0, .55 * br), (3.01, .4 * br), (4.02, .2 * br)))); return x * (.7 if kind != 'ka' else .3) + .5 * nz(.35, .006, 700, 6000, 4)
@functools.lru_cache(16)
def dhol(low_=True): t = tt(.45); return np.sin(2 * np.pi * np.cumsum(56 + 75 * np.exp(-t / .03)) / SR) * np.exp(-t / .13) * 1.1 + .35 * nz(.45, .012, 150, 1800, 2) if low_ else .5 * np.sin(2 * np.pi * np.cumsum(340 + 120 * np.exp(-t / .01)) / SR) * np.exp(-t / .035) + .8 * nz(.45, .016, 1500, 8000, 5)
@functools.lru_cache(256)
def beep(m, d=.09, h=.2): t = tt(d + .05); return (np.sin(2 * np.pi * hz(m) * t) + h * np.sin(4 * np.pi * hz(m) * t)) * np.minimum(1, t / .003) * np.where(t < d, 1, np.exp(-(t - d) / .012))
def zap(f0=5000, d=.2, v=1.0): t = tt(d); x = osc(1, lambda k: 1 if k == 1 else 0, .01); f = f0 * (1 / 14) ** (t / d); return (np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * .5 * np.exp(-t / .07) + .5 * nz(d, .02, 5000, 14000, 8)) * v
def drop(m, d=.16, up=7): """A drop of water: a sine that jumps up."""; t = tt(d); f = hz(m) * 2 ** (up / 12 * (t / d) ** 1.5); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / .003) * np.exp(-t / (d * .3))
def fall(m, d, v=1.0): t = tt(d); return osc(hz(m), SAW, d, fc=1800 * np.exp(-t / (d * .4)) + 100, bend=lambda t: -30 * (t / d) ** 1.3) * ad(len(t), .004, d * .5) * v     # tape stop
# ---------------------------------------------------------------- pieces every game has, written for its own players
PINS = [-4, -3.75, -3.5, -3.25, -3, -8 / 3, -7 / 3, -2, -1.5, -1]     # the last ten pins of every wheel, in beats before it stops (src/lib/soundtrack/spin.ts has the same list)
def ratchet(p, end, note, lo=.35, hi=1.0, x=None):
    """The pins of a wheel: a roll that thins out, then the last ten on the beat. `note(i, n)` → what each pin sounds like."""
    ts = [i * .125 for i in range(int((end - 4) * 8))]; ts = [t for t in ts if t < end - 4 - .06] + [end + q for q in PINS]; n = len(ts)
    for i, t in enumerate(ts):
        a = lo + (hi - lo) * (i / (n - 1)) ** 2; note(p, t, i, n, a)
    return p
def climb(p, at, notes, step, v0, v1, d=.9, fl=''):
    for i, m in enumerate(notes): p.hit(at + i * step, m, step * d, int(v0 + (v1 - v0) * i / max(1, len(notes) - 1)), fl)
def roll(p, at, beats, note, v0, v1, step=.25):
    n = int(round(beats / step)); [p.hit(at + i * step, note, step * .9, int(v0 + (v1 - v0) * (i / max(1, n - 1)) ** 1.3)) for i in range(n)]
def gliss(p, at, lo_, hi_, beats, pcs, v=80):
    ns = [m for m in range(lo_, hi_ + 1) if m % 12 in pcs]; climb(p, at, ns, beats / len(ns), v - 20, v)
def arcade_fx(voice, root, steps, chord, dom, big, bad_=None, wood=76):
    """The effects of a small word game (the names of _arcade/arcade.js) in the voice of its own band.
    voice(): the solo player; big(chord, top, beats, vel): the whole band on one chord."""
    n = lambda k: scale(root, steps, k); one = lambda ns, step, v=94, d=.6: [p for p in [voice()] if [p.hit(i * step, m, d, v) for i, m in enumerate(ns)]]
    fx(-26, .4, 1, 'tap')(lambda: one([n(4)], 1, 76, .15)); fx(-24, .4, 1, 'tick')(lambda: [D('w', 0, 0, 0, lo=300).hit(0, wood, .1, 104)])
    for i in range(8): fx(-21.5, .9, 1, f'place{i + 1}')(lambda i=i: one([n(i)], 1, 88, .4))
    for i in range(5): fx(-18.5, 1.2, 1, f'ok{i + 1}')(lambda i=i: one([n(i), n(i + 2), n(i + 4)], .25, 96))
    def combo(): return one([n(i) for i in range(2, 9)], .125, 98, .4) + big(chord, n(7), .5, 92)
    fx(-17, 1.4, 1, 'combo')(combo)
    fx(-18.5, 1.0, 1, 'bad')(bad_ or (lambda: one([n(1), n(0) - 1 if (n(0) - 1) % 12 not in ch(chord) else n(0) - 2, n(-3)], .5, 86, .4)))
    for i in range(3): fx(-18, .8, 1, f'count{i + 1}')(lambda i=i: one([n(0), n(0) + 12], 0, 92, .4) + [D('w', 0, -4, 0, lo=200).hit(0, 77, .1, 104).hit(0, 36, .1, 80)])
    fx(-15.5, 1.6, 2, 'go')(lambda: one([n(i) for i in range(4, 9)], .125, 100, .3) + big(chord, n(7), 1.2, 108))
    def seqs(name, items, peak, tail, beats):
        def f():
            by = {}
            for t, c, top, d, v in items:
                for p in big(c, top, d, v):
                    p.ev = [(e[0] + t,) + tuple(e[1:]) for e in p.ev]; p.audio = [(a + t, x) for a, x in p.audio]; q = by.get(p.name)
                    if q is None: by[p.name] = p
                    else: q.ev += p.ev; q.audio += p.audio
            return list(by.values())
        fx(peak, tail, beats, name)(f)
    seqs('win', [(0, chord, n(2), .4, 96), (.5, chord, n(3), .4, 98), (1, dom, n(4), .8, 102), (2, chord, n(7), 2, 112)], -15, 2.0, 4)
    seqs('lose', [(0, dom, n(3), .8, 84), (1, dom, n(1), .8, 80), (2, chord, n(0), 1.8, 76)], -18.5, 1.8, 4)
# ---------------------------------------------------------------- rendering
CUES, FX = {}, {}
POCKET = []      # effects that the students' phones need: a small file of their own, in mono
def cue(kind, target, intro=0):
    """kind: loop, shot (ends by itself) or intro (`intro` beats once and then a loop)."""
    def d(f): CUES[f.__name__] = (f, kind, target, intro); return f
    return d
def fx(peak, tail=1.0, beats=1, name=None):
    def d(f): FX[name or f.__name__] = (f, peak, tail, beats); return f
    return d
def render(nm):
    f, kind, tg, intro = CUES[nm]; parts, L = f(); rep = []
    if kind == 'loop':
        full = mix(parts, L, 2, 1.5, rep); y = loop_cut(full, L); a, n = int(round(L * band.SPB)), int(.03 * SR); w = np.linspace(0, 1, n)[:, None]
        y[a - n:a] = y[a - n:a] * (1 - w) + full[a - n:a] * w      # the last instants are the ones that really come before the first note
    elif kind == 'shot': y = mix(parts, L, 1, 3.0, rep); n = int(1.2 * SR); y[-n:] *= np.linspace(1, 0, n)[:, None] ** 2
    else:
        body = L - intro
        for p in parts:
            p.ev += [(e[0] + body,) + tuple(e[1:]) for e in p.ev if intro - 0.01 <= e[0] < intro + 6]; p.audio += [(t + body, x) for t, x in p.audio if intro - 0.01 <= t < intro + 6]
        y = mix(parts, L + 4, 1, 1.5, rep)[:int((L + 4) * band.SPB) + int(.4 * SR)]; L += 4; a, e, n = int((intro + 4) * band.SPB), int(L * band.SPB), int(.06 * SR); w = np.linspace(0, 1, n)[:, None]; y[e - n:e] = y[e - n:e] * (1 - w) + y[a - n:a] * w
    return level(y, tg), rep, L
def render_fx(nm):
    f, pk, tail, beats = FX[nm]; ps = f()
    for p in ps: p.hum = 0
    y = mix(ps, beats, 1, tail, par=False, glue=False); i = int(np.argmax(np.abs(y).max(1) > np.abs(y).max() * .02)); y = y[max(0, i - 20):]
    n = min(int(.25 * SR), len(y) // 3); y[-n:] *= np.linspace(1, 0, n)[:, None] ** 2; pad = np.vstack([y, np.zeros((SR // 2, 2))]); return limiter(y * 10 ** ((pk - lufs(pad, False).max()) / 20), .8)
MARK, HEAD = 0.05, 0.25
def enc(name, x, br, out, mono=False):
    """An MP3 with a click at 0.05 s that is never played: it tells the app where the music really starts in each browser."""
    import subprocess, hashlib, glob; tmp = f'/tmp/enc-{os.getpid()}'; h = np.zeros((int(HEAD * SR), 2)); h[int(MARK * SR)] = 0.9; save(tmp + '.wav', np.vstack([h, x]))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp + '.wav', '-c:a', 'libmp3lame', '-b:a', br, *(['-ac', '1'] if mono else ['-joint_stereo', '1']), '-map_metadata', '-1', tmp + '.mp3'], check=True)
    b = open(tmp + '.mp3', 'rb').read(); fn = f'{name}.{hashlib.md5(b).hexdigest()[:8]}.mp3'; [os.remove(o) for o in glob.glob(f'{out}/{name}.????????.mp3')]; open(f'{out}/{fn}', 'wb').write(b); return fn, len(b)
def build(out, only=None):
    """Writes the MP3s of a game and its map (src/lib/soundtrack/scores), which the conductor reads."""
    os.makedirs(out, exist_ok=True); js = os.path.join(HERE, '../../../src/lib/soundtrack/scores', os.path.basename(out) + '.json'); m = json.load(open(js)) if only and os.path.exists(js) else {}; m.update({'bpm': band.BPM, 'mark': MARK, 'head': HEAD}); m.setdefault('cues', {}); m.setdefault('sheet', {}); tot = 0
    for nm, (f, kind, tg, intro) in CUES.items():
        if only and nm not in only: continue
        y, rep, L = render(nm); fn, sz = enc(nm.replace('_', '-'), y, '112k' if nm == 'theme' else '96k', out); tot += sz
        m['cues'][nm] = {'src': fn, 'beats': L, **({'intro': intro + 4} if intro else {}), **({'shot': True} if kind == 'shot' else {})}; print(f'{nm:12s} {kind} {L} beats {len(y)/SR:.1f} s  {lufs(y):.1f} LUFS  TP {20*np.log10(peak_tp(y)):.1f}  {sz//1024} KB', flush=True)
    if not only or 'fx' in only:
        done = {nm: render_fx(nm) for nm in sorted(FX)}
        if POCKET:
            xs, at, sh = [], 0.0, {}
            for nm in POCKET: x = done[nm]; sh[nm] = [round(at, 4), round(len(x) / SR, 4)]; xs += [x, np.zeros((int(.06 * SR), 2))]; at += (len(x) + int(.06 * SR)) / SR
            fn, sz = enc('pocket', np.vstack(xs), '64k', out, True); m['pocket'] = {'effects': fn, 'sheet': sh}; tot += sz; print(f'pocket {at:.1f} s {sz//1024} KB')
        xs, at = [], 0.0; m['sheet'] = {}
        for nm in sorted(FX): x = done[nm]; m['sheet'][nm] = [round(at, 4), round(len(x) / SR, 4)]; gap = np.zeros((int(np.ceil(len(x) / SR * 20 + 1) / 20 * SR) - len(x), 2)); x = np.vstack([x, gap]); xs.append(x); at += len(x) / SR
        fn, sz = enc('sheet', np.vstack(xs), '112k', out); m['effects'] = fn; tot += sz; print(f'sheet {len(FX)} effects {at:.1f} s {sz//1024} KB')
    if 'spin' in FX: m['end'] = FX['spin'][3]      # beats from the start of the spin to its hit
    json.dump(m, open(js, 'w'), indent=1); print(os.path.basename(out), 'total', tot // 1024, 'KB')
def main(game):
    out = os.path.join(HERE, '../../../public/audio', game); a = sys.argv[1:]; build(out, a or None)
