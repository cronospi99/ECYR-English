# Faldón con huesos propios: N columnas de dos tramos colgadas de la pelvis. En cada fotograma cada columna se abre lo
# justo para quedar por fuera de la envolvente de las dos piernas (como tela tensada entre ellas) y, si nada la empuja,
# cuelga en su forma de reposo. Sirve igual para capas y delantales. Espacio: glTF (Y arriba, frente +Z).
import numpy as np
from scipy.ndimage import gaussian_filter1d, maximum_filter1d
N = 10; Z0, Z1, Z2 = .93, .665, .40; NAMES = [f'Skirt{c}{s}' for c in range(N) for s in 'AB']
ANG = np.linspace(0, 2 * np.pi, N, endpoint=False)  # 0 = frente (+Z), sentido hacia +X (su izquierda)
def columns(v):  # v: vértices del faldón ya caído, Y arriba → puntos (N, 3 alturas, 3)
    an, r = np.arctan2(v[:, 0], v[:, 2]), np.hypot(v[:, 0], v[:, 2]); out = np.zeros((N, 3, 3))
    for c, a in enumerate(ANG):
        near = np.abs(np.angle(np.exp(1j * (an - a)))) < .30
        for j, z in enumerate((Z0, Z1, Z2)): k = near & (np.abs(v[:, 1] - z) < .035); m = np.median(r[k]); out[c, j] = [np.sin(a) * m, z, np.cos(a) * m]
    return out
def weights(v):  # pesos (n, 2N) de los vértices del faldón y cuánto de cada uno va al faldón
    sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); q = (np.arctan2(v[:, 0], v[:, 2]) % (2 * np.pi)) / (2 * np.pi) * N; c0 = np.floor(q).astype(int) % N; t = q - np.floor(q); b = 1 - sst(Z1 - .07, Z1 + .07, v[:, 1]); W = np.zeros((len(v), 2 * N)); i = np.arange(len(v))
    for c, w in ((c0, 1 - t), ((c0 + 1) % N, t)): W[i, 2 * c] += w * (1 - b); W[i, 2 * c + 1] += w * b
    return W, 1 - sst(Z0 - .07, Z0 + .06, v[:, 1])
DIR = np.stack([np.sin(np.linspace(0, 2 * np.pi, 40, endpoint=False)), np.cos(np.linspace(0, 2 * np.pi, 40, endpoint=False))], 1)
def leg_samples(hip, knee, ankle, toe):  # centros y radios a lo largo de la pierna vestida
    s = np.linspace(0, 1, 13)[:, None]; return np.vstack([hip + (knee - hip) * s, knee + (ankle - knee) * s, ankle + (toe - ankle) * s[::3]]), np.r_[.090 - .012 * s[:, 0], .078 - .004 * s[:, 0], np.full(5, .055)]
def clearance(q, C, r):  # distancia horizontal de q (k, 3) a la envolvente de los cortes de las piernas a su altura (negativa = dentro)
    dy = q[:, None, 1] - C[None, :, 1]; rr = r ** 2 - dy ** 2; ok = rr > 0; rad = np.sqrt(np.maximum(rr, 0)); h = np.where(ok[..., None], (C[:, [0, 2]] @ DIR.T)[None] + rad[..., None], -9.).max(1); d = (q[:, [0, 2]] @ DIR.T - h).max(1); return np.where(ok.any(1), d, 9.)
