# Utilidades de vestuario comunes a los tres personajes: mallas en Blender, ruido, pesos, remo, barba, piel visible y vistas.
# Método de volumen y detalle adaptado de la skill game-creator (scripts/sculpt):
# Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT
# Cuerpo: Microsoft Rocketbox (MIT, Copyright (c) 2020 Microsoft).
import bpy, sys, pickle, numpy as np, trimesh
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates
from trimesh.ray.ray_pyembree import RayMeshIntersector as RI
from sdf import *; from people import *; from pose import sculpt_pose, SHAFT_R, GRIP; from chars import cfg; from skirt import Cols; from kit_beard import BEARD, inside, lips
work = sys.argv[1]; CFG = cfg(work); mm = .001; cols = Cols(**CFG['cols']); PROPS, VARS = CFG['props'], list(CFG['vars'])
rig, full, keep, W, P = sculpt_pose(work); names = [rig.names[k] for k in keep] + PROPS + cols.names + VARS; J = {n: i for i, n in enumerate(names)}; NJ = len(names); at = lambda n: W[J['Bip01 ' + n]][:3, 3].copy()
B, H = P['body'], P['head']; [p.__setitem__('W', np.c_[p['W'], np.zeros((len(p['W']), NJ - len(keep)))]) for p in (B, H)]
AX = {s: (at(f'{s} UpperArm'), at(f'{s} Forearm'), at(f'{s} Hand')) for s in 'LR'}; CI = [J[n] for n in cols.names]
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
_g = [np.random.default_rng(s).normal(size=(32, 32, 32)).astype(np.float32) for s in range(6)]
def noise(p, scale, s=0): return map_coordinates(_g[s], (np.asarray(p) * np.asarray(scale)).T % 32, order=1, mode='grid-wrap')
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def obj(n, v, f): m = bpy.data.meshes.new(n); m.from_pydata(np.asarray(v, float).tolist(), [], np.asarray(f).tolist()); m.update(); o = bpy.data.objects.new(n, m); sc.collection.objects.link(o); return o
def act(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply(o, kind, **k): act(o); m = o.modifiers.new('m', kind); [setattr(m, a, b) for a, b in k.items()]; bpy.ops.object.modifier_apply(modifier='m')
def data(o): m = o.data; m.calc_loop_triangles(); v = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', v); f = np.empty(len(m.loop_triangles) * 3, int); m.loop_triangles.foreach_get('vertices', f); return v.reshape(-1, 3), f.reshape(-1, 3)
def grid_faces(n, m, wrap): r = np.arange(n - 1)[:, None]; c = np.arange(m if wrap else m - 1)[None]; a = r * m + c; b = r * m + (c + 1) % m; q = np.stack([a, b, b + m, a + m], -1).reshape(-1, 4); return np.vstack([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])
def orient(v, f, c): n = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); return f if (n * (v[f].mean(1) - c)).sum() > 0 else f[:, ::-1]
edges = lambda f: np.sort(np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1)
bm = trimesh.Trimesh(np.vstack([B['v'], H['v']]), np.vstack([B['f'], H['f'] + len(B['v'])]), process=False); BW = np.vstack([B['W'], H['W']])
def transfer(v): c, _, t = trimesh.proximity.closest_point(bm, v); b = np.clip(trimesh.triangles.points_to_barycentric(bm.triangles[t], c), 0, 1); b /= b.sum(1, keepdims=True); return np.einsum('nk,nkj->nj', b, BW[bm.faces[t]])
def spreader(f, n):  # alisa pesos por la malla
    ed = np.unique(edges(f), axis=0); dg = np.maximum(np.bincount(ed.ravel(), minlength=n), 1)[:, None]
    def spread(w, k):
        for _ in range(k): s = np.zeros_like(w); np.add.at(s, ed[:, 0], w[ed[:, 1]]); np.add.at(s, ed[:, 1], w[ed[:, 0]]); w = .4 * w + .6 * s / dg
        return w
    return spread
