"""Encodes the cues and the effect sheet for the app and writes the map the conductor reads.
Each file starts with a click (0.05 s) that is never played: it tells the app where the music really starts,
because every browser adds its own silence when it decodes an MP3."""
import sys, os, json, hashlib, subprocess, glob, wave; from render import CUES; from band import *
MARK, HEAD = 0.05, 0.25
def read(p): w = wave.open(p); return np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, w.getnchannels()) / 32768
def enc(name, x, br, out):
    h = np.zeros((int(HEAD * SR), 2)); h[int(MARK * SR)] = 0.9; save(f'/tmp/{name}.wav', np.vstack([h, x])); f = f'/tmp/{name}.mp3'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', f'/tmp/{name}.wav', '-c:a', 'libmp3lame', '-b:a', br, '-joint_stereo', '1', '-map_metadata', '-1', f], check=True)
    b = open(f, 'rb').read(); fn = f'{name}.{hashlib.md5(b).hexdigest()[:8]}.mp3'; [os.remove(o) for o in glob.glob(f'{out}/{name}.????????.mp3')]; open(f'{out}/{fn}', 'wb').write(b); return fn, len(b)
if __name__ == '__main__':
    out, js = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True); m = {'bpm': BPM, 'mark': MARK, 'head': HEAD, 'cues': {}, 'sheet': {}}; tot = 0
    import re; BEATS = {l.split()[0]: int(l.split()[2]) for l in open('render.log') if ' beats ' in l}
    for n, (kind, tg, intro) in CUES.items():
        if n == 'y_spin': continue
        fn, sz = enc(n.replace('_', '-'), read(f'out/{n}.wav'), '112k' if 'theme' in n or n == 'y_podium' else '96k', out); tot += sz; m['cues'][n] = {'src': fn, 'beats': BEATS[n], **({'intro': intro + 4} if intro else {}), **({'shot': True} if kind == 'shot' else {})}; print(n, sz // 1024, 'KB')
    xs = []; at = 0.0
    for f in sorted(glob.glob('out/sfx/*.wav')): x = read(f); n = os.path.basename(f)[:-4]; m['sheet'][n] = [round(at, 4), round(len(x) / SR, 4)]; gap = np.zeros((int(np.ceil(len(x) / SR * 20 + 1) / 20 * SR) - len(x), 2)); x = np.vstack([x, gap]); xs.append(x); at += len(x) / SR
    fn, sz = enc('sheet', np.vstack(xs), '112k', out); m['effects'] = fn; tot += sz; print('sheet', round(at, 1), 's', sz // 1024, 'KB', 'total', tot // 1024)
    json.dump(m, open(js, 'w'), indent=1)
