# Comprueba, fotograma a fotograma, si las piernas atraviesan el impermeable y si los pies se hunden o patinan.
# uso: python check.py <carpeta de trabajo>
import sys, numpy as np, trimesh
from people import *
w = sys.argv[1]; M, g = load(w + '/char'); K, k = load(w + '/clips'); ibm = g(M['ibm']).reshape(-1, 4, 4).transpose(0, 2, 1); P = {p['name']: p for p in M['parts']}; G = lambda p, a, n: g(P[p][a]).reshape(-1, n); bi = [K['bones'].index(b) for b in M['bones']]; leg = [M['bones'].index(f'Bip01 {s} {b}') for s in 'LR' for b in ('Calf', 'Foot', 'Thigh')]
bj, bw = G('body', 'jnt', 4), G('body', 'wgt', 4); L = np.where((np.isin(bj, leg) * bw).sum(1) > .9)[0]; cf = G('coat', 'idx', 3); e, c = np.unique(np.sort(np.vstack([cf[:, [0, 1]], cf[:, [1, 2]], cf[:, [2, 0]]]), 1), axis=0, return_counts=True)
pos0 = np.round(G('coat', 'pos', 3), 5); _, inv = np.unique(pos0, axis=0, return_inverse=True); inv = inv.ravel(); fw = inv[cf]; e, c = np.unique(np.sort(np.vstack([fw[:, [0, 1]], fw[:, [1, 2]], fw[:, [2, 0]]]), 1), axis=0, return_counts=True); rim = np.zeros(inv.max() + 1, bool); rim[e[c == 1]] = True
for name, cl in K['clips'].items():
    n = cl['n']; R = k(cl['R']).reshape(-1, n, 4).transpose(1, 0, 2); T, S = k(cl['T']).reshape(-1, 3), k(cl['S']).reshape(-1, 3); deep = []; low = []; far = []
    for i in range(n):
        W = np.zeros((len(K['nodes']), 4, 4))
        for a, x in enumerate(K['nodes']): Q = np.eye(4); Q[:3, :3] = qmat(R[i, a]); Q[:3, 3] = T[i] if x['name'] == 'Bip01' else S[i] if x['name'] == 'Oar' else x['t']; W[a] = Q if x['parent'] < 0 else W[x['parent']] @ Q
        A = W[bi] @ ibm; body = lbs(A, G('body', 'pos', 3).astype(float), bj, bw.astype(float))[0]; coat = lbs(A, G('coat', 'pos', 3).astype(float), G('coat', 'jnt', 4), G('coat', 'wgt', 4).astype(float))[0]; m = trimesh.Trimesh(coat, cf, process=False); q = body[L]; c, d, t = trimesh.proximity.closest_point(m, q); out = ((q - c) * m.face_normals[t]).sum(1); ok = ~rim[fw[t]].any(1); v_ = np.where(ok & (d < .12), out, 0); deep.append(v_.max()); far.append((v_.max(), round(i / (n - 1), 2), q[v_.argmax()].round(2).tolist(), (T[i] * 1).round(2).tolist(), int((v_ > .004).sum()))); low.append(body[:, 1].min())
    print(f'{name}: pierna fuera del abrigo, máx {max(deep) * 1000:.0f} mm en {sum(x > .004 for x in deep)}/{n} fotogramas · punto más bajo {min(low) * 1000:.0f}..{max(low) * 1000:.0f} mm')
    if '-v' in sys.argv: print(*[f'   {1000 * a:.0f} mm  t={b}  punto={c}  cadera={d}  vértices={e}' for a, b, c, d, e in far if a > .004], sep='\n')
