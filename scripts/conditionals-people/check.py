# Comprueba, fotograma a fotograma, si piernas (y cuerpo, con la capa) atraviesan la ropa y si los pies se hunden.
# uso: python check.py <carpeta de trabajo>
import sys, numpy as np, trimesh
from people import *
w = sys.argv[1]; M, g = load(w + '/char'); K, k = load(w + '/clips'); P = {p['name']: p for p in M['parts']}; G = lambda p, a, n: g(P[p][a]).reshape(-1, n); names = [x['name'] for x in K['nodes']]; bi = [names.index(b) for b in M['bones']]; ibm = g(M['ibm']).reshape(-1, 4, 4).transpose(0, 2, 1); cloth = 'apron' if 'apron' in P else 'coat'
bj, bw = G('body', 'jnt', 4), G('body', 'wgt', 4); leg = [M['bones'].index(f'Bip01 {s} {b}') for s in 'LR' for b in ('Calf', 'Foot', 'Thigh')]; L = np.where((np.isin(bj, leg) * bw).sum(1) > .9)[0]; cf = G(cloth, 'idx', 3); pos0 = np.round(G(cloth, 'pos', 3), 5); _, inv = np.unique(pos0, axis=0, return_inverse=True); inv = inv.ravel(); fw = inv[cf]; e, c = np.unique(np.sort(np.vstack([fw[:, [0, 1]], fw[:, [1, 2]], fw[:, [2, 0]]]), 1), axis=0, return_counts=True); rim = np.zeros(inv.max() + 1, bool); rim[e[c == 1]] = True
for name, cl in K['clips'].items():
    n = cl['n']; R = k(cl['R']).reshape(-1, n, 4).transpose(1, 0, 2); T = k(cl['T']).reshape(-1, 3); S, Z = [k(cl[q]).reshape(-1, n, 3) for q in 'SK']; deep, low = [], []
    for i in range(n):
        W = np.zeros((len(names), 4, 4))
        for a, x in enumerate(K['nodes']):
            Q = np.eye(4); Q[:3, :3] = qmat(R[i, a] if a < R.shape[1] else np.array(x['r'])); Q[:3, 3] = T[i] if x['name'] == 'Bip01' else S[K['props'].index(x['name']), i] if x['name'] in K['props'] else x['t']
            if x['name'] in K['props']: Q[:3, :3] *= Z[K['props'].index(x['name']), i, 0]
            W[a] = Q if x['parent'] < 0 else W[x['parent']] @ Q
        A = W[bi] @ ibm; body = lbs(A, G('body', 'pos', 3).astype(float), bj, bw.astype(float))[0]; coat = lbs(A, G(cloth, 'pos', 3).astype(float), G(cloth, 'jnt', 4), G(cloth, 'wgt', 4).astype(float))[0]; m = trimesh.Trimesh(coat, cf, process=False); q = body[L]; c, d, t = trimesh.proximity.closest_point(m, q); out = ((q - c) * m.face_normals[t]).sum(1); ok = ~rim[fw[t]].any(1); deep.append(np.where(ok & (d < .09), out, 0).max()); low.append(body[:, 1].min())
    print(f'{name}: pierna fuera de la tela, máx {max(deep) * 1000:.0f} mm en {sum(x > .004 for x in deep)}/{n} fotogramas · punto más bajo {min(low) * 1000:.0f}..{max(low) * 1000:.0f} mm')
