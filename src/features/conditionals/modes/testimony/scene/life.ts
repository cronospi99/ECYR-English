/* The little that moves by itself: dust in the light of the lamps, a breath of steam, the hand of the clock and the writing on
   plates. One draw for each. */
import * as THREE from 'three';
import { Builder, random } from '../../../scene/builder';
import { BRASS } from '../../../scene/kit';
import { LAMP_GLSL, type Uniforms } from '../../../scene/materials';
import { assemble, type Mats } from '../../../scene/props';
import { plate, turned } from '../../../vault/solids';
import { BANK, BAY, BOOTH, CLOCK, LAMPS } from './layout';

/** Motes that drift around the lamps and in the cone over the desk. They live in the vertex shader. */
export function createDust(u: Uniforms, n: number) {
  const g = new THREE.BufferGeometry(), r = random(5), spots = [...LAMPS.filter((l) => l.group !== 'sea').map((l) => new THREE.Vector3(l.x, (l.y0 + l.y1) / 2, l.z + 0.9)), new THREE.Vector3(0, 3, 0.2), new THREE.Vector3(0, 5.6, -2)], uPx = { value: 800 };
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 4 }, r), 4));
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: u.uTime, uPx, uSpot: { value: spots }, uLampA: u.uLampA, uLampB: u.uLampB, uLampC: u.uLampC },
    vertexShader: `attribute vec4 s; uniform float uTime,uPx; uniform vec3 uSpot[${spots.length}]; varying vec3 vC; ${LAMP_GLSL}
      void main(){ vec3 p=uSpot[int(s.w*${(spots.length - 0.01).toFixed(2)})]+(s.xyz-.5)*vec3(4.2,3.4,2.6); p+=vec3(sin(uTime*.13+s.x*40.),sin(uTime*.09+s.y*50.)-.2,cos(uTime*.11+s.z*60.))*.45; float tw=.45+.55*sin(uTime*(.4+s.z)+s.x*90.);
        vC=(min(lampLight(p),vec3(1.1))*.24+vec3(.03,.032,.022))*max(tw,0.); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp((.012+.016*s.y)*uPx/-m.z,1.,3.2); }`,
    fragmentShader: 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; gl_FragColor=vec4(vC*(1.-d*d),1.); }',
  }));
  mesh.name = 'dust'; mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 5; return { mesh, uPx };
}
/** The thin hand that runs on the face of the clock. Origin in the middle of the face. */
export function buildSecond(mats: Mats) {
  const b = new Builder(false); b.add('metal', plate([[-0.005, -0.12], [0.005, -0.12], [0.003, 0.43], [-0.003, 0.43]], 0.005, 0.001), { color: [0.2, 0.03, 0.015], kind: -1 }); b.add('metal', turned([[0.02, 0], [0.02, 0.012], [0, 0.016]], 10, 0.002), { color: BRASS });
  const g = assemble(b, mats); g.name = 'second'; g.position.set(CLOCK.x, CLOCK.y, CLOCK.z + 0.196); return g;
}
/** A breath of steam: soft round points that rise and open. */
export function puffs(n = 44) {
  const g = new THREE.BufferGeometry(), seed = Float32Array.from({ length: n * 3 }, (_, i) => (Math.sin(i * 91.7 + 3) * 43758.5) % 1), uni = { uAt: { value: new THREE.Vector3() }, uAge: { value: 9 }, uSize: { value: 620 } }; g.setAttribute('position', new THREE.BufferAttribute(seed, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 99);
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: uni, vertexShader: 'uniform vec3 uAt; uniform float uAge,uSize; varying float vA; void main(){ vec3 s=position; float t=max(0.,uAge-abs(s.x)*.35), o=1.-exp(-t*3.); vec3 p=uAt+vec3(s.x*.9,abs(s.y)*.5+.25,s.z*.35+.25)*o*.9; p.y+=t*.35; vA=smoothstep(0.,.08,t)*exp(-t*1.9)*.15; vec4 q=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=uSize*(.22+.62*o)*projectionMatrix[1][1]*.5/-q.z; }', fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vec3(.62,.55,.44),vA*smoothstep(1.,0.,d)); }' })); mesh.visible = false;
  return { mesh, at(x: number, y: number, z: number) { uni.uAt.value.set(x, y, z); uni.uAge.value = 0; mesh.visible = true; }, step(dt: number) { uni.uAge.value += dt; if (uni.uAge.value > 2.6) mesh.visible = false; } };
}

