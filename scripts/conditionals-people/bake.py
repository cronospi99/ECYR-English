# Atlas del personaje: empaqueta las UV y hornea color, normales y ORM desde la malla de detalle (rayos) y desde las
# texturas Rocketbox (MIT, Copyright (c) 2020 Microsoft). El color del impermeable se guarda dividido por TINT:
# el juego lo multiplica con material.color, así dos personas comparten la descarga.
# Sombra suave por punto y grano adaptados de la skill game-creator (export.py, tex.py):
# Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT
import bpy, sys, pickle, json, numpy as np, trimesh
from PIL import Image; from scipy.ndimage import map_coordinates, gaussian_filter, distance_transform_edt
from trimesh.ray.ray_pyembree import RayMeshIntersector as RI
from people import *; from chars import cfg; import looks
Image.MAX_IMAGE_PIXELS = None
work = sys.argv[1]; N = int(sys.argv[2]) if len(sys.argv) > 2 else 1024
D = pickle.load(open(work + '/parts.pkl', 'rb')); PT = D['parts']; order = list(PT)
sst = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
_g = [np.random.default_rng(90 + s).normal(size=(32, 32, 32)).astype(np.float32) for s in range(5)]
nz = lambda p, sc, s=0: map_coordinates(_g[s], (np.asarray(p) * np.asarray(sc)).T % 32, order=1, mode='grid-wrap')
fbm = lambda p, sc, s=0: (nz(p, sc, s) + .5 * nz(p, np.asarray(sc) * 2.1, s + 1) + .25 * nz(p, np.asarray(sc) * 4.3, s + 2)) / 1.2
CFG = cfg(work); TINT = np.array(CFG['tint']); GAIN = CFG['gain']; ID = work.rstrip('/').split('/')[-1]  # color base de la ropa teñible (lineal) y margen sobre él
# ---------- empaquetado ----------
bpy.ops.wm.read_factory_settings(use_empty=True); allv, allf, allu, own = [], [], [], []; o0 = 0
for k in order:
    p = PT[k]; v, f, u = p['v'], p['f'], p['fuv'].copy(); a3 = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1).sum(); e1, e2 = u[:, 1] - u[:, 0], u[:, 2] - u[:, 0]; a2 = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]).sum(); s = np.sqrt(a3 / a2) * p['imp']
    if 'src' in p: u[..., 1] = 1 - u[..., 1]  # Blender mide V hacia arriba
    # vértices de malla separados por costura UV para que cada isla sea una pieza
    key = np.c_[f.reshape(-1), np.round(u.reshape(-1, 2) * 1e5)]; _, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); allv.append(v[f.reshape(-1)[ix]]); allf.append(inv.reshape(-1, 3) + o0); allu.append(u * s); own.append(np.full(len(f), len(own))); o0 += len(ix)
    p['uv_scale'] = s
AV, AF, AU, OW = map(np.concatenate, (allv, allf, allu, own)); m = bpy.data.meshes.new('a'); m.from_pydata(AV.tolist(), [], AF.tolist()); ob = bpy.data.objects.new('a', m); bpy.context.scene.collection.objects.link(ob); l = m.uv_layers.new(); l.data.foreach_set('uv', (AU * .12).astype(np.float32).ravel()); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, rotate_method='CARDINAL', scale=True, margin_method='FRACTION', margin=.0045, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
u = np.empty(len(m.loops) * 2, np.float32); m.uv_layers[0].data.foreach_get('uv', u); U = u.reshape(-1, 3, 2).astype(float); U[..., 1] = 1 - U[..., 1]; print('uv', U.min((0, 1)), U.max((0, 1)))
# ---------- rasterizado: triángulo y baricéntricas de cada texel ----------
tid = np.full((N, N), -1); bc = np.zeros((N, N, 3)); best = np.full((N, N), -1e9)
for t, q in enumerate(U * N - .5):
    x0, y0 = np.floor(q.min(0) - 1).astype(int).clip(0, N - 1); x1, y1 = np.ceil(q.max(0) + 1).astype(int).clip(0, N - 1); X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); a, b, c = q; d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
    if abs(d) < 1e-9: continue
    w1 = ((X - a[0]) * (c[1] - a[1]) - (Y - a[1]) * (c[0] - a[0])) / d; w2 = ((b[0] - a[0]) * (Y - a[1]) - (b[1] - a[1]) * (X - a[0])) / d; w = np.stack([1 - w1 - w2, w1, w2], -1); s = w.min(-1); sub = (slice(y0, y1 + 1), slice(x0, x1 + 1)); ok = (s > -.08) & (s > np.where(tid[sub] >= 0, np.minimum(best[sub], 0), -1e9)) & (best[sub] < 0); tid[sub] = np.where(ok, t, tid[sub]); best[sub] = np.where(ok, s, best[sub]); bc[sub] = np.where(ok[..., None], w, bc[sub])
