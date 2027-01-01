# Movimiento de los tres personajes sobre el esqueleto Rocketbox: quieto y caminar parten de Microsoft Rocketbox (MIT,
# Copyright (c) 2020 Microsoft) con los brazos llevados a su objeto; el resto se compone aquí con cinemática inversa.
# Los objetos (remo, farol, bidón) son huesos hijos de la mano derecha: en los fundidos nunca se sueltan de golpe.
import sys, json, pickle, numpy as np
import skirt; from people import *; from pose import sculpt_pose, GRIP; from chars import cfg
work = sys.argv[1]; FPS = 20; ID = work.rstrip('/').split('/')[-1]; CFG = cfg(work); cols = skirt.Cols(**CFG['cols']); PROPS, VARS = CFG['props'], CFG['vars']
rig, _, keep, WS, PS = sculpt_pose(work); BONES = ['Bip01'] + [rig.names[k] for k in sorted(keep)]; B0 = rig.copy(); ix = rig.ix; hipsY = rig.t[ix['Bip01']][1]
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
    def __init__(s, r, t): s.rig = B0.copy(); s.rig.r = r.copy(); s.rig.t = t.copy(); s.r = s.rig.r; s.t = s.rig.t; s.prop = {}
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
    def leg(s, side, foot, yaw=0, pitch=0, rest=None, lifted=False):
        kn = V(np.sin(np.radians(yaw)), 0, np.cos(np.radians(yaw))); o = s.limb(f'Bip01 {side} Thigh', f'Bip01 {side} Calf', f'Bip01 {side} Foot', foot, unit(kn + V(.12 if side == 'L' else -.12, 0, 0))); Fw = qmat(quat((0, 1, 0), yaw)) @ qmat(quat((1, 0, 0), pitch)) @ rest; s.setw(f'Bip01 {side} Foot', Fw, s.world()); low = (SOLE[side] @ Fw.T)[:, 1].min() + s.world()[ix[f'Bip01 {side} Foot']][1, 3]
        if low < -.001 and not lifted: return s.leg(side, foot - V(0, low, 0), yaw, pitch, rest, True)  # al girar el pie, la punta o el talón no se hunden
        return o
    def oar(s, slide=0, blade=None): s.prop['Oar'] = (V(GRIP['x'], GRIP['y'], -slide), quat((1, 0, 0), 90) if blade is None else blade, 1.)
    def off(s, name): s.prop[name] = (V(GRIP['x'], GRIP['y'], 0), quat((1, 0, 0), 90), 1e-3)
    def put(s, name, p, Rw, scale=1.): H = s.world()[ix['Bip01 R Hand']]; s.prop[name] = (H[:3, :3].T @ (p - H[:3, 3]), mquat(H[:3, :3].T @ Rw), scale)
    def hand(s): H = s.world()[ix['Bip01 R Hand']]; return (H @ np.r_[GRIP['x'], GRIP['y'], 0, 1])[:3], H[:3, 2]
    def hang(s, name, axis, swing=(0, 0)):  # cuelga vertical de la mano; axis: eje del asa en el objeto (0 = X, 2 = Z)
        p, a = s.hand(); a = unit(a * V(1, 0, 1)); y = unit(V(swing[0], 1, swing[1])); a = unit(a - y * (a @ y)); s.put(name, p, np.stack([a, y, np.cross(a, y)], 1) if axis == 0 else np.stack([np.cross(y, a), y, a], 1))
