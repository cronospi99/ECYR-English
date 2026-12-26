"""Small offline studio for the Doodle Lab music: a score (notes in beats) is played by a free sampled
band (MuseScore General SoundFont, MIT) through FluidSynth, plus a few electronic instruments written
here (theremin, tubes, rocket). Everything is 120 BPM: 1 bar = 2 s."""
import ctypes as C, ctypes.util, os, re, sys, subprocess
import numpy as np
from scipy import signal
SR = 44100
BPM = 120
SPB = SR * 60 / BPM            # samples per beat
SF = os.environ.get('SF', '/usr/share/sounds/sf3/MuseScore_General_Full.sf3')
F = C.CDLL(ctypes.util.find_library('fluidsynth') or 'libfluidsynth.so.3')
F.new_fluid_settings.restype = C.c_void_p
F.new_fluid_synth.restype = C.c_void_p
F.new_fluid_synth.argtypes = [C.c_void_p]
F.fluid_settings_setint.argtypes = [C.c_void_p, C.c_char_p, C.c_int]
F.fluid_settings_setnum.argtypes = [C.c_void_p, C.c_char_p, C.c_double]
for f, a in {'sfload': [C.c_char_p, C.c_int], 'bank_select': [C.c_int, C.c_int], 'program_change': [C.c_int, C.c_int], 'program_select': [C.c_int, C.c_int, C.c_int, C.c_int], 'noteon': [C.c_int, C.c_int, C.c_int],
             'noteoff': [C.c_int, C.c_int], 'cc': [C.c_int, C.c_int, C.c_int], 'pitch_bend': [C.c_int, C.c_int], 'pitch_wheel_sens': [C.c_int, C.c_int],
             'system_reset': [], 'write_float': [C.c_int, C.c_void_p, C.c_int, C.c_int, C.c_void_p, C.c_int, C.c_int], 'set_channel_type': [C.c_int, C.c_int]}.items():
    getattr(F, 'fluid_synth_' + f).argtypes = [C.c_void_p] + a
_syn = None
def synth():
    global _syn
    if _syn is None:
        s = F.new_fluid_settings()
        for k, v in {b'synth.dynamic-sample-loading': 1, b'synth.reverb.active': 0, b'synth.chorus.active': 0, b'synth.polyphony': 256}.items(): F.fluid_settings_setint(s, k, v)
        F.fluid_settings_setnum(s, b'synth.sample-rate', float(SR)); F.fluid_settings_setnum(s, b'synth.gain', 0.5)
        y = F.new_fluid_synth(s); sf = F.fluid_synth_sfload(y, SF.encode(), 1)
        assert sf >= 0
        _syn = (y, sf)
    return _syn

N = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi(s):
    m = re.fullmatch(r'([A-G])([#b]*)(-?\d)', s); assert m, s
    return N[m[1]] + m[2].count('#') - m[2].count('b') + 12 * (int(m[3]) + 1)

