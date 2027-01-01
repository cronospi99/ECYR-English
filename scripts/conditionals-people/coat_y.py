# Impermeable: volumen por campos de distancia sobre el cuerpo + caída con la tela de Blender.
# Adapta scripts/sculpt/sailor.py de la skill game-creator (volumen, remalla, tela):
# Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT
# Cuerpo: Microsoft Rocketbox (MIT, Copyright (c) 2020 Microsoft).
import bpy, bmesh, mathutils, sys, numpy as np
from scipy.spatial import cKDTree
from sdf import *; from people import *; from pose import sculpt_pose
work = sys.argv[1]; HEM = .40; ZW = 1.02; ZB = 1.065  # bajo, talle y cinturón
rig, full, keep, W, P = sculpt_pose(work); names = [rig.names[k] for k in keep]; at = lambda n: W[names.index('Bip01 ' + n)][:3, 3].copy()
B, H = P['body'], P['head']; bv = np.vstack([B['v'], H['v']]); bf = np.vstack([B['f'], H['f'] + len(B['v'])])
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def obj(n, v, f): m = bpy.data.meshes.new(n); m.from_pydata(np.asarray(v, float).tolist(), [], np.asarray(f).tolist()); m.update(); m.validate(); o = bpy.data.objects.new(n, m); sc.collection.objects.link(o); return o
def act(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def apply(o, kind, **k):
    act(o); m = o.modifiers.new('m', kind); [setattr(m, a, b) for a, b in k.items()]; bpy.ops.object.modifier_apply(modifier='m')
def remesh(o, size, smooth): apply(o, 'REMESH', mode='VOXEL', voxel_size=size); apply(o, 'SMOOTH', iterations=smooth, factor=.5)
# muestras densas del torso y los brazos para medir la distancia al cuerpo
rng = np.random.default_rng(1); a, b, c = [B['v'][B['f'][:, i]] for i in range(3)]; ar = np.linalg.norm(np.cross(b - a, c - a), axis=1); pick = rng.choice(len(ar), 260000, p=ar / ar.sum()); u = rng.random((len(pick), 2)); u = np.where(u.sum(1, keepdims=True) > 1, 1 - u, u); S = a[pick] + (b - a)[pick] * u[:, :1] + (c - a)[pick] * u[:, 1:]
hands = [names.index(f'Bip01 {s} Hand') for s in 'LR']; hw = B['W'][:, hands].sum(1)[B['f'][pick]].mean(1); NK = at('Neck'); nd = np.hypot(S[:, 0], S[:, 1] - NK[1] + .0); S = S[(S[:, 2] > ZW - .12) & (hw < .4) & ~((nd < .118) & (S[:, 2] > 1.527))]
hp = H['v'][(H['v'][:, 2] < 1.60)]; S = np.vstack([S, hp[np.hypot(hp[:, 0], hp[:, 1] - NK[1]) < .085]])  # el cuello de la chaqueta de origen no cuenta
h = .011; ax, p = grid((-.72, -.34, HEM - .06), (.72, .34, 1.64), h); D = cKDTree(S).query(p.reshape(-1, 3), distance_upper_bound=.2, workers=-1)[0].reshape(p.shape[:-1]); D = np.minimum(D, .2)
off = .012 + .010 * np.clip((1.42 - p[..., 2]) / .12, 0, 1)  # hombros ceñidos, resto con holgura
R = su(D - off, cap(p, (0, .0, ZW), at('Spine2') + V(0, .01, 0), .125, .14), .02)  # la cápsula rellena el interior
for s in 'LR':
    U, F, K = at(f'{s} UpperArm'), at(f'{s} Forearm'), at(f'{s} Hand'); R = su(R, su(cap(p, U + (F - U) * .22, F, .064, .064), cap(p, F, K + (K - F) * .12, .066, .062), .03), .028)
z = p[..., 2]; k = np.clip((ZW + .02 - z) / (ZW - HEM), 0, 1); an = np.arctan2(p[..., 1], p[..., 0])
fold = k * (.013 * np.sin(an * 7 + 1.1 * np.sin(an * 2) + .6) + .008 * np.sin(an * 13 + 2)) * np.clip(np.abs(an + np.pi / 2) / .5, .15, 1)  # el frente, casi liso
rx, ry = .182 + .118 * k ** .9, .152 + .118 * k ** .9; q = np.sqrt((p[..., 0] / rx) ** 2 + ((p[..., 1] - .008 + .005 * k) / ry) ** 2); skirt = np.maximum((q - 1) * np.minimum(rx, ry) - fold, np.maximum(z - ZW - .1, HEM - .04 - z)); R = su(R, skirt, .06)
for x in (-1, 1): R = su(R, cap(p, (x * .17, .03, 1.462), (x * .035, .03, 1.512), .044, .052), .03)
g = np.exp(-((z - ZB) / .05) ** 2) * (np.abs(p[..., 0]) < .30); R = R + .014 * g  # entallado
v, f = mesh(ax, R, h); coat = obj('coat', v, f); remesh(coat, .017, 8)
bm = bmesh.new(); bm.from_mesh(coat.data); VV = mathutils.Vector
def cut(co, no, near):  # corte limpio: divide las caras por el plano y quita lo de fuera, solo en esa zona
    co, no = VV(co), VV(no).normalized(); fs = [x for x in bm.faces if near(x.calc_center_median())]; g = set(fs) | {e for x in fs for e in x.edges} | {w for x in fs for w in x.verts}
    bmesh.ops.bisect_plane(bm, geom=list(g), plane_co=co, plane_no=no, dist=.0005); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[x for x in bm.faces if near(x.calc_center_median()) and (x.calc_center_median() - co).dot(no) > 0], context='FACES')
