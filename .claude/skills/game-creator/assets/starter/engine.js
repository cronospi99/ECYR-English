// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha)
// SPDX-License-Identifier: MIT
// id: er-5c360d91
// A small engine for cinematic browser games, on three.js. Original code, free to reuse and change.
// One idea runs through it: a single sky function lights everything. The dome, the haze, the ambient light,
// reflections and particles all read the same palette, so any object you add already belongs in the picture.
import * as THREE from 'three';
export { THREE };

// ---------- maths ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt)); // same result at any frame rate
export const angle = a => Math.atan2(Math.sin(a), Math.cos(a)); // shortest way round
export const hash = (x, y = 0) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export const random = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export function noise(x, y) { // value noise, 0..1
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}
export const fbm = (x, y, n = 4) => { let s = 0, a = .5; for (; n--; a *= .5) { s += a * noise(x, y); const t = x * 1.6 - y * 1.2; y = x * 1.2 + y * 1.6; x = t; } return s; };
// A spring that settles without swinging. w: how quick (2 = lazy camera, 12 = tight).
export class Spring { constructor(x = 0, w = 6) { this.x = x; this.v = 0; this.w = w; } to(t, dt, w = this.w) { const d = this.x - t, k = Math.exp(-w * dt), c = this.v + w * d; this.x = t + (d + c * dt) * k; this.v = (this.v - w * c * dt) * k; return this.x; } set(x) { this.x = x; this.v = 0; } }

// ---------- palettes: linear light, not screen colours ----------
export const PALETTES = {
  dusk:  { sun: [-.42, .17, -.89], sunColor: [1, .53, .27], power: 7.2, zenith: [.05, .13, .34], horizon: [.64, .32, .25], glow: [1.25, .47, .15], ground: [.30, .17, .13], haze: .00036, hazeHeight: 130, exposure: .72, shade: [.93, .97, 1.1], stars: .0 },
  noon:  { sun: [.45, .74, -.5],   sunColor: [1, .95, .86], power: 11, zenith: [.10, .30, .78], horizon: [.62, .78, .95], glow: [.55, .5, .4],   ground: [.30, .29, .26], haze: .00016, hazeHeight: 300, exposure: .74, shade: [.96, 1, 1.08], stars: 0 },
  dawn:  { sun: [.5, .13, -.85],   sunColor: [1, .62, .46], power: 8,  zenith: [.17, .24, .47], horizon: [.92, .62, .62], glow: [1.2, .55, .42], ground: [.28, .24, .28], haze: .0007,  hazeHeight: 110, exposure: .9,  shade: [.92, .95, 1.1], stars: .12 },
  night: { sun: [-.4, .42, -.8],   sunColor: [.58, .74, 1], power: 2.6, zenith: [.010, .019, .046], horizon: [.055, .095, .15], glow: [.11, .15, .21], ground: [.03, .045, .07], haze: .00045, hazeHeight: 180, exposure: 1.3, shade: [.97, 1, 1.04], stars: 1 },
};
const SKY = /* glsl */`
uniform vec3 uSun,uSunCol,uZenith,uHorizon,uGlow,uGround; uniform float uTime,uHaze,uHazeH;
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
// The light of the sky in direction d. Everything asks this one function.
vec3 skyLight(vec3 d){ float y=max(d.y,0.), s=max(dot(d,uSun),0.), low=exp(-y*3.2);
  vec3 c=mix(uZenith,uHorizon,exp(-y*5.2)); return c+uGlow*(.30*pow(s,5.)+.55*pow(s,28.)+1.1*pow(s,260.))*mix(.45,1.,low); }
// Haze lies low: thick in the valleys, thin on the heights. It takes the colour of the sky behind it, so land melts into sky with no seam.
vec3 haze(vec3 c, vec3 p, vec3 eye){ vec3 v=p-eye; float d=length(v); vec3 r=v/max(d,1e-3);
  float k=r.y*d/uHazeH, t=abs(k)>1e-3?(1.-exp(-clamp(k,-30.,30.)))/k:1., a=1.-exp(-d*uHaze*exp(-clamp(eye.y/uHazeH,-1.,8.))*t);
  a=max(a,smoothstep(5200.,7800.,d)); return mix(c,skyLight(normalize(vec3(r.x,max(r.y,.015),r.z))),clamp(a,0.,1.)); }`;

