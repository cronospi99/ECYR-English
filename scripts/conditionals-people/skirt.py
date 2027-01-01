# Tela con huesos propios: columnas de dos tramos colgadas de la pelvis (faldón, delantal) o del pecho (capa). En cada
# fotograma cada columna se abre lo justo para quedar por fuera de la envolvente de piernas (y brazos) y, si nada la
# empuja, cuelga en su forma de reposo. Espacio: glTF (Y arriba, frente +Z). Ángulo 0 = frente, hacia +X (su izquierda).
import numpy as np
from scipy.ndimage import gaussian_filter1d, maximum_filter1d
_a = np.linspace(0, 2 * np.pi, 40, endpoint=False); DIR = np.stack([np.sin(_a), np.cos(_a)], 1)
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def leg_samples(hip, knee, ankle, toe):  # centros y radios a lo largo de la pierna vestida
    s = np.linspace(0, 1, 13)[:, None]; return np.vstack([hip + (knee - hip) * s, knee + (ankle - knee) * s, ankle + (toe - ankle) * s[::3]]), np.r_[.090 - .012 * s[:, 0], .078 - .004 * s[:, 0], np.full(5, .055)]
def arm_samples(sh, el, wr, reach=.35):  # brazo y arranque del antebrazo: el resto sale por la abertura de la capa
    s = np.linspace(0, 1, 9)[:, None]; return np.vstack([sh + (el - sh) * s, el + (wr - el) * s[::2] * reach]), np.r_[.062 - .012 * s[:, 0], np.full(5, .046)]
def clearance(q, C, r):  # distancia horizontal de q (k, 3) a la envolvente de los cortes a su altura (negativa = dentro)
    dy = q[:, None, 1] - C[None, :, 1]; rr = r ** 2 - dy ** 2; ok = rr > 0; rad = np.sqrt(np.maximum(rr, 0)); h = np.where(ok[..., None], (C[:, [0, 2]] @ DIR.T)[None] + rad[..., None], -9.).max(1); d = (q[:, [0, 2]] @ DIR.T - h).max(1); return np.where(ok.any(1), d, 9.)
