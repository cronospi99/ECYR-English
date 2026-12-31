# Vigilante (Y): junta cuerpo Rocketbox + impermeable, sombrero, cuello, jersey y remo; quita la piel tapada,
# transfiere pesos y cuelga el faldón de sus columnas de huesos. Escribe parts.pkl (mallas de detalle y de juego).
# Método de volumen y detalle adaptado de la skill game-creator (scripts/sculpt):
# Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT
# Cuerpo: Microsoft Rocketbox (MIT, Copyright (c) 2020 Microsoft).
import bpy, sys, pickle, numpy as np, trimesh
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates
from trimesh.ray.ray_pyembree import RayMeshIntersector as RI
from sdf import *; from people import *; from pose import sculpt_pose, SHAFT_R; import skirt
work = sys.argv[1]; COAT_TRIS = int(sys.argv[2]) if len(sys.argv) > 2 else 2950
HEM, ZB, mm = .40, 1.065, .001
rig, full, keep, W, P = sculpt_pose(work); names = [rig.names[k] for k in keep] + ['Oar'] + skirt.NAMES; J = {n: i for i, n in enumerate(names)}; NJ = len(names); at = lambda n: W[J['Bip01 ' + n]][:3, 3].copy()
B, H = P['body'], P['head']; [p.__setitem__('W', np.c_[p['W'], np.zeros((len(p['W']), 1 + len(skirt.NAMES)))]) for p in (B, H)]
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
C = np.load(work + '/coat.npz'); cv, cf, cr = C['v'], C['f'], C['rest']; cf = orient(cv, cf, V(0, 0, 1)); n0 = normals(cv, cf)
# ---------- abrigo de detalle: dos subdivisiones y encima solapa, botones, bolsillos, canesú, cinturón y puños ----------
AX = {s: (at(f'{s} UpperArm'), at(f'{s} Forearm'), at(f'{s} Hand')) for s in 'LR'}
def sleeve(r):  # recorrido por la manga (0 hombro, 1 codo, 2 muñeca); -1 fuera de ella
    out = np.full(len(r), -1.)
    for s, sg in (('L', 1), ('R', -1)):
        U, F, K = AX[s]; a = ((r - U) @ (F - U)) / ((F - U) @ (F - U)); b = ((r - F) @ (K - F)) / ((K - F) @ (K - F)); t = np.where(b > 0, 1 + b, np.minimum(a, 1)); X = r[:, 0] * sg
        dist = np.minimum(np.linalg.norm(r - U - np.clip(a, 0, 1)[:, None] * (F - U), axis=1), np.linalg.norm(r - F - np.clip(b, 0, 1.2)[:, None] * (K - F), axis=1)); out = np.where((X > .19) & (t > .12) & (dist < .125) & (X - .19 > (1.17 - r[:, 2]) * .15), t, out)
    return out
