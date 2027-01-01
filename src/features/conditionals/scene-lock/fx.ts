/* Small moving things of the lock, one draw for each kind: streams and the drops they throw, bubbles, smoke and steam,
   splashes, and the dust in the light. Everything moves in the vertex shader; the show only sets where and how much. */
import * as THREE from 'three';
import { random } from '../scene/builder';
import { LAMP_GLSL, type Uniforms } from '../scene/materials';
import { LAMPS } from './layout';

export const STREAMS = 10, VENTS = 3, BURSTS = 3;
/** Places that give bubbles, and places that give smoke. */
export type Bubbler = 'inlet' | 'tower' | 'hose' | 'mouth' | 'craft';
const BUBBLERS: readonly Bubbler[] = ['inlet', 'tower', 'hose', 'mouth', 'craft'];
export type Chimney = 'vent' | 'pump' | 'stove';
const CHIMNEYS: readonly Chimney[] = ['vent', 'pump', 'stove'];
export type BurstKind = 'splash' | 'spark' | 'dust';
const DOT = 'float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard;';
const cloud = (n: number, seed: number) => {
  const g = new THREE.BufferGeometry(), r = random(seed);
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('s', new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 4 }, r), 4));
  return g;
};
const vec4s = (n: number) => ({ value: Array.from({ length: n }, () => new THREE.Vector4()) });