print('atlas usado', round((tid >= 0).mean(), 3)); off = np.cumsum([0] + [len(PT[k]['f']) for k in order])
col = np.zeros((N, N, 3)); nrm = np.zeros((N, N, 3)); nrm[..., 2] = 1; orm = np.zeros((N, N, 3)); orm[..., 0] = 1; orm[..., 1] = .8; emi = np.zeros((N, N, 3))
def sample(img, uv): h, w = img.shape[:2]; c = np.stack([np.clip(uv[:, 1], 0, 1) * h - .5, np.clip(uv[:, 0], 0, 1) * w - .5]); return np.stack([map_coordinates(img[..., i], c, order=1, mode='nearest') for i in range(img.shape[2])], -1)
def tex(n, k): i = Image.open(f'{work}/{n}_{k}.png').convert('RGB'); s = i.size[0]; i = i.resize((1024, 1024), Image.LANCZOS) if s > 1024 else i; return np.asarray(i, np.float32) / 255
rng = np.random.default_rng(1); DIR = rng.normal(size=(64, 3)); DIR /= np.linalg.norm(DIR, axis=1)[:, None]
# oclusión: todo el personaje vestido (objetos de la mano y piezas de la variante, aparte)
ALONE = {k for k, p in PT.items() if p.get('space') or k in ('beard', 'beanie', 'beret')}
sc_v, sc_f, o0 = [], [], 0
for k in order:
    if k in ALONE: continue
    p = PT[k]; sc_v.append(p['v']); sc_f.append(p['f'] + o0); o0 += len(p['v'])
SCN = RI(trimesh.Trimesh(np.vstack(sc_v), np.vstack(sc_f), process=False))
def shade(R, p, n, reach):
    s, w = np.zeros((2, len(p)))
    for d in DIR: cs = n @ d; ix = np.where(cs > .05)[0]; l_, i_, _ = R.intersects_location(p[ix] + n[ix] * .004 + d * .004, np.tile(d, (len(ix), 1)), multiple_hits=False); q = np.full(len(ix), 1e9); q[i_] = np.linalg.norm(l_ - p[ix][i_], axis=1); s[ix] += cs[ix] * np.clip(q / reach, 0, 1) ** .7; w[ix] += cs[ix]
    return s / np.maximum(w, 1e-6)
