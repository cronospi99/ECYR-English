# Farolera (X): cuerpo Rocketbox con vestido y botas + capa larga, capucha baja, boina (variante), blusa, broche y farol.
# La capa parte de una tienda tensada sobre el cuerpo y cae con la tela de Blender; abajo cuelga de columnas de huesos.
# Método adaptado de la skill game-creator (scripts/sculpt): Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT
# Cuerpo: Microsoft Rocketbox (MIT, Copyright (c) 2020 Microsoft).
from kit import *; import kit
sc = kit.sc; NK = at('Neck'); C0 = V(0, .040, 0)  # eje del cuello
# tacón bajo y ancho en vez de aguja; el resto de la bota no cambia
b = B['v']
for sg in (1, -1):
    an = at(f"{'L' if sg > 0 else 'R'} Foot"); m = (b[:, 0] * sg > 0) & (b[:, 2] < .062) & (b[:, 1] > an[1] + .016); c = np.median(b[m & (b[:, 2] < .02)], axis=0); k = sst(.066, .040, b[m, 2])[:, None]; b[m] = b[m] + np.clip((b[m] - c) * [1.15, 1.0, 0], -.012, .012) * k
allv = np.vstack([B['v'], H['v']]); allf = np.vstack([B['f'], H['f'] + len(B['v'])])
# ---------- tienda inicial: en cada dirección, la envolvente convexa del cuerpo desde el cuello hasta el bajo ----------
NA, NS, HEM = 89, 41, .345; Z0N = 1.462; S = trimesh.sample.sample_surface(trimesh.Trimesh(allv, allf, process=False), 160000, seed=1)[0]; S = S[(S[:, 2] > .3) & (S[:, 2] < 1.47)]; q = S[:, :2] - C0[:2]; Sa, Sr = np.arctan2(q[:, 0], -q[:, 1]), np.hypot(*q.T)  # 0 = frente (-Y), + = su izquierda
def edge(s): return np.radians(17 + 51 * sst(.02, .42, s))  # borde delantero: junto al broche arriba, abierto desde el codo
def meridian(a):
    k = np.abs(np.angle(np.exp(1j * (Sa - a)))) < .10; r, z = Sr[k] + .020, S[k, 2] + .012; ne = .072 + .006 * np.cos(a); hem = .335 - .035 * np.abs(np.cos(a)); pts = np.r_[[[ne, Z0N]], np.c_[r, z][(r > ne) & (z < Z0N)], [[hem, HEM]]]; pts = pts[np.lexsort((pts[:, 0], -pts[:, 1]))]; hull = []
    for p in pts:  # envolvente exterior de arriba abajo
        while len(hull) > 1 and (lambda a, b: a[0] * b[1] - a[1] * b[0])(hull[-1] - hull[-2], p - hull[-1]) >= 0: hull.pop()
        hull.append(p)
    hull = np.array(hull); s = np.r_[0, np.cumsum(np.hypot(*np.diff(hull, axis=0).T))]; t = np.linspace(0, s[-1], NS); return np.stack([np.interp(t, s, hull[:, 0]), np.interp(t, s, hull[:, 1])], -1)
az = np.linspace(-np.pi, np.pi, 145); T = np.array([meridian(a) for a in az]); from scipy.ndimage import gaussian_filter1d; T = gaussian_filter1d(T, 2.2, axis=0, mode='wrap')
g = np.zeros((NS, NA, 3)); ss_ = np.linspace(0, 1, NS); AZ = np.zeros((NS, NA))
for i, s in enumerate(ss_):
    e = edge(s); a = np.linspace(e, 2 * np.pi - e, NA); AZ[i] = a; w = np.angle(np.exp(1j * a)); r, z = [np.interp(w, az, T[:, i, k]) for k in (0, 1)]; fold = s ** .8 * (.030 * np.sin(a * 11 + .8 * np.sin(2 * a)) + .010 * np.sin(a * 19 + 2)); r = r + fold; g[i] = np.stack([np.sin(a) * r, -np.cos(a) * r + C0[1], z], -1)