class Part:
    """One instrument. Notes: (beat, dur, [midi…], vel, flags). Flags: ! accent, ' short, v fall, ^ doit, s scoop, w shake."""
    def __init__(s, name, bank, prog, lvl, pan=0.0, plate=0.12, echo=0.0, room=0.1, lo=60, hi=12000, drive=0.0, wide=1.0, hum=0.008, trem=0.0, attack=0, duck=0):
        s.__dict__.update(name=name, bank=bank, prog=prog, lvl=lvl, pan=pan, plate=plate, echo=echo, room=room, lo=lo, hi=hi, drive=drive, wide=wide, hum=hum, trem=trem, ev=[], audio=[], attack=attack)
    def seq(s, at, text, vel=92, tr=0):
        """'C5/.5 D5/.5 | A5+C6/1.5! r/1' from a beat; returns the beat where it ends."""
        t = at
        for tok in text.replace('|', ' ').split():
            n, d = tok.split('/'); fl = ''.join(c for c in d if c in "!'v^sw~"); dur = float(eval(re.sub(r"[!'v^sw~]", '', d).replace('t', '/3')))
            if n != 'r': s.ev.append((t, dur, [midi(x) + tr for x in n.split('+')], vel + (16 if '!' in fl else 0), fl))
            t += dur
        return t
    def hit(s, t, notes, dur=0.5, vel=90, fl=''):
        s.ev.append((t, dur, list(notes) if hasattr(notes, '__iter__') else [notes], vel, fl)); return s
    def pat(s, at, bars, grid, note, vel, step=0.25, dur=0.2):
        """Drum pattern: a string per bar (x hit, X accent, o ghost, . rest)."""
        for b in range(bars):
            g = grid[b % len(grid)] if isinstance(grid, list) else grid
            g = g.replace(' ', '')
            for i, c in enumerate(g):
                if c != '.': s.ev.append((at + b * 4 + i * step, dur, [note], {'x': vel, 'X': min(127, vel + 18), 'o': vel - 26}[c], ''))
    def render(s, beats, passes=1, tail=3.0, seed=1):
        """passes=2 plays the loop twice so the second one holds the tail of the first."""
        rng = np.random.default_rng(abs(hash_(s.name)) % 2**32 + seed)
        n = int(beats * SPB * passes + tail * SR); out = np.zeros((n, 2), np.float32)
        ev = []
        base = []
        for (t, d, ns, v, fl) in sorted(s.ev, key=lambda e: e[0]):
            j = rng.normal(0, s.hum) if s.hum else 0
            base.append((t, d, ns, int(np.clip(v + rng.normal(0, 3.5), 12, 127)), fl, j))
        for p in range(passes + (1 if passes > 1 else 0)):
            for (t, d, ns, v, fl, j) in base:
                t0 = max(0, (t + p * beats) * SPB / SR + j)
                sec = d * SPB / SR
                L = sec * (0.42 if "'" in fl else 1.04 if '~' in fl else 0.9)
                for k, nn in enumerate(ns): ev.append((t0 + k * 0.0015, 1, nn, v)); ev.append((t0 + L, 0, nn, 0))
                if 'v' in fl:
                    for q in range(12): ev.append((t0 + L * (0.55 + 0.45 * q / 12), 2, int(8192 - 8191 * (q / 11) ** 1.5), 0))
                    ev.append((t0 + L + 0.06, 2, 8192, 0))
                if '^' in fl:
                    for q in range(12): ev.append((t0 + L * (0.6 + 0.4 * q / 12), 2, int(8192 + 7000 * (q / 11) ** 1.5), 0))
                    ev.append((t0 + L + 0.06, 2, 8192, 0))
                if 's' in fl:
                    for q in range(8): ev.append((t0 + 0.09 * q / 8, 2, int(8192 - 2600 * (1 - q / 7)), 0))
                    ev.append((t0 + 0.1, 2, 8192, 0))
                if 'w' in fl:
                    for q in range(int((L - 0.28) / 0.012)):
                        ph = q * 0.012; ev.append((t0 + 0.28 + ph, 2, int(8192 + 640 * min(1, ph / 0.3) * np.sin(2 * np.pi * 6.2 * ph)), 0))
                    ev.append((t0 + L + 0.02, 2, 8192, 0))
        ev.sort(key=lambda e: (e[0], e[1]))
        if ev:
            y, sf = synth(); F.fluid_synth_system_reset(y)
            ch = 9 if s.bank == 128 else 0
            F.fluid_synth_set_channel_type(y, ch, 1 if s.bank == 128 else 0)
            F.fluid_synth_program_select(y, ch, sf, s.bank, s.prog); F.fluid_synth_pitch_wheel_sens(y, ch, 4 if s.bank != 128 else 2)
            for c_, v_ in ((7, 110), (10, 64), (11, 127), (91, 0), (93, 0)): F.fluid_synth_cc(y, ch, c_, v_)
            pos = 0
            def run(to):
                nonlocal pos
                m = min(to, n) - pos
                if m <= 0: return
                b = np.zeros(m * 2, np.float32); F.fluid_synth_write_float(y, m, b.ctypes.data, 0, 2, b.ctypes.data, 1, 2); out[pos:pos + m] = b.reshape(-1, 2); pos += m
            for (t, k, a, v) in ev:
                if t * SR >= n: break
                run(int(t * SR))
                if k == 1: F.fluid_synth_noteon(y, ch, int(a), int(v))
                elif k == 0: F.fluid_synth_noteoff(y, ch, int(a))
                else: F.fluid_synth_pitch_bend(y, ch, int(a))
            run(n)
        for (t, x) in s.audio:                       # synthetic sounds placed on the same part
            for p in range(passes + (1 if passes > 1 else 0)):
                i = int((t + p * beats) * SPB); m = min(len(x), n - i)
                if m > 0: out[i:i + m] += x[:m] if x.ndim == 2 else x[:m, None]
        return out