def details(r):
    x, y, z = r.T; sl = sleeve(r); T = sl < 0; front = T & (y < 0) & (np.abs(x) < .24); back = T & (y > .02); d, dark, metal, horn = np.zeros((4, len(r)))
    step = lambda a, w=.004: sst(-w, w, a); band = lambda a, h, w=.003: step(h - np.abs(a), w); line = lambda a, w=.0028: np.exp(-(a / w) ** 2)
    xe = .082 + .004 * np.sin(z * 9); d += 4.5 * mm * front * step(xe - x) * sst(xe - .16, xe - .03, x); dark += front * (line(x - xe - .003, .004) * .8 + line(x - xe + .013) * .35)  # cruce
    for zz in (1.40, 1.275, 1.155, .945, .815, .685):  # botones de asta, dos hileras
        for bx in (.046, -.052): q = np.hypot(x - bx, z - zz); b = front * step(.0135 - q, .002); d += b * (3.8 * mm - 1.6 * mm * sst(.009, .004, q)); horn = np.maximum(horn, b); dark += front * line(q - .0150, .002) * .55
    for sg in (1, -1): u, w = x * sg - .148, z - .905 - (x * sg - .148) * .18; q = front * band(u, .078) * band(w, .031); d += 4 * mm * q; dark += front * band(u, .080, .002) * line(w + .034, .005) * .9 + q * line(w + .023) * .35  # bolsillos
    yk = 1.30 + .02 * np.cos(x * 14); d += back * 4 * mm * step(z - yk) * sst(yk + .10, yk + .01, z); dark += back * (line(z - yk + .003, .004) * .8 + line(z - yk - .012) * .35)  # canesú
    vent = back * (z < .80); d += vent * 4 * mm * step(x + .004) * sst(.06, .01, x); dark += vent * line(x + .007, .005) * .9 + back * (z >= .80) * line(x) * .45 + T * line(y - .015, .003) * .35 * (z < 1.2)
    bz = z - ZB; d += 6.5 * mm * T * band(bz, .0245, .002); dark += T * (line(np.abs(bz) - .028, .004) * .8 + line(np.abs(bz) - .018, .002) * .4)  # cinturón
    fr = np.maximum(np.abs(x - .012) / .034, np.abs(bz) / .036); k = front * (((fr > .74) & (fr < 1)) | ((np.abs(x - .012) < .0035) & (np.abs(bz) < .03))); metal = np.maximum(metal, k); d += k * 3.5 * mm  # hebilla
    d += 2.5 * mm * front * (np.abs(x - .098) < .011) * band(bz, .031, .002); dark += front * band(bz, .032, .002) * line(np.abs(x - .098) - .012, .002) * .6
    hz = z - HEM; d += T * 1.6 * mm * step(.030 - hz, .003); dark += T * line(hz - .031) * .55  # dobladillo
    for s, sg in (('L', 1), ('R', -1)): t = np.where(x * sg > 0, sl, -1); L = np.linalg.norm(AX[s][2] - AX[s][1]); c = (1 - (t - 1)) * L; on = t > 1.2; d += on * (1.6 * mm * step(.028 - c, .003) + 3.5 * mm * band(c - .062, .015, .002)); dark += on * (line(c - .029) * .5 + line(np.abs(c - .062) - .018, .003) * .7) + (t > 0) * line(t - .14, .012) * .5
    an = np.arctan2(y, x); d += np.exp(-np.abs(bz) / .10) * (np.abs(bz) > .026) * T * 3.2 * mm * np.sin(an * 21 + 5 * noise(r, (7, 7, 3)))  # fruncido junto al cinturón
    d += np.exp(-((sl - 1) / .30) ** 2) * (sl > 0) * 3.4 * mm * np.tanh(noise(r, (16, 16, 42), 1) - .5 * np.abs(noise(r, (9, 9, 26), 2)))  # codos
    d += np.exp(-((np.abs(x) - .2) / .05) ** 2 - ((z - 1.30) / .08) ** 2) * 2.6 * mm * np.tanh(noise(r, (24, 14, 30), 3)) + T * (z < 1) * 1.6 * mm * np.tanh(noise(r, (15, 15, 3.), 4)) + mm * np.tanh(noise(r, (11, 11, 11), 5))
    return d, np.clip(dark, 0, 1), np.clip(metal, 0, 1), np.clip(horn, 0, 1)
hi = obj('hi', cv, cf); apply(hi, 'SUBSURF', levels=2); hr = obj('hr', cr, cf); apply(hr, 'SUBSURF', levels=2); (hv, hf), (r, _) = data(hi), data(hr); d, dark, metal, horn = details(r); hv = hv + normals(hv, hf) * d[:, None]
parts = {}
# ---------- malla de juego del abrigo, costuras y UV ----------
lo = obj('lo', cv, cf); apply(lo, 'DECIMATE', ratio=COAT_TRIS / len(cf)); lv, lf = data(lo); tr = cKDTree(cv); _, i = tr.query(lv, k=4); lr = cr[i].mean(1); ln = n0[i].mean(1); ln /= np.linalg.norm(ln, axis=1)[:, None]
fc = lr[lf].mean(1); fid = np.where(sleeve(fc) < 0, np.where(fc[:, 1] < .012, 0, 1), np.where(fc[:, 0] > 0, 2, 3))
def under(p, s):  # a qué lado de la costura inferior de la manga, y si está debajo
    U, F, K = AX[s]; dd = (K - U) / np.linalg.norm(K - U); m = V(-1 if s == 'L' else 1, 0, -.6); m -= dd * (m @ dd); m /= np.linalg.norm(m); o = np.cross(dd, m)
    a = np.clip(((p - U) @ (F - U)) / ((F - U) @ (F - U)), 0, 1)[:, None]; b = np.clip(((p - F) @ (K - F)) / ((K - F) @ (K - F)), 0, 1.3)[:, None]; e = p - U - a * (F - U) - b * (K - F); return e @ o > 0, e @ m > 0
