"""Electronic instruments of the Star Galactic Trivia band. Every tone is built from harmonics (no samples, no aliasing)."""
from band import *
from functools import lru_cache
f0 = lambda m: 440 * 2 ** ((m - 69) / 12)
def lp(fk, fc, q):                                   # gain of a resonant low-pass for a partial at fk
    r = fk / fc; return 1 / np.sqrt((1 - r * r) ** 2 + (r / q) ** 2)
@lru_cache(None)
def pluck(m, sec, vel=1.0, top=3200, base=260, dec=0.12, q=1.6, det=5, amp=0.35, odd=0.0, rel=0.03):
    """Saw (or squarer with odd>0) through a filter that shuts: basses, sequencer, stabs."""
    n = int((sec + rel) * SR); t = np.arange(n) / SR; fc = base + top * vel * np.exp(-t / dec); y = np.zeros((n, 2)); rng = np.random.default_rng(m)
    for s, pan in ((-1, .35), (1, .65)):
        f = f0(m + s * det / 100); K = min(48, int(11000 / f)); ph = 2 * np.pi * f * t
        for k in range(1, K + 1):
            a = (1 / k) * (1 if k % 2 else 1 - odd); 
            if a < 1e-3: continue
            w = np.sin(k * ph + rng.uniform(0, .6)) * a * lp(k * f, fc, q); y[:, 0] += w * (1 - pan); y[:, 1] += w * pan
    e = np.minimum(1, t / 0.003) * np.exp(-t / amp) * np.clip((sec + rel - t) / rel, 0, 1); return (y * e[:, None] * 0.4).astype(np.float32)
@lru_cache(None)
def pad(notes, sec, c0=500, c1=1500, att=0.25, rel=0.4, voices=5, spread=13, seed=1):
    """Wide detuned-saw chord whose filter opens from c0 to c1."""
    n = int((sec + rel) * SR); t = np.arange(n) / SR; u = np.clip(t / sec, 0, 1); fc = c0 * (c1 / c0) ** u; y = np.zeros((n, 2)); rng = np.random.default_rng(seed)
    for m in notes:
        for v in range(voices):
            x = (v / (voices - 1)) * 2 - 1; f = f0(m + x * spread / 100 + rng.uniform(-.01, .01)); ph0 = rng.uniform(0, 6.28); K = min(26, int(max(c0, c1) * 3.2 / f)); pan = 0.5 + 0.45 * x * (1 if v % 2 else -1); w = np.zeros(n)
            z = np.exp(1j * (2 * np.pi * f * t + ph0)); zk = np.ones(n, complex)
            for k in range(1, max(2, K + 1)): zk = zk * z; w += zk.imag / k * lp(k * f, fc, 0.8)
            y[:, 0] += w * (1 - pan); y[:, 1] += w * pan
    e = np.minimum(1, t / att) * np.clip((sec + rel - t) / rel, 0, 1) ** 1.5; return (y * e[:, None] * 0.09 / np.sqrt(len(notes))).astype(np.float32)
def lead(notes, beats, glide=0.035, vib=0.22, bright=1.0, sub=0.25, seed=2):
    """Mono synth lead for a list (beat, dur, midi, vel): short glides, late vibrato, filter that speaks on each note."""
    n = int((beats + 1) * SPB); p = np.full(n, float(notes[0][2])); g = np.zeros(n); fc = np.full(n, 900.0); vb = np.zeros(n); last = notes[0][2]
    for (t0, d, m, v) in notes:
        a, b = int(t0 * SPB), min(n, int((t0 + d) * SPB)); k = np.arange(n - a) / SR; p[a:] = m + (last - m) * np.exp(-k / glide) if k.size else 0; last = m; q = k[:b - a]; L = (b - a) / SR
        g[a:b] = v * np.minimum(1, q / 0.006) * (0.72 + 0.28 * np.exp(-q / 0.18)) * np.minimum(1, np.maximum(0, L - q) / 0.02); r = k[b - a:b - a + int(.09 * SR)]; e0 = g[b - 1] if b > a else 0
        fc[a:] = 1500 + 4200 * bright * v * np.exp(-k / 0.16) + 500; vb[a:b] = np.clip((q - 0.2) / 0.25, 0, 1)
    g = signal.sosfilt(signal.butter(1, 90, 'low', fs=SR, output='sos'), g); t = np.arange(n) / SR; p = p + vib * vb * np.sin(2 * np.pi * 5.7 * t); y = np.zeros((n, 2)); rng = np.random.default_rng(seed)
    for s, pan in ((-7, .25), (0, .5), (7, .75)):
        ph = 2 * np.pi * np.cumsum(440 * 2 ** ((p + s / 100 - 69) / 12)) / SR + rng.uniform(0, 6); fi = 440 * 2 ** ((p - 69) / 12); z = np.exp(1j * ph); zk = np.ones(n, complex); w = np.zeros(n)
        for k in range(1, 20): zk = zk * z; w += zk.imag / k * (1 if k % 2 else 0.75) * lp(k * fi, fc, 1.3) * (k * fi < 14000)
        if s == 0: w += sub * np.sin(ph / 2)
        y[:, 0] += w * (1 - pan); y[:, 1] += w * pan
    return y * g[:, None] * 0.22
