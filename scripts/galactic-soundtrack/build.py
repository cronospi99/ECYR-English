"""Star Galactic Trivia: writes the soundtrack of public/modules/jeopardy/audio.
  apt-get install fluidsynth musescore-general-soundfont && pip install numpy scipy   (ffmpeg too)
  cd scripts/galactic-soundtrack && python3 build.py ../../public/modules/jeopardy/audio && python3 verify.py ../../public/modules/jeopardy/audio
python3 build.py [out dir]  ->  theme-base, theme-lead, think, trap, finale, show (.mp3) + tracks.json
Each file starts with a click at a known place: decoders add different delays to an MP3 and the player measures it to cut to the sample."""
import sys, os, json, subprocess, time; from studio import *; from concurrent.futures import ProcessPoolExecutor as X
OUT = sys.argv[1] if len(sys.argv) > 1 else 'dist'; CLICK, HEAD, PRE = int(.1 * SR), int(.3 * SR), int(.1 * SR)
def work(k):
    kind, nm = k
    if kind == 'theme': b, L = theme()[nm]; y = bounce(b, L, 1, 3.5, None, (lambda z: peakeq(z, 2300, -2, .8)) if nm == 'base' else None); return k, y, L
    if kind == 'think': b, L = think()['think']; return k, bounce(b, L, 1, .4, None, talk), L
    if kind == 'trap': b, L = trap()['trap']; return k, bounce(b, L, 1, 3.5, None, lambda z: peakeq(z, 2000, -3, .8)), L
    b, L = {**SHOW, **FX}[nm](); return k, bounce(b, L, 1, 2.6), L
def fold(y, L): n = int(round(L * SPB)); z = y[:n].copy(); t = y[n:2 * n]; z[:len(t)] += t; return z       # the tail of the loop rings over its start
def gain(y, ceil): return limiter(y, ceil) / np.where(np.abs(y) > 1e-7, y, 1)
def mom(y): L = lufs(np.vstack([y, np.zeros((int(.5 * SR), 2))]), False); return L.max()
def head(): h = np.zeros((HEAD, 2)); t = np.arange(-40, 41) / SR; h[CLICK - 40:CLICK + 41] = (np.cos(2 * np.pi * 2500 * t) * np.hanning(81) * .7)[:, None]; return h
def loopfile(z): return np.vstack([head(), z[-PRE:], z, z[:PRE]])
def write(nm, y, br, js=True):
    save(f'{OUT}/{nm}.wav', y); subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', f'{OUT}/{nm}.wav', '-c:a', 'libmp3lame', '-b:a', br, '-joint_stereo', '1', '-map_metadata', '-1', f'{OUT}/{nm}.mp3'], check=True); os.remove(f'{OUT}/{nm}.wav')
def fade(y, sec): m = min(len(y), int(sec * SR)); y = y.copy(); y[-m:] *= (np.cos(np.linspace(0, np.pi, m)) * .5 + .5)[:, None]; return y
# loudest moment wanted for each stinger / effect (LUFS, momentary)
MOM = dict(opening=-13, qopen=-17, suspense=-14.5, reveal=-14, correct=-12.5, wrong=-16.5, timeup=-14, traphit=-14, wheel=-14.5, wagerwin=-12.5, wagerlose=-15, x2=-13, x3=-12.5, steal=-15, select=-22, close=-24, turn1=-21, turn2=-21, bet=-18, chip=-24, peg=-22, tick1=-20, swap=-19, reset=-18, pick=-20, card=-20, spinstart=-18, applause=-21)
TAIL = dict(suspense=.02, think=.02, qopen=.9, wheel=.45, opening=.8, peg=.08, chip=.35, select=.5, close=.5, pick=.7, applause=0, wrong=.7, correct=1.2)
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); t0 = time.time()
    jobs = [('theme', 'base'), ('theme', 'lead'), ('think', ''), ('show', 'finale'), ('trap', '')] + [('show', k) for k in SHOW if k != 'finale'] + [('show', k) for k in FX]
    with X(4) as ex: R = {k: (y, L) for k, y, L in ex.map(work, jobs)}
    T = dict(bpm=BPM, click=CLICK / SR, head=(HEAD + PRE) / SR, loops={}, shots={}, fx={}, files={})
    a, b = fold(*R['theme', 'base']), fold(*R['theme', 'lead']); s = a + b; g = 10 ** ((-16 - lufs(s)) / 20); k = gain(s * g, .8); k = np.nan_to_num(k).min(1)[:, None].clip(0, 1); write('theme-base', loopfile(a * g * k), '96k'); write('theme-lead', loopfile(b * g * k), '80k')
    T['loops']['theme'] = dict(files=['theme-base', 'theme-lead'], beats=128)
    y, L = R['trap', '']; z = level(fold(y, L), -18, .8); write('trap', loopfile(z), '96k'); T['loops']['trap'] = dict(files=['trap'], beats=L)
    y, L = R['think', '']; y = fade(y[:int(L * SPB + .05 * SR)], .05); q = int(48 * SPB); y = limiter(y * 10 ** ((-20.5 - lufs(y[:q])) / 20), .8); print('think', round(lufs(y[:q]), 1), 'countdown', round(lufs(y[q:]), 1)); write('think', np.vstack([head(), y]), '88k'); T['shots']['think'] = dict(file='think', at=HEAD / SR, beats=L, dur=len(y) / SR)
    y, L = R['show', 'finale']; y = fade(y[:int(L * SPB + 2 * SR)], 1.8); y = level(y, -14.5, .84); write('finale', np.vstack([head(), y]), '112k'); T['shots']['finale'] = dict(file='finale', at=HEAD / SR, beats=L, dur=len(y) / SR)
    parts, pos = [head()], HEAD
    for (kind, nm), (y, L) in R.items():
        if kind != 'show' or nm == 'finale': continue
        tl = TAIL.get(nm, 1.6); n = int(L * SPB + tl * SR); y = fade(y[:n], max(.03, min(tl, 1.0) if nm != 'applause' else 2.2))
        if nm == 'suspense': c = int(2.5 * SPB); e = np.ones(len(y)); r = int(.05 * SR); e[c:c + r] = np.linspace(1, 0, r) ** 2; e[c + r:] = 0; y = y * e[:, None]          # the silence before the answer
        y = limiter(y * 10 ** ((MOM[nm] - mom(y)) / 20), .84); T['fx' if nm in FX else 'shots'][nm] = dict(at=round(pos / SR, 5), dur=round(len(y) / SR, 3), beats=L); gap = int(.12 * SR); parts += [y, np.zeros((gap, 2))]; pos += len(y) + gap
    write('show', np.vstack(parts), '112k')
    for f in ('theme-base', 'theme-lead', 'think', 'trap', 'finale', 'show'): T['files'][f] = os.path.getsize(f'{OUT}/{f}.mp3')
    json.dump(T, open(f'{OUT}/tracks.json', 'w'), indent=1); print(T['files'], sum(T['files'].values()), round(time.time() - t0, 1), 's')
