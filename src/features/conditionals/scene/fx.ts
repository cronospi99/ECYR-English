/* Small moving things, one draw each: dust in the light, steam, falling water and
   its drops, and one burst used for sparks, splashes and flames. Everything moves
   in the vertex shader. */
import * as THREE from 'three';
import { LEAKS, VENTS } from './dock';
import { random } from './builder';
import { LAMPS, LAMP_GLSL, type Uniforms } from './materials';

const seeds = (n: number, seed: number) => { const r = random(seed); return new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 4 }, r), 4); };
const cloud = (n: number, seed: number) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('s', seeds(n, seed));
  return g;
};
export type BurstKind = 'spark' | 'splash' | 'flare';
const MODE: Record<BurstKind, { mode: number; life: number }> = { spark: { mode: 0, life: 0.7 }, splash: { mode: 1, life: 1.1 }, flare: { mode: 2, life: 1.7 } };

export function createFx(u: Uniforms, amount: number) {
  const uPx = { value: 800 }, group = new THREE.Group();
  const add = (o: THREE.Object3D) => { o.frustumCulled = false; group.add(o); return o; };
  const blend = { transparent: true, depthWrite: false } as const;
  const glow = { ...blend, blending: THREE.AdditiveBlending } as const;
  const DOT = 'float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard;';

  // dust, denser where the lamps light it
  const spots = LAMPS.filter((l) => l.group !== 'win' && l.haze > 0.4);
  const dust = add(new THREE.Points(cloud(Math.round(300 * amount), 5), new THREE.ShaderMaterial({
    ...glow, uniforms: { uTime: u.uTime, uPx, uSpot: { value: spots.map((l) => new THREE.Vector3(l.x * 0.86, (l.y0 + l.y1) / 2, l.z)) }, uLampA: u.uLampA, uLampB: u.uLampB, uLampC: u.uLampC },
    vertexShader: `attribute vec4 s; uniform float uTime,uPx; uniform vec3 uSpot[${spots.length}]; varying vec3 vC; ${LAMP_GLSL}
      void main(){ int k=int(s.w*${(spots.length + 1).toFixed(1)}); vec3 p=k<${spots.length}?uSpot[k]+(s.xyz-.5)*vec3(5.,4.5,5.):vec3((s.x-.5)*22.,1.5+s.y*6.,-15.+s.z*24.);
        p+=vec3(sin(uTime*.13+s.x*40.),sin(uTime*.09+s.y*50.)-.2,cos(uTime*.11+s.z*60.))*.6;
        float tw=.5+.5*sin(uTime*(.5+s.z)+s.x*90.); vC=(min(lampLight(p),vec3(1.2))*.30+vec3(.045,.05,.035))*tw;
        vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp((.018+.022*s.y)*uPx/-m.z,1.,5.); }`,
    fragmentShader: `varying vec3 vC; void main(){ ${DOT} gl_FragColor=vec4(vC*(1.-d*d),1.); }`,
  })));

  // steam from the grates and the foot of the gate
  const puffs = Math.max(2, Math.round(8 * amount)), quad = new THREE.InstancedBufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  quad.setIndex([0, 1, 2, 0, 2, 3]);
  quad.setAttribute('s', new THREE.InstancedBufferAttribute(Float32Array.from({ length: puffs * VENTS.length * 4 }, random(9)), 4));
  quad.instanceCount = puffs * VENTS.length;
  const steam = add(new THREE.Mesh(quad, new THREE.ShaderMaterial({
    ...blend, uniforms: { uTime: u.uTime, uFoamTex: u.uFoamTex, uLampA: u.uLampA, uLampB: u.uLampB, uLampC: u.uLampC, uVent: { value: VENTS.map((v) => new THREE.Vector3(...v)) } },
    vertexShader: `attribute vec4 s; uniform float uTime; uniform vec3 uVent[${VENTS.length}]; varying vec2 q; varying float a; varying vec3 vC; varying float vS; ${LAMP_GLSL}
      void main(){ int k=gl_InstanceID%${VENTS.length}; float t=fract(s.x+uTime*(.13+.05*s.y)); vec3 p=uVent[k]+vec3((s.z-.5)*.5+sin(t*5.+s.w*6.)*.22*t,t*(k<2?3.0:2.3),(s.w-.5)*.4+t*.35);
        float puff=.55+.45*sin(uTime*.31+float(k)*2.1); a=smoothstep(0.,.12,t)*pow(1.-t,1.5)*puff; vC=vec3(.14,.17,.14)+min(lampLight(p),vec3(.8))*.22; q=position.xy; vS=s.y*7.+t*.25;
        vec4 m=viewMatrix*vec4(p,1.); m.xy+=position.xy*(.22+t*.95); gl_Position=projectionMatrix*m; }`,
    fragmentShader: 'uniform sampler2D uFoamTex; varying vec2 q; varying float a,vS; varying vec3 vC; void main(){ float d=dot(q,q); if(d>1.) discard; float n=texture2D(uFoamTex,q*.16+vS).b; gl_FragColor=vec4(vC*(.6+.8*n),a*(1.-d)*(1.-d)*smoothstep(.15,.8,n)*.42); }',
  })));

  // leaks: two crossed ribbons per stream
  const p: number[] = [], uv: number[] = [], idx: number[] = [], rows = 12, list = amount < 0.6 ? LEAKS.slice(0, 2) : LEAKS;
  list.forEach(([x, y, z, jump, w], i) => { for (const side of [0, 1]) for (let j = 0; j <= rows; j++) {
    const t = j / rows, o = p.length / 3, spread = w * (0.5 + 0.35 * t);
    for (const e of [-1, 1]) { p.push(x + jump * t + (side ? 0 : e * spread), y - (y + 0.05) * (jump ? t * t : t), z + (side ? e * spread : 0)); uv.push((e + 1) / 2 + i * 2, Math.sqrt(t) * y); }
    if (j < rows) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  } });
  const fall = new THREE.BufferGeometry();
  fall.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); fall.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); fall.setIndex(idx);
  add(new THREE.Mesh(fall, new THREE.ShaderMaterial({
    ...blend, side: THREE.DoubleSide, uniforms: { uTime: u.uTime, uFoamTex: u.uFoamTex, uMoonCol: u.uMoonCol },
    vertexShader: 'varying vec2 q; void main(){ q=uv; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform float uTime; uniform sampler2D uFoamTex; uniform vec3 uMoonCol; varying vec2 q; void main(){ float e=1.-abs(fract(q.x*.5)*4.-1.); float n=texture2D(uFoamTex,vec2(q.x*.55,q.y*.30-uTime*1.25)).g, m=texture2D(uFoamTex,vec2(q.x*.9+.3,q.y*.16-uTime*.8)).r; float a=smoothstep(0.,.55,e)*(.30+.65*n+.35*m); gl_FragColor=vec4((uMoonCol*.42+vec3(.10,.13,.12))*(.55+.75*n),clamp(a,0.,1.)*.78); }',
  })));

  // drops around the leaks and at the foot of the gate, thrown up and falling back
  const drops = add(new THREE.Points(cloud(Math.round(130 * amount), 11), new THREE.ShaderMaterial({
    ...glow, uniforms: { uTime: u.uTime, uPx, uFlow: u.uFlow, uLevel: u.uLevel, uAt: { value: LEAKS.map((l) => new THREE.Vector3(l[0] + l[3], 0, l[2])) } },
    vertexShader: `attribute vec4 s; uniform float uTime,uPx,uFlow,uLevel; uniform vec3 uAt[4]; varying float a; void main(){ float t=fract(s.x+uTime*(1.1+s.y*.7)), n=floor(s.x+uTime*(1.1+s.y*.7)); float r=fract(s.z+n*.618), w=fract(s.w+n*.382);
      bool gate=s.y>.55; vec3 p=gate?vec3((r-.5)*8.6,0.,-14.1+w*1.2):uAt[int(s.w*3.99)]; float v=gate?1.5+w*1.6:1.0+w*.9; vec2 dir=gate?vec2((w-.5)*.6,.9+r):vec2(cos(r*6.28),sin(r*6.28))*.7; float T=t*v*.204*2.;
      p.xz+=dir*T*1.4; p.y=uLevel+v*T-4.9*T*T; a=(1.-t)*(gate?uFlow:1.); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=a<.02?0.:clamp((.02+.025*w)*uPx/-m.z,1.,5.); }`,
    fragmentShader: `varying float a; void main(){ ${DOT} gl_FragColor=vec4(vec3(.22,.36,.36)*a*(1.-d),1.); }`,
  })));

  const burst = add(new THREE.Points(cloud(90, 23), new THREE.ShaderMaterial({
    ...glow, uniforms: { uPx, uAt: { value: new THREE.Vector3() }, uAge: { value: 0 }, uMode: { value: 0 }, uSize: { value: 1 } },
    vertexShader: `attribute vec4 s; uniform vec3 uAt; uniform float uPx,uAge,uMode,uSize; varying vec3 vC; void main(){ vec3 dir=normalize(vec3(s.x-.5,.15+s.y*.8,s.z-.5)); vec3 p=uAt; float z; float t=uAge;
      if(uMode<.5){ float v=1.6+3.2*s.w; p+=dir*v*t*(1.-.35*t)-vec3(0.,3.2*t*t,0.); z=.035; vC=vec3(3.4,1.5,.35)*max(0.,1.-t*(1.3+s.x)); }
      else if(uMode<1.5){ float v=(2.2+2.8*s.w)*uSize; dir=normalize(vec3((s.x-.5)*1.1,.9,(s.z-.5)*1.1)); p+=dir*v*t-vec3(0.,4.9*t*t,0.); z=.075*uSize; vC=vec3(.45,.62,.60)*max(0.,1.-t*.95); }
      else { float q=fract(s.x+t*1.35); p+=vec3((s.y-.5)*1.1*(1.-q*.6)+sin(t*7.+s.z*9.)*.08,q*3.0*uSize,(s.z-.5)*1.1*(1.-q*.6))*uSize; z=.46*uSize*(1.-q*.75); vC=mix(vec3(2.6,1.15,.24),vec3(1.4,.20,.03),q)*(1.-q)*smoothstep(1.7,1.2,t)*smoothstep(0.,.15,t)*.55; }
      vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=clamp(z*uPx/-m.z,1.,90.); }`,
    fragmentShader: `varying vec3 vC; void main(){ ${DOT} gl_FragColor=vec4(vC*(1.-d)*(1.-d*.5),1.); }`,
  }))) as THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  burst.visible = false;
  burst.renderOrder = 5;
  let left = 0;

  return {
    group, uPx, leaks: list.length,
    /** Ambient particles off (less motion); reactions stay. */
    calm(on: boolean) { dust.visible = steam.visible = drops.visible = !on; },
    fire(kind: BurstKind, at: THREE.Vector3, size = 1) {
      const m = MODE[kind], q = burst.material.uniforms;
      q.uAt.value.copy(at); q.uAge.value = 0; q.uMode.value = m.mode; q.uSize.value = size;
      left = m.life; burst.visible = true;
    },
    step(dt: number) { if (left > 0) { left -= dt; burst.material.uniforms.uAge.value += dt; burst.visible = left > 0; } },
    dispose() { group.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose(); }); group.removeFromParent(); },
  };
}
export type Fx = ReturnType<typeof createFx>;