/* Writing: one small sheet drawn here, and a mesh of plates that read from it. */
const SHEET = { w: 512, h: 128 }, ROWS = { h: 32 };
interface Sign { text: string; cell: readonly [x: number, y: number, w: number]; px: number }
const SIGNS: Sign[] = [
  { text: 'THE RECORDS ROOM', cell: [0, 0, 288], px: 25 }, { text: 'CLOSED', cell: [288, 0, 128], px: 27 }, { text: '1', cell: [416, 0, 24], px: 28 }, { text: '2', cell: [440, 0, 24], px: 28 }, { text: '3', cell: [464, 0, 24], px: 28 }, { text: '4', cell: [488, 0, 24], px: 28 },
  ...['FILES 1 – 20', 'FILES 21 – 40', 'FILES 41 – 60', 'FILES 61 – 80', 'FILES 81 – 100', 'FILES 101 – 120', 'FILES 121 – 140', 'FILES 141 – 160'].map((text, i) => ({ text, cell: [(i % 3) * 170, 32 * (1 + Math.floor(i / 3)), 170] as const, px: 21 })),
];
/** Raised letters. `uDim` darkens the sign of the closed booth when somebody is in it: that one is a mesh of the shutter. */
export function createSigns() {
  const c = document.createElement('canvas'); c.width = SHEET.w; c.height = SHEET.h; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const s of SIGNS) { x.font = `600 ${s.px}px Oswald, "Barlow Condensed", "Arial Narrow", "Liberation Sans Narrow", sans-serif`; x.fillText(s.text, s.cell[0] + s.cell[2] / 2, s.cell[1] + ROWS.h / 2 + 1, s.cell[2] - 6); }
  const map = new THREE.CanvasTexture(c); map.anisotropy = 4;
  const material = new THREE.ShaderMaterial({
    uniforms: { map: { value: map } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexColors: true,
    vertexShader: 'varying vec2 q; varying vec3 vC; void main(){ q=uv; vC=color; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D map; varying vec2 q; varying vec3 vC; void main(){ float a=texture2D(map,q).a; gl_FragColor=vec4(vC,a); }',
  });
  const mesh = (list: readonly (readonly [sign: number, x: number, y: number, z: number, h: number, color: readonly [number, number, number]])[]) => {
    const p: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
    for (const [k, cx, cy, cz, h, tint] of list) { const [u, v, w] = SIGNS[k].cell, hw = (h * w) / ROWS.h / 2, o = p.length / 3; for (const [a, e] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { p.push(cx + (a * 2 - 1) * hw, cy + (e - 0.5) * h, cz); uv.push((u + a * w) / SHEET.w, 1 - (v + (1 - e) * ROWS.h) / SHEET.h); col.push(...tint); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); const m = new THREE.Mesh(g, material); m.layers.set(1); m.name = 'signs'; return m;
  };
  const gold = [0.62, 0.42, 0.17] as const, ink = [0.02, 0.014, 0.008] as const, bw = (BANK.x1 - BANK.x0) / 4;
  const room = mesh([[0, 0, 4.43, -3.045, 0.27, gold], ...BOOTH.xs.map((x, i) => [2 + i, x, BOOTH.top + 0.072, BOOTH.front + 0.163, 0.13, ink] as const), ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((k) => [6 + (s < 0 ? 3 - k : 4 + k), s * (BANK.x0 + (k + 0.5) * bw), BAY.walk + 0.042, BANK.z + 1.146, 0.15, gold] as const))]);
  return { room, closed: () => mesh([[1, 0, 2.3, 0.113, 0.19, gold]]), dispose() { map.dispose(); material.dispose(); } };
}