_b, _n = PS['body'], [rig.names[k] for k in keep]; SOLE = {}
for s in 'LR': m = (_b['W'][:, [_n.index(f'Bip01 {s} {q}') for q in ('Foot', 'Toe0')]].sum(1) > .9) & (_b['v'][:, 2] < .05); A_ = np.linalg.inv(WS[_n.index(f'Bip01 {s} Foot')]); SOLE[s] = (_b['v'][m] @ A_[:3, :3].T + A_[:3, 3])
W0 = B0.world(); FOOT = {s: W0[ix[f'Bip01 {s} Foot']][:3, :3] for s in 'LR'}; FP = {s: W0[ix[f'Bip01 {s} Foot']][:3, 3] for s in 'LR'}; ANK = FP['L'][1]
COL = pickle.load(open(work + '/parts.pkl', 'rb'))['col']; ANCH = cols.bone; A0 = W0[ix[ANCH]]; OUT, log = {}, {}; over = {}; RAD = 1.32 if ID == 'lantern-x' else 1.
def spheres(b, W):  # cuerpo que la tela no puede atravesar
    J_ = lambda s, names: [W[ix[f'Bip01 {s} {q}']][:3, 3] for q in names]; g = [skirt.leg_samples(*J_(s, ('Thigh', 'Calf', 'Foot', 'Toe0'))) for s in 'LR']; g = [(c, np.r_[r[:13] * RAD, r[13:26] * (1 + (RAD - 1) * .4), r[26:]]) for c, r in g]
    if cols.arms: g += [skirt.arm_samples(*J_(s, ('UpperArm', 'Forearm', 'Hand'))) for s in 'LR']; g.append((np.array([W[ix[f'Bip01 {q}']][:3, 3] - V(0, 0, .02) for q in ('Pelvis', 'Spine', 'Spine1')]), np.array([.150, .140, .135])))
    if hasattr(b, 'ball'): g.append(b.ball)
    return np.vstack([c for c, _ in g]), np.concatenate([r for _, r in g])
def emit(name, frames, dur, loop=True, margin=.020, sway=None, **m):
    n = len(frames); R = np.stack([[f.r[ix[b]] for b in BONES] for f in frames]); T = np.stack([f.t[ix['Bip01']] for f in frames]); Ws = [f.world() for f in frames]; sph = [spheres(f, W) for f, W in zip(frames, Ws)]; A = [W[ix[ANCH]] for W in Ws]
    sol = [cols.solve(COL, a, A0, *s) for a, s in zip(A, sph)]; an = np.array([a for a, _ in sol]); an = an + (0 if sway is None else np.array([sway(i / (n - 1)) for i in range(n)])); an = cols.smooth(an, loop); an = np.array([cols.refine(a, COL, w, A0, *s, margin=margin) for a, w, s in zip(an, A, sph)]); an = skirt.gaussian_filter1d(an, .7, axis=0, mode='nearest'); an[-1] = an[0] if loop else an[-1]; q = np.array([[mquat(k) for k in cols.locals_(an[i], sol[i][1], A[i])] for i in range(n)])
    pr = np.array([[f.prop[k][1] for k in PROPS] for f in frames]); R = np.concatenate([R, pr, q], 1)
    for i in range(1, n): R[i] = np.where((R[i] * R[i - 1]).sum(-1, keepdims=True) < 0, -R[i], R[i])
    OUT[name] = dict(R=R, T=T, S=np.array([[f.prop[k][0] for k in PROPS] for f in frames]), K=np.array([[[f.prop[k][2]] * 3 for k in PROPS] for f in frames]), t=np.linspace(0, dur, n)); log[name] = dict(duration=round(float(dur), 3), loop=loop, speed=0, root='static', rootY=round(float(T[0, 1]), 4)); log[name].update(m)
    if name in ('m_idle', 'm_rest'): OUT[name] = {k: v[::2] for k, v in OUT[name].items()}  # respirar es lento: basta la mitad de fotogramas
# --- paso largo a la balsa (avanza 0,80 m; el juego interpola la diferencia de altura entre muelle y balsa)
TR = .80
def stride(IDLE, k, f0, h0):  # k: 0…1; devuelve el cuerpo sin colocar el objeto
    e = sst(0, .10, k) * (1 - sst(.86, 1, k)); b = Body(IDLE.r, IDLE.t); a, c = sst(.14, .50, k), sst(.50, .86, k); pz = TR * (.5 * sst(.10, .52, k) + .5 * sst(.42, .84, k)); b.t[ix['Bip01']] = h0 + V(.035 * np.sin(np.pi * np.clip((k - .1) / .4, 0, 1)) * -1 + .03 * np.sin(np.pi * np.clip((k - .5) / .36, 0, 1)), -.035 * e - .02 * np.sin(np.pi * k), pz)
    b.turn('Bip01 Spine', (1, 0, 0), 9 * e); b.turn('Bip01 Spine1', (0, 1, 0), 7 * np.sin(2 * np.pi * k) * e); b.turn('Bip01 Neck', (1, 0, 0), 6 * e); o = []; I = IDLE.world()
    for s, q, y in (('L', a, .115), ('R', c, .10)): sw = np.sin(np.pi * q); o.append(b.leg(s, f0[s] + V(0, y * sw + .05 * (1 - q) * sst(.40, .50, k) * (s == 'R'), TR * q), 0, (22 * np.sin(np.pi * np.clip(q * 1.6, 0, 1)) - 16 * np.sin(np.pi * np.clip(q * 2 - 1, 0, 1))) + (0 if s == 'L' else 24 * sst(.36, .50, k) * (1 - sst(.50, .60, k))), I[ix[f'Bip01 {s} Foot']][:3, :3]))
    return b, e, max(o)