// ---------- the world ----------
export function createWorld(canvas, { palette = 'dusk', far = 9000 } = {}) {
  const P = typeof palette === 'string' ? PALETTES[palette] : palette;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .2, far);
  const v3 = a => new THREE.Vector3(...a), sunDir = v3(P.sun).normalize();
  const uniforms = { uSun: { value: sunDir }, uSunCol: { value: v3(P.sunColor).multiplyScalar(P.power / Math.PI) }, uZenith: { value: v3(P.zenith) }, uHorizon: { value: v3(P.horizon) }, uGlow: { value: v3(P.glow) }, uGround: { value: v3(P.ground) }, uTime: { value: 0 }, uHaze: { value: P.haze }, uHazeH: { value: P.hazeHeight } };

  // Any three.js material becomes part of the world here. Give it GLSL to add at the usual places:
  // vars (both stages), vertex (edit `transformed`), color (edit `diffuseColor.rgb`), normal (edit view-space `normal`), rough, light (edit `outgoingLight`).
  // vWP is the world position. baked:true multiplies the sun by the per-vertex attribute `lit`.
  let made = 0;
  function material(m, x = {}) {
    const id = 'w' + made++; m.customProgramCacheKey = () => id;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniforms, x.uniforms);
      const vars = `varying vec3 vWP; ${x.baked ? 'varying float vLit;' : ''} ${x.shaded ? 'varying vec4 vTone; varying vec3 vOwn,vOwnN;' : ''}\n${x.vars ?? ''}\n`;
      s.vertexShader = `${vars}${x.baked ? 'attribute float lit;' : ''}${x.shaded ? 'attribute vec4 tone;' : ''}\nuniform float uTime;\n${x.attributes ?? ''}\n` + s.vertexShader
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${x.baked ? 'vLit=lit;' : ''}${x.shaded ? 'vTone=vec4(tone.rgb*tone.rgb,tone.a); vOwn=position; vOwnN=normal;' : ''}\n${x.vertex ?? ''}`)
        .replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp_=instanceMatrix*wp_;\n#endif\nvWP=(modelMatrix*wp_).xyz;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${vars}${SKY}\n${x.pars ?? ''}`)
        .replace('#include <color_fragment>', `#include <color_fragment>\n${x.shaded ? 'diffuseColor.rgb*=vTone.rgb;' : ''}${x.color ?? ''}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${x.rough ?? ''}`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${x.normal ?? ''}`)
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${x.baked ? 'reflectedLight.directDiffuse*=vLit; reflectedLight.directSpecular*=vLit;' : ''}${x.shaded ? 'reflectedLight.indirectDiffuse*=vTone.a; reflectedLight.indirectSpecular*=vTone.a*vTone.a; reflectedLight.directDiffuse*=mix(.55,1.,smoothstep(.0,.5,vTone.a));' : ''}`)
        .replace('#include <opaque_fragment>', `${x.light ?? ''}\noutgoingLight=haze(outgoingLight,vWP,cameraPosition);\n#include <opaque_fragment>`);
    };
    return m;
  }

  const loading = [], loader = new THREE.TextureLoader();
  function texture(url, { repeat = true, sharp = 8 } = {}) { const t = new THREE.Texture(); t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = Math.min(sharp, renderer.capabilities.getMaxAnisotropy()); t.minFilter = THREE.LinearMipmapLinearFilter; loading.push(loader.loadAsync(url).then(i => { t.image = i.image; t.needsUpdate = true; renderer.initTexture(t); })); return t; }

  // Sky: drawn last, only where nothing else is.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...uniforms, uStars: { value: P.stars }, uClouds: { value: P.clouds ?? 1 } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform float uStars,uClouds; ${SKY}
    void main(){ vec3 d=normalize(vD), c=skyLight(d); float s=dot(d,uSun), up=smoothstep(.015,.16,d.y);
      vec2 q=d.xz/(d.y+.16); // high thin cloud, combed one way by the wind, brighter toward the sun
      vec2 cq=vec2(q.x*.55+q.y*.2,q.y*1.9)+uTime*.004+fbm(q*1.1)*.9; float n=fbm(cq)+.10*(fbm(cq*vec2(5.,3.)+3.)-.5), edge=fbm(cq+normalize(uSun.xz-d.xz+1e-3)*.11), k=smoothstep(.46,.82,n)*up*uClouds*smoothstep(1.,.35,d.y);
      c=mix(c,uHorizon*.8+uGlow*(.12+.75*pow(max(s,0.),6.))+uSunCol*(.03+.5*clamp((n-edge)*2.2,0.,.4)*(.25+pow(max(s,0.),3.))),k*.66);
      if(uStars>0.){ vec2 g=vec2(atan(d.z,d.x)*160.,asin(clamp(d.y,-1.,1.))*160.), i=floor(g); float h=h21(i); vec2 o=vec2(h21(i+7.),h21(i+13.))*.6+.2; c+=step(.985,h)*smoothstep(.16,.0,length((g-i-o)*vec2(cos(asin(d.y)),1.)))*uStars*(.4+3.*h21(i+3.))*smoothstep(.0,.25,d.y)*(1.-k); }
      c+=uSunCol*9.*smoothstep(.99985,.99993,s)*(1.-k*.6);
      gl_FragColor=vec4(d.y<0.?mix(c,uGround,smoothstep(0.,-.25,d.y)):c,1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = 100; scene.add(sky);
  { // the same sky, blurred, as light from all round
    const s = new THREE.Scene(), m = sky.clone(); m.material = sky.material.clone(); m.material.uniforms.uSunCol.value = new THREE.Vector3(); m.material.vertexShader = 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }'; m.scale.setScalar(10); s.add(m);
    const g = new THREE.PMREMGenerator(renderer); scene.environment = g.fromScene(s, 0, .1, 50).texture; scene.environmentIntensity = 1; g.dispose();
  }
  const sun = new THREE.DirectionalLight(new THREE.Color(...P.sunColor), P.power); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06;
  const reach = 40; Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 420 }); scene.add(sun, sun.target);
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), sunDir).normalize(), upward = new THREE.Vector3().crossVectors(sunDir, right);
  function shadowAt(p) { // moves in whole texels, or edges crawl
    const t = 2 * reach / sun.shadow.mapSize.x, a = Math.round(p.dot(right) / t) * t, b = Math.round(p.dot(upward) / t) * t, c = p.dot(sunDir);
    sun.target.position.set(0, 0, 0).addScaledVector(right, a).addScaledVector(upward, b).addScaledVector(sunDir, c); sun.position.copy(sun.target.position).addScaledVector(sunDir, 200); sun.target.updateMatrixWorld();
  }

  // ---------- the finished picture: HDR, bloom, sun shafts, speed blur, tone curve, grain ----------
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const quad = new THREE.Mesh(tri); quad.frustumCulled = false; const flat = new THREE.Scene(); flat.add(quad); const eye = new THREE.Camera();
  const pass = (fragmentShader, u) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'varying vec2 vUv;' + fragmentShader });
  const target = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const down = pass(`uniform sampler2D t; uniform vec2 px; uniform float first; void main(){ vec3 c=vec3(0.); float w=0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec3 s=texture2D(t,vUv+vec2(x,y)*px).rgb; if(!(dot(s,s)<1e8)) s=vec3(0.); /* one broken pixel would spread over the whole picture */ s=clamp(s,0.,40.); float k=(2.-abs(float(x)))*(2.-abs(float(y))); if(first>0.) k/=1.+max(s.r,max(s.g,s.b)); c+=s*k; w+=k; } c/=w; if(first>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,2.2,l); } gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
  const up = pass(`uniform sampler2D t,b; uniform vec2 px; void main(){ vec3 c=vec3(0.); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++) c+=texture2D(b,vUv+vec2(x,y)*px).rgb*(2.-abs(float(x)))*(2.-abs(float(y)))/16.; gl_FragColor=vec4(texture2D(t,vUv).rgb+c*.85,1.); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } });
  const look = { exposure: P.exposure, bloom: .085, shafts: .075, vignette: .34, grain: .022, saturation: 1.06, sharp: .16, contrast: .22, speed: 0, fade: 0 };
  const finish = pass(`uniform sampler2D t,b; uniform vec3 sunAt,shade; uniform float exposure,bloom,shafts,vignette,grain,saturation,speed,fade,sharp,contrast,time,wide;
    float dice(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
    vec3 tone(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    void main(){ vec2 m=vUv-.5; vec3 c; float r=length(m*vec2(1.,1./wide)), k=speed*smoothstep(.3,.7,r)*.026, o=dice(gl_FragCoord.xy+time*61.);
      if(k>.0008){ c=vec3(0.); for(int i=0;i<8;i++) c+=texture2D(t,vUv-m*k*(float(i)+o)/8.).rgb; c/=8.; } else c=texture2D(t,vUv).rgb;
      if(!(dot(c,c)<1e8)) c=vec3(.5);
      { vec2 p=1./vec2(textureSize(t,0)); vec3 a=texture2D(t,vUv+vec2(p.x,0.)).rgb,b2=texture2D(t,vUv-vec2(p.x,0.)).rgb,d=texture2D(t,vUv+vec2(0.,p.y)).rgb,e=texture2D(t,vUv-vec2(0.,p.y)).rgb, lo=min(min(a,b2),min(d,e)), hi=max(max(a,b2),max(d,e)); c=clamp(c+(c*4.-a-b2-d-e)*sharp,min(lo,c),max(hi,c)); }
      c+=texture2D(b,vUv).rgb*bloom;
      if(sunAt.z>0.){ vec2 s=(sunAt.xy-vUv)*.72; vec3 a=vec3(0.); float w=1.; for(int i=0;i<14;i++){ a+=min(texture2D(b,vUv+s*(float(i)+o)/14.).rgb,vec3(3.))*w; w*=.93; } c+=a/14.*shafts*sunAt.z; }
      c*=exposure*(1.-vignette*smoothstep(.25,.85,r)); float l=dot(c,vec3(.25,.65,.1)); c=mix(vec3(l),c,saturation); c*=mix(shade,vec3(1.),smoothstep(.0,.55,l));
      c=tone(c); c=mix(c,c*c*(3.-2.*c),contrast); c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
      c+=(o-.5)*grain*(1.-.6*min(l,1.)); gl_FragColor=vec4(mix(c,vec3(0.),fade),1.); }`,
    { t: { value: null }, b: { value: null }, sunAt: { value: new THREE.Vector3() }, shade: { value: v3(P.shade) }, time: { value: 0 }, wide: { value: 1 }, ...Object.fromEntries(Object.keys(look).map(k => [k, { value: 0 }])) });
  let hdr, mips = [], ups = [], W = 0, H = 0;
  const show = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(flat, eye); };

  // ---------- quality: measured, never guessed from the device's name ----------
  const RUNGS = [[.55, 0, 1024], [.7, 0, 1024], [.85, 2, 2048], [1, 4, 2048], [1.35, 4, 4096], [1.75, 4, 4096], [2, 4, 4096]]; // pixels per CSS pixel, MSAA, shadow map
  const small = matchMedia('(hover: none) and (pointer: coarse)').matches; let began = false, rung = small ? 1 : 4, wait = 4, good = 0, bad = 0; const late = [];
  try { const k = localStorage.getItem('quality'); if (k !== null) rung = clamp(+k || 0, 0, RUNGS.length - 1); } catch {}
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight, [s, samples, shadow] = RUNGS[rung], k = Math.min(s * (small ? 1.7 : 1), Math.max(1, devicePixelRatio), Math.sqrt(5.2e6 / (w * h)));
    W = Math.max(8, Math.round(w * k)); H = Math.max(8, Math.round(h * k)); renderer.setPixelRatio(1); renderer.setSize(W, H, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    [hdr, ...mips, ...ups].forEach(t => t?.dispose()); hdr = target(W, H, { samples, depthBuffer: true }); mips = []; ups = [];
    for (let i = 1; i <= 6; i++) { mips.push(target(Math.max(2, W >> i), Math.max(2, H >> i))); if (i < 6) ups.push(target(Math.max(2, W >> i), Math.max(2, H >> i))); }
    if (sun.shadow.mapSize.x !== shadow) { sun.shadow.mapSize.set(shadow, shadow); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  }
  function judge(dt) { // slow to climb, quick to step down, and it waits longer after each failed climb, so it never flickers between two levels
    if (dt > .25) return; late.push(dt); if (late.length < (began ? 60 : 24)) return; const slow = late.filter(x => x > .0215).length / late.length; began = true; late.length = 0; const was = rung;
    if (slow > .25) { good = 0; if (++bad > 1 && rung) { rung--; bad = 0; wait = Math.min(wait * 2, 600); } } else { bad = 0; if (slow < .04 && ++good > wait && rung < RUNGS.length - 1) { rung++; good = 0; } }
    if (rung !== was) { resize(); try { localStorage.setItem('quality', rung); } catch {} }
  }
  const at = new THREE.Vector3();
  renderer.info.autoReset = false;
  function render() { renderer.info.reset();
    renderer.setRenderTarget(hdr); renderer.render(scene, camera); let src = hdr.texture, w = W, h = H;
    mips.forEach((m, i) => { down.uniforms.t.value = src; down.uniforms.px.value.set(1 / w, 1 / h); down.uniforms.first.value = i ? 0 : 1; show(down, m); src = m.texture; w = m.width; h = m.height; });
    for (let i = ups.length - 1; i >= 0; i--) { const b = i === ups.length - 1 ? mips[i + 1] : ups[i + 1]; up.uniforms.t.value = mips[i].texture; up.uniforms.b.value = b.texture; up.uniforms.px.value.set(1 / b.width, 1 / b.height); show(up, ups[i]); }
    at.copy(sunDir).multiplyScalar(5000).add(camera.position).project(camera); const u = finish.uniforms, f = camera.getWorldDirection(new THREE.Vector3()).dot(sunDir);
    u.t.value = hdr.texture; u.b.value = ups[0].texture; u.sunAt.value.set(at.x * .5 + .5, at.y * .5 + .5, smooth(.35, .8, f)); u.wide.value = camera.aspect; u.time.value = uniforms.uTime.value % 7; for (const k in look) u[k].value = look[k]; show(finish, null);
  }
  addEventListener('resize', resize); resize();

  // ---------- the loop: the game moves in fixed steps, the picture falls between two of them ----------
  function run({ step, frame, hz = 120 }) {
    let last = 0, owed = 0, dead = false; const h = 1 / hz;
    const tick = (dt, draw = true) => { owed += Math.min(dt, .1); while (owed >= h) { step?.(h); owed -= h; } uniforms.uTime.value += dt; frame?.(dt, owed / h); if (draw) render(); };
    const loop = now => { if (dead) return; requestAnimationFrame(loop); const dt = last ? (now - last) / 1000 : 0; last = now; if (document.hidden || !dt) return; judge(dt); tick(dt); };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); dead = true; world.onlost?.(); });
    // For tests: stop the clock, play n seconds with no drawing, then draw one picture.
    globalThis.__game = { stop() { dead = true; }, play(s, draw = true) { for (let t = 0; t < s; t += 1 / 30) tick(1 / 30, false); if (draw) render(); }, world, info: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, rung, w: W, h: H }) };
    requestAnimationFrame(loop);
  }
  const world = { THREE, scene, camera, renderer, uniforms, look, palette: P, sunDir, sun, material, texture, ready: () => Promise.all(loading), shadowAt, run, render, resize, SKY };
  return world;
}

