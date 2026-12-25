// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha)
// SPDX-License-Identifier: MIT
// id: er-5c360d91
// The city: the wet street with its reflection, buildings, signs, lamps, cables and the hill of lights.
import { THREE, SKY, LOT, LAMP, EDGE, WALL, cx, ry, dcx, dry, hash, random, clamp, lerp } from './engine.js';

export const cellOf = z => Math.floor(-z / LOT + .5), cellZ = c => -c * LOT, isCross = c => ((c % 9) + 9) % 9 === 4;
const ROADV = 'uniform float uMirror,uTime;';
const dummy = new THREE.Object3D(), tint = new THREE.Color();

// ---------- the reflection: the whole street drawn a second time, upside down, from the same eye ----------
export function createMirror(world) {
  const { renderer, scene, camera, uniforms } = world, gl = renderer.getContext(), real = gl.frontFace, skip = []; let rt = null, turned = false, last = gl.CCW;
  gl.frontFace = m => { last = m; real.call(gl, turned ? (m === gl.CW ? gl.CCW : gl.CW) : m); };
  const at = { uWet: { value: null }, uRes: { value: new THREE.Vector2(1, 1) } };
  world.before = (W, H) => {
    const w = Math.max(8, W >> 1), h = Math.max(8, H >> 1);
    if (!rt || rt.width !== w || rt.height !== h) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); at.uWet.value = null; }
    at.uRes.value.set(W, H); const was = skip.map(o => o.visible); skip.forEach(o => o.visible = false);
    uniforms.uMirror.value = 1; turned = true; gl.frontFace(last); renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null);
    uniforms.uMirror.value = 0; turned = false; gl.frontFace(last); renderer.shadowMap.autoUpdate = true; skip.forEach((o, i) => o.visible = was[i]); at.uWet.value = rt.texture;
  };
  return { uniforms: at, skip };
}

