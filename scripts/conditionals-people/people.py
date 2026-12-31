# Personajes de «Conditionals»: utilidades comunes (esqueleto Rocketbox en numpy, vistas rápidas).
# La vista adapta scripts/sculpt/view.py de la skill game-creator:
# Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT
# El cuerpo y los clips son de Microsoft Rocketbox (MIT, Copyright (c) 2020 Microsoft).
import json, re, numpy as np
Z2Y = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1.]])  # de Z arriba (escultura, frente -Y) a glTF (Y arriba, frente +Z)
Y2Z = Z2Y.T
TY = {'f4': np.float32, 'u4': np.uint32, 'u2': np.uint16, 'u1': np.uint8}
def quat(ax, deg): ax = np.asarray(ax, float); ax = ax / np.linalg.norm(ax); a = np.radians(deg) / 2; return np.r_[ax * np.sin(a), np.cos(a)]
def qmul(a, b):
    a, b = np.asarray(a, float), np.asarray(b, float); ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw*bx+ax*bw+ay*bz-az*by, aw*by-ax*bz+ay*bw+az*bx, aw*bz+ax*by-ay*bx+az*bw, aw*bw-ax*bx-ay*by-az*bz], -1)
def qinv(q): return np.asarray(q, float) * np.array([-1, -1, -1, 1.])
def qmat(q):
    q = np.asarray(q, float); q = q / np.linalg.norm(q, axis=-1, keepdims=True); x, y, z, w = np.moveaxis(q, -1, 0)
    return np.stack([1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w), 2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w), 2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)], -1).reshape(q.shape[:-1] + (3, 3))
def mquat(m):
    from scipy.spatial.transform import Rotation as R
    return R.from_matrix(m).as_quat()
def slerp(a, b, t):
    a, b = np.asarray(a, float), np.asarray(b, float); d = (a * b).sum(-1, keepdims=True); b = np.where(d < 0, -b, b); d = np.clip(np.abs(d), 0, 1); th = np.arccos(d); s = np.sin(th)
    t = np.asarray(t, float); t = t[..., None] if t.ndim else t
    r = np.where(s < 1e-5, a + (b - a) * t, (np.sin((1 - t) * th) * a + np.sin(t * th) * b) / np.maximum(s, 1e-9)); return r / np.linalg.norm(r, axis=-1, keepdims=True)
class Rig:
    def __init__(s, nodes): s.names = [n['name'] for n in nodes]; s.parent = [n['parent'] for n in nodes]; s.t = np.array([n['t'] for n in nodes], float); s.r = np.array([n['r'] for n in nodes], float); s.ix = {n: i for i, n in enumerate(s.names)}
    def copy(s): import copy; return copy.deepcopy(s)
    def world(s, t=None, r=None):  # matrices de mundo (Y arriba); admite un eje de fotogramas delante
        t = s.t if t is None else t; r = s.r if r is None else r; W = np.zeros(r.shape[:-2] + (len(s.names), 4, 4)); L = np.zeros_like(W); L[..., :3, :3] = qmat(r); L[..., :3, 3] = t; L[..., 3, 3] = 1
        for i, p in enumerate(s.parent): W[..., i, :, :] = L[..., i, :, :] if p < 0 else W[..., p, :, :] @ L[..., i, :, :]
        return W
    def turn(s, name, axis, deg):  # gira un hueso alrededor de un eje del mundo (Z arriba), con sus hijos
        i = s.ix[name]; W = s.world(); P = W[s.parent[i]][:3, :3]; a = P.T @ (Z2Y[:3, :3] @ np.asarray(axis, float)); s.r[i] = qmul(quat(a, deg), s.r[i])
def load(path):
    J = json.load(open(path + '.json')); B = open(path + '.bin', 'rb').read(); g = lambda a: np.frombuffer(B, TY[a['t']], a['n'], a['at']).copy(); return J, g
def body(work):
    J, g = load(work + '/body'); rig = Rig(J['nodes']); ibm = g(J['ibm']).reshape(-1, 4, 4).transpose(0, 2, 1); parts = {}
    for p in J['prims']: k = p['part'].split('_', 1)[1]; parts[k] = dict(v=g(p['pos']).reshape(-1, 3).astype(float), uv=g(p['uv']).reshape(-1, 2).astype(float), j=g(p['jnt']).reshape(-1, 4), w=g(p['wgt']).reshape(-1, 4).astype(float), f=g(p['idx']).reshape(-1, 3).astype(int), m={n: g(a).reshape(-1, 3).astype(float) for n, a in p['morphs'].items()})
    return rig, np.array(J['joints']), ibm, parts
def skin_mats(rig, joints, ibm, W=None): W = rig.world() if W is None else W; return Y2Z @ W[..., joints, :, :] @ ibm
def lbs(M, v, j, w): h = np.c_[v, np.ones(len(v))]; A = (M[j] * w[..., None, None]).sum(1); return np.einsum('nij,nj->ni', A, h)[:, :3], A[:, :3, :3]
def normals(v, f):
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); n = np.zeros_like(v); [np.add.at(n, f[:, i], fn) for i in range(3)]; return n / (np.linalg.norm(n, axis=1)[:, None] + 1e-12)
# ---------- vistas (Cycles) ----------
def view(items, out, cams, res=(520, 760), lens=60, samples=10, bg=(.30, .36, .5)):
    """items: [(v, f, color, rugosidad[, (uv, imagen)])]; cams: [(ojo, objetivo)]"""
    import bpy, mathutils, os; from PIL import Image
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    for k, it in enumerate(items):
        v, f, c, ro = it[:4]; m = bpy.data.meshes.new('m%d' % k); m.from_pydata(np.asarray(v).tolist(), [], np.asarray(f).tolist()); m.polygons.foreach_set('use_smooth', [True] * len(f)); o = bpy.data.objects.new('o%d' % k, m); sc.collection.objects.link(o)
        mt = bpy.data.materials.new('t%d' % k); mt.use_nodes = True; b = mt.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = ro; m.materials.append(mt)
        if len(it) > 4 and it[4] is not None:
            uv, img = it[4]; l = m.uv_layers.new(); fl = np.asarray(f).ravel(); u = np.asarray(uv)[fl].copy(); u[:, 1] = 1 - u[:, 1]; l.data.foreach_set('uv', u.astype(np.float32).ravel()); t = mt.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.abspath(img)); mt.node_tree.links.new(t.outputs[0], b.inputs['Base Color'])
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 4; l.angle = .05; lo = bpy.data.objects.new('s', l); lo.rotation_euler = (.95, .15, -.6); sc.collection.objects.link(lo); w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*bg, 1)
    c = bpy.data.cameras.new('c'); c.lens = lens; co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co
    sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = False; sc.render.resolution_x, sc.render.resolution_y = res; sc.view_settings.view_transform = 'Standard'; ims = []
    for i, (p, at) in enumerate(cams):
        co.location = p; co.rotation_euler = (mathutils.Vector(at) - mathutils.Vector(p)).to_track_quat('-Z', 'Y').to_euler(); q = f'/tmp/cp_view_{os.getpid()}_{i}.png'; sc.render.filepath = q; bpy.ops.render.render(write_still=True); ims.append(Image.open(q).convert('RGB')); os.remove(q)
    im = Image.new('RGB', (sum(x.width for x in ims), ims[0].height)); x = 0
    for q in ims: im.paste(q, (x, 0)); x += q.width
    im.save(out, quality=88)
