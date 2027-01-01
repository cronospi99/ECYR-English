/* Small moving things of the lift, one draw each: dust, steam, streams of water, the drops they throw and sparks.
   Everything moves in the vertex shader, as in ../scene/fx. */
import * as THREE from 'three';
import { random } from '../scene/builder';
import { LAMP_GLSL, type Uniforms } from '../scene/materials';
import { LAMPS } from './layout';

export type BurstKind = 'spark' | 'splash';
export const STREAMS = 7;
const DOT = 'float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard;';
const VENTS = [[-7.9, 2.9, -1.4], [5.1, 2.4, -0.5], [8.0, 0.1, 1.5], [-3.0, 0.1, -2.0]] as const;
const cloud = (n: number, seed: number) => {
  const g = new THREE.BufferGeometry(), r = random(seed);
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('s', new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 4 }, r), 4));
  return g;
};
export function createLiftFx(u: Uniforms, amount: number) {
  const uPx = { value: 800 }, group = new THREE.Group();
  const add = <T extends THREE.Object3D>(o: T) => { o.frustumCulled = false; group.add(o); return o; };
  const blend = { transparent: true, depthWrite: false } as const, glow = { ...blend, blending: THREE.AdditiveBlending } as const;
  const lampU = { uLampA: u.uLampA, uLampB: u.uLampB, uLampC: u.uLampC }, spots = LAMPS.filter((l) => l.group !== 'sea');

  const dust = add(new THREE.Points(cloud(Math.round(260 * amount), 5), new THREE.ShaderMaterial({
    ...glow, uniforms: { uTime: u.uTime, uPx, uSpot: { value: spots.map((l) => new THREE.Vector3(l.x, (l.y0 + l.y1) / 2, l.z + 1)) }, ...lampU },
    vertexShader: `attribute vec4 s; uniform float uTime,uPx; uniform vec3 uSpot[${spots.length}]; varying vec3 vC; ${LAMP_GLSL}
      void main(){ int k=int(s.w*${(spots.length + 2).toFixed(1)}); vec3 p=k<${spots.length}?uSpot[k]+(s.xyz-.5)*vec3(4.,3.5,4.):vec3((s.x-.5)*24.,1.+s.y*10.,-2.5+s.z*9.);
        p+=vec3(sin(uTime*.13+s.x*40.),sin(uTime*.09+s.y*50.)-.2,cos(uTime*.11+s.z*60.))*.5; float tw=.5+.5*sin(uTime*(.5+s.z)+s.x*90.);
        vC=(min(lampLight(p),vec3(1.2))*.30+vec3(.045,.05,.035))*tw; vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp((.018+.022*s.y)*uPx/-m.z,1.,4.); }`,
    fragmentShader: `varying vec3 vC; void main(){ ${DOT} gl_FragColor=vec4(vC*(1.-d*d),1.); }`,
  })));

  const puffs = Math.max(2, Math.round(7 * amount)), quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  quad.setAttribute('s', new THREE.InstancedBufferAttribute(Float32Array.from({ length: puffs * VENTS.length * 4 }, random(9)), 4)); quad.instanceCount = puffs * VENTS.length;
  const steam = add(new THREE.Mesh(quad, new THREE.ShaderMaterial({
    ...blend, uniforms: { uTime: u.uTime, uFoamTex: u.uFoamTex, uVent: { value: VENTS.map((v) => new THREE.Vector3(...v)) }, ...lampU },
    vertexShader: `attribute vec4 s; uniform float uTime; uniform vec3 uVent[${VENTS.length}]; varying vec2 q; varying float a,vS; varying vec3 vC; ${LAMP_GLSL}
      void main(){ int k=gl_InstanceID%${VENTS.length}; float t=fract(s.x+uTime*(.13+.05*s.y)); vec3 p=uVent[k]+vec3((s.z-.5)*.4+sin(t*5.+s.w*6.)*.2*t,t*1.9,(s.w-.5)*.3+t*.3);
        float puff=.55+.45*sin(uTime*.31+float(k)*2.1); a=smoothstep(0.,.12,t)*pow(1.-t,1.5)*puff; vC=vec3(.14,.17,.14)+min(lampLight(p),vec3(.8))*.22; q=position.xy; vS=s.y*7.+t*.25;
        vec4 m=viewMatrix*vec4(p,1.); m.xy+=position.xy*(.16+t*.7); gl_Position=projectionMatrix*m; }`,
    fragmentShader: 'uniform sampler2D uFoamTex; varying vec2 q; varying float a,vS; varying vec3 vC; void main(){ float d=dot(q,q); if(d>1.) discard; float n=texture2D(uFoamTex,q*.16+vS).b; gl_FragColor=vec4(vC*(.6+.8*n),a*(1.-d)*(1.-d)*smoothstep(.15,.8,n)*.40); }',
  })));

  // streams: crossed ribbons from uFrom (w = width) to uTo (w = strength); what falls far bends like a jet
  const uFrom = { value: Array.from({ length: STREAMS }, () => new THREE.Vector4()) }, uTo = { value: Array.from({ length: STREAMS }, () => new THREE.Vector4()) };
  const p: number[] = [], uv: number[] = [], idx: number[] = [], rows = 10;
  for (let i = 0; i < STREAMS; i++) for (const side of [0, 1]) for (let j = 0; j <= rows; j++) { const o = p.length / 3; for (const e of [-1, 1]) { p.push(e, j / rows, side); uv.push(i, 0); } if (j < rows) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  const fall = new THREE.BufferGeometry(); fall.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); fall.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); fall.setIndex(idx);
  const streams = add(new THREE.Mesh(fall, new THREE.ShaderMaterial({
    ...blend, side: THREE.DoubleSide, uniforms: { uTime: u.uTime, uFoamTex: u.uFoamTex, uMoonCol: u.uMoonCol, uFrom, uTo },
    vertexShader: `uniform vec4 uFrom[${STREAMS}],uTo[${STREAMS}]; varying vec2 q; varying float s,k; void main(){ int i=int(uv.x+.5); vec4 a=uFrom[i], b=uTo[i]; float t=position.y, h=a.y-b.y; s=b.w; k=position.x; float w=a.w*(.45+.55*sqrt(b.w))*(.6+.5*t);
      vec3 P=vec3(mix(a.x,b.x,t),a.y-h*(length(a.xz-b.xz)>.05?t*t:t),mix(a.z,b.z,t)); if(position.z<.5) P.x+=position.x*w; else P.z+=position.x*w; q=vec2(position.x*w*1.2+uv.x*.3+position.z*.5,sqrt(t)*max(h,.2)); gl_Position=s<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(P,1.); }`,
    fragmentShader: 'uniform float uTime; uniform sampler2D uFoamTex; uniform vec3 uMoonCol; varying vec2 q; varying float s,k; void main(){ float n=texture2D(uFoamTex,vec2(q.x*.9,q.y*.30-uTime*1.25)).g, m=texture2D(uFoamTex,vec2(q.x*1.4+.3,q.y*.16-uTime*.8)).r; float a=smoothstep(0.,.5,1.-abs(k))*(.30+.65*n+.35*m)*(.35+.65*s); gl_FragColor=vec4((uMoonCol*vec3(.34,.46,.40)+vec3(.08,.13,.11))*(.55+.75*n),clamp(a,0.,1.)*.8); }',
  })));
  const drops = add(new THREE.Points(cloud(Math.round(150 * amount), 11), new THREE.ShaderMaterial({
    ...glow, uniforms: { uTime: u.uTime, uPx, uTo },
    vertexShader: `attribute vec4 s; uniform float uTime,uPx; uniform vec4 uTo[${STREAMS}]; varying float a; void main(){ float c=s.x+uTime*(1.1+s.y*.7), t=fract(c), n=floor(c), r=fract(s.z+n*.618), w=fract(s.w+n*.382); vec4 b=uTo[int(s.w*${(STREAMS - 0.01).toFixed(2)})]; float v=.9+w*1.3*b.w, T=t*v*.408;
      vec3 p=b.xyz+vec3(cos(r*6.28),0.,sin(r*6.28))*T*(.6+b.w); p.y+=v*T-4.9*T*T; a=(1.-t)*smoothstep(0.,.3,b.w); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=a<.02?0.:clamp((.02+.025*w)*uPx/-m.z,1.,5.); }`,
    fragmentShader: `varying float a; void main(){ ${DOT} gl_FragColor=vec4(vec3(.20,.38,.32)*a*(1.-d),1.); }`,
  })));
  // sparks of the brake (uRate, all the time) and single bursts
  const grind = add(new THREE.Points(cloud(Math.round(110 * Math.max(0.5, amount)), 31), new THREE.ShaderMaterial({
    ...glow, uniforms: { uTime: u.uTime, uPx, uAt: { value: new THREE.Vector3() }, uRate: { value: 0 } },
    vertexShader: `attribute vec4 s; uniform vec3 uAt; uniform float uTime,uPx,uRate; varying vec3 vC; void main(){ float c=s.x+uTime*(1.5+s.y), t=fract(c), n=floor(c), r=fract(s.z+n*.618)*6.28, v=1.2+3.*fract(s.w+n*.382); vec3 p=uAt+vec3(cos(r)*v*.55,-.6*v*.3,abs(sin(r))*v*.5)*t-vec3(0.,3.6*t*t,0.);
      float on=step(s.w,uRate); vC=mix(vec3(5.,3.2,1.2),vec3(3.2,.9,.12),t)*(1.-t)*on; vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=on<.5?0.:clamp(.05*uPx/-m.z,1.5,7.); }`,
    fragmentShader: `varying vec3 vC; void main(){ ${DOT} gl_FragColor=vec4(vC*(1.-d),1.); }`,
  })));
  const burst = add(new THREE.Points(cloud(80, 23), new THREE.ShaderMaterial({
    ...glow, uniforms: { uPx, uAt: { value: new THREE.Vector3() }, uAge: { value: 0 }, uMode: { value: 0 } },
    vertexShader: `attribute vec4 s; uniform vec3 uAt; uniform float uPx,uAge,uMode; varying vec3 vC; void main(){ float t=uAge; vec3 dir=normalize(vec3(s.x-.5,.15+s.y*.8,s.z-.5)), p=uAt; float z;
      if(uMode<.5){ p+=dir*(1.6+3.2*s.w)*t*(1.-.35*t)-vec3(0.,3.2*t*t,0.); z=.045; vC=vec3(3.4,1.5,.35)*max(0.,1.-t*(1.3+s.x)); } else { dir=normalize(vec3((s.x-.5)*1.1,.9,(s.z-.5)*1.1)); p+=dir*(2.+2.4*s.w)*t-vec3(0.,4.9*t*t,0.); z=.075; vC=vec3(.40,.64,.54)*max(0.,1.-t*.95); }
      vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(z*uPx/-m.z,1.,20.); }`,
    fragmentShader: `varying vec3 vC; void main(){ ${DOT} gl_FragColor=vec4(vC*(1.-d)*(1.-d*.5),1.); }`,
  })));
  burst.visible = grind.visible = false; burst.renderOrder = grind.renderOrder = streams.renderOrder = 5;
  let left = 0;
  return {
    group, uPx,
    /** Ambient particles off (less motion); streams and reactions stay. */
    calm(on: boolean) { dust.visible = steam.visible = drops.visible = !on; },
    stream(i: number, x: number, y: number, z: number, width: number, tx: number, ty: number, tz: number, power: number) { uFrom.value[i].set(x, y, z, width); uTo.value[i].set(tx, ty, tz, y - ty < 0.05 ? 0 : power); },
    grind(rate: number, x: number, y: number, z: number) { const q = grind.material.uniforms; q.uRate.value = rate; q.uAt.value.set(x, y, z); grind.visible = rate > 0.01; },
    fire(kind: BurstKind, at: THREE.Vector3) { const q = burst.material.uniforms; q.uAt.value.copy(at); q.uAge.value = 0; q.uMode.value = kind === 'spark' ? 0 : 1; left = 1; burst.visible = true; },
    step(dt: number) { if (left > 0) { left -= dt; burst.material.uniforms.uAge.value += dt; burst.visible = left > 0; } },
    dispose() { group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); }); group.removeFromParent(); },
  };
}
export type LiftFx = ReturnType<typeof createLiftFx>;