for pi, k in enumerate(order):
    p = PT[k]; M = (tid >= off[pi]) & (tid < off[pi + 1]); t = tid[M] - off[pi]; b = np.clip(bc[M], 0, 1); b /= b.sum(1, keepdims=True); v, f, n = p['v'], p['f'], p['n']; P_ = (v[f[t]] * b[..., None]).sum(1); Ns = (n[f[t]] * b[..., None]).sum(1); Ns /= np.linalg.norm(Ns, axis=1)[:, None] + 1e-9
    # base tangente igual que la que three.js calcula con derivadas (por cara, sin atributo TANGENT)
    q = v[f]; uv = U[off[pi]:off[pi + 1]]; e1, e2 = q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]; d1, d2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]; det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; sg = np.sign(det)[:, None]; Tg = (e1 * d2[:, 1:] - e2 * d1[:, 1:]) * sg; Bg = (e2 * d1[:, :1] - e1 * d2[:, :1]) * sg; Tg /= np.linalg.norm(Tg, axis=1)[:, None] + 1e-12; Bg /= np.linalg.norm(Bg, axis=1)[:, None] + 1e-12; Tg, Bg = Tg[t], Bg[t]
    if 'src' not in p:
        h = p.get('hi') or dict(v=v, f=f, a=np.c_[np.zeros((len(v), 3)), v]); hn = normals(h['v'], h['f']); R = RI(trimesh.Trimesh(h['v'], h['f'], process=False)); gap = .016; hit = np.full(len(P_), -1); loc = P_.copy()
        for sgn in (-1, 1):
            ix = np.where(hit < 0)[0]
            if len(ix): l_, i_, ti = R.intersects_location(P_[ix] - sgn * Ns[ix] * gap, sgn * Ns[ix], multiple_hits=False); ok = np.linalg.norm(l_ - P_[ix][i_], axis=1) < gap * 1.9; hit[ix[i_[ok]]] = ti[ok]; loc[ix[i_[ok]]] = l_[ok]
        g = hit >= 0; print(k, 'texels', len(P_), 'sin rayo', (~g).mean().round(4)); tb = trimesh.triangles.points_to_barycentric(h['v'][h['f'][hit[g]]], loc[g]).clip(0, 1); Nh = Ns.copy(); Nh[g] = (hn[h['f'][hit[g]]] * tb[..., None]).sum(1); Nh /= np.linalg.norm(Nh, axis=1)[:, None]; Nh = np.where(((Nh * Ns).sum(1) < 0)[:, None], -Nh, Nh); A = np.zeros((len(P_), h['a'].shape[1])); A[g] = (h['a'][h['f'][hit[g]]] * tb[..., None]).sum(1); A[~g, 3:] = P_[~g]; Q = A[:, 3:]
        kd = p['kind']; ao = shade(R if p.get('space') else SCN, P_, Nh, .06 if p.get('space') else .22) if kd != 'oar' else np.ones(len(P_)); hf_ = shade(R, loc, Nh, .03) if kd in ('coat', 'hat', 'cape', 'hood', 'apron', 'tweed', 'knit', 'felt', 'can', 'canh') else np.ones(len(P_)); em = 0
        x, y, z = Q.T; grain = nz(Q, (420, 420, 420), 3)
        if kd in looks.CLOTH: c, ro, me, em = looks.CLOTH[kd](dict(Q=Q, loc=loc, A=A, ao=ao, hf=hf_, N=Nh, nz=nz, fbm=fbm, sst=sst, T=TINT * GAIN, id=ID, k=k))
        elif k in ('coat', 'hat'):
            dark, metal, horn = A[:, 0], A[:, 1], A[:, 2]; top = np.clip(Nh[:, 2], 0, 1); blot = fbm(Q, (9, 9, 7)); streak = nz(Q, (55, 55, 3.2), 1) + .6 * nz(Q, (110, 110, 5), 2); fine = fbm(Q, (60, 60, 60), 1)
            hem = (sst(.62, .40, z) if k == 'coat' else sst(.55, .92, np.hypot(x / .19, (y + .02) / .22))) * (.80 + .55 * np.tanh(blot * 1.2 + streak * .5)); from_sleeve = sst(1.08, .93, z) * (np.abs(x) > .33) if k == 'coat' else 0
            dirt = np.clip(.80 * np.clip(hem, 0, 1) + .40 * from_sleeve * np.clip(.6 + blot * .5, 0, 1) + .62 * dark + .62 * (1 - hf_) * 1.6 + .34 * np.clip(streak * .7 - .1, 0, 1) + .30 * np.clip(blot - .15, 0, 1), 0, .95)
            fade = np.clip(.35 * top + .22 * np.clip(fine, 0, 1) + .25 * sst(.05, .35, Nh[:, 2]) * np.clip(-blot, 0, 1), 0, 1)  # hombros y copa, desteñidos
            c = np.ones((len(P_), 3)) * (.93 + .07 * np.tanh(blot) + .02 * grain)[:, None]; c = c * (1 - fade[:, None] * np.array([.02, -.06, -.45])); c *= 1 - dirt[:, None] * np.array([.74, .80, .70])
            c = c * (1 - horn[:, None]) + horn[:, None] * np.array([.060, .036, .020]) / TINT * .9; c = c * (1 - metal[:, None]) + metal[:, None] * np.array([.42, .27, .11]) / TINT * (.75 + .25 * np.tanh(fine))[:, None]
            # mojado: base satinada, regueros y gotas brillantes, suciedad y bordes mates
            wet = np.clip(.5 + .5 * np.tanh(streak * .9 + blot * .5), 0, 1); dr = nz(Q, (150, 150, 120), 4); drop = np.clip((dr - 1.25) * 2.6, 0, 1) * np.clip(Nh[:, 2] + .55, 0, 1) * (1 - dirt); ro = .47 - .24 * wet + .30 * dirt + .05 * fine; ro = ro * (1 - drop) + .10 * drop; ro = np.where(horn > .5, .38, ro); ro = np.where(metal > .5, .42, ro); c *= 1 + .10 * drop[:, None]
            c *= (.52 + .48 * ao)[:, None] * (.62 + .38 * np.clip(hf_ * 1.15, 0, 1))[:, None]; me = metal * .85; c = c.clip(0, GAIN) / GAIN  # margen: el juego multiplica por TINT * GAIN
        elif k == 'collar': w = .5 + .5 * np.sin(np.arctan2(x, y - .012) * 2 * np.pi * .075 / .0065); c = np.array([.058, .030, .014]) * (.72 + .45 * w + .16 * np.tanh(fbm(Q, (30, 30, 30))))[:, None] * (.45 + .55 * ao)[:, None]; ro = .86 - .1 * w; me = 0 * ro
        elif k == 'roll': c = np.array([.030, .038, .055]) * (1 - .9 * A[:, 0] + .12 * grain)[:, None] * (.35 + .65 * ao)[:, None]; ro = np.full(len(P_), .92); me = 0 * ro
        else:  # remo: vetas a lo largo, puño gastado, pala mojada y oscura con la punta marcada
            y_ = loc[:, 1]; g1 = nz(loc, (90, 1.6, 90), 0); g2 = nz(loc, (260, 5, 260), 1); wetb = sst(-.55, -.80, y_ + .06 * np.tanh(g1)); c = np.array([.200, .118, .058]) * (1 + .26 * np.tanh(g1) + .16 * g2)[:, None]; hnd = np.exp(-((y_) / .16) ** 2) + np.exp(-((y_ - .5) / .12) ** 2); c *= (1 - .30 * hnd)[:, None]; c = c * (1 - .52 * wetb)[:, None]; tip = sst(-1.09, -1.12, y_); c = c * (1 - .5 * tip)[:, None]; ro = .62 - .24 * wetb - .12 * hnd + .06 * g2; me = 0 * ro
    else:
        uv0 = (p['fuv'][t] * b[..., None]).sum(1); c = lin(sample(tex(p['src'], 'color'), uv0)); sp = sample(tex(p['src'], 'specular'), uv0).mean(1); tn = sample(tex(p['src'], 'normal'), uv0) * 2 - 1; ao = shade(SCN, P_, Ns, .20); x, y, z = P_.T; Q = P_; me = np.zeros(len(P_)); lu = c @ [.3, .5, .2]
        # las normales Rocketbox están en la base de su UV original: a espacio de objeto y de ahí a la nueva
        o_ = p['fuv']; a1, a2 = o_[:, 1] - o_[:, 0], o_[:, 2] - o_[:, 0]; de = np.sign(a1[:, 0] * a2[:, 1] - a1[:, 1] * a2[:, 0])[:, None]; T0 = (e1 * a2[:, 1:] - e2 * a1[:, 1:]) * de; B0 = -(e2 * a1[:, :1] - e1 * a2[:, :1]) * de; T0 /= np.linalg.norm(T0, axis=1)[:, None] + 1e-12; B0 /= np.linalg.norm(B0, axis=1)[:, None] + 1e-12; Nh = T0[t] * tn[:, :1] + B0[t] * tn[:, 1:2] + Ns * np.clip(tn[:, 2:], .2, 1); Nh /= np.linalg.norm(Nh, axis=1)[:, None]
        em = 0
        if ID != 'watchman-y' or k == 'beard': c, ro, me, Nh = looks.skin(dict(ID=ID, k=p['kind'], c=c, sp=sp, ao=ao, P=P_, N=Nh, Ns=Ns, uv=uv0, lu=lu, fbm=fbm, nz=nz, sst=sst))
        elif k == 'head':
            c = c * np.array([.98, .97, .97]); c *= (.42 + .58 * ao)[:, None]; hair = (z > 1.62) & (lu < .09); ro = np.clip(.60 - .30 * sp, .36, .72); ro = np.where(hair, .62, ro); mouth = lu < .012; c = np.where(mouth[:, None], c * .6, c)
        else:
            blot = fbm(Q, (14, 14, 14)); sat = c[:, 0] / (c[:, 2] + .01); boot = (z < .42) & (sat > 6); glove = np.abs(x) > .3; cloth = ~boot & ~glove; d_ = lu / max(np.median(lu[boot]), 1e-3); mud = np.clip(sst(.13, .0, z) * (.6 + .5 * blot), 0, 1); cb = np.array([.020, .026, .020]) * (.5 + .5 * d_)[:, None] * (1 + .18 * blot)[:, None]; cb = cb * (1 - .6 * mud)[:, None] + np.array([.060, .043, .026]) * .6 * mud[:, None]; sole = boot & (lu < .02)
            dg = lu / max(np.median(lu[glove]), 1e-3); cg = np.array([.105, .052, .022]) * np.clip(dg, .2, 1.7)[:, None] * (1 + .2 * blot)[:, None]; c = np.where(boot[:, None], cb, np.where(glove[:, None], cg, c * np.array([.62, .70, .86]))); c *= (.4 + .6 * ao)[:, None]; ro = np.where(boot, .36 + .30 * mud + .06 * blot, np.where(glove, .68, .88))
    Nt = np.linalg.solve(np.stack([Tg, Bg, Ns], -1) + 1e-4 * np.eye(3), Nh[..., None])[..., 0]; Nt[:, 2] = np.clip(Nt[:, 2], .15, None); Nt /= np.linalg.norm(Nt, axis=1)[:, None]; col[M] = srgb(np.clip(c, 0, 1)); nrm[M] = Nt; emi[M] = srgb(np.clip(em, 0, 1)) if np.ndim(em) else 0; orm[M] = np.stack([.35 + .65 * ao, np.clip(ro, .08, 1), np.clip(me, 0, 1)], -1)