def solve(P, pel, pel0, legs, margin=.022):
    """P: columnas en reposo; pel, pel0: matriz de la pelvis ahora y en reposo; legs: [(cadera, rodilla, tobillo, punta)]*2 → ángulos (N, 2) hacia fuera y guiñada"""
    M = pel @ np.linalg.inv(pel0); f = M[:3, :3] @ [0, 0, 1]; yaw = np.arctan2(f[0], f[2]); c, s = np.cos(yaw), np.sin(yaw); Y = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); S = [leg_samples(*l) for l in legs]; C, r = np.vstack([a for a, _ in S]), np.concatenate([b for _, b in S]); r = r + margin; A = np.radians(np.arange(-16, 96, 1.)); out = np.zeros((N, 2)); t = np.array([.35, .7, 1.])
    for k in range(N):
        p0 = (M @ np.r_[P[k, 0], 1])[:3]; u = Y @ [np.sin(ANG[k]), 0, np.cos(ANG[k])]; p = p0
        for j in (0, 1):
            d = Y @ (P[k, j + 1] - P[k, j]); L = np.linalg.norm(d); rest = np.arctan2(d @ u, -d[1]); ang = A[A >= (-.06 if j == 0 else -.28)]  # el tramo bajo puede recogerse algo
            hang = 0. if j == 0 else -.35 * max(out[k, 0], 0); cand = np.r_[hang, ang[ang > hang]]; dirs = np.sin(rest + cand)[:, None] * u - np.cos(rest + cand)[:, None] * np.array([0, 1, 0]); q = p + dirs[:, None] * (L * t)[None, :, None]; cl = clearance(q.reshape(-1, 3), C, r).reshape(len(cand), -1).min(1); good = np.where(cl >= 0)[0]; i = good[0] if len(good) else len(cand) - 1; out[k, j] = cand[i]; p = p + dirs[i] * L
    return out, yaw
def refine(ang, P, pel, pel0, legs, yaw, margin=.042, it=14):  # corrige también entre columna y columna, ya suavizado
    M = pel @ np.linalg.inv(pel0); c, s = np.cos(yaw), np.sin(yaw); Y = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); S = [leg_samples(*l) for l in legs]; C, r = np.vstack([a for a, _ in S]), np.concatenate([b for _, b in S]) + margin; U = np.stack([np.sin(ANG), 0 * ANG, np.cos(ANG)], 1) @ Y.T; p0 = P[:, 0] @ M[:3, :3].T + M[:3, 3]; d = [(P[:, j + 1] - P[:, j]) @ Y.T for j in (0, 1)]; L = [np.linalg.norm(x, axis=1) for x in d]; rest = [np.arctan2((x * U).sum(1), -x[:, 1]) for x in d]; t = np.array([.3, .5, .7, .85, 1.]); w = np.array([0, .25, .5, .75]); ang = ang.copy()
    for _ in range(it):
        g = [np.sin(rest[j] + ang[:, j])[:, None] * U + np.cos(rest[j] + ang[:, j])[:, None] * np.array([0, -1, 0]) for j in (0, 1)]; p1 = p0 + g[0] * L[0][:, None]; worst = 0
        for j, o in ((0, p0), (1, p1)):
            q = o[:, None] + g[j][:, None] * (L[j][:, None] * t)[..., None]; q = q[:, None] * (1 - w)[None, :, None, None] + np.roll(q, -1, 0)[:, None] * w[None, :, None, None]; cl = clearance(q.reshape(-1, 3), C, r).reshape(N, len(w), len(t)); need = np.maximum(-cl, 0) / (np.maximum(L[j], .1)[:, None, None] * t); a, b = (need * (1 - w)[None, :, None]).max((1, 2)), (need * w[None, :, None]).max((1, 2)); add = np.maximum(a, np.roll(b, 1)); ang[:, j] += np.minimum(add * 1.1, .16); worst = max(worst, -cl.min())
        if worst < .002: break
    return ang
def smooth(a, loop, sigma=1.2):  # (fotogramas, N, 2): primero dilata para no perder el choque, luego suaviza
    m = 'wrap' if loop else 'nearest'; x = a[:-1] if loop else a; y = gaussian_filter1d(.5 * x + .5 * maximum_filter1d(x, 3, axis=0, mode=m), sigma, axis=0, mode=m); y = .84 * y + .08 * np.roll(y, 1, 1) + .08 * np.roll(y, -1, 1); return np.vstack([y, y[:1]]) if loop else y
def rot(u, a): ax = np.cross([0, -1, 0], u); c, s = np.cos(a), np.sin(a); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + s * K + (1 - c) * K @ K
def locals_(ang, yaw, pel):  # rotaciones locales (2N, 3, 3): A respecto a la pelvis, B respecto a A
    c, s = np.cos(yaw), np.sin(yaw); Y = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]); R = []
    for k in range(N): u = Y @ [np.sin(ANG[k]), 0, np.cos(ANG[k])]; a = rot(u, ang[k, 0]) @ Y; b = rot(u, ang[k, 1]) @ Y; R += [pel[:3, :3].T @ a, a.T @ b]
    return np.array(R)