side, low = np.zeros((2, len(lf)), bool)
for s, k in (('L', 2), ('R', 3)): a, b = under(lv[lf].mean(1), s); side = np.where(fid == k, a, side); low = np.where(fid == k, b, low)
E = {}; [E.setdefault(tuple(sorted((q[a], q[b]))), []).append(t) for t, q in enumerate(lf.tolist()) for a, b in ((0, 1), (1, 2), (2, 0))]
seam = {e for e, t in E.items() if len(t) == 2 and (fid[t[0]] != fid[t[1]] or (fid[t[0]] >= 2 and side[t[0]] != side[t[1]] and low[t[0]] and low[t[1]]))}
o = obj('uv', lv, lf); m = o.data
for e in m.edges: e.use_seam = tuple(sorted(e.vertices)) in seam
m.uv_layers.new(name='uv'); act(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED', margin=.01); bpy.ops.object.mode_set(mode='OBJECT'); u = np.empty(len(m.loops) * 2); m.uv_layers[0].data.foreach_get('uv', u); lf = np.array([q.vertices[:] for q in m.polygons])
# ---------- pesos: superficie más cercana del cuerpo, alisados; el faldón va a sus propias columnas (skirt.py) ----------
bm = trimesh.Trimesh(np.vstack([B['v'], H['v']]), np.vstack([B['f'], H['f'] + len(B['v'])]), process=False); BW = np.vstack([B['W'], H['W']])
def transfer(v): c, _, t = trimesh.proximity.closest_point(bm, v); b = np.clip(trimesh.triangles.points_to_barycentric(bm.triangles[t], c), 0, 1); b /= b.sum(1, keepdims=True); return np.einsum('nk,nkj->nj', b, BW[bm.faces[t]])
cw = transfer(cr); cw[:, J['Bip01 Head']] = 0
for s in 'LR':
    for a, b in ((f'{s} Hand', f'{s} Forearm'), (f'{s} Thigh', 'Pelvis')): cw[:, J['Bip01 ' + b]] += cw[:, J['Bip01 ' + a]]; cw[:, J['Bip01 ' + a]] = 0
ed = np.unique(edges(cf), axis=0); dg = np.bincount(ed.ravel(), minlength=len(cv))[:, None]
def spread(w, n):
    for _ in range(n): s = np.zeros_like(w); np.add.at(s, ed[:, 0], w[ed[:, 1]]); np.add.at(s, ed[:, 1], w[ed[:, 0]]); w = .4 * w + .6 * s / dg
    return w
vy = cv @ Z2Y[:3, :3].T; body_ = sleeve(cr) < 0; COL = skirt.columns(vy[body_]); sw, k = skirt.weights(vy); k = np.where(body_, k, 0)[:, None]; cw = spread(cw * (1 - k), 6); cw = cw * (1 - k) / np.maximum(cw.sum(1, keepdims=True), 1e-9); cw[:, [J[n] for n in skirt.NAMES]] = sw * k; cw /= cw.sum(1, keepdims=True); _, i = tr.query(lv, k=3)
parts['coat'] = dict(mat='coat', v=lv, f=lf, n=ln, fuv=u.reshape(-1, 3, 2), W=cw[i].mean(1), imp=1., hi=dict(v=hv, f=hf, a=np.c_[dark, metal, horn, r]))
# ---------- sombrero de lluvia: copa de seis gajos, ala corta delante y larga detrás ----------
hc = V(0, -.022, 1.728); tilt = np.radians(9); ROT = np.array([[1, 0, 0], [0, np.cos(tilt), np.sin(tilt)], [0, -np.sin(tilt), np.cos(tilt)]])
def hat(s, nt, fine):
    T_ = np.linspace(0, 2 * np.pi, nt, endpoint=False); S, T = np.meshgrid(s, T_, indexing='ij'); f = -np.sin(T); fr, bk = np.clip(f, 0, 1), np.clip(-f, 0, 1); a = np.clip(S / .56, 0, 1) * np.pi / 2; rad = np.sin(a) ** .92; hgt = np.cos(a) ** .80 * .106; b = np.clip((S - .56) / .44, 0, 1); ln_ = .054 + .006 * (1 - fr - bk) + .050 * bk ** 1.3 - .002 * fr
    dr = np.radians(20 + 27 * bk + 24 * (1 - fr - bk)); cx, sy = np.cos(T), np.sin(T); out = b * ln_ * np.cos(dr); x = cx * (.104 * rad + out); y = sy * (.122 * rad + out); z = hgt - b * ln_ * np.sin(dr) - .009 * b ** 2 * np.sin(3 * T + .7) - .005 * b * np.sin(5 * T + 2); dk = np.zeros_like(S)
    q = np.stack([x, y, z], -1).reshape(-1, 3); w = .0045 * np.tanh(noise(q + .3, (9, 9, 9), 5)).reshape(S.shape) * (S < .5) * sst(0, .2, S); x, y, z = x + cx * w, y + sy * w, z + w  # copa blanda, no de casco
    if fine:
        q = np.stack([x, y, z], -1).reshape(-1, 3); g = np.abs(((T / (2 * np.pi) * 6 + .25) % 1) - .5) * 2; gj = np.exp(-((1 - g) * rad / .035) ** 2) * (S < .56); rows = np.exp(-((np.abs(((b * 5) % 1) - .5) - .5) / .13) ** 2) * (b > .03); band = np.exp(-((S - .565) / .012) ** 2); w = np.tanh(noise(q, (17, 17, 22), 1)).reshape(S.shape) * (S < .6)
        h = -.0012 * gj - .0006 * rows - .003 * band + .0018 * sst(.93, .97, b) + .0030 * w + .0018 * np.tanh(noise(q, (30, 30, 30), 2)).reshape(S.shape); x, y, z = x + h * cx * rad, y + h * sy * rad, z + h * (1 - rad * .6); dk = np.clip(.55 * gj + .4 * rows + .8 * band, 0, 1)
    return np.stack([x, y, z], -1).reshape(-1, 3) @ ROT.T + hc, np.stack([S * np.cos(T), S * np.sin(T)], -1).reshape(-1, 2) * .5, dk.ravel()
s = np.array([.012, .10, .24, .36, .46, .54, .575, .72, .87, 1.]); v, uv, _ = hat(s, 36, False); f = np.vstack([grid_faces(10, 36, True), [[0, i + 1, i] for i in range(1, 35)]]); s = np.linspace(0, 1, 130); s[0] = .004; hv, _, dk = hat(s, 300, True); hf = grid_faces(130, 300, True); f, hf = orient(v, f, hc - V(0, 0, .1)), orient(hv, hf, hc - V(0, 0, .1)); w = np.zeros((len(v), NJ)); w[:, J['Bip01 Head']] = 1
parts['hat'] = dict(mat='coat', v=v, f=f, n=normals(v, f), fuv=uv[f] * .55, W=w, imp=1.05, hi=dict(v=hv, f=hf, a=np.c_[dk, dk * 0, dk * 0, hv]))
# ---------- cuello de pana, vuelto sobre los hombros ----------
nc = V(0, .012, 0); ry = RI(trimesh.Trimesh(cv, cf, process=False)); e, c = np.unique(edges(cf), axis=0, return_counts=True); bp = cv[np.unique(e[c == 1])]; bp = bp[bp[:, 2] > 1.45]; ba = np.arctan2(bp[:, 0], bp[:, 1] - nc[1]); o_ = np.argsort(ba); per = lambda a, q: np.interp(a, np.r_[ba[o_] - 2 * np.pi, ba[o_], ba[o_] + 2 * np.pi], np.tile(q[o_], 3))
def collar(nt, prof, fine):
    ph = np.linspace(-np.pi * .985, np.pi * .985, nt); rows, dk = [], []; R0, Z0 = per(ph, np.hypot(bp[:, 0], bp[:, 1] - nc[1])), per(ph, bp[:, 2]); L_ = .066 + .020 * np.exp(-((np.abs(ph) - 2.78) / .22) ** 2); st = .034 - .014 * sst(2.0, 3.05, np.abs(ph)); K_ = 80; CL = .0095 + .005 * sst(2.0, 2.7, np.abs(ph)); rad = np.linspace(0, .13, K_)[:, None] + R0 + .004
    l_, i_, _ = ry.intersects_location(np.stack([np.sin(ph) * rad, np.cos(ph) * rad + nc[1], np.full(rad.shape, 1.75)], -1).reshape(-1, 3), np.tile([0, 0, -1.], (K_ * nt, 1)), multiple_hits=False); zs = np.full(K_ * nt, -9.); zs[i_] = l_[:, 2]; zs = zs.reshape(K_, nt); zs[0] = np.where(zs[0] < 0, Z0, zs[0])
    for i in range(1, K_): zs[i] = np.where(zs[i] < 0, zs[i - 1] - .003, zs[i])
    M = np.zeros((26, nt, 2))
    for j in range(nt): ac = np.r_[0, np.cumsum(np.hypot(np.diff(rad[:, j]), np.diff(zs[:, j])))]; q = np.linspace(0, .13, 26); M[:, j] = np.stack([np.interp(q, ac, rad[:, j]), np.interp(q, ac, zs[:, j])], -1)
    for s in prof:
        a, b = np.clip(s / .32, 0, 1), np.clip((s - .32) / .68, 0, 1); rr = R0 - .004 + .006 * a; zz = Z0 - .006 + st * np.sin(a * np.pi / 2)
        if b > 0:  # la caída sigue la superficie del abrigo: se mide por longitud, no hacia fuera
            i = b * L_ / (.13 / 25); i0 = np.clip(i.astype(int), 0, 24); t = i - i0; q = np.stack([np.take_along_axis(M, np.stack([i0, i0 + 1])[..., None], 0)], 0)[0]; m = q[0] * (1 - t)[:, None] + q[1] * t[:, None]; rr = m[:, 0]; top = Z0 - .006 + st; zz = np.maximum(m[:, 1] + CL, top - (top - m[:, 1] - CL) * sst(0, .55, b))
        h = (.0011 * np.sin(ph * R0 * 2 * np.pi / .0065) * (0 < b < .93) + .0016 * (b > .93)) if fine else 0; rows.append(np.stack([np.sin(ph) * rr, np.cos(ph) * rr + nc[1], zz + h], -1)); dk.append(np.full(nt, .7 if .9 < b < .93 else 0.))
    return np.array(rows).reshape(-1, 3), np.array(dk).ravel(), grid_faces(len(prof), nt, False)
pr = np.array([0, .30, .42, .62, .82, 1.]); v, _, f = collar(30, pr, False); hv, dk, hf = collar(620, np.linspace(0, 1, 90), True); f, hf = orient(v, f, V(0, .012, 1.40)), orient(hv, hf, V(0, .012, 1.40)); g = np.stack(np.meshgrid(pr * .12, np.linspace(0, .52, 30), indexing='ij'), -1).reshape(-1, 2)[:, ::-1]; _, i = tr.query(v, k=6)
parts['collar'] = dict(mat='body', v=v, f=f, n=normals(v, f), fuv=g[f], W=cw[i].mean(1), imp=.9, hi=dict(v=hv, f=hf, a=np.c_[dk, dk * 0, dk * 0, hv]))
# ---------- jersey de cuello alto ----------
nk = H['v']; nk = nk[(nk[:, 2] > 1.49) & (nk[:, 2] < 1.60) & (np.hypot(nk[:, 0], nk[:, 1] - .01) < .10)]
def roll(nt, ns, fine):
    ph = np.linspace(0, 2 * np.pi, nt, endpoint=False); q16 = np.linspace(0, 2 * np.pi, 16, endpoint=False); rows, dk = [], []
    for k in np.linspace(0, 1, ns):
        z = 1.50 + .062 * min(k / .8, 1) - (.016 * (k - .8) / .2 if k > .8 else 0); cy = .012 - .30 * (z - 1.50); q = nk[np.abs(nk[:, 2] - z) < .025]; aa = np.arctan2(q[:, 0], q[:, 1] - cy); rr = np.hypot(q[:, 0], q[:, 1] - cy); near = [np.abs(np.angle(np.exp(1j * (aa - p)))) < .5 for p in q16]; rad = np.array([np.percentile(rr[c], 90) if c.any() else .062 for c in near]); rad = (rad + np.roll(rad, 1) + np.roll(rad, -1)) / 3
        rad = np.interp(ph, np.r_[q16, 2 * np.pi], np.r_[rad, rad[0]]) + .004 + .009 * np.sin(k * np.pi) + (.0013 * np.sin(ph * 58) if fine else 0); rows.append(np.stack([np.sin(ph) * rad, np.cos(ph) * rad + cy, z + .30 * np.cos(ph) * rad], -1)); dk.append((.5 - .5 * np.sin(ph * 58)) * .5)
    return np.array(rows).reshape(-1, 3), np.array(dk).ravel(), grid_faces(ns, nt, True)
v, _, f = roll(18, 5, False); hv, dk, hf = roll(700, 40, True); f, hf = orient(v, f, V(0, 0, 1.53)), orient(hv, hf, V(0, 0, 1.53)); cc = np.stack([(f % 18) / 18 * .42, (f // 18) / 4 * .07], -1); cc[..., 0] += np.where(cc[..., 0].max(1, keepdims=True) - cc[..., 0] > .21, .42, 0)
parts['roll'] = dict(mat='body', v=v, f=f, n=normals(v, f), fuv=cc, W=transfer(v), imp=.8, hi=dict(v=hv, f=hf, a=np.c_[dk, dk * 0, dk * 0, hv]))
# ---------- remo, en el espacio de su hueso: +Y hacia el puño, origen en el agarre ----------
def oar(ys, nt, fine):
    th = np.linspace(0, 2 * np.pi, nt, endpoint=False) + (0 if fine else np.pi / 8); rows = []
    for y in ys:
        b = 1 - sst(-.72, -.56, y); tip = np.sqrt(np.clip((y + 1.16) / .035, .02, 1)); wx = SHAFT_R * (1 - b) + (.074 - .024 * (y + 1.16)) * b; wz = SHAFT_R * (1 - b) + .0085 * b; knob = sst(.585, .60, y) * .006 - sst(.665, .70, y) * .012; c, s_ = np.cos(th), np.sin(th)
        X = np.sign(c) * np.abs(c) ** (1 - .35 * b) * (wx * tip + knob); rows.append(np.stack([X, np.full(nt, y), np.sign(s_) * np.abs(s_) ** (1 + .5 * b) * (wz + knob) + b * .006 * np.exp(-(X / .012) ** 2) * np.sign(s_) * sst(-1.1, -.75, y)], -1))
    v = np.array(rows).reshape(-1, 3); return v, orient(v, grid_faces(len(ys), nt, True), V(0, 0, 0))
ys = np.array([-1.16, -1.145, -1.06, -.90, -.74, -.655, -.56, 0, .585, .60, .665, .70]); nt = 8; v, f = oar(ys, nt, False); n_ = len(v) - nt
def capf(o, up): t = np.array([[o, o + i, o + i + 1] for i in range(1, nt - 1)]); y = np.cross(v[t[0, 1]] - v[t[0, 0]], v[t[0, 2]] - v[t[0, 0]])[1]; return t if (y > 0) == up else t[:, ::-1]
f = np.vstack([f, capf(0, False), capf(n_, True)]); hv, hf = oar(np.linspace(-1.16, .70, 420), 48, True); us = (f % nt) / nt; us = us + np.where(us.max(1, keepdims=True) - us > .5, 1, 0); w = np.zeros((len(v), NJ)); w[:, J['Oar']] = 1; gr = noise(hv, (60, 2.2, 60), 3)
parts['oar'] = dict(mat='body', v=v, f=f, n=normals(v, f), fuv=np.stack([us * .15, ys[f // nt]], -1), W=w, imp=.52, hi=dict(v=hv, f=hf, a=np.c_[gr, gr * 0, gr * 0, hv]))
# ---------- cuerpo: solo lo que se ve ----------
for part, p in (('body', B), ('head', H)):
    v, f = p['v'], p['f']
    if part == 'body':
        ok = v[:, 2] < HEM + .13
        for s, sg in (('L', 1), ('R', -1)): U, F, K = AX[s]; e = (K - F) / np.linalg.norm(K - F); ok |= (v[:, 0] * sg > .3) & ((v - K) @ e > -.045)
        kf = ok[f].any(1)
    else: hid = (((v - hc) @ ROT)[:, 2] > .012) | (v[:, 2] < 1.497); kf = ~hid[f].all(1)
    _, inv = np.unique(np.round(v, 5), axis=0, return_inverse=True); inv = inv.ravel(); fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); nn = np.zeros((inv.max() + 1, 3)); [np.add.at(nn, inv[f[:, i]], fn) for i in range(3)]; n = nn[inv]; n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
    f = f[kf]; used = np.unique(f); mp = np.full(len(v), -1); mp[used] = np.arange(len(used))
    parts[part] = dict(mat='body', v=v[used], f=mp[f], n=n[used], fuv=p['uv'][f], W=p['W'][used], src=part, imp=1.5 if part == 'head' else .85, m={k: d[used] for k, d in p['m'].items()} if part == 'head' else {}); print(part, len(p['f']), '->', len(f))
print({k: len(p['f']) for k, p in parts.items()}, 'total', sum(len(p['f']) for p in parts.values()))
SW = np.array([Y2Z @ np.block([[np.eye(3), COL[c, j][:, None]], [np.zeros((1, 3)), np.ones((1, 1))]]) for c in range(skirt.N) for j in (0, 1)])
pickle.dump(dict(parts=parts, names=names, W=W, SW=SW, col=COL, keep=keep, coat=dict(v=cv, f=cf)), open(work + '/parts.pkl', 'wb'))
if __name__ == '__main__':
    col = dict(coat=(.62, .36, .03), hat=(.62, .36, .03), collar=(.07, .035, .015), roll=(.03, .035, .05), oar=(.3, .16, .06)); low_, high = [], []
    for k, p in parts.items():
        v, f, t = p['v'], p['f'], None; h = p.get('hi'); ro = .45 if p['mat'] == 'coat' else .8; pl = (lambda q: np.c_[q[:, 0] - .75, -q[:, 2], q[:, 1] + 1.17]) if k == 'oar' else (lambda q: q)
        if 'src' in p: t = (p['fuv'].reshape(-1, 2), f'{work}/{k}_color.png'); v, f = v[f].reshape(-1, 3), np.arange(len(f) * 3).reshape(-1, 3)
        low_.append((pl(v), f, col.get(k, (.5, .4, .3)), ro, t)); high.append(low_[-1] if h is None else (pl(h['v']), h['f'], col[k], ro))
    body_ = [((0, -4.6, 1.3), (-.1, 0, .92)), ((-3.3, -3.3, 1.5), (0, 0, .92)), ((0, 4.6, 1.3), (0, 0, .92))]; view(low_, work + '/low.jpg', body_, (520, 800), 62); view(high, work + '/high.jpg', body_, (520, 800), 62); view(high, work + '/bust.jpg', [((-.35, -1.7, 1.75), (0, 0, 1.55)), ((1.6, -.5, 1.75), (0, 0, 1.55)), ((.4, 1.7, 1.95), (0, 0, 1.55))], (560, 620), 62)
