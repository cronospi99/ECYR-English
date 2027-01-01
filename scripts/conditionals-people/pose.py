# Pose de escultura: brazos más bajos que en la pose original (así el hombro queda cerca de las poses del juego)
# y manos cerradas en torno a un palo. Cuerpo: Microsoft Rocketbox (MIT, Copyright (c) 2020 Microsoft).
import numpy as np
from people import *; from chars import cfg
SHAFT_R = .019
FACIAL = re.compile(r'^Bip01 [LMR](?! )'); SEG = re.compile(r'^Bip01 [LR] Finger\d\d$')
GRIP = dict(x=.082, y=.033)  # centro del palo en el espacio de la mano (x = hacia los dedos, y = hacia la palma)
def grip(rig, s, k=1.0):
    q = lambda n, ax, d: rig.r.__setitem__(rig.ix[n], qmul(rig.r[rig.ix[n]], quat(ax, d * k)))
    for i, (a, b, c) in {1: (52, 72, 48), 2: (54, 74, 46), 3: (54, 76, 48), 4: (52, 78, 50)}.items():
        q(f'Bip01 {s} Finger{i}', (0, 0, 1), a); q(f'Bip01 {s} Finger{i}1', (0, 0, 1), b); q(f'Bip01 {s} Finger{i}2', (0, 0, 1), c)
    m = 1 if s == 'L' else -1  # el pulgar cruza por delante de la palma
    i = rig.ix[f'Bip01 {s} Finger0']; rig.r[i] = qmul(quat((1, 0, 0), 38 * m), qmul(quat((0, 1, 0), 6 * m), qmul(quat((0, 0, 1), 26), rig.r[i])))
    q(f'Bip01 {s} Finger01', (0, 0, 1), 22); q(f'Bip01 {s} Finger02', (0, 0, 1), 34)
def sculpt_pose(work):
    """Cuerpo en la pose de escultura (Z arriba, frente -Y) con el esqueleto podado: huesos, inversas nuevas, piezas."""
    rig, joints, ibm, parts = body(work); full = rig.copy(); c = cfg(work)
    for s, d in (('L', 1), ('R', -1)): full.turn(f'Bip01 {s} UpperArm', (0, 1, 0), c['arm'] * d); grip(full, s, c['left'] if s == 'L' else 1)
    M = skin_mats(full, joints, ibm); keep = [i for i in joints if not SEG.match(rig.names[i]) and not FACIAL.match(rig.names[i]) and not re.match(r'^Bip01 [LR] Finger\d$', rig.names[i])]
    pos = {n: k for k, n in enumerate(keep)}; up = []
    for j in joints:
        n = j
        while n not in pos: n = rig.parent[n]
        up.append(pos[n])
    up = np.array(up); W = full.world()[keep]
    for p in parts.values():
        v0 = p['v']; p['v'], A = lbs(M, v0, p['j'], p['w']); p['m'] = {k: np.einsum('nij,nj->ni', A, d) for k, d in p['m'].items()}; D = np.zeros((len(v0), len(keep))); [np.add.at(D, (np.arange(len(v0)), up[p['j'][:, k]]), p['w'][:, k]) for k in range(4)]; p['W'] = D / D.sum(1, keepdims=True); p.pop('j'); p.pop('w')
    return rig, full, keep, Y2Z @ W, parts  # W: matriz de cada hueso en la pose de escultura (Z arriba)
if __name__ == '__main__':
    import sys; work = sys.argv[1]; rig, full, keep, W, P = sculpt_pose(work); names = [rig.names[k] for k in keep]; print(len(names), names)
    items = [(P[k]['v'], P[k]['f'], (.5, .4, .3), .8, (P[k]['uv'], f'{work}/{k}_color.png')) for k in ('body', 'head')]
    from sdf import *
    for s in 'LR':
        H = W[names.index(f'Bip01 {s} Hand')]; c = (H @ [GRIP['x'], GRIP['y'], 0, 1])[:3]; d = H[:3, 2]; ax, p = grid(c - .25, c + .25, .008); v, f = mesh(ax, cap(p, c - d * .2, c + d * .2, SHAFT_R), .008); items.append((v, f, (.3, .15, .05), .6))
    H = (W[names.index('Bip01 R Hand')] @ [.07, .02, 0, 1])[:3]
    view(items, work + '/pose.jpg', [((-1.6, -4.2, 1.4), (0, 0, .92)), ((1.5, -4.2, 1.4), (0, 0, .92))]); view(items, work + '/hand.jpg', [(H + V(-.5, -.35, .1), H), (H + V(.1, -.6, .1), H), (H + V(.55, 0, .1), H)], (500, 500))
