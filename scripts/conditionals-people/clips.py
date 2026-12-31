# Clips del vigilante sobre el esqueleto Rocketbox: quieto y caminar parten de Microsoft Rocketbox (MIT, Copyright (c)
# 2020 Microsoft) con el brazo derecho llevado al remo; paso a la balsa, remar y celebrar se componen aquí con
# cinemática inversa. El remo es un hueso hijo de la mano derecha: nunca se suelta, tampoco en los fundidos.
import sys, json, pickle, numpy as np
import skirt; from people import *; from pose import sculpt_pose, GRIP
work = sys.argv[1]; FPS = 20
rig, _, keep, _, _ = sculpt_pose(work); BONES = ['Bip01'] + [rig.names[k] for k in sorted(keep)]; B0 = rig.copy(); ix = rig.ix; hipsY = rig.t[ix['Bip01']][1]
V = lambda *a: np.array(a, float); unit = lambda v: v / (np.linalg.norm(v) + 1e-12); sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def source(name, dur=None, blend=.8):
    J, g = load(f'{work}/m_{name}'); T = max(g(c['t']).max() for c in J['ch']); dur = min(dur or T, T); n = int(round(dur * FPS)); ts = np.arange(n + 1) / n * dur; R = np.repeat(B0.r[None], n + 1, 0); P = np.repeat(B0.t[None], n + 1, 0)
    def at(c, ts):
        t, v = g(c['t']).astype(float), g(c['v']).astype(float).reshape(len(g(c['t'])), -1); t = t - t[0]; i = np.clip(np.searchsorted(t, ts, 'right') - 1, 0, len(t) - 2); k = np.clip((ts - t[i]) / (t[i + 1] - t[i]), 0, 1); return slerp(v[i], v[i + 1], k) if v.shape[1] == 4 else v[i] + (v[i + 1] - v[i]) * k[:, None]
    for c in J['ch']:
        if c['node'] not in ix or c['path'] not in ('rotation', 'translation') or (c['path'] == 'translation' and c['node'] != 'Bip01'): continue
        v = at(c, ts); a = R if c['path'] == 'rotation' else P; a[:, ix[c['node']]] = v
    root = P[:, ix['Bip01']]; sp = np.hypot(*(root[-1] - root[0])[[0, 2]]) / dur if name in ('walk', 'stroll') else 0
    k = ts / dur
    if name in ('walk', 'stroll'): root[:, [0, 2]] -= root[:1, [0, 2]] + (root[-1:, [0, 2]] - root[:1, [0, 2]]) * k[:, None]
    w = sst(dur - blend, dur, ts) if name == 'idle' else sst(.88, 1, k); R = slerp(R, np.broadcast_to(R[:1], R.shape), np.broadcast_to(w[:, None], R.shape[:2])); P += (P[:1] - P) * w[:, None, None]
    return R, P, dur, sp