def hash_(s): h = 7
hash_ = lambda s: sum((i + 3) * ord(c) * 7919 for i, c in enumerate(s))

# ---------------------------------------------------------------- processing
def sos(kind, f, q=0.707, order=2): return signal.butter(order, f, kind, fs=SR, output='sos')
def filt(x, *ss):
    for s in ss: x = signal.sosfilt(s, x, axis=0)
    return x
def shelf(x, f, db, high=True):
    A = 10 ** (db / 40); w = 2 * np.pi * f / SR; cs, sn = np.cos(w), np.sin(w); al = sn / 2 * np.sqrt(2); r = 2 * np.sqrt(A) * al; k = 1 if high else -1
    b = [A * ((A + 1) + k * (A - 1) * cs + r), -2 * k * A * ((A - 1) + k * (A + 1) * cs), A * ((A + 1) + k * (A - 1) * cs - r)]
    a = [(A + 1) - k * (A - 1) * cs + r, 2 * k * ((A - 1) - k * (A + 1) * cs), (A + 1) - k * (A - 1) * cs - r]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)
def peakeq(x, f, db, q=1.0):
    A = 10 ** (db / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); b = [1 + al * A, -2 * np.cos(w), 1 - al * A]; a = [1 + al / A, -2 * np.cos(w), 1 - al / A]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x, axis=0)
def tape(x, d):
    if d <= 0: return x
    k = 1 + d * 4; return (np.tanh(k * x + 0.08 * d) - np.tanh(0.08 * d)) / k * (1 + 0.6 * d)
_ir = {}
def ir(kind):
    if kind in _ir: return _ir[kind]
    rng = np.random.default_rng(11); T, pre, hi, lo = {'plate': (1.5, 0.018, 7000, 260), 'room': (0.42, 0.004, 5200, 140)}[kind]
    n = int(SR * T); t = np.arange(n) / SR; x = rng.normal(0, 1, (n, 2)) * np.exp(-6.9 * t / T)[:, None]
    dark = filt(x, sos('low', hi * 0.32)); br = filt(x, sos('low', hi)); m = np.exp(-t / (T * 0.22))[:, None]; x = br * m + dark * (1 - m) * 1.5    # highs die first
    x = filt(x, sos('high', lo)); x = np.vstack([np.zeros((int(pre * SR), 2)), x]); x[:200] *= 1; x /= np.sqrt((x ** 2).sum(0)).mean(); _ir[kind] = x; return x
def conv(x, kind): return signal.fftconvolve(x, ir(kind), axes=0)[:len(x)]
def echo(x, beats=0.75, fb=0.38, n=6):
    d = int(beats * SPB); y = np.zeros_like(x); w = filt(x, sos('low', 3400), sos('high', 260))
    for k in range(1, n + 1):
        if d * k >= len(x): break
        w2 = w[:, ::-1] if k % 2 else w; y[d * k:] += w2[:len(x) - d * k] * fb ** (k - 1); 
    return y
def kweight(x):
    b1, a1 = [1.5308412300498355, -2.6509799951536985, 1.1690790799210682], [1, -1.6636551132560204, 0.7125954280732254]; b2, a2 = [1, -2, 1], [1, -1.9891696736297957, 0.9891990357870394]
    return signal.sosfilt(np.array([b1 + a1, b2 + a2]), x, axis=0)
def lufs(x, gate=True):
    y = kweight(x); n = int(0.4 * SR); h = n // 4; p = (y ** 2).sum(1); c = np.concatenate([[0], np.cumsum(p)])
    z = np.array([(c[i + n] - c[i]) / n for i in range(0, max(1, len(p) - n), h)]) + 1e-12; L = -0.691 + 10 * np.log10(z)
    if not gate: return L
    k = z[L > -70]
    if not len(k): return -70.0
    g = -0.691 + 10 * np.log10(k.mean()) - 10; return -0.691 + 10 * np.log10(z[(L > -70) & (L > g)].mean())