// ---------- the street ----------
export function createStreet(world, mirror) {
  const X = [-190, -90, -45, -20, -WALL, -10.6, -EDGE - .2, -EDGE - .02, -EDGE, -6.8, -3.4, 0, 3.4, 6.8, EDGE, EDGE + .02, EDGE + .2, 10.6, WALL, 20, 45, 90, 190], Z = []; for (let z = 48; z > -1000; z -= z > -90 ? 1.5 : z > -300 ? 3 : 12) Z.push(z);
  const p = [], ix = [], n = X.length; for (const z of Z) for (const x of X) p.push(x, 0, z); for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; ix.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix);
  const u = { uZ0: { value: 0 }, uZone: { value: new THREE.Vector4(0, 0, 0, 0) }, ...mirror.uniforms };
  const mat = world.material(new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide }), { city: false, uniforms: u, attributes: 'uniform float uZ0;', vars: 'varying float vOff;',
    vertex: `{ float z=uZ0+position.z, o=position.x, c=floor(-z/18.+.5), m=mod(c,9.), f=abs(-z-18.*c); float open=(m>3.5&&m<4.5)?smoothstep(8.6,7.2,f):0.; vOff=o; transformed=vec3(cx(z)+o,ry(z)+.17*step(9.31,abs(o))*(1.-open),z); }`,
    pars: `uniform sampler2D uWet; uniform vec2 uRes; uniform vec4 uZone; float gRoad,gPud,gPx,gWalk;
      vec2 ripple(vec2 p, float size, float speed){ vec2 q=p/size, i=floor(q), f=fract(q)-.5; float h=h21(i), t=fract(uTime*speed+h*7.); vec2 o=(vec2(h21(i+3.1),h21(i+8.7))-.5)*.5; vec2 d=f-o; float r=length(d), w=sin((r-t*.42)*70.)*smoothstep(.07,.0,abs(r-t*.42))*(1.-t); return d/max(r,.01)*w; }`,
    color: `{ vec2 p=vec2(vOff,vWP.z); float a=abs(vOff), z=vWP.z; gPx=max(length(fwidth(p)),1e-3); float c=floor(-z/18.+.5), m=mod(c,9.), f=abs(-z-18.*c), open=(m>3.5&&m<4.5)?1.-step(7.9,f):0.; float zc=18.*(9.*floor((-z/18.-4.)/9.+.5)+4.), dc=abs(-z-zc);
      gRoad=max(1.-step(9.3,a),open); gWalk=(1.-gRoad)*step(a,12.7); float fine=smoothstep(.05,.008,gPx), mid=smoothstep(.35,.06,gPx);
      float big=fbm(p*vec2(.16,.07)), grit=mix(.5,h21(floor(p*46.)),fine), wheel=exp(-pow((abs(abs(mod(vOff+20.4,3.4)-1.7)-.0)-.85)*2.6,2.));
      vec3 asphalt=vec3(.030,.032,.036)*(.62+.55*big+.45*grit)*(1.-.22*wheel);
      vec2 pq=floor(p/vec2(3.4,11.)), pf=fract(p/vec2(3.4,11.)); float pt=step(.80,h21(pq+4.)); vec2 pe=min(pf,1.-pf)*vec2(3.4,11.); asphalt*=1.-.38*pt*step(.12,min(pe.x,pe.y)); asphalt*=1.-.6*pt*smoothstep(.05,.0,abs(min(pe.x,pe.y)-.12))*mid; // patched holes and their tar
      float cr=abs(vnoise(p*vec2(.8,.5)+vnoise(p*2.4)*.7)-.5); asphalt*=1.-.55*smoothstep(.016,.0,cr)*mid*step(.45,vnoise(p*.11+7.));
      { vec2 h=p-vec2(1.7,floor(p.y/47.)*47.+20.); float r=length(h); asphalt=mix(asphalt,vec3(.055)*(.6+.5*step(.5,fract(h.x*6.))*step(.5,fract(h.y*6.))),smoothstep(.42,.40,r)); asphalt*=1.-.7*smoothstep(.04,.0,abs(r-.42)); }
      float worn=smoothstep(.20,.62,vnoise(p*vec2(3.1,1.3))+.35*grit+.10), line=0.; float s=max(gPx,.012), clear=step(9.4,dc);
      line=max(line,smoothstep(.065+s,.065-s,abs(a-3.4))*step(fract(z/9.),.42)*clear); vec3 ink=vec3(.60,.58,.52);
      line=max(line,smoothstep(.05+s,.05-s,abs(a-6.8))*.55*clear*step(fract(z/3.),.5));
      line=max(line,step(9.4,dc)*step(dc,12.4)*step(a,8.9)*smoothstep(.02,.10,abs(fract(vOff/1.25)-.5)-.22)); line=max(line,step(13.4,dc)*step(dc,13.9)*step(a,6.8)*step(0.,vOff*sign(-z-zc)*-1.));
      float yel=smoothstep(.055+s,.055-s,abs(a-.15))*clear; asphalt=mix(asphalt,ink,line*worn*.85); asphalt=mix(asphalt,vec3(.62,.36,.035),yel*worn*.9);
      { float dz=z-uZone.x, side=vOff*uZone.y, in_=step(abs(dz),uZone.z)*step(3.9,side)*step(side,9.25); float edge=max(step(uZone.z-.35,abs(dz)),max(step(side,4.2),step(8.95,side))), stripe=step(.5,fract((side+dz)*.42-uTime*.9)); gSpec=vec3(1.,.13,.045)*in_*max(edge*.55,stripe*.13)*uZone.w; }
      vec2 tl=abs(fract(p/vec2(1.65,1.5))-.5); vec3 slab=vec3(.105,.10,.092)*(.6+.35*big+.22*h21(floor(p/vec2(1.65,1.5)))+.25*grit)*(1.-.5*mid*smoothstep(.478,.492,max(tl.x,tl.y)))*(1.-.35*smoothstep(.55,.7,vnoise(p*1.7)));
      float curb=step(9.3,a)*step(a,9.54); slab=mix(slab,mix(vec3(.16),vec3(.50,.29,.03),step(.45,h21(vec2(c,sign(vOff)))))*(.6+.6*grit),curb); 
      diffuseColor.rgb=mix(slab,asphalt,gRoad); if(a>12.7&&open<.5) diffuseColor.rgb=vec3(.02);
      gPud=smoothstep(.50,.60,fbm(p*vec2(.21,.12)+2.)+.10*smoothstep(7.2,9.1,a)*gRoad-.03*line)*mix(.75,1.,gRoad)*step(a,12.7); }`,
    normal: 'normal=normalize((viewMatrix*vec4(normalize(vec3(0.,1.,-dry(vWP.z))),0.)).xyz);',
    light: `{ vec3 glow=gSpec, v=vWP-cameraPosition; float d=length(v); vec3 e=-v/d, N=normalize(vec3(0.,1.,-dry(vWP.z))); vec2 p=vec2(vOff,vWP.z); float near=smoothstep(26.,5.,d);
      vec2 b=(vec2(vnoise(p*9.),vnoise(p*9.+40.))-.5)*.35*(1.-gPud)*near; b+=(ripple(p,.42,1.35)+ripple(p+7.3,.31,1.7))*(.10+.32*gPud)*near; b+=(vec2(vnoise(p*1.3+uTime*.5),vnoise(p*1.3+30.-uTime*.4))-.5)*.05*gPud;
      vec3 n=normalize(N+vec3(b.x,0.,b.y)); outgoingLight+=diffuseColor.rgb*city(vWP,n,e,60.)*.62; vec3 spec=gSpec;
      vec2 uv=gl_FragCoord.xy/uRes, dist=(viewMatrix*vec4(b.x,0.,b.y,0.)).xy; float rough=1.-gPud, spread=mix(.006,.105,rough)*smoothstep(1.,9.,d), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); vec3 r=vec3(0.); float w=0.;
      uv+=vec2(dist.x*.10,dist.y*.16)*(.35+.65*gPud); // the reflection stretches down the street where the asphalt is rough and stands still in the puddles
      for(int i=0;i<9;i++){ float t=(float(i)+j)/9.*2.-1., k=1.-t*t*.8; vec2 q=uv+vec2(t*spread*.05,t*spread); vec3 s_=min(textureLod(uWet,clamp(q,.002,.998),.15+rough*2.3).rgb,vec3(14.)); r+=s_*k; w+=k; } r/=w;
      float c=max(dot(e,n),0.), F=mix(.07,1.,pow(1.-c,3.4))*mix(.50,1.,gPud)*mix(.45,1.,gRoad);
      outgoingLight=outgoingLight*(1.-F*.5)+r*F+spec*.035*rough+glow*(.55+.25*sin(uTime*5.)); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.receiveShadow = true; world.scene.add(mesh); mirror.skip.push(mesh);
  return { mesh, zone: u.uZone.value, update(z) { u.uZ0.value = Math.round(z / 3) * 3; } };
}

// ---------- buildings: flat walls with their size in metres; the material draws the windows and the rooms behind them ----------
// kind: 0 plaster, 1 windows, 2 shops, 3 roof and metal, 4 railing, 5 lit tube, 6 awning, 7 water tank
function builder() {
  const P = [], N = [], F = [], I = [];
  const quad = (a, b, c, d, n, k, u0, u1, v0, v1) => { const i = P.length / 3; P.push(...a, ...b, ...c, ...d); for (let j = 0; j < 4; j++) N.push(...n); F.push(u0, v0, k, u1, v0, k, u1, v1, k, u0, v1, k); I.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  const box = (x0, x1, y0, y1, z0, z1, k = 0, side = k, top = 3) => {
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], k, x0, x1, y0, y1); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], side, -x1, -x0, y0, y1);
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], side, -z1, -z0, y0, y1); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], side, z0, z1, y0, y1);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], top, x0, x1, z0, z1); if (y0 > .5) quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], k === 5 ? 5 : 3, x0, x1, z0, z1); };
  const drum = (x, y, z, r, h, k = 7) => { const n = 12; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, A = [Math.sin(a), Math.cos(a)], B = [Math.sin(b), Math.cos(b)]; quad([x + A[0] * r, y, z + A[1] * r], [x + B[0] * r, y, z + B[1] * r], [x + B[0] * r, y + h, z + B[1] * r], [x + A[0] * r, y + h, z + A[1] * r], [(A[0] + B[0]) / 2, 0, (A[1] + B[1]) / 2], k, a * r, b * r, y, y + h); quad([x + A[0] * r, y + h, z + A[1] * r], [x + B[0] * r, y + h, z + B[1] * r], [x + B[0] * r * .35, y + h + r * .4, z + B[1] * r * .35], [x + A[0] * r * .35, y + h + r * .4, z + A[1] * r * .35], [A[0] * .5, .86, A[1] * .5], k, 0, 1, 0, 1); } };
  const slope = (x0, x1, y0, y1, z0, z1, k = 6) => { const n = [0, z1 - z0, y1 - y0], l = Math.hypot(...n); quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z0], [x0, y1, z0], n.map(v => v / l), k, x0, x1, 0, 1); quad([x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], n.map(v => -v / l), k, x1, x0, 0, 1); quad([x0, y0 - .3, z1], [x1, y0 - .3, z1], [x1, y0, z1], [x0, y0, z1], [0, 0, 1], k, x0, x1, -.3, 0); };
  return { box, drum, slope, quad, done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('fac', new THREE.Float32BufferAttribute(F, 3)); g.setIndex(I); return g; } };
}
const FLOOR = 3.1, BASE = 4.2;
function house(seed, floors) {
  const b = builder(), r = random(seed), W = 8.9, D = 15, top = BASE + floors * FLOOR, set = r() < .35 && floors > 3 ? 2 + Math.floor(r() * 2) : 0; // set: upper floors stepped back
  b.box(-W, W, -3.5, 0, -D, .05, 0); b.box(-W, W, 0, BASE, -D, 0, 2, 0); const cut = set ? BASE + (floors - set) * FLOOR : top; b.box(-W, W, BASE, cut, -D, 0, 1); if (set) b.box(-W + 1.5, W - 1.5, cut, top, -D, -3.2, 1);
  b.box(-W - .02, W + .02, BASE - .28, BASE + .02, -.4, .32, 0); b.box(-W, W, cut, cut + .75, -.25, .14, 0); b.box(-W, W, cut + .75, cut + .9, -.35, .26, 0); for (const s of [-1, 1]) b.box(s * W - .18, s * W + .18, cut, cut + .75, -D, 0, 0);
  for (let i = 0; i <= 4; i++) if (r() < .8 || i % 4 === 0) { const x = -8.7 + i * 4.35; b.box(x - .22, x + .22, 0, i % 2 ? BASE - .3 : cut, -.1, .2, 0); }
  const style = r(), bays = Math.floor(W * 2 / 2.9); for (let f = 0; f < floors - set; f++) { const y = BASE + f * FLOOR; if (style < .4) b.box(-W, W, y - .1, y + .08, -.05, .14, 0);
    for (let i = 0; i < bays && f; i++) { const x = (Math.floor(-W / 2.9) + .5 + i + (W % 2.9 ? 0 : 0)) * 2.9 + 2.9; if (x > W - 1.3 || x < -W + 1.3) continue; const k = r(); if (style > .3 && (k < .34 || style > .82)) { b.box(x - 1.25, x + 1.25, y - .06, y + .12, 0, 1.05, 0); b.box(x - 1.22, x + 1.22, y + .12, y + 1.05, .98, 1.02, 4); for (const s of [-1, 1]) b.box(x + s * 1.21 - .02, x + s * 1.21 + .02, y + .12, y + 1.05, .02, 1.0, 4); if (r() < .4) b.box(x - .9 + r() * .8, x - .5 + r() * .9, y + .12, y + .5, .5, .85, 7); } else if (k > .84) b.box(x - .42, x + .42, y + .12, y + .66, .02, .48, 7); } }
  for (let i = 0; i < 4; i++) { const x = -6.6 + i * 4.4, k = r(); if (k < .5) b.slope(x - 2.05, x + 2.05, 2.75, 3.55, .05, 1.7); if (k > .3) b.box(x - 1.9, x + 1.9, 3.62, 3.7, .1, .16, 5); }
  const n = 1 + Math.floor(r() * 3); for (let i = 0; i < n; i++) { const x = -6 + r() * 11, z = -2.5 - r() * 8 - (set ? 2 : 0), h = .8 + r() * 1.2; b.box(x - .9, x + .9, top, top + h, z - .9, z + .9, 0); b.drum(x, top + h, z, .75, 1.5); } // water tanks, on every roof
  b.box(3, 6.5, top, top + 2.5, -9, -5.5, 0); b.box(-.03, .03, top, top + 5.5, -6, -5.94, 3); b.box(-1, 1, top + 4.7, top + 4.74, -6, -5.96, 3); b.box(-.7, .7, top + 5.1, top + 5.14, -6, -5.96, 3); return b.done();
}
function tower(seed, floors) { const b = builder(), r = random(seed), w = 8 + r() * 3, d = 8 + r() * 2, t = BASE + floors * FLOOR; b.box(-w, w, -6, t, -d, d, 1); b.box(-w - .3, w + .3, t, t + 1.2, -d - .3, d + .3, 0); b.box(-w * .5, w * .5, t + 1.2, t + 6, -d * .5, d * .5, 0); b.box(-.12, .12, t + 6, t + 16, -.12, .12, 3); b.box(-.35, .35, t + 16, t + 16.7, -.35, .35, 8); if (r() < .6) for (const s of [-1, 1]) b.box(s * w - .3, s * w + .3, 6, t, d, d + .35, 0); return b.done(); }
function stall() { const b = builder(); b.box(-1.3, 1.3, .35, 1.05, -.55, .55, 6); b.box(-1.45, 1.45, 1.05, 1.13, -.7, .7, 3); b.box(-.9, .1, 1.13, 1.38, -.35, .35, 3); b.slope(-1.7, 1.7, 2.35, 2.7, 0, 1.15); b.box(-1.7, 1.7, 2.66, 2.72, -1.1, .05, 6); for (const x of [-1.55, 1.55]) for (const z of [-.95, .95]) b.box(x - .025, x + .025, 0, 2.5, z - .025, z + .025, 3); b.box(-1.4, 1.4, 2.27, 2.33, .3, .36, 5); b.box(-1.4, 1.4, 2.4, 2.46, -.6, -.54, 5); b.drum(1.05, 1.13, .1, .13, .3); for (const x of [-1, 1]) b.box(x * .9 - .28, x * .9 + .28, 0, .42, -.05, .05, 7); return b.done(); }

const PAINT = [[.42, .22, .09], [.36, .11, .06], [.10, .24, .25], [.46, .40, .30], [.12, .17, .28], [.30, .14, .10], [.22, .32, .24], [.44, .30, .20], [.30, .28, .27], [.50, .34, .10]];
export function createBuildings(world, mirror) {
  const mat = world.material(new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.FrontSide }), { gloss: .03, attributes: 'attribute vec3 fac;', vars: 'varying vec3 vFac,vLot;',
    vertex: `vFac=fac; { vec4 o=instanceMatrix[3]; float wz=(instanceMatrix*vec4(transformed,1.)).z; vLot=vec3(floor(-o.z/18.+.5),o.x<cx(o.z)?-1.:1.,floor(o.x*.2)); if(fac.z<7.5) transformed.y+=(ry(wz)-ry(o.z))*(1.-smoothstep(0.,4.,transformed.y)); }`,
    pars: `vec3 gE=vec3(0.); float gGlass=0.;
      // A room behind each window, found by following the eye's ray to its walls. No geometry at all.
      vec3 room(vec2 q, vec3 r, vec3 size, out vec3 hit){ vec3 p=vec3(q,0.), t=(mix(vec3(0.),size,step(vec3(0.),r))-p)/(r+1e-5*sign(r+1e-9)); float k=min(t.x,min(t.y,t.z)); hit=p+r*k; return vec3(k==t.x,k==t.y,k==t.z); }`,
    color: `{ float k=floor(vFac.z+.5), u=vFac.x, v=vFac.y; vec3 N=inverseTransformDirection(normalize(vNormal),viewMatrix), U=normalize(cross(vec3(0.,1.,0.),N)+1e-5), e=normalize(vWP-cameraPosition), r=vec3(dot(e,U),e.y,max(-dot(e,N),.02)); vec2 lot=floor(vLot.xy+.5); float id=h21(lot+floor(vLot.z+.5)*3.7), px=max(length(fwidth(vFac.xy)),.002);
      vec3 wall=diffuseColor.rgb*(.70+.5*fbm(vec2(u,v)*.35+id*9.))*(1.-.35*smoothstep(.5,.75,vnoise(vec2(u*2.3,v*.22)+id*40.))); // rain has run down the plaster
      if(k<.5) diffuseColor.rgb=wall*1.12+.012;
      else if(k<1.5){ vec2 g=vec2(u/2.9,(v-4.2)/3.1), c=floor(g), f=fract(g); float h=h21(c+id*91.), h2=h21(c*1.7+id*37.+3.), style=h21(lot+17.); vec2 lo=style<.35?vec2(.22,.26):style<.7?vec2(.10,.22):vec2(.03,.16), hi=vec2(1.-lo.x,style<.7?.84:.9); vec2 a=smoothstep(lo-px*.3,lo+px*.3,f)*smoothstep(hi+px*.3,hi-px*.3,f); float win=a.x*a.y; vec2 o=min(f-lo,hi-f)*vec2(2.9,3.1); float fr=1.-smoothstep(.05,.09,min(o.x,o.y)); fr=max(fr,smoothstep(.045,.025,abs(f.x-.5)*2.9));
        diffuseColor.rgb=wall*(1.-.35*smoothstep(.12,.0,max(max(lo.x-f.x,f.x-hi.x)*2.9,max(lo.y-f.y,f.y-hi.y)*3.1))*(1.-win)); vec3 hit, w=room(f*vec2(2.9,3.1),r,vec3(2.9,3.1,3.6),hit); float lit=step(.60,h); vec3 lamp=h2<.68?vec3(1.,.60,.26):h2<.86?vec3(.95,.92,.80):vec3(.30,.62,1.)*(.7+.3*sin(uTime*7.+h*60.)*step(.5,vnoise(vec2(uTime*3.,h*50.))));
        vec3 in_=mix(vec3(.50,.34,.24),vec3(.36,.44,.42),h21(c+5.)); in_*=w.y>.5?(hit.y>1.5?1.5:.42):w.z>.5?.85:.62; in_*=1.-.55*step(hit.y,1.1)*w.z*step(.4,h21(c+9.)); in_*=1.1/(1.+.22*hit.z*hit.z+.5*length(hit.xy-vec2(1.45,2.9))*.4); float cur=step(.45,h21(c+21.))*step(abs(f.x-.5),.5)*step(.26+.16*h2,abs(f.x-.5)); in_=mix(in_,vec3(.46,.38,.30)*(.72+.28*sin(f.x*90.)),cur);
        vec3 pane=lit*in_*lamp*1.55; diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.008),wall*.5+.02,fr),win); gE=pane*win*(1.-fr); gGlass=win*(1.-fr); }
      else if(k<2.5){ float g=u/4.4+.5, c=floor(g), f=fract(g); float h=h21(vec2(c,id*51.)), on=step(.30,h21(lot*vec2(1.,5.)+11.)), shut=step(h,mix(.86,.26,on)); vec3 tn=shopTint(lot); float in_=step(.05,f)*step(f,.95)*step(v,3.35)*step(.0,v);
        diffuseColor.rgb=wall*mix(vec3(.5),vec3(1.),smoothstep(.0,.9,v)); if(in_>.5){ if(shut>.5){ float s=sin(v*38.)*smoothstep(.12,.03,px); diffuseColor.rgb=vec3(.13,.14,.15)*(.75+.35*s); vec2 q=vec2(f*4.4,v)+h*30.; float t=fbm(q*1.5), gr=smoothstep(.53,.56,t)*step(.35,h21(vec2(c,id+3.))); vec3 sp=mix(vec3(.50,.10,.08),vec3(.05,.30,.34),h21(vec2(c,4.))); diffuseColor.rgb=mix(diffuseColor.rgb,sp*(.8+.3*s),gr*.8); diffuseColor.rgb*=1.-.8*smoothstep(.03,.0,abs(t-.53))*gr; }
          else { vec3 hit,w=room(vec2(f*4.4,v),r,vec3(4.4,3.4,5.),hit); vec3 b=vec3(.62,.52,.40); float sh=step(.12,fract(hit.y*2.2)); if(w.z>.5||w.x>.5){ float m=w.z>.5?hit.x:hit.z; vec2 it=vec2(m*7.,hit.y*2.2), ic=floor(it); float a=h21(ic+c*3.), tall=step(fract(it.y),.35+.6*h21(ic+9.)); vec3 good=a<.45?vec3(.62,.44,.24):a<.68?vec3(.50,.13,.07):a<.84?vec3(.10,.30,.27):vec3(.78,.70,.55); good*=.45+.7*h21(ic+4.); b=mix(vec3(.34,.27,.19),good,tall*step(.06,fract(it.x)))*mix(.35,1.,sh)*(hit.y<2.7?1.:.55); } float inn=step(.52,h21(vec2(c*3.,id*29.+1.))); if(inn>.5&&w.y<.5){ float m=w.z>.5?hit.x:hit.z; b=hit.y<1.25?vec3(.10,.26,.25)*(.8+.4*step(.5,fract((floor(m*4.)+floor(hit.y*4.))*.5))):vec3(.60,.42,.24)*(.6+.5*smoothstep(3.2,1.8,hit.y)); vec2 fr_=abs(vec2(fract(m/1.5)-.5,hit.y-2.05))*vec2(1.5,1.); b=mix(b,vec3(.20,.06,.04)*(1.+h21(vec2(floor(m/1.5),c))*4.),step(fr_.x,.36)*step(fr_.y,.26)*step(.2,.5)); b*=1.-.75*step(hit.y,.82)*step(.35,fract(m*.55+.2))*w.z; vec2 lp=vec2((fract(hit.x/1.45)-.5)*1.45,hit.y-2.55); b+=w.z*vec3(1.,.62,.26)*(3.5*step(length(lp*vec2(1.,1.6)),.17)+.5*exp(-length(lp)*2.2)); } if(w.y>.5) b=hit.y>1.?vec3(1.)*(1.+2.*step(.7,fract(hit.z*.8))):vec3(.36,.33,.30); gE=b*tn*1.35/(1.+.05*hit.z*hit.z); float fr=max(step(abs(f-.5),.008),max(step(f,.065),step(.935,f))); gE*=1.-fr; diffuseColor.rgb=vec3(.01); gGlass=1.-fr; } } }
      else if(k<3.5) diffuseColor.rgb=vec3(.030,.032,.036)*(.7+.6*vnoise(vec2(u,v)*1.3));
      else if(k<4.5){ if(fract(u*7.)>.32&&fract(v*.0+(v-floor(v)))<.985&&px<.12) discard; diffuseColor.rgb=vec3(.02); }
      else if(k<5.5){ diffuseColor.rgb=vec3(0.); gE=vLot.y*0.+shopTint(lot)*5.; }
      else if(k<6.5){ float aw=h21(lot+31.); vec3 s=aw<.3?vec3(.46,.085,.05):aw<.58?vec3(.035,.22,.21):aw<.8?vec3(.52,.30,.05):vec3(.05,.09,.17); if(h21(lot+44.)>.6) u=.6; diffuseColor.rgb=mix(s,vec3(.60,.54,.44),step(.5,fract(u*1.4)))*(.75+.3*vnoise(vec2(u,v)*4.)); gE=diffuseColor.rgb*shopTint(lot)*.22; }
      else if(k<7.5) diffuseColor.rgb=mix(vec3(.022),vec3(.22,.22,.20),step(.7,id))*(.85+.3*step(.5,fract(v*3.)));
      else { gE=vec3(1.,.06,.03)*(3.+9.*smoothstep(.3,.9,sin(uTime*2.1+id*9.))); diffuseColor.rgb=vec3(0.); } }`,
    light: `{ vec3 N=inverseTransformDirection(normal,viewMatrix), e=normalize(vWP-cameraPosition); float F=.04+.8*pow(1.-max(-dot(e,N),0.),4.); outgoingLight+=gE+gGlass*F*(skyLight(reflect(e,N))*1.2+vec3(.05,.028,.012)); }` });
  const types = [[11, 2], [12, 3], [13, 4], [14, 5], [15, 3], [16, 6], [17, 4], [18, 8], [19, 5], [20, 2]].map(([s, f]) => ({ g: house(s, f), top: BASE + f * FLOOR })), towers = [[31, 14], [32, 19], [33, 26], [34, 11]].map(([s, f]) => ({ g: tower(s, f) }));
  const make = (g, n) => { const m = new THREE.InstancedMesh(g, mat, n); m.setColorAt(0, tint); m.frustumCulled = false; m.count = 0; world.scene.add(m); return m; };
  const near = types.map(t => make(t.g, 26)), far = towers.map(t => make(t.g, 40)), stalls = make(stall(), 14); let key = null; const spots = [];
  const put = (m, x, y, z, turn, c, s = 1) => { if (m.count >= m.instanceMatrix.count) return; dummy.position.set(x, y, z); dummy.rotation.set(0, turn, 0); dummy.scale.setScalar(s); dummy.updateMatrix(); m.setMatrixAt(m.count, dummy.matrix); m.setColorAt(m.count++, tint.setRGB(...c)); };
  return { spots, heightAt: (c, s) => types[pick(c, s)].top, update(z) { const c0 = cellOf(z); if (c0 === key) return; key = c0; [...near, ...far, stalls].forEach(m => m.count = 0); spots.length = 0;
      for (let c = c0 - 3; c < c0 + 38; c++) for (const s of [-1, 1]) { const w = cellZ(c), turn = Math.atan(dcx(w)); if (!isCross(c)) { put(near[pick(c, s)], cx(w) + s * WALL, ry(w), w, turn - s * Math.PI / 2, PAINT[Math.floor(hash(c, s + 9) * PAINT.length)]); if (hash(c, s + 60) > .72 && !isCross(c + 1) && !isCross(c - 1)) { const zz = w + 3, x = cx(zz) + s * 11.5; put(stalls, x, ry(zz) + .17, zz, turn - s * Math.PI / 2, [1, 1, 1]); spots.push([x, ry(zz) + 1.5, zz]); } }
        if (hash(c, s + 30) > .38) { const o = 38 + hash(c, s + 31) * 30; put(far[Math.floor(hash(c, s + 32) * 4)], cx(w) + s * o, ry(w) - 2, w, hash(c, s) * .5, [.16, .17, .19]); }
        else if (isCross(c)) for (let i = 0; i < 2; i++) put(far[(c + i) % 4], cx(w) + s * (120 + i * 30), ry(w) - 4, w + i * 14, 0, [.15, .16, .18]); }
      for (const m of [...near, ...far, stalls]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } } };
}
const pick = (c, s) => Math.floor(hash(c * 3, s + 4) * 10);

// ---------- signs ----------
const TALL = ['TACOS', 'HOTEL', 'CAFÉ', 'BILLAR', 'CINE', 'PIZZA', 'TORTAS', 'KARAOKE'], WIDE = ['FARMACIA', 'PANADERÍA', 'ABARROTES', 'LLANTERA', 'LAVANDERÍA', 'JUGOS', 'MARISCOS', 'PAPELERÍA', 'CENADURÍA', 'ÓPTICA', 'FLORES 24 H', 'POLLOS'];
export async function createSigns(world) {
  try { await Promise.race([document.fonts.load('60px Bungee', 'AÉÓ'), new Promise(r => setTimeout(r, 3500))]); } catch {}
  const c = document.createElement('canvas'), k = c.getContext('2d'); c.width = 2048; c.height = 1024; k.fillStyle = '#000'; k.fillRect(0, 0, 2048, 1024); k.textAlign = 'center'; k.textBaseline = 'middle';
  const looks = [['#06161a', '#ffb347', 1], ['#e9e2cf', '#8f1d10', 0], ['#0b4a4a', '#eafff8', 0], ['#090b10', '#ff4326', 1], ['#d9971c', '#1b1008', 0], ['#07131c', '#7ff0e2', 1], ['#7c160c', '#ffe7b8', 0], ['#060d14', '#fff1d0', 1]], rects = [];
  const panel = (x, y, w, h, t, i, tall) => { const [bg, ink, neon] = looks[i % looks.length]; k.save(); k.beginPath(); k.rect(x, y, w, h); k.clip(); k.fillStyle = bg; k.fillRect(x, y, w, h); k.strokeStyle = ink; k.fillStyle = ink; k.lineWidth = neon ? 5 : 9; k.strokeRect(x + 11, y + 11, w - 22, h - 22); if (neon) { k.shadowColor = ink; k.shadowBlur = 22; }
    const draw = (s, a, b, size, room) => { k.font = `${size}px Bungee, Impact, sans-serif`; const m = k.measureText(s).width, q = Math.min(1, room / m); k.save(); k.translate(a, b); k.scale(q, 1); k.fillText(s, 0, 0); k.restore(); };
    if (tall) { const n = t.length, q = (h - 60) / n; [...t].forEach((l, j) => draw(l, x + w / 2, y + 30 + q * (j + .54), Math.min(q * .92, w * .72), w * .7)); } else draw(t, x + w / 2, y + h * .54, h * .58, w - 60); k.restore(); rects.push([x / 2048, 1 - (y + h) / 1024, w / 2048, h / 1024]); };
  TALL.forEach((t, i) => panel(i * 160, 0, 156, 620, t, i, true)); WIDE.forEach((t, i) => panel((i % 4) * 512, 628 + Math.floor(i / 4) * 132, 508, 128, t, i * 3 + 1, false));
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const MAX = 84, g = new THREE.BoxGeometry(1, 1, 1), rect = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); g.setAttribute('rect', rect);
  const m = new THREE.InstancedMesh(g, world.material(new THREE.MeshStandardMaterial({ color: 0x0a0b0c, roughness: .6 }), { gloss: .1, uniforms: { uSign: { value: map } }, attributes: 'attribute vec4 rect;', vars: 'varying vec2 vS; varying float vFace,vBuzz;', vertex: 'vS=rect.xy+uv*rect.zw; vFace=abs(normal.z); vBuzz=fract(instanceMatrix[3].z*.137);', pars: 'uniform sampler2D uSign;',
    light: 'if(vFace>.5){ vec3 s=texture2D(uSign,vS).rgb; float buzz=vBuzz>.93?step(.35,vnoise(vec2(uTime*9.,vBuzz*90.))):1.; outgoingLight=s*(1.25+2.6*dot(s,vec3(.3,.5,.2)))*buzz; }' }), MAX); m.frustumCulled = false; world.scene.add(m); let key = null;
  const put = (x, y, z, turn, w, h, d, i) => { if (m.count >= MAX) return; dummy.position.set(x, y, z); dummy.rotation.set(0, turn, 0); dummy.scale.set(w, h, d); dummy.updateMatrix(); rect.setXYZW(m.count, ...rects[i]); m.setMatrixAt(m.count++, dummy.matrix); };
  return { update(z) { const c0 = cellOf(z); if (c0 === key) return; key = c0; m.count = 0; for (let c = c0 - 2; c < c0 + 26; c++) for (const s of [-1, 1]) { if (isCross(c)) continue; const w = cellZ(c), a = hash(c, s + 80), t = Math.atan(dcx(w));
      if (a > .42) { const zz = w + (hash(c, s + 81) - .5) * 9, big = .8 + hash(c, s + 82) * .55; put(cx(zz) + s * (WALL - 1.25 * big), ry(zz) + 5.6 + 2.6 * big + hash(c, s + 83) * 1.2, zz, t, 1.36 * big, 5.4 * big, .26, Math.floor(hash(c, s + 84) * 8)); }
      if (hash(c, s + 90) > .30) { const zz = w + (hash(c, s + 91) - .5) * 7; put(cx(zz) + s * (WALL - .34), ry(w) + 4.75, zz, t - s * Math.PI / 2, 5.6, 1.4, .22, 8 + Math.floor(hash(c, s + 92) * 12)); } }
    m.instanceMatrix.needsUpdate = true; rect.needsUpdate = true; } };
}

// ---------- lamps, light cones, halos, light and shade on the ground, cables, paper flags ----------
export function createLamps(world, mirror) {
  const N = 30, arm = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0, 5.5, 0], [0, 7.3, 0], [0, 7.95, .5], [0, 8.05, 1.5], [0, 7.95, 2.2]].map(p => new THREE.Vector3(...p))), 26, .075, 7), pole = new THREE.InstancedMesh(arm, world.material(new THREE.MeshStandardMaterial({ color: 0x20262a, roughness: .5, metalness: .4 }), { gloss: .15 }), N);
  const head = new THREE.InstancedMesh(new THREE.BoxGeometry(.34, .12, .85).translate(0, 7.88, 2.25), world.material(new THREE.MeshStandardMaterial({ color: 0x050505 }), { vars: 'varying float vK,vDown;', vertex: 'vK=floor(-instanceMatrix[3].z/30.+.5); vDown=-normal.y;', light: 'outgoingLight+=lampTint(floor(vK+.5))*(vDown>.5?16.:.5);' }), N);
  const coneG = new THREE.CylinderGeometry(.18, 4.6, 7.6, 28, 1, true).translate(0, 4.0, 2.25), cone = new THREE.InstancedMesh(coneG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: world.uniforms,
    vertexShader: 'varying float vK,vV; varying vec3 vN,vP; void main(){ vK=floor(-instanceMatrix[3].z/30.+.5); vV=uv.y; vec4 w=instanceMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(instanceMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying float vK,vV; varying vec3 vN,vP; ${SKY} void main(){ vec3 e=vP-cameraPosition; float d=length(e), s=abs(dot(normalize(vN),e/d)); float n=.6+.6*vnoise(vec2(vP.x*2.+vP.z*2.,vP.y*.7+uTime*7.)); gl_FragColor=vec4(lampTint(floor(vK+.5))*s*s*s*pow(max(vV,0.),1.8)*.085*n*exp(-d*.006)*smoothstep(2.,9.,d),1.); }` }), N);
  for (const m of [pole, head, cone]) { m.frustumCulled = false; world.scene.add(m); } cone.renderOrder = 150; mirror.skip.push(cone); let key = null;
  return { update(z) { const k0 = Math.floor(-z / LAMP) - 1; if (k0 === key) return; key = k0; for (let i = 0; i < N; i++) { const k = k0 + i, w = -LAMP * k, s = ((k % 2) + 2) % 2 ? -1 : 1; dummy.position.set(cx(w) + s * 9.75, ry(w), w); dummy.rotation.set(0, -s * Math.PI / 2, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); for (const m of [pole, head, cone]) m.setMatrixAt(i, dummy.matrix); } for (const m of [pole, head, cone]) m.instanceMatrix.needsUpdate = true; } };
}
export function createHalos(world, max = 220) { // soft discs of light that face the eye
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); g.setAttribute('a', a); g.setAttribute('b', b);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: world.uniforms, vertexShader: `attribute vec4 a; attribute vec3 b; varying vec2 q; varying vec3 c; ${SKY} void main(){ q=position.xy; vec3 w=flip(a.xyz); vec4 v=viewMatrix*vec4(w,1.); float d=length(v.xyz); c=(b.x<0.?lampTint(floor(-a.z/30.+.5))*-b.x:b)*exp(-d*.0035)*smoothstep(1.5,6.,d); v.xy+=q*a.w*(1.+d*.006); v.z+=.35; gl_Position=projectionMatrix*v; }`,
    fragmentShader: 'varying vec2 q; varying vec3 c; void main(){ float r=length(q), k=max(1.-r,0.); gl_FragColor=vec4(c*(k*k*k*.55+pow(k,14.)*2.),1.); }' })); m.frustumCulled = false; m.renderOrder = 160; world.scene.add(m); let n = 0;
  return { begin() { n = 0; }, add(x, y, z, size, r, g_, b_) { if (n >= max) return; a.setXYZW(n, x, y, z, size); b.setXYZ(n++, r, g_, b_); }, end() { g.instanceCount = n; a.needsUpdate = b.needsUpdate = true; } };
}
export function createPools(world, mirror, max = 90) { // light and shade lying on the street, following its curve
  const g = new THREE.InstancedBufferGeometry(), p = [], ix = []; for (let j = 0; j <= 8; j++) for (let i = 0; i <= 2; i++) p.push(i - 1, j / 4 - 1, 0); for (let j = 0; j < 8; j++) for (let i = 0; i < 2; i++) { const k = j * 3 + i; ix.push(k, k + 1, k + 3, k + 1, k + 4, k + 3); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); g.setAttribute('a', a); g.setAttribute('b', b);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: world.uniforms, vertexShader: `attribute vec4 a,b; varying vec2 q; varying vec4 c; ${SKY} void main(){ q=position.xy; float z=a.y+q.y*a.w; vec3 w=vec3(cx(z)+a.x+q.x*a.z,ry(z)+.03,z); float d=length(w-cameraPosition); c=b*vec4(vec3(exp(-d*.006)),1.); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); gl_Position.z-=.0006*gl_Position.w; }`,
    fragmentShader: 'varying vec2 q; varying vec4 c; void main(){ if(c.a>0.){ vec2 e=smoothstep(1.,.45,abs(q)); gl_FragColor=vec4(0.,0.,0.,c.a*e.x*e.y); } else { float k=max(1.-length(q),0.); gl_FragColor=vec4(c.rgb*k*k,0.); } }' })); m.frustumCulled = false; m.renderOrder = 120; world.scene.add(m); mirror.skip.push(m); let n = 0;
  return { begin() { n = 0; }, add(off, z, w, l, r, g_, b_, dark = 0) { if (n >= max) return; a.setXYZW(n, off, z, w, l); b.setXYZW(n++, r, g_, b_, dark); }, end() { g.instanceCount = n; a.needsUpdate = b.needsUpdate = true; } };
}
export function createCables(world) {
  const SPAN = 36, N = 14, p = [], ix = [], lines = [[-10.3, 8.9, .9], [-10.0, 8.5, 1.3], [-10.6, 8.5, 1.1], [-10.2, 7.4, .7], [-10.4, 7.2, 1.0], [-10.1, 7.0, 1.4]]; lines.forEach((l, k) => { for (let i = 0; i <= 14; i++) for (const s of [0, 1]) p.push(i / 14, k, s); for (let i = 0; i < 14; i++) { const a = k * 30 + i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 0 ? 1 : 0), 3)); g.setIndex(ix); g.instanceCount = N; g.setAttribute('span', new THREE.InstancedBufferAttribute(Float32Array.from({ length: N }, (_, i) => i), 1)); const u = { uK: { value: 0 } };
  const wires = new THREE.Mesh(g, world.material(new THREE.MeshStandardMaterial({ color: 0x050607, side: THREE.DoubleSide }), { gloss: 0, uniforms: u, attributes: `attribute float span; uniform float uK; vec3 hang(int k){ ${lines.map((l, i) => `if(k==${i}) return vec3(${l.map(v => v.toFixed(2)).join()});`).join(' ')} return vec3(0.); }`,
    vertex: `{ float z0=-36.*(uK+span)-15., z1=z0-36.; vec3 l=hang(int(position.y+.5)); float t=position.x, z=mix(z0,z1,t); transformed=vec3(mix(cx(z0),cx(z1),t)+l.x,mix(ry(z0),ry(z1),t)+l.y-4.*l.z*t*(1.-t)*1.1+position.z*.045+sin(uTime*1.3+span)*.03*t*(1.-t),z); }` })); wires.frustumCulled = false; world.scene.add(wires);
  const b = builder(); b.box(-.13, .13, -1, 9.6, -.13, .13, 3); b.box(-.8, .8, 8.8, 8.95, -.07, .07, 3); b.box(-.5, .5, 7.1, 7.2, -.05, .05, 3); b.drum(.45, 7.5, .2, .27, .9, 3); const poles = new THREE.InstancedMesh(b.done(), world.material(new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: .95 })), N); poles.frustumCulled = false; world.scene.add(poles);
  // paper flags strung over some blocks
  const F = 7, fp = [], fi = []; for (let i = 0; i <= 40; i++) for (const s of [0, 1]) fp.push(i / 40, s, 0); for (let i = 0; i < 40; i++) { const a = i * 2; fi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const fg = new THREE.InstancedBufferGeometry(), at = new THREE.InstancedBufferAttribute(new Float32Array(F), 1); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setAttribute('normal', new THREE.Float32BufferAttribute(fp.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); fg.setAttribute('at', at); fg.setIndex(fi);
  const flags = new THREE.Mesh(fg, world.material(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .9 }), { gloss: 0, attributes: 'attribute float at;', vars: 'varying vec2 vF;', vertex: `{ float t=position.x, o=mix(-12.2,12.2,t); vF=vec2(t*37.,position.y); float s=sin(uTime*2.3+o*1.7+at)*.16*(1.-position.y); transformed=vec3(cx(at)+o,ry(at)+8.3-1.5*4.*t*(1.-t)-.72*(1.-position.y),at+s); }`,
    color: `{ vec2 f=vec2(fract(vF.x),vF.y); float id=floor(vF.x); if(f.y<.97&&(abs(f.x-.5)>.45||f.y<.10+.10*abs(fract(f.x*4.)-.5)*2.)) discard; vec2 q=(f-vec2(.5,.52))*vec2(1.,.95); float r=length(q), a=atan(q.y,q.x); if((r<.30&&r>.10&&cos(a*6.)>.35)||(abs(f.y-.24)<.03&&fract(f.x*7.)<.5)) discard; float h=mod(id,4.); diffuseColor.rgb=h<1.?vec3(.62,.05,.20):h<2.?vec3(.70,.40,.04):h<3.?vec3(.04,.38,.36):vec3(.62,.58,.50); }`, light: 'outgoingLight+=diffuseColor.rgb*city(vWP,vec3(0.,1.,0.),vec3(0.,0.,1.),9.)*.25+diffuseColor.rgb*vec3(.10,.07,.045);' })); flags.frustumCulled = false; world.scene.add(flags); let key = null;
  return { update(z) { const k = Math.floor((-z - 15) / SPAN) - 1; if (k === key) return; key = k; u.uK.value = k; for (let i = 0; i < N; i++) { const w = -SPAN * (k + i) - 15; dummy.position.set(cx(w) - 10.3, ry(w), w); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(1); dummy.updateMatrix(); poles.setMatrixAt(i, dummy.matrix); } poles.instanceMatrix.needsUpdate = true;
      let n = 0; for (let c = cellOf(z) - 1; c < cellOf(z) + 22 && n < F; c++) if (!isCross(c) && Math.floor(c / 9) % 2 === 0 && c % 3 === 1) at.setX(n++, cellZ(c) - 2); fg.instanceCount = n; at.needsUpdate = true; } };
}