class Body:
    def __init__(s, r, t): s.rig = B0.copy(); s.rig.r = r.copy(); s.rig.t = t.copy(); s.r = s.rig.r; s.t = s.rig.t
    def W(s, n): i = ix[n]; M = np.eye(4); L = []
    def world(s): return s.rig.world()
    def setw(s, name, Rw, W): i = ix[name]; s.r[i] = mquat(W[s.rig.parent[i]][:3, :3].T @ Rw)
    def turn(s, name, axis, deg): W = s.world(); i = ix[name]; a = W[s.rig.parent[i]][:3, :3].T @ unit(V(*axis)); s.r[i] = qmul(quat(a, deg), s.r[i])
    def limb(s, a, b, c, target, pole):  # dos huesos: a→b→c con c en target y b hacia pole
        W = s.world(); A, B_, C = [W[ix[n]][:3, 3] for n in (a, b, c)]; l1, l2 = np.linalg.norm(B_ - A), np.linalg.norm(C - B_); d = target - A; D = np.clip(np.linalg.norm(d), abs(l1 - l2) + .01, (l1 + l2) * .995); d = unit(d); h = unit(pole - d * (pole @ d)); x = (l1 * l1 - l2 * l2 + D * D) / (2 * D); K = A + d * x + h * np.sqrt(max(l1 * l1 - x * x, 0)); E = A + d * D
        for n, p, q0, q1 in ((a, A, B_, K), (b, None, None, None)):
            if n == b: W = s.world(); p, q0, q1 = W[ix[b]][:3, 3], W[ix[c]][:3, 3], E
            u, v = unit(q0 - p), unit(q1 - p); ax = np.cross(u, v); sn = np.linalg.norm(ax); 
            if sn > 1e-7: ang = np.degrees(np.arctan2(sn, u @ v)); s.setw(n, qmat(quat(ax, ang)) @ W[ix[n]][:3, :3], W)
        return np.linalg.norm(target - A) - (l1 + l2)
    def grab(s, side, point, up, pole, fwd=None):  # cierra la mano alrededor del palo que pasa por point con dirección up
        z = unit(up) * (1 if side == 'R' else -1); g = V(GRIP['x'], GRIP['y'], 0); over = 0; f = None
        for _ in range(5):
            W = s.world(); F = W[ix[f'Bip01 {side} Forearm']][:3, 3]; e = unit(point - F) if fwd is None else unit(V(*fwd)) * .6 + unit(point - F) * .4; x = unit(e - z * (e @ z)); Rw = np.stack([x, np.cross(z, x), z], 1); over = s.limb(f'Bip01 {side} UpperArm', f'Bip01 {side} Forearm', f'Bip01 {side} Hand', point - Rw @ g, unit(V(*pole)))
        # el antebrazo acompaña el giro de la mano (reparte la torsión, no la deja toda en la muñeca)
        s.setw(f'Bip01 {side} Hand', Rw, s.world()); return over
    def leg(s, side, foot, yaw=0, pitch=0, rest=None):
        kn = V(np.sin(np.radians(yaw)), 0, np.cos(np.radians(yaw))); o = s.limb(f'Bip01 {side} Thigh', f'Bip01 {side} Calf', f'Bip01 {side} Foot', foot, unit(kn + V(.12 if side == 'L' else -.12, 0, 0))); W = s.world(); s.setw(f'Bip01 {side} Foot', qmat(quat((0, 1, 0), yaw)) @ qmat(quat((1, 0, 0), pitch)) @ rest, W); return o
W0 = B0.world(); FOOT = {s: W0[ix[f'Bip01 {s} Foot']][:3, :3] for s in 'LR'}; FP = {s: W0[ix[f'Bip01 {s} Foot']][:3, 3] for s in 'LR'}; ANK = FP['L'][1]
COL = pickle.load(open(work + '/parts.pkl', 'rb'))['col']; PEL0 = W0[ix['Bip01 Pelvis']]; OUT, log = {}, {}
def emit(name, frames, dur, slides, loop=True, **m):  # el remo respecto a la mano: +Y del remo = +Z de la mano; la pala, de canto a la palma
    n = len(frames); R = np.stack([[f.r[ix[b]] for b in BONES] + [None] * 0 for f in frames]); o = np.array([getattr(f, 'blade', quat((1, 0, 0), 90)) for f in frames])[:, None]; T = np.stack([f.t[ix['Bip01']] for f in frames]); S = np.array([[GRIP['x'], GRIP['y'], -s] for s in slides]); Ws = [f.world() for f in frames]; J_ = lambda W, s: [W[ix[f'Bip01 {s} {b}']][:3, 3] for b in ('Thigh', 'Calf', 'Foot', 'Toe0')]; sol = [skirt.solve(COL, W[ix['Bip01 Pelvis']], PEL0, [J_(W, 'L'), J_(W, 'R')]) for W in Ws]; an = skirt.smooth(np.array([a for a, _ in sol]), loop); an = np.array([skirt.refine(a, COL, W[ix['Bip01 Pelvis']], PEL0, [J_(W, 'L'), J_(W, 'R')], y, m.get('margin', .020)) for a, W, (_, y) in zip(an, Ws, sol)]); an = skirt.gaussian_filter1d(an, .7, axis=0, mode='nearest'); an[-1] = an[0] if loop else an[-1]; q = np.array([[mquat(m) for m in skirt.locals_(an[i], sol[i][1], Ws[i][ix['Bip01 Pelvis']])] for i in range(n)]); R = np.concatenate([R, o, q], 1)
    for i in range(1, n): R[i] = np.where((R[i] * R[i - 1]).sum(-1, keepdims=True) < 0, -R[i], R[i])
    OUT[name] = dict(R=R, T=T, S=S, t=np.linspace(0, dur, n)); log[name] = dict(duration=round(float(dur), 3), loop=loop, speed=0, root='static', rootY=round(float(T[0, 1]), 4)); m.pop('margin', 0); log[name].update(m)
    if name == 'm_idle': OUT[name] = {k: v[::2] for k, v in OUT[name].items()}  # respirar es lento: basta la mitad de fotogramas