cut((0, 0, HEM), (0, 0, -1), lambda c: c.z < HEM + .2); cut((0, NK[1], 1.552), (0, -.45, 1), lambda c: c.z > 1.46 and np.hypot(c.x, c.y - NK[1]) < .15)
for s in 'LR': K, F = VV(at(f'{s} Hand')), VV(at(f'{s} Forearm')); d = (K - F).normalized(); cut(K + d * .006, d, lambda c: (c - K).length < .2 and abs(c.x) > .3)
# solo la pieza mayor (la distancia sin signo puede dejar cáscaras interiores)
left = set(bm.verts); best = []
while left:
    st = [left.pop()]; comp = list(st)
    while st:
        for e in st.pop().link_edges:
            for w in e.verts:
                if w in left: left.discard(w); st.append(w); comp.append(w)
    if len(comp) > len(best): best = comp
best = set(best); bmesh.ops.delete(bm, geom=[x for x in bm.verts if x not in best], context='VERTS'); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.004); bmesh.ops.triangulate(bm, faces=[x for x in bm.faces if len(x.verts) > 4]); bm.to_mesh(coat.data); bm.free()
# colisión: el cuerpo, cerrado y algo suave
col = obj('body', bv, bf); act(col); remesh(col, .014, 2); act(col); bpy.ops.object.modifier_add(type='COLLISION'); col.collision.thickness_outer = .008; col.collision.cloth_friction = 9
rest = np.array([x.co for x in coat.data.vertices]); print('abrigo', len(rest), rest.min(0), rest.max(0))
def pin(c):
    if c.z > 1.51 and abs(c.x) < .11: return 1
    if abs(c.z - ZB) < .016 and abs(c.x) < .28: return 1
    if abs(c.x) < .012 and c.y < 0: return .12  # la botonadura mantiene el frente
    return 0
def cloth(o, frames, shrink, mass=.34, bend=12, tension=25):
    act(o); g = o.vertex_groups.new(name='pin')
    for i, x in enumerate(o.data.vertices):
        w = pin(x.co)
        if w > 0: g.add([i], w, 'REPLACE')
    m = o.modifiers.new('c', 'CLOTH'); s = m.settings; s.quality = 7; s.mass = mass; s.tension_stiffness = s.compression_stiffness = tension; s.shear_stiffness = 5; s.bending_stiffness = bend; s.air_damping = 2; s.vertex_group_mass = 'pin'; s.pin_stiffness = 1; s.shrink_min = shrink; s.tension_damping = 8; s.compression_damping = 8
    c = m.collision_settings; c.use_collision = True; c.distance_min = .006; c.collision_quality = 3; c.use_self_collision = True; c.self_distance_min = .005; sc.frame_start = 1; sc.frame_end = frames; m.point_cache.frame_end = frames
    for i in range(1, frames + 1): sc.frame_set(i)
    bpy.context.view_layer.update(); me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); return np.array([x.co for x in me.vertices])
done = cloth(coat, 48, -.032); EV = np.array([e.vertices[:] for e in coat.data.edges])
def soften(v, n, k=.5):
    deg = np.bincount(EV.ravel(), minlength=len(v))[:, None]; cnt = np.bincount(EV[[len(x.link_faces) == 1 for x in BE]].ravel(), minlength=len(v)) > 0
    for _ in range(n): s = np.zeros_like(v); np.add.at(s, EV[:, 0], v[EV[:, 1]]); np.add.at(s, EV[:, 1], v[EV[:, 0]]); v = np.where(cnt[:, None], v, v + k * (s / deg - v))
    return v
bm = bmesh.new(); bm.from_mesh(coat.data); bm.edges.ensure_lookup_table(); BE = list(bm.edges); BD = EV[[len(x.link_faces) == 1 for x in BE]]
def hemline(v, n):  # alisa los bordes a lo largo de sí mismos
    d = np.bincount(BD.ravel(), minlength=len(v))[:, None]
    for _ in range(n): s = np.zeros_like(v); np.add.at(s, BD[:, 0], v[BD[:, 1]]); np.add.at(s, BD[:, 1], v[BD[:, 0]]); v = np.where(d > 0, v + .5 * (s / np.maximum(d, 1) - v), v)
    return v
h4 = hemline(done, 4); cuffs = np.abs(rest[:, 0]) > .33; done = soften(np.where(cuffs[:, None], hemline(done, 16), h4), 4); fc = np.array([q for x in coat.data.polygons for q in ([x.vertices[0], x.vertices[1], x.vertices[2]], [x.vertices[0], x.vertices[2], x.vertices[3]] if len(x.vertices) > 3 else [0, 0, 0]) if q[0] != q[1]])
np.savez(work + '/coat.npz', rest=rest, v=done, f=fc); print('caída', np.abs(done - rest).max())
sk = [(P[k]['v'], P[k]['f'], (.5, .4, .3), .8, (P[k]['uv'], f'{work}/{k}_color.png')) for k in ('body', 'head')]
view(sk + [(done, fc, (.62, .36, .03), .42)], work + '/coat.jpg', [((0, -4.6, 1.3), (0, 0, .92)), ((-3.3, -3.3, 1.5), (0, 0, .92)), ((4.6, 0, 1.3), (0, 0, .92)), ((0, 4.6, 1.3), (0, 0, .92))], (460, 760), 62)
