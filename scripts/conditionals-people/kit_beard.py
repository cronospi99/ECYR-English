# Zona de la barba en las UV de cabeza Rocketbox (todas las cabezas comparten distribución).
import numpy as np
BEARD = np.array([(.255, .345), (.285, .43), (.36, .51), (.5, .545), (.64, .51), (.715, .43), (.745, .345), (.715, .355), (.67, .40), (.60, .395), (.55, .372), (.5, .366), (.45, .372), (.40, .395), (.33, .40), (.285, .355)])
def inside(uv, poly):  # distancia con signo (positiva dentro) a un polígono en UV
    out = np.empty(len(uv))
    for s in range(0, len(uv), 20000):
        u = uv[s:s + 20000]; a, b = poly, np.roll(poly, -1, 0); d = b - a; q = u[:, None] - a; t = np.clip((q * d).sum(2) / (d ** 2).sum(1), 0, 1); m = np.linalg.norm(q - t[..., None] * d, axis=2).min(1); c = ((a[:, 1] > u[:, None, 1]) != (b[:, 1] > u[:, None, 1])) & (u[:, None, 0] < d[:, 0] * (u[:, None, 1] - a[:, 1]) / np.where(d[:, 1] == 0, 1e-9, d[:, 1]) + a[:, 0]); out[s:s + 20000] = np.where(c.sum(1) % 2 == 1, m, -m)
    return out
def lips(uv): return np.hypot((uv[:, 0] - .5) / .062, (uv[:, 1] - .409) / .019) - 1
def mask(uv): return np.minimum(inside(uv, BEARD), lips(uv) * .03)