over = {}
# --- quieto: remo plantado en el suelo; el cuerpo respira y la mano lo sigue sosteniendo
R, P, dur, _ = source('idle', 6.0); fr = []; tip = V(-.415, .012, .30); g0 = V(-.375, 1.165, .245); up = unit(g0 - tip); o = []
for r, p in zip(R, P): b = Body(r, p); o.append(b.grab('R', tip + up * 1.16, up, (-.50, -.85, -.35))); fr.append(b)
over['idle'] = max(o); emit('m_idle', fr, dur, [0] * len(fr)); IDLE = fr[0]
# --- caminar: remo en vertical junto al hombro, la pala por delante y separada del suelo
def carry(b, slide=-.27, lift=0, lean=(-.05, 1, -.22), at=(-.36, 1.075, .235)):
    W = b.world(); c = W[ix['Bip01 Spine2']][:3, 3]; c0 = W0[ix['Bip01 Spine2']][:3, 3]; p = V(*at) + (c - c0) * V(1, .8, 1) + V(0, lift, 0); return b.grab('R', p, V(*lean), (-.50, -.85, -.35))
R, P, dur, sp = source('walk'); fr = []; o = []
for r, p in zip(R, P): b = Body(r, p); o.append(carry(b)); fr.append(b)
over['walk'] = max(o); emit('m_walk', fr, dur, [-.27] * len(fr), margin=.048, root='xy', speed=round(float(sp), 4))
# --- paso largo a la balsa (avanza 0,80 m; el juego interpola la diferencia de altura entre muelle y balsa)
TR, dur = .80, 1.9; n = int(dur * FPS); fr, o = [], []; f0 = {s: IDLE.world()[ix[f'Bip01 {s} Foot']][:3, 3] for s in 'LR'}; h0 = IDLE.t[ix['Bip01']].copy()
for i in range(n + 1):
    k = i / n; e = sst(0, .10, k) * (1 - sst(.86, 1, k)); b = Body(IDLE.r, IDLE.t); a, c = sst(.14, .50, k), sst(.50, .86, k); pz = TR * (.5 * sst(.10, .52, k) + .5 * sst(.42, .84, k)); b.t[ix['Bip01']] = h0 + V(.035 * np.sin(np.pi * np.clip((k - .1) / .4, 0, 1)) * -1 + .03 * np.sin(np.pi * np.clip((k - .5) / .36, 0, 1)), -.035 * e - .02 * np.sin(np.pi * k), pz)
    b.turn('Bip01 Spine', (1, 0, 0), 9 * e); b.turn('Bip01 Spine1', (0, 1, 0), 7 * np.sin(2 * np.pi * k) * e); b.turn('Bip01 Neck', (1, 0, 0), 6 * e)
    for s, q, y in (('L', a, .115), ('R', c, .10)): sw = np.sin(np.pi * q); o.append(b.leg(s, f0[s] + V(0, y * sw + .05 * (1 - q) * sst(.40, .50, k) * (s == 'R'), TR * q), 0, (22 * np.sin(np.pi * np.clip(q * 1.6, 0, 1)) - 16 * np.sin(np.pi * np.clip(q * 2 - 1, 0, 1))) + (0 if s == 'L' else 24 * sst(.36, .50, k) * (1 - sst(.50, .60, k))), FOOT[s] if 0 else IDLE.world()[ix[f'Bip01 {s} Foot']][:3, :3]))
    q = sst(0, .14, k) * (1 - sst(.84, 1, k)); A = tip + up * 1.16; W = b.world(); c_ = W[ix['Bip01 Spine2']][:3, 3] - IDLE.world()[ix['Bip01 Spine2']][:3, 3]; car = V(-.36, 1.10, .24) + c_; lean = unit(up * (1 - q) + unit(V(-.05, 1, -.22)) * q); st = V(0, 0, TR * sst(.3, .84, k)); b.grab('R', (A + st) * (1 - q) + car * q, lean, (-.50, -.85, -.35)); sh = b.world()[ix['Bip01 L UpperArm']][:3, 3]
    if e > 0: b.turn('Bip01 L UpperArm', (0, 0, 1), 26 * e); b.turn('Bip01 L Forearm', (1, 0, 0), -18 * e)
    fr.append(b); b.sl = -.27 * q