def feet(IDLE): return {s: IDLE.world()[ix[f'Bip01 {s} Foot']][:3, 3] for s in 'LR'}, IDLE.t[ix['Bip01']].copy()
# --- remar de pie: remo a estribor, mano izquierda en el puño y derecha a media asta; k: talla de los brazos
def rowing(base, h0, k=1., extra=None):
    dur = 2.6; n = int(dur * FPS); fr, o = [], []; LH, RH = .635, .17
    for i in range(n + 1):
        f = 2 * np.pi * i / n; f = f - .28 * np.sin(f); c, s_ = np.cos(f), np.sin(f); b = Body(base.r, base.t); b.t[ix['Bip01']] = h0 * V(0, 1, 0) + V(-.03 - .02 * s_, -.075 - .025 * s_, .02 + .055 * c)
        for nme, w in (('Spine', .4), ('Spine1', .35), ('Spine2', .25)): b.turn(f'Bip01 {nme}', (1, 0, 0), (15 + 9 * c) * w); b.turn(f'Bip01 {nme}', (0, 1, 0), (10 + 13 * c) * w)
        b.turn('Bip01 Neck', (0, 1, 0), -(5 + 6 * c)); b.turn('Bip01 Neck', (1, 0, 0), -(8 + 3 * c)); b.turn('Bip01 Head', (0, 1, 0), -(4 + 6 * c))
        o.append(b.leg('L', V(.13, ANK, .20), 8, 0, FOOT['L'])); o.append(b.leg('R', V(-.15, ANK, -.17), -16, 0, FOOT['R']))
        pL = V(-.10 + .02 * c, 1.345 - .035 * s_, .455 - .07 * c) * V(1, k, k); tp = V(-.80, -.09 - .20 * s_, .30 + .62 * c); up_ = unit(pL - tp); O = pL - up_ * LH; o += [b.grab('R', O + up_ * RH, up_, (-.9, -.35, -.35)), b.grab('L', pL, up_, (.75, -.65, .1))]; H = b.world()[ix['Bip01 R Hand']][:3, :3]; Yo = V(0, 0, 1); Zo = H.T @ V(-.25, 0, 1); Zo = unit(Zo - Yo * (Zo @ Yo)); b.oar(RH, mquat(np.stack([np.cross(Yo, Zo), Yo, Zo], 1)))  # pala de cara al empuje
        if extra: extra(b, f)
        fr.append(b)
    over['row'] = max(o); emit('m_row', fr, dur, water=-.25)