def rigid(name, n): w = np.zeros((n, NJ)); w[:, J[name]] = 1; return w
def moved(W_, a, b): W_[:, J['Bip01 ' + b]] += W_[:, J['Bip01 ' + a]]; W_[:, J['Bip01 ' + a]] = 0
def hung(W_, sw, k): k = k[:, None]; W_ = W_ * (1 - k); W_ *= (1 - k) / np.maximum(W_.sum(1, keepdims=True), 1e-9); W_[:, CI] = sw * k; return W_ / W_.sum(1, keepdims=True)
Y_ = lambda v: v @ Z2Y[:3, :3].T
def hi(v, f, *a): z = np.zeros(len(v)); a = [z if q is None else q for q in a] + [z] * (3 - len(a)); return dict(v=v, f=f, a=np.c_[a[0], a[1], a[2], v])
def rows_faces(n, m): return grid_faces(n, m, False)
def lathe(prof, nt, c=(0, 0, 0), start=0.):  # perfil [(radio, altura)] alrededor de Z, cerrado; devuelve también UV
    prof = np.asarray(prof, float); th = np.linspace(0, 2 * np.pi, nt, endpoint=False) + start; v = np.stack([prof[:, :1] * np.cos(th), prof[:, :1] * np.sin(th), np.repeat(prof[:, 1:], nt, 1)], -1).reshape(-1, 3) + np.asarray(c, float); f = grid_faces(len(prof), nt, True); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(prof, axis=0), axis=1))]
    u = np.stack([(f % nt) / nt, s[f // nt]], -1); u[..., 0] += np.where(u[..., 0].max(1, keepdims=True) - u[..., 0] > .5, 1, 0); u[..., 0] *= 2 * np.pi * prof[:, 0].max(); return v, f, u
def tube(pts, r, nt, closed=False, squash=None):  # tubo por una línea de puntos
    pts = np.asarray(pts, float); n = len(pts); d = np.gradient(pts, axis=0) if not closed else np.roll(pts, -1, 0) - np.roll(pts, 1, 0); d /= np.linalg.norm(d, axis=1)[:, None]; ref = np.eye(3)[np.abs(d).max(0).argmin()]; a = np.cross(d, ref); a /= np.linalg.norm(a, axis=1)[:, None]; b = np.cross(a, d); th = np.linspace(0, 2 * np.pi, nt, endpoint=False); r = np.broadcast_to(r, n)
    v = (pts[:, None] + r[:, None, None] * (np.cos(th)[None, :, None] * a[:, None] + np.sin(th)[None, :, None] * b[:, None] * (squash or 1))).reshape(-1, 3); f = grid_faces(n, nt, True)
    if closed: q = np.arange(nt); e = (n - 1) * nt; f = np.vstack([f, np.stack([e + q, e + (q + 1) % nt, (q + 1) % nt], -1), np.stack([e + q, (q + 1) % nt, q], -1)])
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; u = np.stack([(f % nt) / nt, s[f // nt]], -1); u[..., 0] += np.where(u[..., 0].max(1, keepdims=True) - u[..., 0] > .5, 1, 0); k = u[..., 1].max(1, keepdims=True) - u[..., 1] > s[-1] * .5; u[..., 1] += np.where(k & closed, s[-1] * n / (n - 1), 0); u[..., 0] *= 2 * np.pi * r.max()
    c = np.repeat(pts, nt, 0); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); g = (fn * (v[f] - c[f]).mean(1)).sum(1) < 0; f[g] = f[g][:, ::-1]; u[g] = u[g][:, ::-1]; return v, f, u
def cat(*g):  # junta mallas (v, f, uv) dejando las UV una al lado de otra
    v, f, u, o, x = [], [], [], 0, 0.
    for a, b, c in g: c = c - c.min((0, 1)); v.append(a); f.append(b + o); u.append(c + [x, 0]); o += len(a); x += c[..., 0].max() + .01
    return np.vstack(v), np.vstack(f), np.vstack(u)
# ---------- remo, en el espacio de su hueso: +Y hacia el puño, origen en el agarre ----------
def oar(ys, nt, fine):
    th = np.linspace(0, 2 * np.pi, nt, endpoint=False) + (0 if fine else np.pi / 8); rows = []
    for y in ys:
        b = 1 - sst(-.72, -.56, y); tip = np.sqrt(np.clip((y + 1.16) / .035, .02, 1)); wx = SHAFT_R * (1 - b) + (.074 - .024 * (y + 1.16)) * b; wz = SHAFT_R * (1 - b) + .0085 * b; knob = sst(.585, .60, y) * .006 - sst(.665, .70, y) * .012; c, s_ = np.cos(th), np.sin(th)
        X = np.sign(c) * np.abs(c) ** (1 - .35 * b) * (wx * tip + knob); rows.append(np.stack([X, np.full(nt, y), np.sign(s_) * np.abs(s_) ** (1 + .5 * b) * (wz + knob) + b * .006 * np.exp(-(X / .012) ** 2) * np.sign(s_) * sst(-1.1, -.75, y)], -1))
    v = np.array(rows).reshape(-1, 3); return v, orient(v, grid_faces(len(ys), nt, True), V(0, 0, 0))
def capf(o, up, v, nt): t = np.array([[o, o + i, o + i + 1] for i in range(1, nt - 1)]); y = np.cross(v[t[0, 1]] - v[t[0, 0]], v[t[0, 2]] - v[t[0, 0]])[1]; return t if (y > 0) == up else t[:, ::-1]
def oar_part(scale=1.):
    ys = np.array([-1.16, -1.145, -1.06, -.90, -.74, -.655, -.56, 0, .585, .60, .665, .70]); nt = 8; v, f = oar(ys, nt, False); f = np.vstack([f, capf(0, False, v, nt), capf(len(v) - nt, True, v, nt)]); hv, hf = oar(np.linspace(-1.16, .70, 420), 48, True); us = (f % nt) / nt; us = us + np.where(us.max(1, keepdims=True) - us > .5, 1, 0)
    return dict(mat='body', kind='oar', space='bone', v=v, f=f, n=normals(v, f), fuv=np.stack([us * .15, ys[f // nt]], -1), W=rigid('Oar', len(v)), imp=.52 * scale, hi=hi(hv, hf, noise(hv, (60, 2.2, 60), 3)))
# ---------- barba (variante): la propia cara, algo levantada; el horneado la funde con la piel en el borde ----------
def beard_part(n, bone='VarB', length=.011):
    v, f, uv = H['v'], H['f'], H['uv']; m = inside(uv, BEARD); q = lips(uv); face = f[(m[f].max(1) > 0) & (q[f].max(1) > 0) & (v[f][:, :, 1].mean(1) < v[H['v'][:, 2] > H['v'][:, 2].max() - .2][:, 1].mean() + .05)]; used = np.unique(face); mp = np.full(len(v), -1); mp[used] = np.arange(len(used)); k = sst(-.004, .03, m[used]) * sst(0, .5, q[used]); drop = sst(.45, .54, uv[used, 1])
    w = v[used] + n[used] * (.0012 + length * k * (1 + .8 * drop))[:, None] + V(0, 0, -1) * (length * .9 * k * drop)[:, None]; fc = mp[face]; return dict(mat='body', kind='beard', src='head', v=w, f=fc, n=normals(w, fc), fuv=uv[face], W=rigid(bone, len(w)), imp=1.0, m={a: d[used] for a, d in H['m'].items()})
# ---------- cuerpo: solo lo que se ve ----------
def smooth_normals(v, f): _, inv = np.unique(np.round(v, 5), axis=0, return_inverse=True); inv = inv.ravel(); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); nn = np.zeros((inv.max() + 1, 3)); [np.add.at(nn, inv[f[:, i]], fn) for i in range(3)]; n = nn[inv]; return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)
def skin_part(part, kf, imp):
    p = P[part]; v, f = p['v'], p['f']; n = smooth_normals(v, f); p['n'] = n; print(part, len(f), '->', int(kf.sum())); f = f[kf]; used = np.unique(f); mp = np.full(len(v), -1); mp[used] = np.arange(len(used))
    return dict(mat='body', kind=part, v=v[used], f=mp[f], n=n[used], fuv=p['uv'][f], W=p['W'][used], src=part, imp=imp, m={k: d[used] for k, d in p['m'].items()} if part == 'head' else {})
def save(parts, COL, sheets, colours, views, hide=()):
    print({k: len(p['f']) for k, p in parts.items()}, 'total', sum(len(p['f']) for p in parts.values())); hz = lambda n: W[J[n]] if n in J else None
    SW = np.array([Y2Z @ np.block([[np.eye(3), COL[c, j][:, None]], [np.zeros((1, 3)), np.ones((1, 1))]]) for c in range(cols.N) for j in (0, 1)]); VW = np.array([W[J[b]] for b in CFG['vars'].values()]).reshape(-1, 4, 4)
    pickle.dump(dict(parts=parts, names=names, W=W, SW=SW, VW=VW, col=COL, sheets=sheets), open(work + '/parts.pkl', 'wb')); low_, high = [], []
    for k, p in parts.items():
        if k in hide: continue
        v, f, t = p['v'], p['f'], None; h = p.get('hi'); pl = (lambda q: np.c_[q[:, 0] - .75, -q[:, 2], q[:, 1] + 1.17]) if p.get('space') else (lambda q: q)
        if 'src' in p: t = (p['fuv'].reshape(-1, 2), f"{work}/{p['src']}_color.png"); v, f = v[f].reshape(-1, 3), np.arange(len(f) * 3).reshape(-1, 3)
        low_.append((pl(v), f, colours.get(k, (.5, .4, .3)), .7, t)); high.append(low_[-1] if h is None else (pl(h['v']), h['f'], colours.get(k, (.5, .4, .3)), .7))
    for name, (which, cams, res) in views.items(): view(low_ if which == 'low' else high, f'{work}/{name}.jpg', cams, res, 62)