over['step'] = max(o); emit('m_step', fr, dur, [f.sl for f in fr], loop=False, root='xyz', travel=TR)
# --- remar de pie: remo a estribor, mano izquierda en el puño y derecha a media asta
dur = 2.6; n = int(dur * FPS); fr, o = [], []; base = IDLE; LH = .635; RH = .17
for i in range(n + 1):
    f = 2 * np.pi * i / n; f = f - .28 * np.sin(f); c, s_ = np.cos(f), np.sin(f); b = Body(base.r, base.t); b.t[ix['Bip01']] = h0 * V(0, 1, 0) + V(-.03 - .02 * s_, -.075 - .025 * s_, .02 + .055 * c)
    for nme, w in (('Spine', .4), ('Spine1', .35), ('Spine2', .25)): b.turn(f'Bip01 {nme}', (1, 0, 0), (15 + 9 * c) * w); b.turn(f'Bip01 {nme}', (0, 1, 0), (10 + 13 * c) * w)
    b.turn('Bip01 Neck', (0, 1, 0), -(5 + 6 * c)); b.turn('Bip01 Neck', (1, 0, 0), -(8 + 3 * c)); b.turn('Bip01 Head', (0, 1, 0), -(4 + 6 * c))
    o.append(b.leg('L', V(.13, ANK, .20), 8, 0, FOOT['L'])); o.append(b.leg('R', V(-.15, ANK, -.17), -16, 0, FOOT['R']))
    pL = V(-.10 + .02 * c, 1.345 - .035 * s_, .455 - .07 * c); tp = V(-.80, -.09 - .20 * s_, .30 + .62 * c); up_ = unit(pL - tp); O = pL - up_ * LH; o1 = b.grab('R', O + up_ * RH, up_, (-.9, -.35, -.35)); o2 = b.grab('L', pL, up_, (.75, -.65, .1)); o += [o1, o2]; H = b.world()[ix['Bip01 R Hand']][:3, :3]; Yo = V(0, 0, 1); Zo = H.T @ V(-.25, 0, 1); Zo = unit(Zo - Yo * (Zo @ Yo)); b.blade = mquat(np.stack([np.cross(Yo, Zo), Yo, Zo], 1)); fr.append(b)  # pala de cara al empuje
over['row'] = max(o); emit('m_row', fr, dur, [RH] * (n + 1), water=-.25)
# --- celebrar: remo en alto y puño izquierdo
dur = 2.4; n = int(dur * FPS); fr, o = [], []
for i in range(n + 1):
    f = 2 * np.pi * i / n; j = np.abs(np.sin(f)); q = j ** .8; b = Body(base.r, base.t); b.t[ix['Bip01']] = h0 * V(0, 1, 0) + V(.02 * np.sin(f), -.075 + .075 * q, 0)
    b.turn('Bip01 Spine', (1, 0, 0), -5 * q + 3); b.turn('Bip01 Spine1', (0, 0, 1), 4 * np.sin(f)); b.turn('Bip01 Spine2', (1, 0, 0), -4 * q); b.turn('Bip01 Head', (1, 0, 0), -7 * q)
    o.append(b.leg('L', V(.15, ANK, .05), 12, 0, FOOT['L'])); o.append(b.leg('R', V(-.15, ANK, -.03), -14, 0, FOOT['R'])); W = b.world(); sR, sL = [W[ix[f'Bip01 {s} UpperArm']][:3, 3] for s in 'RL']
    o.append(b.grab('R', sR + V(-.24, .38 + .10 * q, .17), V(.10, 1, -.12 + .10 * np.sin(f)), (-.8, -.35, .25))); o.append(b.grab('L', sL + V(.20, .30 + .20 * (1 - q) * 0 + .18 * q, .20), V(-.55, .15, .8), (.8, -.45, .2), fwd=(0, 1, 0))); fr.append(b)