def watchman():
    global IDLE
    # --- quieto: remo plantado en el suelo; el cuerpo respira y la mano lo sigue sosteniendo
    R, P, dur, _ = source('idle', 6.0); fr = []; tip = V(-.415, .012, .30); g0 = V(-.375, 1.165, .245); up = unit(g0 - tip); o = []
    for r, p in zip(R, P): b = Body(r, p); o.append(b.grab('R', tip + up * 1.16, up, (-.50, -.85, -.35))); b.oar(); fr.append(b)
    over['idle'] = max(o); emit('m_idle', fr, dur); IDLE = fr[0]
    # --- caminar: remo en vertical junto al hombro, la pala por delante y separada del suelo
    def carry(b, slide=-.27, lift=0, lean=(-.05, 1, -.22), at=(-.36, 1.075, .235)):
        W = b.world(); c = W[ix['Bip01 Spine2']][:3, 3]; c0 = W0[ix['Bip01 Spine2']][:3, 3]; p = V(*at) + (c - c0) * V(1, .8, 1) + V(0, lift, 0); return b.grab('R', p, V(*lean), (-.50, -.85, -.35))
    R, P, dur, sp = source('walk'); fr = []; o = []
    for r, p in zip(R, P): b = Body(r, p); o.append(carry(b)); b.oar(-.27); fr.append(b)
    over['walk'] = max(o); emit('m_walk', fr, dur, margin=.048, root='xy', speed=round(float(sp), 4))
    dur = 1.9; n = int(dur * FPS); fr, o = [], []; f0, h0 = feet(IDLE)
    for i in range(n + 1):
        k = i / n; b, e, q_ = stride(IDLE, k, f0, h0); o.append(q_); q = sst(0, .14, k) * (1 - sst(.84, 1, k)); A = tip + up * 1.16; W = b.world(); c_ = W[ix['Bip01 Spine2']][:3, 3] - IDLE.world()[ix['Bip01 Spine2']][:3, 3]; car = V(-.36, 1.10, .24) + c_; lean = unit(up * (1 - q) + unit(V(-.05, 1, -.22)) * q); st = V(0, 0, TR * sst(.3, .84, k)); b.grab('R', (A + st) * (1 - q) + car * q, lean, (-.50, -.85, -.35))
        if e > 0: b.turn('Bip01 L UpperArm', (0, 0, 1), 26 * e); b.turn('Bip01 L Forearm', (1, 0, 0), -18 * e)
        b.oar(-.27 * q); fr.append(b)
    over['step'] = max(o); emit('m_step', fr, dur, loop=False, root='xyz', travel=TR)
    rowing(IDLE, h0)
    # --- celebrar: remo en alto y puño izquierdo
    dur = 2.4; n = int(dur * FPS); fr, o = [], []
    for i in range(n + 1):
        f = 2 * np.pi * i / n; j = np.abs(np.sin(f)); q = j ** .8; b = Body(IDLE.r, IDLE.t); b.t[ix['Bip01']] = h0 * V(0, 1, 0) + V(.02 * np.sin(f), -.075 + .075 * q, 0)
        b.turn('Bip01 Spine', (1, 0, 0), -5 * q + 3); b.turn('Bip01 Spine1', (0, 0, 1), 4 * np.sin(f)); b.turn('Bip01 Spine2', (1, 0, 0), -4 * q); b.turn('Bip01 Head', (1, 0, 0), -7 * q)
        o.append(b.leg('L', V(.15, ANK, .05), 12, 0, FOOT['L'])); o.append(b.leg('R', V(-.15, ANK, -.03), -14, 0, FOOT['R'])); W = b.world(); sR, sL = [W[ix[f'Bip01 {s} UpperArm']][:3, 3] for s in 'RL']
        o.append(b.grab('R', sR + V(-.24, .38 + .10 * q, .17), V(.10, 1, -.12 + .10 * np.sin(f)), (-.8, -.35, .25))); o.append(b.grab('L', sL + V(.20, .30 + .20 * (1 - q) * 0 + .18 * q, .20), V(-.55, .15, .8), (.8, -.45, .2), fwd=(0, 1, 0))); b.oar(-.20); fr.append(b)
    over['cheer'] = max(o); emit('m_cheer', fr, dur)

def relax(b, side, k=1.):  # brazo libre: codo algo doblado y mano junto al cuerpo
    b.turn(f'Bip01 {side} Forearm', (1, 0, 0), -14 * k)