// ---------- far away: a hill covered with houses, and the mast on top of it ----------
export function createHill(world) {
  const H = x => 235 * Math.exp(-(((x + 330) / 330) ** 2)) + 150 * Math.exp(-(((x - 420) / 300) ** 2)) + 95 * Math.exp(-(((x - 60) / 700) ** 2)) + 8 * Math.sin(x * .021) + 5 * Math.sin(x * .057), r = random(5), group = new THREE.Group(), pos = [], col = [], size = [];
  for (let i = 0; i < 9000; i++) { const x = (r() - .5) * 2600, v = r() ** 1.35, h = H(x), y = Math.round(v * h / 7) * 7 + (r() - .5) * 2.4 + Math.sin(x * .03) * 5; if (y > h * .97) continue; const k = r(), b = .5 + r() * r() * 3.2; pos.push(x, y, -v * 240 + (r() - .5) * 20); col.push(...(k < .7 ? [1, .56, .22] : k < .9 ? [1, .85, .62] : [.55, .85, 1]).map(q => q * b)); size.push(1.1 + r() * 1.5); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(size, 1)); const u = { ...world.uniforms, uPx: { value: 1 } };
  const dots = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: `attribute vec3 color; attribute float size; uniform float uPx; varying vec3 c; ${ROADV} void main(){ vec4 w=modelMatrix*vec4(position,1.); if(uMirror>.5) w.y=2.*(cameraPosition.y-2.)-w.y; float tw=.75+.25*sin(uTime*(1.+fract(position.x)*3.)+position.x); c=color*tw*smoothstep(-5.,70.,position.y)*.9; gl_Position=projectionMatrix*viewMatrix*w; gl_PointSize=max(size*uPx,1.); }`, fragmentShader: 'varying vec3 c; void main(){ gl_FragColor=vec4(c*smoothstep(.5,.2,length(gl_PointCoord-.5)),1.); }' }));
  const sp = [], si = []; for (let i = 0; i <= 160; i++) { const x = (i / 160 - .5) * 3400; sp.push(x, -120, 0, x, H(x), -240); if (i < 160) si.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3); } const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si);
  const flat = c => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: u, vertexShader: `varying float vY; ${ROADV} void main(){ vec4 w=modelMatrix*vec4(position,1.); vY=position.y; if(uMirror>.5) w.y=2.*(cameraPosition.y-2.)-w.y; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `varying float vY; ${SKY} void main(){ gl_FragColor=vec4(${c},1.); }` });
  const land = new THREE.Mesh(sg, flat('mix(uHorizon*1.05,vec3(.006,.011,.016),smoothstep(-10.,120.,vY))')), mast = new THREE.Group(), steel = flat('vec3(.012,.018,.024)'), red = flat('vec3(1.,.05,.025)*(1.5+12.*smoothstep(.2,.9,sin(uTime*1.9)))'); for (let i = 0; i < 3; i++) { const a = i * 2.094, m = new THREE.Mesh(new THREE.CylinderGeometry(.8, 1.4, 130, 5), steel); m.position.set(Math.sin(a) * 5, 65, Math.cos(a) * 5); m.rotation.set(-Math.cos(a) * .07, 0, Math.sin(a) * .07); mast.add(m); } for (const y of [45, 88, 131]) { const m = new THREE.Mesh(new THREE.SphereGeometry(2.6, 8, 6), red); m.position.y = y; mast.add(m); } mast.position.set(-330, H(-330) - 4, -240);
  group.add(land, dots, mast); group.traverse(o => { o.frustumCulled = false; }); land.renderOrder = -1; world.scene.add(group);
  return { update(p, px) { group.position.set(p.x * .8, p.y - 6, p.z - 1250); u.uPx.value = px; } };
}


// ---------- rain: a box of threads that travels with the eye ----------
export function createRain(world, mirror, n = 3600) {
  const p = new Float32Array(n * 6), e = new Float32Array(n * 2), r = random(8); for (let i = 0; i < n; i++) { const a = [r(), r(), r()]; p.set([...a, ...a], i * 6); e[i * 2 + 1] = 1; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('end', new THREE.BufferAttribute(e, 1)); const vel = { value: new THREE.Vector3() };
  const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...world.uniforms, uVel: vel }, vertexShader: `attribute float end; uniform vec3 uVel; varying vec3 c; ${SKY} void main(){ vec3 B=vec3(34.,17.,44.), fall=vec3(1.6,-19.,2.2)*(1.+.2*position.y), q=position*B+fall*uTime, w=mod(q-cameraPosition,B)-B*.5+vec3(0.,1.,0.)+cameraPosition; w.z-=0.; w-=(fall-uVel)*.017*end; float d=length(w-cameraPosition); vec3 l=city(w,vec3(0.,1.,0.),vec3(0.,1.,0.),4.); c=(l*.16+vec3(.018,.026,.034))*smoothstep(.8,4.,d)*smoothstep(26.,10.,d)*(1.-.7*end); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: 'varying vec3 c; void main(){ gl_FragColor=vec4(c,1.); }' }));
  m.frustumCulled = false; m.renderOrder = 210; world.scene.add(m); mirror.skip.push(m); return { mesh: m, vel: vel.value };
}