// ---------- land: any height function, seen to the horizon ----------
// height(x,z) in metres is the one truth: the mesh, the physics, the camera and the placement of things all ask it.
export function createTerrain(world, { height, mat, size = 8192, leaf = 64, cells = 40, detail = 1.5 }) {
  const group = new THREE.Group(), live = new Map(), s = world.sunDir, flatSun = Math.hypot(s.x, s.z) || 1e-3, climb = s.y / flatSun, sx = s.x / flatSun, sz = s.z / flatSun; world.scene.add(group);
  let want = new Map(), job = null, key = '';
  const lit = (x, z, y) => { let open = 1; for (let d = 5; d < 900; d *= 1.38) { const over = height(x + sx * d, z + sz * d) - (y + climb * d); open = Math.min(open, .5 - over / (d * .05 + .5)); if (open <= 0) return 0; } return clamp(open); }; // long shadows, baked: how far hills keep the sun off, soft with distance
  const index = (() => { const n = cells + 3, a = []; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const p = j * n + i; a.push(p, p + n, p + 1, p + 1, p + n, p + n + 1); } return new THREE.BufferAttribute(new Uint16Array(a), 1); })();
  function* build(x0, z0, w) { // one row at a time, so it can be spread over frames
    const n = cells + 3, q = w / cells, pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), sunlit = new Float32Array(n * n);
    for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) {
      const k = j * n + i, x = x0 + clamp(i - 1, 0, cells) * q, z = z0 + clamp(j - 1, 0, cells) * q, y = height(x, z), e = Math.max(.6, q * .7), nx = height(x - e, z) - height(x + e, z), nz = height(x, z - e) - height(x, z + e), l = Math.hypot(nx, 2 * e, nz);
      const edge = i === 0 || j === 0 || i === n - 1 || j === n - 1; pos.set([x - x0, y - (edge ? q * 1.2 : 0), z - z0], k * 3); nor.set([nx / l, 2 * e / l, nz / l], k * 3); sunlit[k] = lit(x, z, y + .3); } yield; } // the lowered edge hides cracks between sizes
    const g = new THREE.BufferGeometry(); g.setIndex(index); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('lit', new THREE.BufferAttribute(sunlit, 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.position.set(x0, 0, z0); m.receiveShadow = w <= leaf * 2; m.updateMatrixWorld(); m.matrixAutoUpdate = false; return m;
  }
  function plan(px, pz) { // small squares near, large ones far
    const out = new Map(), c = Math.floor(px / size), d = Math.floor(pz / size);
    const split = (x, z, w) => { const dx = Math.max(x - px, 0, px - x - w), dz = Math.max(z - pz, 0, pz - z - w); if (Math.hypot(dx, dz) > size * 1.05) return; if (w > leaf && Math.hypot(dx, dz) < w * detail) { const h = w / 2; split(x, z, h); split(x + h, z, h); split(x, z + h, h); split(x + h, z + h, h); } else out.set(`${x},${z},${w}`, [x, z, w]); };
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) split((c + i) * size, (d + j) * size, size); return out;
  }
  function* work() { for (const [k, a] of want) if (!live.has(k)) { const g = build(...a); let r; while (!(r = g.next()).done) yield; r.value.visible = false; group.add(r.value); live.set(k, r.value); yield; }
    for (const [k, m] of live) if (want.has(k)) m.visible = true; else { group.remove(m); m.geometry.dispose(); live.delete(k); } } // everything new appears at once: never a hole
  return { group, height, lit: (x, z) => lit(x, z, height(x, z) + .3), normal(x, z, out = new THREE.Vector3(), e = .8) { return out.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); },
    update(x, z, ms = 3) { const k = Math.round(x / leaf) + ',' + Math.round(z / leaf); if (k !== key && !job) { key = k; want = plan(Math.round(x / leaf) * leaf, Math.round(z / leaf) * leaf); job = work(); } const end = performance.now() + ms; while (job && performance.now() < end) if (job.next().done) job = null; },
    get busy() { return !!job; } };
}