def lampwoman():
    CH = lambda b: b.world()[ix['Bip01 Spine2']][:3, 3] - W0[ix['Bip01 Spine2']][:3, 3]; EL = (-.45, -.85, -.30)
    def hold(b, at, w=1., swing=(0, 0), axis=(1, .12, .30)): p = V(*at) + CH(b) * V(1, .8, 1); r = b.grab('R', p, V(*axis), EL); b.hang('Lantern', 0, swing); b.off('Oar'); return r
    # --- quieto: farol a la altura de la cintura, por delante de la capa
    R, P, dur, _ = source('idle', 6.0); fr, o = [], []; N = len(R) - 1
    for i, (r, p) in enumerate(zip(R, P)): b = Body(r, p); f = 2 * np.pi * i / N; o.append(hold(b, (-.235, 1.060 + .006 * np.sin(f), .315), swing=(.018 * np.sin(2 * f), .014 * np.sin(f)))); fr.append(b)
    over['idle'] = max(o); emit('m_idle', fr, dur, margin=.016); IDLE = fr[0]
    # --- caminar: el farol se balancea a contratiempo; la capa se abre hacia atrás
    R, P, dur, sp = source('walk'); fr, o = [], []; N = len(R) - 1; bk = np.clip(-np.cos(cols.ang), 0, 1)[:, None] * [1., .8]
    for i, (r, p) in enumerate(zip(R, P)): b = Body(r, p); f = 2 * np.pi * i / N; o.append(hold(b, (-.245, 1.045, .305 + .015 * np.sin(f)), swing=(.03 * np.sin(f), .07 * np.sin(2 * f + .6)))); fr.append(b)
    over['walk'] = max(o); emit('m_walk', fr, dur, margin=.034, sway=lambda k: bk * np.radians(5 + 2.5 * np.sin(4 * np.pi * k)), root='xy', speed=round(float(sp), 4))
    # --- paso a la balsa
    dur = 1.9; n = int(dur * FPS); fr, o = [], []; f0, h0 = feet(IDLE)
    for i in range(n + 1):
        k = i / n; b, e, q = stride(IDLE, k, f0, h0); q2 = hold(b, V(-.235, 1.060, .315) + V(-.05, .05, .03) * e, swing=(.03 * np.sin(2 * np.pi * k) * e, .11 * np.sin(4 * np.pi * k) * e)); o += [q, q2]
        if e > 0: b.turn('Bip01 L UpperArm', (0, 0, 1), 16 * e); b.turn('Bip01 L Forearm', (1, 0, 0), -22 * e)
        fr.append(b)
    over['step'] = max(o); emit('m_step', fr, dur, loop=False, margin=.026, root='xyz', travel=TR)
    # --- remar: el farol pasa a un gancho del cinturón, a babor
    def belt(b, f):
        W = b.world(); M = W[ix['Bip01 Pelvis']] @ np.linalg.inv(W0[ix['Bip01 Pelvis']]); p = (M @ np.r_[.170, 1.000, .175, 1])[:3]; a = unit((M[:3, :3] @ V(.6, 0, -.8)) * V(1, 0, 1)); y = unit(V(-.10 + .02 * np.sin(f), 1, -.10 + .05 * np.sin(f + .8))); a = unit(a - y * (a @ y)); b.put('Lantern', p, np.stack([a, y, np.cross(a, y)], 1)); b.ball = (p[None] - y * np.array([[.12], [.22], [.31]]), np.full(3, .055))
    rowing(IDLE, h0, .95, belt)
    # --- celebrar: farol en alto y puño a la altura del hombro
    dur = 2.4; n = int(dur * FPS); fr, o = [], []
    for i in range(n + 1):
        f = 2 * np.pi * i / n; j = np.abs(np.sin(f)); q = j ** .8; b = Body(IDLE.r, IDLE.t); b.t[ix['Bip01']] = h0 * V(0, 1, 0) + V(.015 * np.sin(f), -.055 + .055 * q, 0); b.turn('Bip01 Spine', (1, 0, 0), -4 * q + 2); b.turn('Bip01 Spine1', (0, 0, 1), 3 * np.sin(f)); b.turn('Bip01 Head', (1, 0, 0), -6 * q)
        o += [b.leg('L', V(.13, ANK, .05), 10, 0, FOOT['L']), b.leg('R', V(-.13, ANK, -.03), -12, 0, FOOT['R'])]; W = b.world(); sR, sL = [W[ix[f'Bip01 {s} UpperArm']][:3, 3] for s in 'RL']
        o.append(b.grab('R', sR + V(-.13, .29 + .09 * q, .27), V(1, .1, .25), (-.85, -.5, .1))); b.hang('Lantern', 0, (.06 * np.sin(f), .05 * np.sin(2 * f))); b.off('Oar'); o.append(b.grab('L', sL + V(.10, .06 + .16 * q, .27), V(-.55, .15, .8), (.8, -.6, 0), fwd=(0, 1, 0))); fr.append(b)
    over['cheer'] = max(o); emit('m_cheer', fr, dur)