over['cheer'] = max(o); emit('m_cheer', fr, dur, [-.20] * (n + 1))
print('alcance sobrante (negativo = llega):', {k: round(v, 3) for k, v in over.items()})
IP = np.linalg.inv(PEL0); SK = [d for c in range(skirt.N) for d in (dict(name=f'Skirt{c}A', parent=BONES.index('Bip01 Pelvis'), t=(IP @ np.r_[COL[c, 0], 1])[:3].tolist(), r=mquat(IP[:3, :3]).tolist()), dict(name=f'Skirt{c}B', parent=len(BONES) + 1 + 2 * c, t=(COL[c, 1] - COL[c, 0]).tolist(), r=[0, 0, 0, 1]))]
blob, at, J = [], 0, dict(bones=BONES + ['Oar'] + skirt.NAMES, hipsY=float(hipsY), nodes=[dict(name=b, parent=(BONES.index(rig.names[rig.parent[ix[b]]]) if rig.names[rig.parent[ix[b]]] in BONES else -1), t=B0.t[ix[b]].tolist(), r=B0.r[ix[b]].tolist()) for b in BONES] + [dict(name='Oar', parent=BONES.index('Bip01 R Hand'), t=[GRIP['x'], GRIP['y'], 0], r=quat((1, 0, 0), 90).tolist())] + SK, clips={})
def add(a):
    global at; a = np.ascontiguousarray(a, '<f4'); r = dict(at=at, n=a.size, t='f4'); blob.append(a.tobytes()); at += a.nbytes; return r
for k, c in OUT.items(): J['clips'][k] = dict(meta=log[k], t=add(c['t']), R=add(c['R'].transpose(1, 0, 2)), T=add(c['T']), S=add(c['S']), n=len(c['t']))
open(work + '/clips.bin', 'wb').write(b''.join(blob)); json.dump(J, open(work + '/clips.json', 'w')); print({k: (v['duration'], v['speed']) for k, v in log.items()})
# ---------- vista de comprobación con la malla de juego ----------
if '--view' in sys.argv:
    M, g = load(work + '/char'); ibm = g(M['ibm']).reshape(-1, 4, 4).transpose(0, 2, 1); bn = M['bones']; frames = [(c, float(q)) for c, q in (a.split(':') for a in sys.argv[sys.argv.index('--view') + 1].split(','))]; items = []; dx = 1.35
    for j, (c, q) in enumerate(frames):
        cl = OUT['m_' + c]; i = int(q * (len(cl['t']) - 1)); nd = J['nodes']; Wd = np.zeros((len(nd), 4, 4))
        for a, x in enumerate(nd): L = np.eye(4); L[:3, :3] = qmat(cl['R'][i, a]); L[:3, 3] = cl['T'][i] if x['name'] == 'Bip01' else cl['S'][i] if x['name'] == 'Oar' else x['t']; Wd[a] = L if x['parent'] < 0 else Wd[x['parent']] @ L
        SM = Y2Z @ Wd[[J['bones'].index(b) for b in bn]] @ ibm
        for p in M['parts']: v, _ = lbs(SM, g(p['pos']).reshape(-1, 3).astype(float), g(p['jnt']).reshape(-1, 4), g(p['wgt']).reshape(-1, 4).astype(float)); items.append((v + [j * dx, 0, 0], g(p['idx']).reshape(-1, 3), (.6, .335, .022) if p['mat'] == 'coat' else (.5, .4, .3), .5, None if p['mat'] == 'coat' else (g(p['uv']).reshape(-1, 2), work + '/at_color.png')))
    m = (len(frames) - 1) * dx / 2; d = sys.argv[sys.argv.index('--view') + 2]; far = 4.6 + 1.9 * len(frames); eye = dict(front=(m, -far, 1.6), side=(m - far, 0, 1.4), q=(m - far * .62, -far * .78, 2.2), back=(m, far, 1.8))[d]; view(items, work + '/clips.jpg', [(eye, (m, 0, .95))], (min(420 * len(frames), 2000), 620), 50 if len(frames) > 2 else 60, 8)