def peak_tp(x): return np.abs(signal.resample_poly(x, 4, 1, axis=0)).max()
def comp(x, thr=-18, ratio=2.2, att=0.012, rel=0.16, knee=6):
    p = np.maximum(np.abs(x).max(1), 1e-6); h = 32; m = len(p) // h; pk = np.sqrt((p[:m * h].reshape(m, h) ** 2).mean(1)); db = 20 * np.log10(pk + 1e-9); o = db - thr
    gr = np.where(o < -knee / 2, 0, np.where(o > knee / 2, o, (o + knee / 2) ** 2 / (2 * knee))) * (1 / ratio - 1)
    a, r = np.exp(-h / SR / att), np.exp(-h / SR / rel); g = np.zeros(m); s = 0.0
    for i in range(m): c = a if gr[i] < s else r; s = c * s + (1 - c) * gr[i]; g[i] = s
    return x * (10 ** (np.interp(np.arange(len(x)), np.arange(m) * h, g) / 20))[:, None]
def limiter(x, ceil=0.8):
    p = np.abs(x).max(1); g = np.minimum(1, ceil / np.maximum(p, 1e-9)); w = int(0.004 * SR); from scipy.ndimage import minimum_filter1d, uniform_filter1d
    return x * uniform_filter1d(minimum_filter1d(g, 2 * w + 1), w)[:, None]
def place(x, pan, wide=1.0):
    m, s = x.mean(1), (x[:, 0] - x[:, 1]) / 2 * wide; a = (pan + 1) * np.pi / 4; return np.stack([(m + s) * np.cos(a), (m - s) * np.sin(a)], 1) * np.sqrt(2)

def active(x):
    """Loudness of a part while it plays (so sparse parts keep their level)."""
    L = lufs(x, False); L = L[L > -60]; 
    if not len(L): return -70.0
    return 10 * np.log10(np.mean(10 ** (np.sort(L)[-max(1, int(len(L) * 0.5)):] / 10)))
def _one(a):
    """Renders one part, filters it, sets its level and pan. Results are cached by content."""
    p, beats, passes, tail = a; import hashlib, pickle; k = hashlib.md5(pickle.dumps((p.__dict__, beats, passes, tail, VERSION))).hexdigest(); f = f'/tmp/stems/{k}.npy'
    if os.path.exists(f): os.utime(f); return np.load(f) if os.path.getsize(f) > 200 else None
    x = p.render(beats, passes, tail).astype(np.float64); s = active(x[int(SPB * beats * (passes - 1)):]); os.makedirs('/tmp/stems', exist_ok=True)
    if s <= -70: print('silent', p.name); np.save(f, np.zeros(1)); return None
    x = filt(x, sos('high', p.lo), sos('low', min(p.hi, 20000))) * 10 ** ((p.lvl - 20 - s) / 20)
    if p.drive: x = tape(x * 2.2, p.drive) / 2.2
    if p.trem: t = np.arange(len(x)) / SR; x = x * (1 - p.trem * (0.5 + 0.5 * np.sin(2 * np.pi * 6 * t)))[:, None]   # 6 Hz = 3 per beat, in time
    x = place(x, p.pan, p.wide).astype(np.float32); np.save(f, x); return x
VERSION = 2
_pool = None
def pool():
    global _pool
    if _pool is None:
        from concurrent.futures import ProcessPoolExecutor; import multiprocessing as mp; _pool = ProcessPoolExecutor(4, mp_context=mp.get_context('fork'))
    return _pool
def mix(parts, beats, passes=1, tail=3.0, report=None, par=True, glue=True):
    dry = plate = room = ech = 0; parts = [p for p in parts if p.ev or p.audio]
    for p, x in zip(parts, (pool().map if par else map)(_one, [(p, beats, passes, tail) for p in parts])):
        if x is None: print('!! silent', p.name); continue
        dry = dry + x; plate = plate + x * p.plate; room = room + x * p.room
        if p.echo: ech = ech + x * p.echo
        if report is not None: report.append((p.name, x))
    if not np.isscalar(ech): ech = echo(ech); dry = dry + ech; plate = plate + ech * 0.25
    y = dry + conv(plate, 'plate') + conv(room, 'room')
    y = filt(y, sos('high', 38)); y = shelf(y, 8000, 1.0)
    if glue: y = comp(y, -16, 2.0)
    return tape(y * 1.15, 0.16) / 1.05