def canman():
    CAN = .455; EL = (-.55, -.3, -.75); CH = lambda b: b.world()[ix['Bip01 Spine2']][:3, 3] - W0[ix['Bip01 Spine2']][:3, 3]
    def carry(b, at=(-.335, .800, .045), swing=(0, 0)): r = b.grab('R', V(*at) + CH(b) * V(1, .9, 1), V(.10, 0, 1), EL, fwd=(0, -1, 0)); b.hang('Can', 2, swing); return r
    def ground(b, p, yaw): c, s = np.cos(yaw), np.sin(yaw); b.put('Can', p, np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]]))
    # --- quieto con el bidón en la mano
    R, P, dur, _ = source('idle', 6.0); fr, o = [], []; N = len(R) - 1; SRC = list(zip(R, P))
    for i, (r, p) in enumerate(SRC): b = Body(r, p); f = 2 * np.pi * i / N; b.turn('Bip01 Spine1', (0, 0, 1), 2.5); o.append(carry(b, swing=(.008 * np.sin(f), .012 * np.sin(2 * f)))); fr.append(b)
    over['idle'] = max(o); emit('m_idle', fr, dur, margin=.012); IDLE = fr[0]
    # --- quieto con el bidón apoyado en el suelo, junto al pie
    REST = V(-.345, CAN, .13); YAW = .22; fr = []
    for r, p in SRC: b = Body(r, p); ground(b, REST, YAW); fr.append(b)
    emit('m_rest', fr, dur, margin=.012); LAST = fr[0]
    # --- caminar cargado: el brazo del bidón casi no se balancea
    R, P, dur, sp = source('walk'); fr, o = [], []; N = len(R) - 1
    for i, (r, p) in enumerate(zip(R, P)): b = Body(r, p); f = 2 * np.pi * i / N; b.turn('Bip01 Spine1', (0, 0, 1), 3); o.append(carry(b, (-.345, .805, .045 + .035 * np.sin(f)), swing=(.012 * np.sin(2 * f), .05 * np.sin(f + .7)))); fr.append(b)
    over['walk'] = max(o); emit('m_walk', fr, dur, margin=.030, root='xy', speed=round(float(sp), 4))
    # --- paso a la balsa: cruza, se agacha, apoya el bidón y se incorpora (queda como «rest»)
    dur = 3.1; T1 = 1.75; n = int(dur * FPS); fr, o = [], []; f0, h0 = feet(IDLE); D = V(0, 0, TR); fL, hL = feet(LAST); touch, leave = 2.35, 2.45; HR = LAST.world()[ix['Bip01 R Hand']]; g_rest = (HR @ np.r_[GRIP['x'], GRIP['y'], 0, 1])[:3]; z_rest = HR[:3, 2]
    for i in range(n + 1):
        t = i / n * dur; k = min(t / T1, 1); b, e, q = stride(IDLE, k, f0, h0); w = sst(1.55, 2.30, t) * (1 - sst(2.45, 3.05, t)); z = sst(2.45, 3.05, t)
        if t > 1.5:
            b.t[ix['Bip01']] += V(-.04, -.235, -.13) * w; b.t[ix['Bip01']] = b.t[ix['Bip01']] * (1 - z) + (hL + D + V(-.04, -.235, -.13) * w) * z; b.r[:] = slerp(b.r, LAST.r, np.full(len(b.r), z)); b.turn('Bip01 Spine', (1, 0, 0), 34 * w); b.turn('Bip01 Spine1', (1, 0, 0), 14 * w); b.turn('Bip01 Spine', (0, 0, 1), 9 * w); b.turn('Bip01 Neck', (1, 0, 0), -16 * w); I = IDLE.world(); I2 = LAST.world()
            for s in 'LR': g = (f0[s] + D) * (1 - z) + (fL[s] + D) * z; F = qmat(slerp(mquat(I[ix[f'Bip01 {s} Foot']][:3, :3]), mquat(I2[ix[f'Bip01 {s} Foot']][:3, :3]), z)); o.append(b.leg(s, g, 0, 0, F))
        A = V(-.335, .800, .045) + CH(b) * V(1, .9, 1) if t < 1.6 else None; G = REST + D; q = sst(1.45, touch, t)
        if t <= leave: Bp = V(-.335, .800, .045) + CH(b) * V(1, .9, 1); Bp = Bp * (1 - q) + G * q; up_ = unit(V(.10, 0, 1) * (1 - q) + V(np.sin(YAW), 0, np.cos(YAW)) * q); q_ = b.grab('R', Bp, up_, EL, fwd=(0, -1, 0)); o.append(q_)
        else: u = sst(leave, 3.05, t); b.grab('R', G * (1 - u) + (g_rest + D) * u + V(-.05, .04, 0) * np.sin(np.pi * u), unit(V(np.sin(YAW), 0, np.cos(YAW)) * (1 - u) + z_rest * u), EL, fwd=(0, -1, 0)) if u < .97 else None
        if t < touch: b.hang('Can', 2, (0, .07 * np.sin(2 * np.pi * k) * e))
        else: ground(b, G, YAW)
        if t < 1.5 and e > 0: b.turn('Bip01 L UpperArm', (0, 0, 1), 24 * e); b.turn('Bip01 L Forearm', (1, 0, 0), -16 * e)
        if w > 0: b.turn('Bip01 L UpperArm', (0, 0, 1), 14 * w)
        fr.append(b)
    over['step'] = max(o); emit('m_step', fr, dur, loop=False, margin=.018, root='xyz', travel=TR, contact=touch, then='rest')
    # --- celebrar: puño izquierdo en alto; el bidón acompaña sin soltarse
    dur = 2.4; n = int(dur * FPS); fr, o = [], []
    for i in range(n + 1):
        f = 2 * np.pi * i / n; j = np.abs(np.sin(f)); q = j ** .8; b = Body(IDLE.r, IDLE.t); b.t[ix['Bip01']] = h0 * V(0, 1, 0) + V(.02 * np.sin(f), -.070 + .070 * q, 0); b.turn('Bip01 Spine', (1, 0, 0), -5 * q + 3); b.turn('Bip01 Spine1', (0, 0, 1), 4 + 3 * np.sin(f)); b.turn('Bip01 Head', (1, 0, 0), -8 * q)
        o += [b.leg('L', V(.15, ANK, .05), 12, 0, FOOT['L']), b.leg('R', V(-.15, ANK, -.03), -14, 0, FOOT['R'])]; sL = b.world()[ix['Bip01 L UpperArm']][:3, 3]; o.append(carry(b, (-.375, .840 + .05 * q, .10), swing=(.05 * np.sin(f), .08 * np.sin(2 * f)))); o.append(b.grab('L', sL + V(.17, .30 + .19 * q, .17), V(-.55, .15, .8), (.8, -.45, .2), fwd=(0, 1, 0))); fr.append(b)
    over['cheer'] = max(o); emit('m_cheer', fr, dur)
{'watchman-y': watchman, 'lantern-x': lampwoman, 'fuel-z': canman}[ID]()
print('alcance sobrante (negativo = llega):', {k: round(v, 3) for k, v in over.items()})
IA = np.linalg.inv(A0); NP = len(BONES) + len(PROPS); hand = BONES.index('Bip01 R Hand'); node = lambda n, p, t, r: dict(name=n, parent=p, t=np.asarray(t, float).tolist(), r=np.asarray(r, float).tolist())
SK = [d for c in range(cols.N) for d in (node(f'Skirt{c}A', BONES.index(ANCH), (IA @ np.r_[COL[c, 0], 1])[:3], mquat(IA[:3, :3])), node(f'Skirt{c}B', NP + 2 * c, COL[c, 1] - COL[c, 0], [0, 0, 0, 1]))]
blob, at, J = [], 0, dict(bones=BONES + PROPS + cols.names, props=PROPS, hipsY=float(hipsY), nodes=[node(b, (BONES.index(rig.names[rig.parent[ix[b]]]) if rig.names[rig.parent[ix[b]]] in BONES else -1), B0.t[ix[b]], B0.r[ix[b]]) for b in BONES] + [node(p, hand, [GRIP['x'], GRIP['y'], 0], quat((1, 0, 0), 90)) for p in PROPS] + SK + [node(v, BONES.index(p), [0, 0, 0], [0, 0, 0, 1]) for v, p in VARS.items()], clips={})
def add(a):
    global at; a = np.ascontiguousarray(a, '<f4'); r = dict(at=at, n=a.size, t='f4'); blob.append(a.tobytes()); at += a.nbytes; return r
