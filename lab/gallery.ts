import * as T from 'three/webgpu';
import { CharacterLibrary, ROCKETBOX_CATALOG, ROCKETBOX_CHARACTERS } from '../src/lib/characters';
import { LookWear } from '../src/features/findthem/realistic/wear';
import { fitScale, classifyBody, baseLook } from '../src/features/findthem/realistic/looks';
const W = innerWidth, H = innerHeight;
const r = new T.WebGPURenderer({ antialias: true, forceWebGL: true }); await r.init(); r.setSize(W, H); document.body.appendChild(r.domElement);
r.toneMapping = T.NeutralToneMapping;
const lite = new URLSearchParams(location.search).has('lite');
const lib = await CharacterLibrary.load(r, [...ROCKETBOX_CHARACTERS] as string[], { lite });
const scene = new T.Scene(); scene.background = new T.Color(0xa9bccb); scene.add(new T.HemisphereLight(0xffffff, 0x888877, 2.4)); const sun = new T.DirectionalLight(0xffffff, 2.2); sun.position.set(3, 6, 5); scene.add(sun);
const cam = new T.OrthographicCamera(); let chars: any[] = []; const wear = new LookWear(lib);
const L = document.getElementById('l')!;
const g = window as any;
g.table = () => ROCKETBOX_CATALOG.map((c) => { const b = wear.baseMeasure(c.id), m = wear.median(c.gender as any); return [c.id, b && m ? +(b.height / m.height).toFixed(3) : null, b && m ? +(b.width / m.width).toFixed(3) : null]; });
/** items: {id, clip, t, build, height, hat, glasses, yaw, w, h, tint, lod1} */
g.show = async (items: any[], cols: number, yaw = 0.5, cw = 1.3, ch = 2.15) => {
  for (const c of chars) { lib.release(c); } chars = []; L.innerHTML = '';
  const rows = Math.ceil(items.length / cols); { const h = Math.round((W * rows * ch) / (cols * cw)); r.setSize(W, h); document.body.style.height = h + 'px'; } const info: any[] = [];
  cam.left = 0; cam.right = cols * cw; cam.top = 0; cam.bottom = -rows * ch; cam.near = -50; cam.far = 50; cam.position.set(0, 0, 20); cam.rotation.set(0, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const fr = new T.Frustum(); fr.intersectsSphere = () => true;
  items.forEach((it, i) => {
    const c = lib.create(it.id, { lodDistance: 999, forceLod1: !!it.lod1 }), ci = ROCKETBOX_CATALOG.find((q) => q.id === it.id)!; chars.push(c); scene.add(c.root);
    let f = { h: 1, w: 1 }; const base = wear.baseMeasure(it.id), med = wear.median(ci.gender as any);
    if ((it.build || it.height) && base && med) f = fitScale(base, med, { build: it.build ?? 'medium', height: it.height ?? 'average' });
    if (it.w) f.w = it.w; if (it.h) f.h = it.h;
    if (f.h !== 1 || f.w !== 1) c.setBodyScale(f.h, f.w);
    if (it.tint) c.setOutfitTint(it.tint, undefined, it.gain);
    if (it.hat || it.glasses) wear.apply(c, { ...baseLook(ci as any, null), hat: it.hat ?? null, hatColor: 'red', glasses: it.glasses ?? 'none' } as any);
    const col = i % cols, row = Math.floor(i / cols);
    c.root.position.set((col + 0.5) * cw, -(row + 1) * ch + 0.12, 0); c.root.rotation.y = it.yaw ?? yaw; c.root.updateMatrixWorld(true);
    c.play(it.clip ?? 'idle', { fade: 0 }); (c as any).current.time = it.t ?? 0; c.update(0, cam, fr); (c as any).mixer.update(0); c.root.visible = true;
    const cl = base && med ? classifyBody({ height: base.height * f.h, width: base.width * f.w }, med) : {} as any;
    const b = document.createElement('b'); b.textContent = `${it.id.replace('adult-', '')} ${it.clip ?? ''} h${f.h.toFixed(2)} w${f.w.toFixed(2)} ${cl.height ?? '-'}/${cl.build ?? '-'}`; b.style.left = (col * W) / cols + 'px'; b.style.top = (row * r.domElement.clientHeight) / rows + 'px'; L.appendChild(b);
    info.push([it.id, f, cl]);
  });
  await r.renderAsync(scene, cam); await r.renderAsync(scene, cam); return info;
};
g.ready = true;