def level(y, target, ceil=0.79, ref=None):
    for _ in range(2):
        y = y * 10 ** ((target - lufs(y if ref is None else y[ref])) / 20); y = limiter(y, ceil)
    return y
def loop_cut(y, beats, post=0.4):
    """Second pass of the loop plus the first `post` seconds of the next one."""
    L = int(round(beats * SPB)); return y[L:L * 2 + int(post * SR)]

# ---------------------------------------------------------------- electronic instruments
def env(n, a, d): t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-np.maximum(0, t - a) / d)
def theremin(notes, glide=0.11, vib=0.32, rate=5.6):
    """notes: (beat, dur beats, midi, level). One gliding voice with a slow vocal vibrato."""
    end = max(t + d for t, d, *_ in notes) + 0.5; n = int(end * SPB); p = np.zeros(n); g = np.zeros(n); lastp = notes[0][2]
    for (t, d, m, v) in notes:
        a, b = int(t * SPB), int((t + d) * SPB); k = np.arange(n - a) / SR; p[a:] = m + (lastp - m) * np.exp(-k / (glide / 2.2)) if True else 0
        g[a:b] = v; lastp = m
    g = signal.sosfiltfilt(signal.butter(1, 7, 'low', fs=SR, output='sos'), g).clip(0)
    t = np.arange(n) / SR; d = np.clip(signal.sosfilt(signal.butter(1, 1.6, 'low', fs=SR, output='sos'), (g > 0.05).astype(float)), 0, 1)
    ph = np.cumsum(440 * 2 ** ((p + vib * d * np.sin(2 * np.pi * rate * t) - 69) / 12)) / SR * 2 * np.pi
    x = np.sin(ph) + 0.28 * np.sin(2 * ph + 0.3) + 0.12 * np.sin(3 * ph) + 0.05 * np.sin(4 * ph); return x * g * 0.3
def noise(n, seed=3): return np.random.default_rng(seed).normal(0, 1, n)
def sweep(dur, f0, f1, q=2.2, seed=3, shape=0.35):
    """Air moving: band-passed noise whose centre slides (time-varying state-variable filter)."""
    n = int(dur * SR); x = noise(n, seed); t = np.linspace(0, 1, n); fc = f0 * (f1 / f0) ** t; lo = bd = 0.0; y = np.empty(n); f = 2 * np.sin(np.pi * np.minimum(fc, SR / 6.5) / SR); qq = 1 / q
    for i in range(n): lo += f[i] * bd; hi = x[i] - lo - qq * bd; bd += f[i] * hi; y[i] = bd
    e = np.where(t < shape, (t / shape) ** 1.6, (1 - (t - shape) / (1 - shape)) ** 1.4); return y * e * 0.4
def boom(f0, f1, dur, d=None): n = int(dur * SR); t = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-t * 9); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.003, d or dur / 4)
def key(seed=0, bright=1.0):
    """A typewriter key: two tiny clicks and the plate behind them."""
    n = int(0.09 * SR); x = np.zeros(n); r = np.random.default_rng(seed)
    for at, a, dd in ((0, 1, 0.0022), (0.011 + r.uniform(0, 0.004), 0.55, 0.003)): i = int(at * SR); m = n - i; x[i:] += a * r.normal(0, 1, m) * np.exp(-np.arange(m) / SR / dd)
    x = filt(x, sos('high', 900), sos('low', 7500 * bright)); t = np.arange(n) / SR; x += 0.35 * np.sin(2 * np.pi * (2100 + r.uniform(-120, 120)) * t) * np.exp(-t / 0.008) + 0.5 * np.sin(2 * np.pi * 310 * t) * np.exp(-t / 0.011); return x * 0.4
def save(path, x): 
    import wave
    y = (np.clip(x, -1, 1) * 32767 + np.random.default_rng(1).triangular(-1, 0, 1, x.shape)).round().clip(-32768, 32767).astype('<i2'); w = wave.open(path, 'wb'); w.setnchannels(x.shape[1]); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes()); w.close()