for k, c in OUT.items(): J['clips'][k] = dict(meta=log[k], t=add(c['t']), R=add(c['R'].transpose(1, 0, 2)), T=add(c['T']), S=add(c['S'].transpose(1, 0, 2)), K=add(c['K'].transpose(1, 0, 2)), n=len(c['t']))
open(work + '/clips.bin', 'wb').write(b''.join(blob)); json.dump(J, open(work + '/clips.json', 'w')); print({k: (v['duration'], v['speed']) for k, v in log.items()})
# ---------- vista de comprobación con la malla de juego ----------
def posed(M, g, cl, i, props=PROPS):  # matrices de cada hueso de la piel en el fotograma i
    nd = J['nodes']; Wd = np.zeros((len(nd), 4, 4)); nr = cl['R'].shape[1]
    for a, x in enumerate(nd):
        L = np.eye(4); L[:3, :3] = qmat(cl['R'][i, a] if a < nr else np.array(x['r'])); L[:3, 3] = cl['T'][i] if x['name'] == 'Bip01' else cl['S'][i, props.index(x['name'])] if x['name'] in props else x['t']
        if x['name'] in props: L[:3, :3] *= cl['K'][i, props.index(x['name']), 0]
        Wd[a] = L if x['parent'] < 0 else Wd[x['parent']] @ L
    names_ = [x['name'] for x in nd]; return Wd[[names_.index(b) for b in M['bones']]] @ g(M['ibm']).reshape(-1, 4, 4).transpose(0, 2, 1)