export function createLockFx(u: Uniforms, amount: number) {
  const uPx = { value: 800 }, group = new THREE.Group();
  const add = <T extends THREE.Object3D>(o: T, order: number) => { o.frustumCulled = false; o.renderOrder = order; group.add(o); return o; };
  const blend = { transparent: true, depthWrite: false } as const, glow = { ...blend, blending: THREE.AdditiveBlending } as const;
  const lampU = { uLampA: u.uLampA, uLampB: u.uLampB, uLampC: u.uLampC }, spots = LAMPS.filter((l) => l.group !== 'sea');

  const dust = add(new THREE.Points(cloud(Math.round(200 * amount), 5), new THREE.ShaderMaterial({
    ...glow, uniforms: { uTime: u.uTime, uPx, uSpot: { value: spots.map((l) => new THREE.Vector3(l.x, (l.y0 + l.y1) / 2, l.z + 1)) }, ...lampU },
    vertexShader: `attribute vec4 s; uniform float uTime,uPx; uniform vec3 uSpot[${spots.length}]; varying vec3 vC; ${LAMP_GLSL}
      void main(){ int k=int(s.w*${spots.length.toFixed(1)}); vec3 p=uSpot[k]+(s.xyz-.5)*vec3(4.,3.5,3.4);
        p+=vec3(sin(uTime*.13+s.x*40.),sin(uTime*.09+s.y*50.)-.2,cos(uTime*.11+s.z*60.))*.5; float tw=.5+.5*sin(uTime*(.5+s.z)+s.x*90.);
        vC=(min(lampLight(p),vec3(1.2))*.26+vec3(.03,.035,.025))*tw; vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp((.016+.02*s.y)*uPx/-m.z,1.,3.5); }`,
    fragmentShader: `varying vec3 vC; void main(){ ${DOT} gl_FragColor=vec4(vC*(1.-d*d),1.); }`,
  })), 6);

  // smoke and steam: each place has its colour (w = how much), its rise and its size
  const puffs = Math.max(6, Math.round(17 * amount)), quad = new THREE.InstancedBufferGeometry(), uVent = vec4s(VENTS), uHue = vec4s(VENTS);
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  quad.setAttribute('s', new THREE.InstancedBufferAttribute(Float32Array.from({ length: puffs * VENTS * 4 }, random(9)), 4)); quad.instanceCount = puffs * VENTS;
  const steam = add(new THREE.Mesh(quad, new THREE.ShaderMaterial({
    ...blend, uniforms: { uTime: u.uTime, uFoamTex: u.uFoamTex, uVent, uHue, ...lampU },
    vertexShader: `attribute vec4 s; uniform float uTime; uniform vec4 uVent[${VENTS}],uHue[${VENTS}]; varying vec2 q; varying float a,vS; varying vec3 vC; ${LAMP_GLSL}
      void main(){ int k=gl_InstanceID%${VENTS}; float big=uVent[k].w, t=fract(s.x+uTime*(.30+.14*s.y)); vec3 p=uVent[k].xyz+vec3((s.z-.5)*.5+sin(t*5.+s.w*6.)*.25*t,t*1.7,(s.w-.5)*.4+t*.3)*big;
        a=smoothstep(0.,.10,t)*pow(1.-t,1.3)*uHue[k].w; vC=uHue[k].rgb*(.75+min(lampLight(p),vec3(.9))*.5); q=position.xy; vS=s.y*7.+t*.25;
        vec4 m=viewMatrix*vec4(p,1.); m.xy+=position.xy*(.20+t*.62)*big; gl_Position=a<.01?vec4(2.,2.,2.,1.):projectionMatrix*m; }`,
    fragmentShader: 'uniform sampler2D uFoamTex; varying vec2 q; varying float a,vS; varying vec3 vC; void main(){ float d=dot(q,q); if(d>1.) discard; float n=texture2D(uFoamTex,q*.16+vS).b; gl_FragColor=vec4(vC*(.55+.9*n),a*(1.-d)*(1.-d)*smoothstep(.10,.7,n)); }',
  })), 8);

  // streams: crossed ribbons from uFrom (w = width) to uTo (w = strength)
  const uFrom = vec4s(STREAMS), uTo = vec4s(STREAMS), p: number[] = [], uv: number[] = [], idx: number[] = [], rows = 10;
  for (let i = 0; i < STREAMS; i++) for (const side of [0, 1]) for (let j = 0; j <= rows; j++) { const o = p.length / 3; for (const e of [-1, 1]) { p.push(e, j / rows, side); uv.push(i, 0); } if (j < rows) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const fall = new THREE.BufferGeometry(); fall.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); fall.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); fall.setIndex(idx);
  const falls = add(new THREE.Mesh(fall, new THREE.ShaderMaterial({
    ...blend, side: THREE.DoubleSide, uniforms: { uTime: u.uTime, uFoamTex: u.uFoamTex, uFrom, uTo },
    vertexShader: `uniform vec4 uFrom[${STREAMS}],uTo[${STREAMS}]; varying vec2 q; varying float s,k,t; void main(){ int i=int(uv.x+.5); vec4 a=uFrom[i], b=uTo[i]; t=position.y; float h=a.y-b.y; s=b.w; k=position.x; float w=a.w*(.5+.5*sqrt(b.w))*(.7+.6*t);
      vec3 P=vec3(mix(a.x,b.x,t),a.y-h*(length(a.xz-b.xz)>.05?t*t:t),mix(a.z,b.z,t)); if(position.z<.5) P.y+=position.x*w; else P.x+=position.x*w; if(length(a.xz-b.xz)<.4) { P=vec3(mix(a.x,b.x,t),a.y-h*t,mix(a.z,b.z,t)); if(position.z<.5) P.x+=position.x*w; else P.z+=position.x*w; } q=vec2(position.x*w*1.1+uv.x*.3+position.z*.5,sqrt(t)*max(length(a.xyz-b.xyz),.2)); gl_Position=s<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(P,1.); }`,
    fragmentShader: 'uniform float uTime; uniform sampler2D uFoamTex; varying vec2 q; varying float s,k,t; void main(){ float n=texture2D(uFoamTex,vec2(q.x*.5,q.y*.22-uTime*1.15)).g, m=texture2D(uFoamTex,vec2(q.x*.9+.3,q.y*.13-uTime*.8)).r, e=1.-abs(k); float a=smoothstep(0.,.55,e)*(.38+.5*n+.35*m)*(.45+.55*s)*smoothstep(1.,.86,t); vec3 c=mix(vec3(.10,.36,.34),vec3(.62,.86,.78),clamp(n*.7+m*.5-.1+(1.-e)*.3,0.,1.)); gl_FragColor=vec4(c*.72,clamp(a,0.,1.)*.86); }',
  })), 7);
  const drops = add(new THREE.Points(cloud(Math.round(190 * amount), 11), new THREE.ShaderMaterial({
    ...glow, uniforms: { uTime: u.uTime, uPx, uTo },
    vertexShader: `attribute vec4 s; uniform float uTime,uPx; uniform vec4 uTo[${STREAMS}]; varying float a; void main(){ float c=s.x+uTime*(1.1+s.y*.7), t=fract(c), n=floor(c), r=fract(s.z+n*.618), w=fract(s.w+n*.382); vec4 b=uTo[int(s.w*${(STREAMS - 0.01).toFixed(2)})]; float v=1.1+w*1.9*b.w, T=t*v*.408;
      vec3 p=b.xyz+vec3(cos(r*6.28),0.,sin(r*6.28))*T*(.7+b.w); p.y+=v*T-4.9*T*T; a=(1.-t)*smoothstep(0.,.3,b.w); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=a<.02?0.:clamp((.03+.035*w)*uPx/-m.z,1.,7.); }`,
    fragmentShader: `varying float a; void main(){ ${DOT} gl_FragColor=vec4(vec3(.26,.46,.40)*a*(1.-d),1.); }`,
  })), 7);

  // bubbles: from uAt (w = spread) up to uUp.x; uUp.y = how many, uUp.z = size
  const uAt = vec4s(BUBBLERS.length), uUp = vec4s(BUBBLERS.length);
  const foam = add(new THREE.Points(cloud(Math.round(300 * amount), 17), new THREE.ShaderMaterial({
    ...blend, uniforms: { uTime: u.uTime, uPx, uAt, uUp },
    vertexShader: `attribute vec4 s; uniform float uTime,uPx; uniform vec4 uAt[${BUBBLERS.length}],uUp[${BUBBLERS.length}]; varying float a; void main(){ int i=int(s.w*${(BUBBLERS.length - 0.01).toFixed(2)}); vec4 e=uAt[i], k=uUp[i]; float own=fract(s.w*${(BUBBLERS.length - 0.01).toFixed(2)}), rise=max(k.x-e.y,.05), v=.9+.8*s.y, c=s.x+uTime*v/rise, t=fract(c), n=floor(c), r=fract(s.z+n*.618)*6.283, w=sqrt(fract(own*7.+n*.382));
      vec3 p=e.xyz+vec3(cos(r)*w,0.,sin(r)*w)*e.w*(.45+.75*t); p.y+=t*rise; p.x+=sin(uTime*3.+s.z*40.)*.06; a=step(own,k.y)*smoothstep(0.,.06,t)*smoothstep(1.,.95,t); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=a<.02?0.:clamp((.05+.13*s.y*s.z)*k.z*(.7+.5*t)*uPx/-m.z,1.5,26.); }`,
    fragmentShader: 'varying float a; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=length(q); if(d>1.) discard; float rim=smoothstep(.45,.92,d)*smoothstep(1.,.90,d), hot=smoothstep(.34,.05,length(q-vec2(-.35,-.42))); gl_FragColor=vec4(vec3(.34,.72,.64)*(.35+rim*1.1)+hot*vec3(.75,.85,.75),a*(.16+.72*rim+.8*hot)); }',
  })), 9);

  // single bursts: x, y, z, age; kind and size
  const uB = vec4s(BURSTS), uK = { value: Array.from({ length: BURSTS }, () => new THREE.Vector2()) };
  const burst = add(new THREE.Points(cloud(Math.round(70 * Math.max(0.6, amount)) * BURSTS, 23), new THREE.ShaderMaterial({
    ...blend, uniforms: { uPx, uB, uK },
    vertexShader: `attribute vec4 s; uniform vec4 uB[${BURSTS}]; uniform vec2 uK[${BURSTS}]; uniform float uPx; varying vec4 vC; void main(){ int i=gl_VertexID%${BURSTS}; float t=uB[i].w, kind=uK[i].x, big=uK[i].y; vec3 p=uB[i].xyz, d=vec3(s.x-.5,0.,s.z-.5); float z, live=step(t,1.6);
      if(kind<.5){ vec3 v=normalize(vec3(d.x*1.2,.75+s.y*.5,d.z*1.2))*(2.2+3.6*s.w)*sqrt(big); p+=v*t-vec3(0.,4.9*t*t,0.); z=.05+.08*s.y; vC=vec4(.48,.74,.66,max(0.,1.-t*.72)); }
      else if(kind<1.5){ vec3 v=normalize(vec3(d.x,.2+s.y*.8,d.z))*(1.6+3.2*s.w); p+=v*t*(1.-.35*t)-vec3(0.,3.2*t*t,0.); z=.045; vC=vec4(3.4,1.5,.35,max(0.,1.-t*(1.3+s.x))); }
      else { float r=s.x*6.283; p+=vec3(cos(r),.10+s.y*.28,sin(r))*(.5+1.5*s.w)*big*(1.-exp(-t*2.6)); z=(.16+.22*s.y)*big*(1.+t); vC=vec4(.36,.33,.25,.30*max(0.,1.-t*.7)); }
      vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=vC.a*live<.01?0.:clamp(z*uPx/-m.z,1.,46.); }`,
    fragmentShader: `varying vec4 vC; void main(){ ${DOT} gl_FragColor=vec4(vC.rgb,vC.a*(1.-d)*(1.3-.6*d)); }`,
  })), 10);
  burst.visible = false; uB.value.forEach((v) => { v.w = 9; });
  let slot = 0, quiet = false;
  return {
    group, uPx,
    /** Ambient particles off (less motion); streams, smoke and what tells something stay. */
    calm(on: boolean) { quiet = on; dust.visible = !on; },
    stream(i: number, x: number, y: number, z: number, width: number, tx: number, ty: number, tz: number, power: number) { uFrom.value[i].set(x, y, z, width); uTo.value[i].set(tx, ty, tz, Math.abs(y - ty) < 0.05 ? 0 : power); },
    hush(i: number) { uTo.value[i].w = 0; },
    bubbles(who: Bubbler, x: number, y: number, z: number, spread: number, top: number, rate: number, size = 1) { const i = BUBBLERS.indexOf(who); uAt.value[i].set(x, y, z, spread); uUp.value[i].set(top, top - y < 0.15 ? 0 : rate, size, 0); },
    smoke(who: Chimney, x: number, y: number, z: number, size: number, color: readonly [number, number, number], rate: number) { const i = CHIMNEYS.indexOf(who); uVent.value[i].set(x, y, z, size); uHue.value[i].set(color[0], color[1], color[2], rate); },
    still() { uUp.value.forEach((v) => { v.y = 0; }); uHue.value.forEach((v) => { v.w = 0; }); uTo.value.forEach((v) => { v.w = 0; }); },
    fire(kind: BurstKind, x: number, y: number, z: number, size = 1) { uB.value[slot].set(x, y, z, 0); uK.value[slot].set(kind === 'splash' ? 0 : kind === 'spark' ? 1 : 2, size); slot = (slot + 1) % BURSTS; burst.visible = true; },
    step(dt: number) { let on = false; for (const v of uB.value) { v.w += dt; on ||= v.w < 1.6; } burst.visible = on; steam.visible = uHue.value.some((v) => v.w > 0.01); falls.visible = uTo.value.some((v) => v.w > 0.01); drops.visible = falls.visible && !quiet; foam.visible = uUp.value.some((v) => v.y > 0.01); },
    dispose() { group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); }); group.removeFromParent(); },
  };
}
export type LockFx = ReturnType<typeof createLockFx>;