# relleno de bordes para los mipmaps
ix = distance_transform_edt(tid < 0, return_distances=False, return_indices=True); far = tid < 0; col, nrm, orm, emi = [a[ix[0], ix[1]] for a in (col, nrm, orm, emi)]
png = lambda a, n: Image.fromarray((a.clip(0, 1) * 255 + .5).astype(np.uint8)).save(f'{work}/{n}.png')
png(col, 'at_color'); png(np.stack([nrm[..., 0] * .5 + .5, .5 - nrm[..., 1] * .5, nrm[..., 2] * .5 + .5], -1), 'at_normal'); png(orm, 'at_orm'); png(emi, 'at_emit') if emi.any() else None
# ---------- mallas para el juego (Y arriba) ----------
R3 = Z2Y[:3, :3]; W = D['W']; ibm = np.linalg.inv(Z2Y @ np.vstack([W] + [Y2Z[None]] * len(CFG['props']) + [D['SW'], D['VW']])); bones = D['names']; blob, meta = [], dict(bones=bones, tint=(TINT * GAIN).tolist(), parts=[], ibm=None); n_ = 0
def add(a, ty): global n_; a = np.ascontiguousarray(a, ty); at = n_; b = a.tobytes(); blob.append(b); n_ += len(b); return dict(at=at, n=a.size, t={'<f4': 'f4', '<u4': 'u4'}[a.dtype.str])
meta['ibm'] = add((ibm).transpose(0, 2, 1), '<f4')
for pi, k in enumerate(order):
    p = PT[k]; f = p['f']; uv = U[off[pi]:off[pi + 1]]; key = np.c_[f.reshape(-1), np.round(uv.reshape(-1, 2) * 65536)]; _, ix, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); vi = f.reshape(-1)[ix]; Rr = np.eye(3) if p.get('space') else R3; w = p['W'][vi]; top = np.argsort(-w, 1)[:, :4]; tw = np.take_along_axis(w, top, 1); tw /= tw.sum(1, keepdims=True)
    e = dict(name=k, mat=p['mat'], kind=p['kind'], pos=add(p['v'][vi] @ Rr.T, '<f4'), nrm=add(p['n'][vi] @ Rr.T, '<f4'), uv=add(uv.reshape(-1, 2)[ix], '<f4'), jnt=add(top, '<u4'), wgt=add(tw, '<f4'), idx=add(inv, '<u4'), morphs={q: add(d[vi] @ R3.T, '<f4') for q, d in p.get('m', {}).items()}); meta['parts'].append(e)
meta.update(id=ID, double=CFG['double'], gain=GAIN, props=CFG['props'], vars=list(CFG['vars']))
open(work + '/char.bin', 'wb').write(b''.join(blob)); json.dump(meta, open(work + '/char.json', 'w'))

if '--view' in sys.argv:  # vista rápida con el atlas ya horneado
    it = []; hide = sys.argv[sys.argv.index('--view') + 1].split(',')
    for pi, k in enumerate(order):
        if k in hide: continue
        p = PT[k]; q = p['v'][p['f']].reshape(-1, 3); q = np.c_[q[:, 0] - .62, -q[:, 2], q[:, 1] + 1.17] if p.get('space') else q; it.append((q, np.arange(len(q)).reshape(-1, 3), (.5, .4, .3), .7, (U[off[pi]:off[pi + 1]].reshape(-1, 2), f'{work}/at_color.png')))
    view(it, f'{work}/baked.jpg', [((-1.5, -4.4, 1.6), (-.1, 0, .9)), ((-.7, -1.9, 1.75), (0, 0, 1.45)), ((2.6, 3.6, 1.7), (0, 0, .9))], (620, 820), 62)