if '--view' in sys.argv:
    M, g = load(work + '/char'); q0 = sys.argv.index('--view'); frames = [(c, float(q)) for c, q in (a.split(':') for a in sys.argv[q0 + 1].split(','))]; items = []; dx = 1.35; hide = sys.argv[q0 + 3].split(',') if len(sys.argv) > q0 + 3 else []; TT = np.array(M['tint'])
    from PIL import Image; im = np.asarray(Image.open(work + '/at_color.png').convert('RGB'), float) / 255; li = np.where(im <= .04045, im / 12.92, ((im + .055) / 1.055) ** 2.4) * TT; Image.fromarray((np.where(li <= .0031308, li * 12.92, 1.055 * li.clip(0, 1) ** (1 / 2.4) - .055).clip(0, 1) * 255).astype(np.uint8)).save(work + '/at_tinted.png')
    for j, (c, q) in enumerate(frames):
        cl = OUT['m_' + c]; SM = Y2Z @ posed(M, g, cl, int(q * (len(cl['t']) - 1)))
        for p in M['parts']:
            if p['name'] in hide: continue
            v, _ = lbs(SM, g(p['pos']).reshape(-1, 3).astype(float), g(p['jnt']).reshape(-1, 4), g(p['wgt']).reshape(-1, 4).astype(float)); items.append((v + [j * dx, 0, 0], g(p['idx']).reshape(-1, 3), (.5, .4, .3), .6, (g(p['uv']).reshape(-1, 2), work + ('/at_tinted.png' if p['mat'] == 'coat' else '/at_color.png'))))
    m = (len(frames) - 1) * dx / 2; d = sys.argv[q0 + 2]; far = 4.6 + 1.9 * len(frames); eye = dict(front=(m, -far, 1.6), side=(m - far, 0, 1.4), q=(m - far * .42, -far * .9, 2.2), back=(m + far * .4, far * .9, 1.8))[d]; view(items, work + f'/clips_{d}.jpg', [(eye, (m, 0, .9))], (min(420 * len(frames), 2000), 620), 50 if len(frames) > 2 else 60, 8)