def rot(u, a): ax = np.cross([0, -1, 0], u); c, s = np.cos(a), np.sin(a); K = np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]); return np.eye(3) + s * K + (1 - c) * K @ K
class Cols:
    def __init__(s, ang, z, wrap, bone, arms, back=.35, most=1.5): s.ang = np.asarray(ang, float) % (2 * np.pi) if wrap else np.asarray(ang, float); s.N = len(ang); s.z = z; s.wrap = wrap; s.bone = bone; s.arms = arms; s.back = back; s.most = most; s.names = [f'Skirt{c}{q}' for c in range(s.N) for q in 'AB']; s.mid = 0 if wrap else (s.ang[0] + s.ang[-1]) / 2
    def nxt(s, a): return np.roll(a, -1, 0) if s.wrap else np.concatenate([a[1:], a[-1:]])
    def prv(s, a): return np.roll(a, 1, 0) if s.wrap else np.concatenate([a[:1], a[:-1]])
    def azimuth(s, v): a = np.arctan2(v[:, 0], v[:, 2]); return a % (2 * np.pi) if s.wrap else s.mid + np.angle(np.exp(1j * (a - s.mid)))
    def columns(s, v):  # v: vértices de la tela ya caída → puntos (N, 3 alturas, 3)
        an, r = s.azimuth(v), np.hypot(v[:, 0], v[:, 2]); out = np.zeros((s.N, 3, 3))
        for c, a in enumerate(s.ang):
            d = np.abs(np.angle(np.exp(1j * (an - a))))
            for j, z in enumerate(s.z):
                w = .30
                while not ((k := (d < w) & (np.abs(v[:, 1] - z) < .045)).any()): w += .1
                m = np.median(r[k]); out[c, j] = [np.sin(a) * m, z, np.cos(a) * m]
        return out
    def weights(s, v, band=(.07, .06), az=None):  # pesos (n, 2N) y cuánto de cada vértice va a las columnas
        az = s.azimuth(v) if az is None else az; n = len(v); W = np.zeros((n, 2 * s.N)); i = np.arange(n); b = 1 - sst(s.z[1] - .07, s.z[1] + .07, v[:, 1])
        if s.wrap: q = az / (2 * np.pi) * s.N; c0 = np.floor(q).astype(int) % s.N; t = q - np.floor(q); c1 = (c0 + 1) % s.N
        else: q = np.interp(az, s.ang, np.arange(s.N)); c0 = np.minimum(np.floor(q).astype(int), s.N - 2); t = q - c0; c1 = c0 + 1
        for c, w in ((c0, 1 - t), (c1, t)): W[i, 2 * c] += w * (1 - b); W[i, 2 * c + 1] += w * b
        return W, 1 - sst(s.z[0] - band[0], s.z[0] + band[1], v[:, 1])
    def pose(s, P, now, rest, margin, C, r):  # datos comunes de un fotograma
        M = now @ np.linalg.inv(rest); f = M[:3, :3] @ [0, 0, 1]; yaw = np.arctan2(f[0], f[2]); c, q = np.cos(yaw), np.sin(yaw); Y = np.array([[c, 0, q], [0, 1, 0], [-q, 0, c]]); return M, Y, yaw, C, r + margin
    def solve(s, P, now, rest, C, r, margin=.022):
        """P: columnas en reposo; now, rest: matriz del hueso ahora y en reposo; C, r: esferas del cuerpo → ángulos (N, 2) hacia fuera y guiñada"""
        M, Y, yaw, C, r = s.pose(P, now, rest, margin, C, r); A = np.radians(np.arange(-16, 96, 1.)); out = np.zeros((s.N, 2)); t = np.array([.35, .7, 1.]); A = A[A <= s.most]
        for k in range(s.N):
            p = (M @ np.r_[P[k, 0], 1])[:3]; u = Y @ [np.sin(s.ang[k]), 0, np.cos(s.ang[k])]
            for j in (0, 1):
                d = Y @ (P[k, j + 1] - P[k, j]); L = np.linalg.norm(d); q0 = np.arctan2(d @ u, -d[1]); ang = A[A >= (-.06 if j == 0 else -.28)]  # el tramo bajo puede recogerse algo
                hang = 0. if j == 0 else -s.back * max(out[k, 0], 0); cand = np.r_[hang, ang[ang > hang]]; dirs = np.sin(q0 + cand)[:, None] * u - np.cos(q0 + cand)[:, None] * np.array([0, 1, 0]); q = p + dirs[:, None] * (L * t)[None, :, None]; cl = clearance(q.reshape(-1, 3), C, r).reshape(len(cand), -1).min(1); good = np.where(cl >= 0)[0]; i = good[0] if len(good) else 0; out[k, j] = cand[i]; p = p + dirs[i] * L
        return out, yaw
    def refine(s, ang, P, now, rest, C, r, margin=.042, it=14):  # corrige también entre columna y columna, ya suavizado
        M, Y, _, C, r = s.pose(P, now, rest, margin, C, r); U = np.stack([np.sin(s.ang), 0 * s.ang, np.cos(s.ang)], 1) @ Y.T; p0 = P[:, 0] @ M[:3, :3].T + M[:3, 3]; d = [(P[:, j + 1] - P[:, j]) @ Y.T for j in (0, 1)]; L = [np.linalg.norm(x, axis=1) for x in d]; q0 = [np.arctan2((x * U).sum(1), -x[:, 1]) for x in d]; t = np.array([.3, .5, .7, .85, 1.]); w = np.array([0, .25, .5, .75]); ang = ang.copy()
        for _ in range(it):
            g = [np.sin(q0[j] + ang[:, j])[:, None] * U + np.cos(q0[j] + ang[:, j])[:, None] * np.array([0, -1, 0]) for j in (0, 1)]; p1 = p0 + g[0] * L[0][:, None]; worst = 0
            for j, o in ((0, p0), (1, p1)):
                q = o[:, None] + g[j][:, None] * (L[j][:, None] * t)[..., None]; q = q[:, None] * (1 - w)[None, :, None, None] + s.nxt(q)[:, None] * w[None, :, None, None]; cl = clearance(q.reshape(-1, 3), C, r).reshape(s.N, len(w), len(t)); need = np.maximum(-cl, 0) / (np.maximum(L[j], .1)[:, None, None] * t); a, b = (need * (1 - w)[None, :, None]).max((1, 2)), (need * w[None, :, None]).max((1, 2)); b = s.prv(b); b = b if s.wrap else np.r_[0, b[1:]]; ang[:, j] += np.minimum(np.maximum(a, b) * 1.1, .16); worst = max(worst, -cl.min())
            ang = np.minimum(ang, [s.most, 1.5])
            if worst < .002: break
        return ang
    def smooth(s, a, loop, sigma=1.2):  # (fotogramas, N, 2): primero dilata para no perder el choque, luego suaviza
        m = 'wrap' if loop else 'nearest'; x = a[:-1] if loop else a; y = gaussian_filter1d(.5 * x + .5 * maximum_filter1d(x, 3, axis=0, mode=m), sigma, axis=0, mode=m); T = lambda f: np.stack([f(q) for q in y]); y = .84 * y + .08 * T(s.prv) + .08 * T(s.nxt); return np.vstack([y, y[:1]]) if loop else y
    def locals_(s, ang, yaw, now):  # rotaciones locales (2N, 3, 3): A respecto al hueso del que cuelga, B respecto a A
        c, q = np.cos(yaw), np.sin(yaw); Y = np.array([[c, 0, q], [0, 1, 0], [-q, 0, c]]); R = []
        for k in range(s.N): u = Y @ [np.sin(s.ang[k]), 0, np.cos(s.ang[k])]; a = rot(u, ang[k, 0]) @ Y; b = rot(u, ang[k, 1]) @ Y; R += [now[:3, :3].T @ a, a.T @ b]
        return np.array(R)