def kick(v=1.0, dec=0.16, click=1.0):
    n = int(0.42 * SR); t = np.arange(n) / SR; f = 47 + 120 * np.exp(-t / 0.026) + 700 * np.exp(-t / 0.0028); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / dec) + click * 0.25 * filt(noise(n, 5), sos('high', 2500)) * np.exp(-t / 0.003); return np.tanh(x * 1.8) * 0.75 * v * np.clip((0.42 - t) / 0.03, 0, 1)
def clap(v=1.0, seed=8):
    n = int(0.3 * SR); t = np.arange(n) / SR; e = sum(np.where(t >= d, np.exp(-(t - d) / 0.007), 0) for d in (0, .011, .021)) + np.where(t >= .03, np.exp(-(t - .03) / 0.055), 0); x = np.stack([filt(noise(n, seed + c), sos('high', 850), sos('low', 7000)) for c in (0, 1)], 1); return peakeq(x, 1300, 7, 1.2) * e[:, None] * 0.13 * v
def hat(v=1.0, dec=0.022, seed=4):
    n = int(min(.35, dec * 9) * SR); t = np.arange(n) / SR; x = sum(np.sign(np.sin(2 * np.pi * f * t)) for f in (3170, 4320, 5510, 6890, 8210, 9730)) * 0.12 + noise(n, seed) * 0.5; return filt(x, sos('high', 7200, order=3)) * np.exp(-t / dec) * 0.3 * v
def zap(a, b, dur, vel=1.0, shape=5.0, h=0.3):         # laser: a sine that falls or climbs between two notes
    n = int(dur * SR); t = np.arange(n) / SR; p = b + (a - b) * np.exp(-t * shape / dur); ph = 2 * np.pi * np.cumsum(440 * 2 ** ((p - 69) / 12)) / SR; return (np.sin(ph) + h * np.sin(2 * ph) + h * .5 * np.sin(3 * ph)) * np.minimum(1, t / .004) * np.clip((dur - t) / (dur * .35), 0, 1) * 0.3 * vel
def riser(dur, m0, m1, vel=1.0, seed=6):                # noise and saws that climb and stop dead
    n = int(dur * SR); t = np.arange(n) / SR; u = t / dur; y = np.zeros((n, 2)); x = sweep(dur, 300, 7500, 1.6, seed, 0.97)[:n]; y += x[:, None] * 0.9
    for s, pan in ((-9, .2), (0, .5), (9, .8)):
        p = m0 + (m1 - m0) * u ** 1.4 + s / 100; ph = 2 * np.pi * np.cumsum(440 * 2 ** ((p - 69) / 12)) / SR; w = sum(np.sin(k * ph) / k * lp(k * f0(p), 500 + 5000 * u ** 2, 1.2) for k in range(1, 14)); y += np.stack([w * (1 - pan), w * pan], 1) * 0.16
    return y * (u ** 1.5 * np.clip((dur - t) / 0.012, 0, 1))[:, None] * vel
def bell(m, dur=1.6, v=1.0, ratio=3.5, idx=2.0):
    n = int(dur * SR); t = np.arange(n) / SR; w = 2 * np.pi * f0(m) * t; return np.sin(w + idx * v * np.exp(-t / .25) * np.sin(w * ratio)) * np.minimum(1, t / .002) * np.exp(-t / (dur / 4)) * np.clip((dur - t) / .1, 0, 1) * 0.3 * v
def pump(n, beats_on, depth=0.6, rel=0.2):              # side-chain envelope from the kick positions
    g = np.zeros(n); k = np.arange(int(.45 * SR)) / SR; e = np.minimum(1, k / .004) * np.exp(-k / rel * 1.6)
    for b in beats_on:
        i = int(b * SPB); m = min(len(e), n - i)
        if m > 0: g[i:i + m] = np.maximum(g[i:i + m], e[:m])
    return 1 - depth * g
