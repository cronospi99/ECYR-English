import sys, time, os; from cues import *
# name: (kind, target LUFS, intro beats)
CUES = {'doodle_theme': ('loop', -16, 0), 'youdraw_theme': ('loop', -16, 0), 'd_write': ('loop', -20, 0), 'd_draw': ('loop', -20, 0), 'd_describe': ('loop', -20, 0), 'd_hurry': ('shot', -17, 0), 'd_reveal': ('loop', -19.5, 0), 'd_album': ('loop', -18, 0),
        'y_spin': ('shot', -15.5, 0), 'y_choose': ('loop', -19.5, 0), 'y_draw': ('loop', -19, 0), 'y_hurry': ('shot', -17, 0), 'y_result': ('loop', -17, 0), 'y_podium': ('intro', -15.5, 12)}      # loops from beat 16
def cue(nm):
    kind, tg, intro = CUES[nm]; parts, L = globals()[nm](); rep = []
    if kind == 'loop': y = loop_cut(mix(parts, L, 2, 1.5, rep), L)
    elif kind == 'shot': y = mix(parts, L, 1, 3.2, rep); f = int(1.2 * SR); y[-f:] *= np.linspace(1, 0, f)[:, None] ** 2
    else:   # an introduction, then a loop. Played as one long piece; the loop is taken a bar late, when the introduction has died away
        body = L - intro
        for p in parts: p.ev += [(e[0] + body,) + tuple(e[1:]) for e in p.ev if intro - 0.01 <= e[0] < intro + 6]
        y = mix(parts, L + 4, 1, 1.5, rep)[:int((L + 4) * SPB) + int(.4 * SR)]; L += 4
        a, e, f = int((intro + 4) * SPB), int(L * SPB), int(.06 * SR); w = np.linspace(0, 1, f)[:, None]; y[e - f:e] = y[e - f:e] * (1 - w) + y[a - f:a] * w      # the last instants lead into the start of the loop
    return level(y, tg), rep, L
if __name__ == '__main__':
    os.makedirs('out', exist_ok=True); from t1 import ltas
    for n in sys.argv[1:] or CUES:
        t = time.time(); y, rep, L = cue(n); save(f'out/{n}.wav', y); print(n, 'beats', L, 'sec', round(len(y) / SR, 2), 'LUFS', round(lufs(y), 1), 'TP', round(20 * np.log10(peak_tp(y)), 1), list(map(float, ltas(y))), round(time.time() - t, 1), 's', flush=True)
