"""Measures the finished files of a game: balance by bands against the soundtrack that was already approved, the seam of
each loop, and how far every pin and final hit of the wheel falls from its beat.   python3 look.py <folder>…"""
import sys, os, json, subprocess, numpy as np
from scipy import signal
SR = 44100
def rd(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True).stdout, np.float32).reshape(-1, 2)
B = [(30, 80), (80, 160), (160, 400), (400, 1000), (1000, 2500), (2500, 6000), (6000, 14000)]
def bands(x):
    f, p = signal.welch(x.mean(1), SR, nperseg=8192); t = p.sum(); return [round(10 * np.log10(p[(f >= a) & (f < b)].sum() / t + 1e-9), 1) for a, b in B]
def onset(x, t, r=.045):
    e = (signal.sosfilt(signal.butter(2, 700, 'high', fs=SR, output='sos'), x.mean(1)) ** 2); h = 64; e = e[:len(e) // h * h].reshape(-1, h).sum(1); i = int(t * SR / h); w = int(r * SR / h); best, at = 0, None
    for j in range(max(8, i - w), min(len(e) - 6, i + w)):
        g = e[j:j + 5].mean() - e[j - 8:j].mean()
        if g > best: best, at = g, j
    return None if at is None else at * h / SR - t
for d in sys.argv[1:]:
    m = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../src/lib/soundtrack/scores', os.path.basename(d.rstrip('/')) + '.json')); sp = 60 / m['bpm']; print('==', os.path.basename(d.rstrip('/')), m['bpm'], 'bpm')
    for n, c in m['cues'].items():
        x = rd(f"{d}/{c['src']}"); k = int(np.argmax(np.abs(x[:int(.2 * SR), 0]))) / SR; h = k + m['head'] - m['mark']; s = ''
        if not c.get('shot'):
            a, b = int((h + c.get('intro', 0) * sp) * SR), int((h + c['beats'] * sp) * SR); j = np.abs(x[b] - x[a]).max(); q = np.corrcoef(x[a:a + 3000, 0], x[b:b + 3000, 0])[0, 1]; s = f'seam {j:.3f} same {q:.3f}'
        print(f'  {n:8s}', bands(x[int(.25 * SR):]), s)
    sh = rd(f"{d}/{m['effects']}"); h = int(np.argmax(np.abs(sh[:int(.2 * SR), 0]))) / SR + m['head'] - m['mark']
    if 'spin' in m['sheet']:
        a, l = m['sheet']['spin']; x = sh[int((h + a) * SR):int((h + a + l) * SR)]; end = m.get('end') or round((l - 2.2) / sp); P = [-4, -3.75, -3.5, -3.25, -3, -8 / 3, -7 / 3, -2, -1.5, -1, 0]
        print('  spin end', end, 'ms:', [None if (o := onset(x, (end + p) * sp)) is None else round(o * 1000) for p in P])