// ---------- ground you can believe up close ----------
// sand: a sheet of ripples (slope in red and green, height in blue, wind blowing toward +x of the sheet). grain: the same for single grains.
// marks: what createMarks() returns. Without textures it still works, only smoother.
export function groundMaterial(world, { base = [.78, .47, .27], shade = [.60, .30, .19], ripples = .5, grain = .5, glint = 1, wind = [.35, .94], soft = .35, roughness = .92, sand = null, grains = null, tile = 4.6, marks = null } = {}) {
  const f = x => Number(x).toFixed(4), v = a => `vec3(${a.map(f)})`, wl = Math.hypot(...wind), w = `vec2(${f(wind[0] / wl)},${f(wind[1] / wl)})`, none = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); none.needsUpdate = true;
  return world.material(new THREE.MeshStandardMaterial({ roughness, metalness: 0 }), { baked: true, uniforms: { uSand: { value: sand ?? none }, uGrain: { value: grains ?? none }, uMarks: { value: marks?.texture ?? none }, uMarkAt: marks?.at ?? { value: new THREE.Vector4(0, 0, 1e-3, 0) } },
    pars: `uniform sampler2D uSand,uGrain,uMarks; uniform vec4 uMarkAt; vec3 gN; vec2 gB; float gPx,gHigh=.5,gCalm=0.,gShut=1.,gWall=0.;
      const vec2 W=${w}; vec2 toWind(vec2 p){ return vec2(dot(p,W),dot(p,vec2(-W.y,W.x))); } vec2 fromWind(vec2 g){ return W*g.x+vec2(-W.y,W.x)*g.y; }
      // Two readings of the sheet at different sizes, traded by noise, so nobody finds where it repeats.
      vec3 rippled(vec2 p){ vec2 q=toWind(p)+vec2(vnoise(p*.13),vnoise(p*.13+9.))*1.6; float m=smoothstep(.35,.65,vnoise(p*.09+4.)); vec3 a=texture2D(uSand,q/${f(tile)}).xyz, b=texture2D(uSand,vec2(q.x+q.y*.12,q.y-q.x*.12)/${f(tile * 1.47)}+.37).xyz; return mix(a,b,m); }
      vec2 mark(vec2 p){ vec2 u=(p-uMarkAt.xy)/uMarkAt.z+.5; vec2 e=smoothstep(.5,.46,abs(u-.5)); vec4 t=texture2D(uMarks,u); return vec2((t.r-.5)*.4,t.g)*e.x*e.y; } // height in metres, and how far the ripples are wiped out
      float glints(vec2 p, vec3 h, vec3 n, float px){ float l=log2(max(px*2.6,.012)), i=floor(l), s=0.; vec2 want=h.xz/max(h.y,.05)-n.xz/max(n.y,.05); for(int k=0;k<2;k++){ float z=exp2(i+float(k)); vec2 q=p/z, c=floor(q); float a=h21(c+i*7.),b=h21(c+11.3),e=h21(c+27.1); vec2 tilt=(vec2(a,b)-.5)*1.5; float on=smoothstep(.17,.02,length(want-tilt))*smoothstep(.34,.08,length(q-c-.5-(vec2(b,e)-.5)*.5))*step(.45,e); s+=on*(k==0?1.-(l-i):l-i); } return s; }`,
    color: `{ vec3 dx=dFdx(vWP),dy=dFdy(vWP); gN=inverseTransformDirection(normalize(vNormal),viewMatrix); gPx=length(fwidth(vWP.xz)); vec2 p=vWP.xz; float away=length(vWP-cameraPosition);
      gWall=smoothstep(.93,.86,gN.y); float patchy=smoothstep(.22,.62,fbm(p*.045)); // ripples can't stand on a steep face; there the sand has slid
      vec3 t=rippled(p); float k=${f(ripples)}*(1.-gWall)*(.30+.70*patchy); vec2 M=mark(p); k*=1.-M.y; gHigh=mix(.5,t.z,k); gB=fromWind((t.xy-.5)*2.)*k*1.15;
      vec2 gq=p*1.9; vec3 g=texture2D(uGrain,gq).xyz, g2=texture2D(uGrain,p*.31+.2).xyz; float near=smoothstep(14.,3.,away); gB+=((g.xy-.5)*near*(1.+.8*M.y)+(g2.xy-.5)*.55)*${f(grain * .9)};
      if(gWall>0.){ vec2 dn=normalize(gN.xz+1e-4); vec2 q=vec2(dot(p,vec2(-dn.y,dn.x))*1.3,dot(p,dn)*.12); vec3 s=texture2D(uGrain,q*.5).xyz; gB+=vec2(-dn.y,dn.x)*(s.x-.5)*.9*gWall; }
      if(M.y>.004||abs(M.x)>.0005){ float e=max(uMarkAt.z/uMarkAt.w,gPx*.7); gB+=vec2(mark(p+vec2(e,0.)).x-mark(p-vec2(e,0.)).x,mark(p+vec2(0.,e)).x-mark(p-vec2(0.,e)).x)/(2.*e); }
      float climb=uSun.y/length(uSun.xz); vec2 S=normalize(uSun.xz); // small forms shade one another when the sun is low
      if(away<26.){ float o=0., fade=smoothstep(26.,10.,away); for(int i=1;i<=3;i++){ float d=float(i)*.022; o=max(o,(rippled(p+S*d).z-t.z)*k*.030-climb*d*.8); } gShut=1.-smoothstep(0.,.006,o)*.75*fade; float m=0.; if(M.y>.004||abs(M.x)>.0005) for(int i=1;i<=6;i++){ float d=float(i)*.05; m=max(m,mark(p+S*d).x-M.x-climb*d*.8); } gShut*=1.-smoothstep(0.,.02,m)*.8; }
      float big=fbm(p*.013), tone=smoothstep(.3,.75,big+.25*vnoise(p*.21)); diffuseColor.rgb=mix(${v(shade)},${v(base)},.35+.65*tone); diffuseColor.rgb*=mix(.80,1.14,gHigh)*(.95+.10*g2.z)*(1.-.16*(1.-g.z)*near); diffuseColor.rgb*=1.-.22*smoothstep(0.,-.03,M.x)*M.y; }`,
    normal: `normal=normalize(normal-(viewMatrix*vec4(gB.x,0.,gB.y,0.)).xyz);`,
    light: `{ vec3 n=inverseTransformDirection(normal,viewMatrix), r=normalize(vWP-cameraPosition), h=normalize(uSun-r); float L=vLit*gShut, through=pow(max(dot(r,uSun),0.),4.);
      outgoingLight-=reflectedLight.directDiffuse*(1.-gShut); outgoingLight+=diffuseColor.rgb*uSunCol*L*(${f(soft * .35)}*smoothstep(-.45,.4,dot(n,uSun))*(1.-max(dot(n,uSun),0.))+${f(soft * .5)}*through*pow(clamp(1.-dot(n,-r),0.,1.),3.));
      outgoingLight+=uSunCol*L*glints(vWP.xz,h,n,gPx)*${f(glint * 1.5)}*smoothstep(45.,6.,length(vWP-cameraPosition))*smoothstep(-.05,.2,dot(n,uSun)); }` });
}