cv = g.reshape(-1, 3); q = np.arange((NS - 1) * NA).reshape(NS - 1, NA)[:, :-1].ravel(); quads = np.stack([q, q + NA, q + NA + 1, q + 1], -1); m = bpy.data.meshes.new('cape'); m.from_pydata(cv.tolist(), [], quads.tolist()); cape = bpy.data.objects.new('cape', m); sc.collection.objects.link(cape)
col = obj('body', allv, allf); apply(col, 'REMESH', mode='VOXEL', voxel_size=.014); apply(col, 'SMOOTH', iterations=2, factor=.5); act(col); bpy.ops.object.modifier_add(type='COLLISION'); col.collision.thickness_outer = .008; col.collision.cloth_friction = 12
act(cape); vg = cape.vertex_groups.new(name='pin')
for i in range(NS * NA):
    r, c = divmod(i, NA); w = 1 if r < 2 else .06 if c in (0, NA - 1) and r > 4 else 0  # los bordes delanteros conservan su sitio
    if w: vg.add([i], w, 'REPLACE')
md = cape.modifiers.new('c', 'CLOTH'); s = md.settings; s.quality = 8; s.mass = .42; s.tension_stiffness = s.compression_stiffness = 18; s.shear_stiffness = 4; s.bending_stiffness = 6; s.air_damping = 2.5; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.tension_damping = s.compression_damping = 8; cc = md.collision_settings; cc.distance_min = .006; cc.use_self_collision = True; cc.self_distance_min = .005; sc.frame_start = 1; sc.frame_end = 46; md.point_cache.frame_end = 46
for i in range(1, 47): sc.frame_set(i)
bpy.context.view_layer.update(); cv = np.array([x.co for x in cape.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh().vertices]).reshape(NS, NA, 3)
for _ in range(3): c = cv.copy(); c[1:-1, 1:-1] = .5 * cv[1:-1, 1:-1] + .125 * (cv[:-2, 1:-1] + cv[2:, 1:-1] + cv[1:-1, :-2] + cv[1:-1, 2:]); c[1:-1, [0, -1]] = .5 * cv[1:-1, [0, -1]] + .25 * (cv[:-2, [0, -1]] + cv[2:, [0, -1]]); c[-1, 1:-1] = .5 * cv[-1, 1:-1] + .25 * (cv[-1, :-2] + cv[-1, 2:]); cv = c
cv[..., 2] += (.315 + .012 * np.sin(np.linspace(0, 15, NA)) - cv[-1:, :, 2]) * np.linspace(0, 1, NS)[:, None] ** 1.6; print('capa: bajo', cv[-1, :, 2].min().round(3), cv[-1, :, 2].max().round(3), 'ancho', np.ptp(cv[..., 0]).round(2))
from scipy.ndimage import zoom
def sheet(g, ni, nj): i, j = np.meshgrid(np.linspace(0, g.shape[0] - 1, ni), np.linspace(0, g.shape[1] - 1, nj), indexing='ij'); return np.stack([map_coordinates(g[..., k], [i, j], order=3, mode='nearest') for k in range(g.shape[2])], -1)
parts = {}; L_u = 2.0; L_v = 1.18
def cloth_part(ni, nj, inner, kind, imp, fine=True):
    v = sheet(cv, ni, nj).reshape(-1, 3); f = rows_faces(ni, nj); f = orient(v, f, V(0, .03, .9)); f = f[:, ::-1] if inner else f; u = np.stack([(f % nj) / (nj - 1) * L_u, (f // nj) / (ni - 1) * L_v], -1); d = dict(mat='coat', kind=kind, v=v, f=f, n=normals(v, f), fuv=u, imp=imp)
    a, b = 260, 520; hv = sheet(cv, a, b); s, t = np.meshgrid(np.linspace(0, 1, a), np.linspace(0, 1, b), indexing='ij'); hf = rows_faces(a, b); hf = orient(hv.reshape(-1, 3), hf, V(0, .03, .9)); hf = hf[:, ::-1] if inner else hf; hv = hv.reshape(-1, 3); s, t = s.ravel(), t.ravel(); w = np.minimum(t, 1 - t) * L_u; h = (1 - s) * L_v; ln_ = lambda x, k: np.exp(-(x / k) ** 2)
    n_ = 1.8 * mm * np.tanh(noise(hv, (16, 16, 4), 1)) + 1.2 * mm * np.tanh(noise(hv, (34, 34, 22), 2)) + 2.0 * mm * sst(.036, .030, h) + 2.4 * mm * sst(.050, .045, w); dark = np.clip(ln_(h - .037, .004) * .7 + ln_(w - .052, .004) * .8 + .5 * ln_(np.abs(((t * 6) % 1) - .5) * L_u / 6, .003), 0, 1); d['hi'] = dict(v=hv + normals(hv, hf) * n_[:, None], f=hf, a=np.c_[dark, w, h, hv]); return d
parts['coat'] = cloth_part(19, 45, False, 'cape', .92); parts['lining'] = cloth_part(12, 19, True, 'lining', .50)
# ---------- pesos: hombros con el cuerpo; de 1,26 m hacia abajo, columnas ----------
vy = Y_(cv.reshape(-1, 3)); COL = cols.columns(vy); base = transfer(cv.reshape(-1, 3)); base[:, J['Bip01 Head']] = 0
for s in 'LR':
    for a, c in ((f'{s} Hand', f'{s} Forearm'), (f'{s} Forearm', f'{s} UpperArm'), (f'{s} Thigh', 'Pelvis'), ('Pelvis', 'Spine'), ('Spine', 'Spine1'), ('Spine1', 'Spine2')): moved(base, a, c)
    base[:, J['Bip01 Spine2']] += .35 * base[:, J[f'Bip01 {s} UpperArm']]; base[:, J[f'Bip01 {s} UpperArm']] *= .65
fg = quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]; spread = spreader(np.vstack(fg), len(vy)); sw, k = cols.weights(vy, (.03, .12)); base = hung(spread(base * (1 - k[:, None]), 10), sw, k); tr = cKDTree(cv.reshape(-1, 3)); near = lambda v, n=4: base[tr.query(v, k=n)[1]].mean(1)
for p in parts.values(): p['W'] = near(p['v'], 3)
# ---------- capucha caída: rollo alrededor del cuello con pico a la espalda ----------
def cowl(na, ns, fine):
    a = np.linspace(np.radians(15), 2 * np.pi - np.radians(15), na); bk = np.clip(-np.cos(a), 0, 1); sd = np.abs(np.sin(a)); rows = []; dk = []
    for s in np.linspace(0, 1, ns):  # sube pegada al cuello, dobla y cae sobre la capa
        up = .030 + .030 * bk ** .8 + .006 * sd; out = .046 + .030 * sd + .062 * bk ** 1.2; dn = .016 + .030 * sd + .175 * bk ** 2.2; r0 = .070 + .010 * bk; t = s * 2.2 - .5; ph = np.clip(s / .42, 0, 1) * np.pi / 2; q = np.clip((s - .42) / .58, 0, 1); r = r0 + out * (np.sin(ph) * .45 + .55 * sst(0, .85, q)); z = 1.452 + up * np.sin(np.clip(s / .30, 0, 1) * np.pi / 2) - dn * q ** 1.25
        fold = (.010 * np.sin(a * 5 + 3.1 * s + .5) + .005 * np.sin(a * 9 - 4 * s)) * np.sin(np.pi * np.clip(s * 1.1, 0, 1)) * (.35 + .65 * bk); r = r + fold; z = z + fold * .7; r *= 1 - .22 * np.exp(-((np.abs(a - np.pi) - 2.75) / .25) ** 2) * s; rows.append(np.stack([np.sin(a) * r * 1.04, -np.cos(a) * r + C0[1] + .012, z], -1)); dk.append(np.full(na, np.exp(-((s - .93) / .025) ** 2)))
    v = np.array(rows).reshape(-1, 3)
    if fine: v = v + normals(v, rows_faces(ns, na)) * (1.6 * mm * np.tanh(noise(v, (22, 22, 14), 1)) + 1.4 * mm * np.tanh(noise(v, (45, 45, 45), 2)))[:, None]
    return v, np.array(dk).ravel()
def pair(fn, na, ns, name, bone, imp, cen, lin=True, weight=None):  # cara de fuera y forro, la misma malla en los dos sentidos
    v, _ = fn(na, ns, False); f = orient(v, rows_faces(ns, na), cen); hv, dk = fn(na * 9, ns * 9, True); hf = orient(hv, rows_faces(ns * 9, na * 9), cen); u = np.stack([(f % na) / na * .62, (f // na) / (ns - 1) * .24], -1); W_ = rigid(bone, len(v)) if weight is None else weight(v)
    parts[name] = dict(mat='coat', kind='hood', v=v, f=f, n=normals(v, f), fuv=u, W=W_, imp=imp, hi=hi(hv, hf, dk))
    if lin: v2, _ = fn(max(na // 2, 9), max(ns // 2 + 1, 5), False); f2 = orient(v2, rows_faces(max(ns // 2 + 1, 5), max(na // 2, 9)), cen)[:, ::-1]; n2 = max(na // 2, 9); parts[name + '_in'] = dict(mat='coat', kind='lining', v=v2, f=f2, n=normals(v2, f2), fuv=np.stack([(f2 % n2) / n2 * .62, (f2 // n2) / max(ns // 2, 4) * .24], -1), W=rigid(bone, len(v2)) if weight is None else weight(v2), imp=imp * .6)
pair(cowl, 30, 9, 'hood', 'Bip01 Spine2', 1.0, V(0, .06, 1.38), lin=False)
# ---------- boina de fieltro (variante): ladeada, deja ver la cara, el pelo y el moño ----------
hv0 = H['v']; cap_ = hv0[(hv0[:, 2] > hv0[:, 2].max() - .085) & (hv0[:, 1] < .135)]; top = hv0[hv0[:, 1] < .12][:, 2].max(); y0, y1, hx = cap_[:, 1].min(), cap_[:, 1].max(), np.abs(cap_[:, 0]).max(); hc = V(0, (y0 + y1) / 2 + .004, top - .046); print('boina', hc.round(3), hx.round(3), y0.round(3), y1.round(3)); ta, tb = np.radians(-11), np.radians(13); RB = np.array([[np.cos(tb), 0, np.sin(tb)], [0, 1, 0], [-np.sin(tb), 0, np.cos(tb)]]) @ np.array([[1, 0, 0], [0, np.cos(ta), -np.sin(ta)], [0, np.sin(ta), np.cos(ta)]])
def beret(ns, nt, fine):
    s, th = np.meshgrid(np.linspace(0, 1, ns), np.linspace(0, 2 * np.pi, nt, endpoint=False), indexing='ij'); rx, ry = hx + .004, (y1 - y0) / 2 + .002; a, b = np.clip(s / .68, 0, 1), np.clip((s - .68) / .32, 0, 1); rad = 1.27 * np.sin(a * np.pi / 2) ** .9 * (1 - b) + b * (1.27 - .30 * sst(0, .8, b)); z = .050 * np.cos(a * np.pi / 2) ** .7 + .012 - .040 * sst(0, 1, b) + .006 * np.sin(th * 2 + .6) * a * (1 - b); x, y = np.cos(th) * rx * rad + .012 * (1 - b), np.sin(th) * ry * rad + .008 * (1 - b)
    if fine: q = np.stack([x, y, z], -1).reshape(-1, 3); w = (2.4 * mm * np.tanh(noise(q, (20, 20, 20), 1)) + .8 * mm * np.tanh(noise(q, (60, 60, 60), 2))).reshape(s.shape) * (1 - b); x, y, z = x + np.cos(th) * w * a, y + np.sin(th) * w * a, z + w * (1 - a * .6)
    return np.stack([x, y, z], -1).reshape(-1, 3) @ RB.T + hc, np.stack([s * np.cos(th), s * np.sin(th)], -1).reshape(-1, 2) * .16, (np.exp(-((s - .93) / .02) ** 2) * .8).ravel()
c, u1, _ = beret(9, 20, False); f = np.vstack([grid_faces(9, 20, True)[20:], [[20, 20 + (i + 1) % 20, 20 + i] for i in range(1, 19)]]); f = orient(c, f, hc - V(0, 0, .03)); hv, _, dk = beret(110, 240, True); parts['beret'] = dict(mat='coat', kind='felt', v=c, f=f, n=normals(c, f), fuv=u1[f], W=rigid('VarB', len(c)), imp=1.0, hi=hi(hv, orient(hv, grid_faces(110, 240, True), hc - V(0, 0, .03)), dk))
# ---------- cuello de la blusa y broche ----------
nk = H['v'][(H['v'][:, 2] > 1.40) & (H['v'][:, 2] < 1.52)]
def stand(nt, ns, fine):
    ph = np.linspace(0, 2 * np.pi, nt, endpoint=False); q16 = np.linspace(0, 2 * np.pi, 16, endpoint=False); rows = []
    for k in np.linspace(0, 1, ns):
        z = 1.432 + .058 * k; q = nk[np.abs(nk[:, 2] - z) < .022]; cy = np.median(q[:, 1]) if len(q) else .05; aa = np.arctan2(q[:, 0], q[:, 1] - cy); rr = np.hypot(q[:, 0], q[:, 1] - cy); rad = np.array([np.percentile(rr[c], 92) if (c := np.abs(np.angle(np.exp(1j * (aa - p)))) < .5).any() else .056 for p in q16]); rad = np.clip((rad + np.roll(rad, 1) + np.roll(rad, -1)) / 3, .045, .068); rad = np.interp(ph, np.r_[q16, 2 * np.pi], np.r_[rad, rad[0]]) + .0045 + .004 * np.sin(np.pi * k) + (.0008 * np.sin(ph * 40) if fine else 0); rows.append(np.stack([np.sin(ph) * rad, np.cos(ph) * rad + cy, np.full(nt, z) + .12 * np.cos(ph) * rad], -1))
    return np.array(rows).reshape(-1, 3), grid_faces(ns, nt, True)
v, f = stand(16, 4, False); hv, hf = stand(400, 40, True); f, hf = orient(v, f, V(0, .05, 1.46)), orient(hv, hf, V(0, .05, 1.46)); u = np.stack([(f % 16) / 16 * .40, (f // 16) / 3 * .06], -1); u[..., 0] += np.where(u[..., 0].max(1, keepdims=True) - u[..., 0] > .2, .40, 0); parts['stand'] = dict(mat='body', kind='blouse', v=v, f=f, n=normals(v, f), fuv=u, W=transfer(v), imp=.8, hi=hi(hv, hf))
def disc(c, nrm, r, nt=12): z = nrm / np.linalg.norm(nrm); x = np.cross(V(0, 0, 1), z); x /= np.linalg.norm(x); R = np.stack([x, np.cross(z, x), z], 1); v, f, u = lathe([(r, -.004), (r, .003), (r * .72, .006), (r * .12, .0075)], nt); f = np.vstack([f, [[3 * nt, 3 * nt + i, 3 * nt + i + 1] for i in range(1, nt - 1)]]); u = np.stack([v[f][..., 0], v[f][..., 1]], -1); return v @ R.T + c, orient(v, f, V(0, 0, -.004)), u
e0 = [cv[3, 1], cv[3, -2]]; gs = [disc(c + V(0, -.008, .002), V(c[0] * 3, -.25, .10), .017) for c in e0]; ch = np.linspace(e0[0], e0[1], 7) + V(0, -.017, 0) - np.outer(np.sin(np.linspace(0, np.pi, 7)), [0, .006, .016]); gs.append(tube(ch, .0042, 4)); v, f, u = cat(*gs); parts['clasp'] = dict(mat='body', kind='brass', v=v, f=f, n=normals(v, f), fuv=u, W=near(v), imp=1.0)
# ---------- farol, en el espacio de su hueso (Y arriba, origen en el asa) ----------
def lantern():
    Zs = lambda g: (g[0] @ np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0.]]), g[1], g[2]); nt = 10; out = {}; b0 = -.335  # base
    body = [lathe([(.0, b0), (.058, b0), (.064, b0 + .010), (.058, b0 + .034), (.044, b0 + .046)], nt), lathe([(.050, -.142), (.060, -.138), (.052, -.118), (.030, -.098), (.032, -.086), (.020, -.074), (.0, -.072)], nt)]
    for k in range(4): a = np.pi / 4 + k * np.pi / 2; x, y = np.cos(a) * .052, np.sin(a) * .052; body.append(tube([(x, y, b0 + .03), (x * 1.06, y * 1.06, -.215), (x, y, -.13)], .0042, 4))
    th = np.linspace(-.12, np.pi + .12, 9); body.append(tube(np.stack([np.cos(th) * .058, 0 * th, -.110 + .110 * np.clip(np.sin(th), 0, 1) ** .7], -1), .0034, 4)); out['lantern'] = Zs(cat(*body)); out['glass'] = Zs(lathe([(.040, b0 + .044), (.047, -.255), (.047, -.190), (.040, -.140)], nt)); out['roller'] = Zs(tube([(-.040, 0, .001), (0, 0, .001), (.040, 0, .001)], [.013, .0145, .013], 7)); return out
for n, (v, f, u) in lantern().items(): parts[n] = dict(mat='body', kind=dict(lantern='brass', glass='glass', roller='wood')[n], space='bone', v=v, f=f, n=normals(v, f), fuv=u, W=rigid('Lantern', len(v)), imp=.95 if n != 'glass' else .8)
parts['oar'] = oar_part()
# ---------- cuerpo: solo lo que se ve (la capa abierta enseña casi todo) ----------
v = B['v']; back = (v[:, 1] > .07) & (v[:, 2] > .95) & (np.abs(v[:, 0]) < .13); parts['body'] = skin_part('body', ~back[B['f']].all(1), .95); parts['head'] = skin_part('head', np.ones(len(H['f']), bool), 1.5)
cl = dict(coat=(.04, .10, .12), lining=(.36, .17, .11), hood=(.04, .10, .12), beret=(.1, .1, .1), stand=(.5, .45, .36), clasp=(.5, .3, .08), lantern=(.45, .28, .09), glass=(1, .6, .2), roller=(.2, .1, .05), oar=(.3, .16, .06)); cams = [((0, -4.6, 1.3), (-.1, 0, .88)), ((-3.3, -3.3, 1.5), (0, 0, .88)), ((4.6, 0, 1.3), (0, 0, .88)), ((1.5, 4.4, 1.6), (0, 0, .88))]
save(parts, COL, {}, cl, dict(low=('low', cams, (420, 800))), hide=('lining', 'oar'))
if '--b' in sys.argv: save(parts, COL, {}, cl, dict(lowb=('low', [((-.7, -1.9, 1.7), (0, 0, 1.45)), ((1.9, -.3, 1.7), (0, 0, 1.45)), ((.9, 1.7, 1.9), (0, 0, 1.45))], (560, 620))), hide=('lining', 'oar'))
save(parts, COL, {}, cl, dict(bust=('high', [((-.7, -1.9, 1.7), (0, 0, 1.45)), ((1.9, -.3, 1.7), (0, 0, 1.45)), ((.9, 1.7, 1.9), (0, 0, 1.45))], (560, 620))), hide=('lining', 'oar'))