// ---------- marks: dents and tracks pressed into the ground near the player, drawn from above into a height picture ----------
export function createMarks(world, { size = 52, px = 2048, length = 900, lines = 2 } = {}) {
  const rt = new THREE.WebGLRenderTarget(px, px, { depthBuffer: false, generateMipmaps: false }), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-size / 2, size / 2, size / 2, -size / 2, .1, 10), at = { value: new THREE.Vector4(0, 0, size, px) }; cam.up.set(0, 0, 1); rt.texture.anisotropy = 8;
  const mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec3 side; varying vec3 vS; void main(){ vS=side; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vS; void main(){ float e=abs(vS.x), cut=smoothstep(.62,.08,e), berm=smoothstep(.30,.66,e)*smoothstep(1.,.62,e); float h=-cut*vS.z+berm*vS.z*.38; gl_FragColor=vec4(.5+h/.4,smoothstep(1.,.6,e),0.,smoothstep(1.,.82,e)*vS.y); }` });
  const rows = Array.from({ length: lines }, () => { const g = new THREE.BufferGeometry(), pos = new Float32Array(length * 6), side = new Float32Array(length * 6), ix = []; for (let i = 0; i < length - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('side', new THREE.BufferAttribute(side, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m); return { g, pos, side, n: 0 }; });
  return { texture: rt.texture, at, add(k, x, z, dx, dz, on, width = .2, depth = .06) { const r = rows[k]; if (r.n === length) { r.pos.copyWithin(0, 6); r.side.copyWithin(0, 6); r.n--; } const l = Math.hypot(dx, dz) || 1, a = -dz / l * width, b = dx / l * width; r.pos.set([x - a, 0, z - b, x + a, 0, z + b], r.n * 6); r.side.set([-1, on, depth, 1, on, depth], r.n * 6); r.n++; r.g.setDrawRange(0, Math.max(0, r.n - 1) * 6); r.g.attributes.position.needsUpdate = r.g.attributes.side.needsUpdate = true; },
    clear() { for (const r of rows) { r.n = 0; r.g.setDrawRange(0, 0); } }, update(x, z) { const t = size / px * 4; x = Math.round(x / t) * t; z = Math.round(z / t) * t; at.value.x = x; at.value.y = z; cam.position.set(x, 5, z); cam.lookAt(x, 0, z); cam.projectionMatrix.elements[0] = -2 / size; const c = world.renderer.getClearColor(new THREE.Color()), a = world.renderer.getClearAlpha(); world.renderer.setRenderTarget(rt); world.renderer.setClearColor(0x800000, 1); world.renderer.clear(); world.renderer.render(scene, cam); world.renderer.setRenderTarget(null); world.renderer.setClearColor(c, a); } };
}

// ---------- models kept in a script file (see models.js) ----------
export function unpackModels(HEAD, DATA) {
  const s = atob(DATA), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); const out = {};
  for (const k in HEAD) { const h = HEAD[k], q = new Uint16Array(b.buffer, h.at, h.n * 4), p = new Float32Array(h.n * 3); for (let i = 0; i < h.n; i++) for (let j = 0; j < 3; j++) p[i * 3 + j] = h.lo[j] + q[i * 4 + j] / 65535 * (h.hi[j] - h.lo[j]); let o = h.at + h.n * 8; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b.buffer, o, h.n * 4), 4, true)); o += h.n * 4; g.setAttribute('tone', new THREE.BufferAttribute(new Uint8Array(b.buffer, o, h.n * 4), 4, true)); o += h.n * 4; g.setIndex(new THREE.BufferAttribute(new Uint16Array(b.buffer, o, h.i), 1)); g.computeBoundingSphere(); out[k] = g; }
  return out;
}

// ---------- particles: born on the processor, flown by the graphics card ----------
export function createParticles(world, { max = 6000, color = [.85, .55, .35], drag = 1.6, gravity = 5, wind = [0, 0, 0], opacity = .5, blur = 1, puffs = null } = {}) {
  const g = new THREE.BufferGeometry(), a = new THREE.BufferAttribute(new Float32Array(max * 4), 4), b = new THREE.BufferAttribute(new Float32Array(max * 4).fill(-1), 4); let n = 0, dirty = 0; a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3)); g.setAttribute('a', a); g.setAttribute('b', b); const life = new THREE.BufferAttribute(new Float32Array(max * 2), 2); life.setUsage(THREE.DynamicDrawUsage); g.setAttribute('life', life);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...world.uniforms, uTall: { value: 1 }, uColor: { value: new THREE.Vector3(...color) }, uWind: { value: new THREE.Vector3(...wind) }, uPuffs: { value: puffs } },
    vertexShader: `attribute vec4 a,b; attribute vec2 life; uniform float uTime,uTall; uniform vec3 uWind; varying float vA,vLit; varying vec3 vP; varying float vS;
      void main(){ float t=uTime-a.w, k=t/max(life.x,.01); if(life.x<=0.||k<0.||k>1.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; vA=0.; vLit=0.; vS=0.; vP=vec3(0.); return; } // not born yet, or gone: nothing about it may be worked out, or its size runs over and covers the screen
      vec3 v=b.xyz-uWind; float e=(1.-exp(-t*${drag.toFixed(3)}))/${drag.toFixed(3)}; vec3 p=a.xyz+v*e+uWind*t-vec3(0.,${gravity.toFixed(3)},0.)*(t-e)/${drag.toFixed(3)};
      vP=p; vLit=life.y; vS=fract(a.w*37.7+a.x); vA=smoothstep(0.,.08,k)*(1.-k)*(1.-k); vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; { float nearer=q.z+min(b.w*(1.+k*2.)*.55,-q.z*.5); vec4 z=projectionMatrix*vec4(q.xy,nearer,1.); gl_Position.z=z.z/z.w*gl_Position.w; } /* measured from its near side, so the ground doesn't slice it */ gl_PointSize=min(b.w*(1.+k*2.4)*uTall*projectionMatrix[1][1]*.5/max(-q.z,.3),uTall*.35); }`,
    fragmentShader: puffs ? `varying float vA,vS,vLit; varying vec3 vP; uniform vec3 uColor; uniform sampler2D uPuffs; ${SKY} void main(){ vec3 L=(viewMatrix*vec4(uSun,0.)).xyz; vec2 q=gl_PointCoord; if(L.x<0.) q.x=1.-q.x; float i=floor(vS*16.); q.y=1.-q.y; vec4 t=texture2D(uPuffs,(clamp(q,.01,.99)+vec2(mod(i,4.),floor(i/4.)))/4.); // each puff holds how light from the side and from above gets through it
      float k=t.a*vA*${opacity.toFixed(3)}; if(k<.004) discard; vec3 r=normalize(vP-cameraPosition); float s=max(dot(r,uSun),0.), rim=1.-t.a; vec3 c=uColor*(uSunCol*vLit*(.10+.62*mix(t.g,t.r,clamp(abs(L.x)*1.3,0.,1.))*(1.-.4*s)+pow(s,5.)*(.35+1.3*rim))+skyLight(vec3(0.,1.,0.))*(.35+.65*t.g)+uHorizon*.28); gl_FragColor=vec4(haze(c,vP,cameraPosition),k); }` : `varying float vA,vS,vLit; varying vec3 vP; uniform vec3 uColor; ${SKY} void main(){ vec2 q=gl_PointCoord-.5; float d=length(q)*2., n=vnoise(gl_PointCoord*4.+vS*50.); float k=smoothstep(1.,${(1 - blur * .85).toFixed(3)},d+(n-.5)*.7)*smoothstep(1.,.7,d)*vA*${opacity.toFixed(3)}; if(k<.004) discard;
      vec3 r=normalize(vP-cameraPosition); float s=max(dot(r,uSun),0.); vec3 c=uColor*(uSunCol*vLit*(.30+1.1*pow(s,6.))+skyLight(vec3(0.,1.,0.))*.55+uHorizon*.25); gl_FragColor=vec4(haze(c,vP,cameraPosition),k); }` });
  const mesh = new THREE.Points(g, m); mesh.frustumCulled = false; mesh.renderOrder = 200; mesh.onBeforeRender = r => { m.uniforms.uTall.value = r.getRenderTarget()?.height ?? r.domElement.height; }; world.scene.add(mesh);
  return { mesh, emit(x, y, z, vx, vy, vz, size, last, lit = 1) { a.array.set([x, y, z, world.uniforms.uTime.value], n * 4); b.array.set([vx, vy, vz, size], n * 4); life.array[n * 2] = last; life.array[n * 2 + 1] = lit; n = (n + 1) % max; dirty = 1; }, update() { if (dirty) { a.needsUpdate = b.needsUpdate = life.needsUpdate = true; dirty = 0; } } };
}

// ---------- the mark something leaves on the ground ----------
export function createTrail(world, { width = .5, color = [.42, .22, .14], length = 700, lift = .035 } = {}) {
  const pos = new Float32Array(length * 6), side = new Float32Array(length * 4), g = new THREE.BufferGeometry(), idx = []; for (let i = 0; i < length - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('side', new THREE.BufferAttribute(side, 2)); g.setIndex(idx); let n = 0;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { ...world.uniforms, uColor: { value: new THREE.Vector3(...color) } },
    vertexShader: 'attribute vec2 side; varying vec2 vS; varying vec3 vP; void main(){ vS=side; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vS; varying vec3 vP; uniform vec3 uColor; ${SKY} void main(){ float e=abs(vS.x), cut=smoothstep(.75,.45,e), rim=smoothstep(.55,.78,e)*smoothstep(1.,.85,e); vec3 c=mix(uColor*(skyLight(vec3(0.,1.,0.))*1.1+uHorizon*.35),uColor*2.1*uSunCol,rim*.75); gl_FragColor=vec4(haze(c,vP,cameraPosition),(cut*.62+rim*.5)*vS.y); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 2; world.scene.add(mesh);
  return { mesh, add(x, z, dx, dz, on, height) { // call every half metre or so; on = 0 lifts the pen
    if (n === length) { pos.copyWithin(0, 6); side.copyWithin(0, 4); n--; } const l = Math.hypot(dx, dz) || 1, rx = -dz / l * width, rz = dx / l * width; for (const [k, s] of [[0, -1], [1, 1]]) { const X = x + rx * s, Z = z + rz * s; pos.set([X, height(X, Z) + lift, Z], n * 6 + k * 3); side.set([s, on], n * 4 + k * 2); } n++; g.setDrawRange(0, Math.max(0, n - 1) * 6); g.attributes.position.needsUpdate = g.attributes.side.needsUpdate = true; } };
}

// ---------- camera ----------
export function createRig(world, height) {
  const c = world.camera, yaw = new Spring(0, 3.2), dist = new Spring(7, 2.6), rise = new Spring(2.6, 3), fov = new Spring(60, 2.2), roll = new Spring(0, 4), hop = new Spring(0, 9), y = new Spring(0, 14), pan = new Spring(0, 3); const dir = new THREE.Vector3(); let shake = 0, t = 0; const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  return { bump(k) { if (!calm) shake = Math.min(1, shake + k); }, cut(p, a, side = 0) { pan.set(side); yaw.set(a); y.set(p.y); hop.set(0); },
    // It looks where you are going, not where you point; it backs off and widens with speed; it never goes into the ground.
    follow(p, heading, { distance = 6.5, up = 2.4, ahead = 5, view = 62, lean = 0, look = .9, aside = 0, raise = 0 } = {}, dt) {
      t += dt; yaw.to(yaw.x + angle(heading - yaw.x), dt); dist.to(distance, dt); rise.to(up, dt); fov.to(view * (c.aspect < 1 ? 1.22 : 1), dt); roll.to(calm ? 0 : lean, dt); y.to(p.y, dt); shake = Math.max(0, shake - dt * 1.8);
      const s = Math.sin(yaw.x), k = Math.cos(yaw.x), X = p.x - s * dist.x, Z = p.z - k * dist.x; let Y = y.x + rise.x, need = 0; for (let i = 0; i <= 4; i++) { const f = i / 5; need = Math.max(need, (height(lerp(X, p.x, f), lerp(Z, p.z, f)) + 1.1 * (1 - f) - lerp(Y, p.y, f)) / (1 - f)); }
      hop.to(Math.max(0, need), dt, need > hop.x ? 14 : 3); Y = Math.max(Y + hop.x, height(X, Z) + .7); const q = shake * shake * .16;
      c.position.set(X + Math.sin(t * 47) * q, Y + Math.sin(t * 59) * q, Z); c.up.set(0, 1, 0); c.lookAt(p.x + s * ahead, y.x + look, p.z + k * ahead); const low = Math.asin(clamp((c.position.y - p.y - .6) / Math.max(1, c.position.distanceTo(p)), -1, 1)), gaze = -Math.asin(c.getWorldDirection(dir).y), room = c.fov * Math.PI / 180 * .27; if (low - gaze > room) c.rotateX(-(low - gaze - room)); /* whatever happens, the player stays in the picture */ c.rotateZ(roll.x); const W = 1000 * c.aspect; if (aside || raise || Math.abs(pan.x) > 1e-3 || c.view?.enabled) { pan.to(aside, dt, 3); if (Math.abs(pan.x) < 1e-3 && !raise) c.clearViewOffset(); else c.setViewOffset(W, 1000, -pan.x * W, raise * 1000, W, 1000); } if (Math.abs(c.fov - fov.x) > .01) { c.fov = fov.x; c.updateProjectionMatrix(); } } };
}

// ---------- hands: keys, touch and gamepad read as the same three numbers ----------
export function createInput(el) {
  const down = new Set(), fingers = new Map(), hit = new Set(), input = { x: 0, y: 0, act: false, used: 'keys', pressed: k => hit.has(k), end() { hit.clear(); }, read() {
    const k = (...a) => a.some(c => down.has(c)) ? 1 : 0; let x = k('ArrowRight', 'KeyD') - k('ArrowLeft', 'KeyA'), y = k('ArrowUp', 'KeyW') - k('ArrowDown', 'KeyS'), act = !!k('Space');
    let n = 0; for (const f of fingers.values()) { if (Math.abs(f.x - f.x0) > 12) x += clamp((f.x - f.x0) / 70, -1, 1); n++; } if (n > 1) act = true;
    for (const p of navigator.getGamepads?.() ?? []) if (p) { if (Math.abs(p.axes[0]) > .12) x += p.axes[0]; act ||= p.buttons[0]?.pressed; y += (p.buttons[7]?.value ?? 0) - (p.buttons[6]?.value ?? 0); } input.x = clamp(x, -1, 1); input.y = clamp(y, -1, 1); input.act = act; return input; } };
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (/^(Arrow|Space)/.test(e.code) && !e.target.closest?.('button,input')) e.preventDefault(); if (!e.repeat) hit.add('any').add(e.code); down.add(e.code); input.used = 'keys'; });
  addEventListener('keyup', e => down.delete(e.code)); addEventListener('blur', () => { down.clear(); fingers.clear(); });
  el.style.touchAction = 'none'; el.addEventListener('pointerdown', e => { hit.add('any'); if (e.pointerType === 'mouse') return; input.used = 'touch'; fingers.set(e.pointerId, { x0: e.clientX, x: e.clientX }); el.setPointerCapture(e.pointerId); }); el.addEventListener('pointermove', e => { const f = fingers.get(e.pointerId); if (f) f.x = e.clientX; }); for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, e => fingers.delete(e.pointerId));
  return input;
}

// ---------- sound with no files: filtered noise that follows the game, and struck notes ----------
export function createSound() {
  let ac, out, room, buf, muted = false; const layers = {};
  const start = () => { if (ac) { ac.resume(); return; } const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.gain.value = muted ? 0 : .8; const lim = ac.createDynamicsCompressor(); out.connect(lim).connect(ac.destination);
    const n = ac.sampleRate * 6; buf = ac.createBuffer(1, n, ac.sampleRate); const d = buf.getChannelData(0); let a = 0, b = 0, c = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = .997 * a + w * .03; b = .96 * b + w * .1; c = .6 * c + w * .35; d[i] = (a + b + c) * .6; }
    const ir = ac.createBuffer(2, ac.sampleRate * 2.6, ac.sampleRate); for (let k = 0; k < 2; k++) { const q = ir.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3); } room = ac.createConvolver(); room.buffer = ir; const wet = ac.createGain(); wet.gain.value = .32; room.connect(wet).connect(out);
    for (const k in layers) build(layers[k]); document.addEventListener('visibilitychange', () => document.hidden ? ac.suspend() : ac.resume()); };
  const build = l => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = l.rate; l.f = ac.createBiquadFilter(); l.f.type = l.type; l.f.Q.value = l.q; l.g = ac.createGain(); l.g.gain.value = 0; s.connect(l.f).connect(l.g).connect(out); s.start(0, Math.random() * 5); };
  return { start, mute(m = !muted) { muted = m; if (ac) out.gain.setTargetAtTime(m ? 0 : .8, ac.currentTime, .05); return m; }, layer(name, type = 'bandpass', q = .5, rate = 1) { layers[name] = { type, q, rate }; if (ac) build(layers[name]); },
    set(name, level, freq) { const l = layers[name]; if (!ac || !l?.g) return; l.g.gain.setTargetAtTime(level, ac.currentTime, .06); l.f.frequency.setTargetAtTime(freq, ac.currentTime, .06); },
    note(hz, { level = .2, last = 1.4, type = 'sine', delay = 0, bright = .25 } = {}) { if (!ac) return; const t = ac.currentTime + delay + .005; for (const [m, k] of [[1, 1], [2.01, bright], [3.98, bright * .35]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = hz * m; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level * k, t + .006); g.gain.exponentialRampToValueAtTime(1e-4, t + last / m ** .5); o.connect(g); g.connect(out); g.connect(room); o.start(t); o.stop(t + last + .05); } },
    thud(k = 1, freq = 420) { if (!ac) return; const t = ac.currentTime + .005, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; f.type = 'lowpass'; f.frequency.setValueAtTime(freq * 3, t); f.frequency.exponentialRampToValueAtTime(freq * .3, t + .35); g.gain.setValueAtTime(k * 1.4, t); g.gain.exponentialRampToValueAtTime(1e-4, t + .5); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 5); s.stop(t + .55); const o = ac.createOscillator(), h = ac.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + .22); h.gain.setValueAtTime(k * .5, t); h.gain.exponentialRampToValueAtTime(1e-4, t + .3); o.connect(h).connect(out); o.start(t); o.stop(t + .32); } };
}
