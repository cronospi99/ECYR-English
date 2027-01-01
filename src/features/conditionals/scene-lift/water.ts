/* Water and glass of the lift: the flooded lobby (same waves, lamps and refraction as the river, in emerald), the
   green water of the tank and of a wet cabin, and the panes of the shaft. */
import * as THREE from 'three';
import { WAVE_GLSL, waveHeight } from '../scene/waves';
import { LAMP_GLSL, type Uniforms } from '../scene/materials';
import { SHAFT, TANK, CABIN, DOOR, FLOOR } from '../physics/lift/layout';
import { sheet, type Raw } from '../scene/builder';
import { INLET, SLAB, WALL } from './layout';

/** The waves of the calm river, smaller the less water there is. */
export const swell = (level: number) => 0.06 + 0.5 * THREE.MathUtils.smoothstep(level, 0.08, 0.45);
export const lobbyHeight = (x: number, z: number, t: number, level: number) => level + waveHeight(x, z, t, 0) * swell(level);

export const createLiftWater = () => ({
  uGrab: { value: null as THREE.Texture | null }, uScreen: { value: new THREE.Vector2(1, 1) }, uSwell: { value: 0.5 },
  /** rings of a splash: x, z, age, size. */
  uRing: { value: new THREE.Vector4(0, 0, 99, 0) },
  /** sea coming in, water falling from the tank, outlet sucking: 0..1. */
  uStir: { value: new THREE.Vector3() },
});
export type LiftWater = ReturnType<typeof createLiftWater>;

const merge = (list: Raw[]) => {
  const p: number[] = [], n: number[] = [], i: number[] = [];
  for (const g of list) { const o = p.length / 3; for (const v of g.p) p.push(v); for (const v of g.n) n.push(v); for (const v of g.i) i.push(o + v); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(i);
  return g;
};
/** The lobby but for the shaft, whose glass keeps it dry. */
export function lobbyGrid(step: number) {
  const S = SLAB.side, x0 = SHAFT.x0 - 0.1, x1 = SHAFT.x1 + 0.1, z1 = DOOR.z + 0.03;
  return merge([sheet(2, WALL, 7, -S, x0, 0, step), sheet(2, WALL, 7, x1, S, 0, step), sheet(2, z1, 7, x0, x1, 0, step), sheet(2, WALL, SHAFT.z0 - 0.1, x0, x1, 0, step), sheet(2, 7, 24, -S, S, 0, step * 3)]);
}
export function lobbyMaterial(u: Uniforms, w: LiftWater, fine: boolean, refract: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: { ...u, ...w } as unknown as Record<string, THREE.IUniform>, defines: { ...(fine ? { FINE: '' } : {}), ...(refract ? { REFRACT: '' } : {}) },
    vertexShader: `uniform float uTime,uLevel,uSwell; varying vec3 vP,vS; varying float vDepth; ${WAVE_GLSL}
      void main(){ vec3 p=position; vS=waveSample(p.x,p.z,uTime,0.)*uSwell; p.y=uLevel+vS.x; vP=p; vec4 m=viewMatrix*vec4(p,1.); vDepth=-m.z; gl_Position=projectionMatrix*m; }`,
    fragmentShader: /* glsl */ `
uniform float uTime,uLevel,uSwell; uniform vec3 uMoonCol,uStir; uniform vec4 uRing; uniform sampler2D uWaterTex,uFoamTex,uGrab; uniform vec2 uScreen;
varying vec3 vP,vS; varying float vDepth; ${LAMP_GLSL}
vec3 mirror(vec3 p, vec3 r){ // back wall with its windows, and the deck above
  float s=(${WALL.toFixed(2)}-p.z)/min(r.z,-.03); vec3 h=p+r*s;
  float bay=h.x<-2.3?fract((h.x+2.3)/4.6):h.x>4.1?fract((h.x-4.1)/4.6):.5, win=smoothstep(.36,.30,abs(bay-.5))*smoothstep(1.,1.5,h.y)*smoothstep(4.9,4.2,h.y);
  win=max(win,smoothstep(3.6,1.6,abs(h.x-.9))*smoothstep(.6,1.,h.y)*.7)*(1.-step(4.1,h.x)*step(h.x,8.7));
  return vec3(.008,.016,.013)+vec3(.060,.235,.225)*win*step(r.z,0.);
}
void main(){
  vec3 V=normalize(cameraPosition-vP); vec2 q=vP.xz; float deep=smoothstep(.03,.38,uLevel), run=uTime*.16;
  vec2 a=texture2D(uWaterTex,(q+vec2(run,uTime*.05))*vec2(.13,.20)).rg-.5, b=texture2D(uWaterTex,(q.yx-vec2(uTime*.09,-run))*vec2(.40,.22)+.37).gr-.5, c=texture2D(uWaterTex,(q-vec2(uTime*.06,run))*.05+.11).rg-.5;
  vec2 sl=(a+b*.62+c*.7)*mix(.05,.30,deep);
  float rd=length(q-uRing.xy)-uRing.z*2.1, ring=exp(-rd*rd*5.)*uRing.w*exp(-uRing.z*1.6); sl+=normalize(q-uRing.xy+1e-3)*ring*cos(rd*9.)*.8;
  vec2 din=q-vec2(${INLET.x.toFixed(2)},${(INLET.z + INLET.reach).toFixed(2)}), dtk=q-vec2(${TANK.x.toFixed(2)},1.9); float rin=length(din), rtk=length(dtk);
  sl+=din/max(rin,.05)*cos(rin*9.-uTime*9.)*.34*uStir.x*exp(-rin*.55);
  vec3 N=normalize(vec3(-vS.y*1.2-sl.x,1.,-vS.z*1.2-sl.y)); float nv=max(dot(N,V),0.), F=.035+.965*pow(1.-nv,4.4);
  vec3 R=reflect(-V,normalize(vec3(N.x*.5,N.y,N.z*1.1))); R.y=abs(R.y);
  vec3 lamps=lampLight(vP), murk=vec3(.010,.060,.043), body=mix(vec3(.003,.018,.013),murk,clamp(.45+vS.x*3.+a.x*.8,0.,1.))*(.9+uMoonCol*.6)+murk*lamps*.6;
  float near=0.;
  #ifdef REFRACT
    vec2 uv=gl_FragCoord.xy/uScreen; float d0=texture2D(uGrab,uv).a-vDepth; vec2 off=N.xz*vec2(.045,.06)*clamp(d0,0.,1.2)*14./vDepth; vec4 g=texture2D(uGrab,uv+off);
    float th=g.a-vDepth; if(th<0.){ g=texture2D(uGrab,uv); th=max(d0,0.); }
    vec3 gone=exp(-th*vec3(1.25,.42,.58)); body=body*(1.-gone*.8)*mix(.35,1.,deep)+g.rgb*gone; near=smoothstep(.34,.0,max(d0,0.))*step(d0,6.)*deep;
  #else
    body=mix(body*.8,vec3(.05,.07,.05)*lamps+body,1.-deep);
  #endif
  vec3 refl=mirror(vP,R)*mix(.30,1.,deep)+lampMirror(vP,R,.055+.03*deep,7)*1.9;
  vec3 col=mix(body,refl,F)+min(lampMirror(vP,R,.03,7),vec3(3.))*.16;
  float amt=uStir.x*(smoothstep(1.5,.1,rin)*.95+.35*smoothstep(5.,1.,rin))+uStir.y*smoothstep(1.3,.1,rtk)+near*.5+ring*1.2+.10*deep+uStir.z*smoothstep(1.4,.3,length(q-vec2(7.,1.5)))*.6; amt=clamp(amt,0.,1.1);
  vec2 fq=q+sl*.5-vec2(run*.5,0.); vec3 f1=texture2D(uFoamTex,fq*.34).rgb, f2=texture2D(uFoamTex,fq*.8+.4-uTime*.01).rgb;
  float w=f1.r*.62+f2.r*.42+f1.g*.12, t=1.02-amt*.86, foam=smoothstep(t,t+.42,w)*(.55+.45*f2.g)*smoothstep(.02,.2,amt); foam=max(foam,smoothstep(.75,1.1,amt)*(.35+.5*f2.g));
  col=mix(col,vec3(.085,.125,.105)+uMoonCol*.22+lamps*.5,clamp(foam,0.,1.)*.8);
  gl_FragColor=vec4(min(col,vec3(1.05)),1.);
}`,
  });
}
/** Green water in a glass box: unit cube standing on y = 0, scaled to its height. `uDeep` is that height. */
export function liquidMaterial(u: Uniforms, gain: number) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: u.uTime, uFoamTex: u.uFoamTex, uWaterTex: u.uWaterTex, uDeep: { value: 1 }, uGain: { value: gain }, uStirred: { value: 0 } },
    vertexShader: 'uniform float uTime,uDeep,uStirred; varying vec3 vL,vN,vV,vW; void main(){ vec3 p=position; vL=p; vW=(modelMatrix*vec4(p,1.)).xyz; vN=normalMatrix*normal; if(p.y>.99) vW.y+=(sin(vW.x*6.+uTime*2.6)+sin(vW.z*5.-uTime*2.1))*(.012+.03*uStirred); vec4 m=viewMatrix*vec4(vW,1.); vV=-m.xyz; gl_Position=projectionMatrix*m; }',
    fragmentShader: `uniform float uTime,uDeep,uGain,uStirred; uniform sampler2D uFoamTex,uWaterTex; varying vec3 vL,vN,vV,vW; void main(){
      float h=vL.y*uDeep, top=(1.-vL.y)*uDeep, f=max(dot(normalize(vN),normalize(vV)),0.); vec2 q=vec2(vW.x+vW.z*.7,vW.y);
      float n=texture2D(uFoamTex,q*vec2(.33,.2)+vec2(uTime*.012,-uTime*.02)).b, ca=texture2D(uWaterTex,q*.6+uTime*.03).b;
      vec3 c=mix(vec3(.004,.15,.045),vec3(.020,.62,.19),smoothstep(0.,1.5,h))*(.6+.6*n);
      float s=sin(q.x*41.+floor(vW.y*3.+uTime*.9)*12.9), bub=smoothstep(.93,1.,sin(vW.y*26.-uTime*(3.2+uStirred*5.)+q.x*9.)*s); c+=vec3(.16,.5,.34)*bub*(.35+uStirred);
      c+=vec3(.25,.95,.45)*smoothstep(.05,.0,top)*.9+vec3(.03,.10,.07)*ca; if(vL.y>.99) c=vec3(.05,.50,.20)*(.7+.9*n)+vec3(.3,.4,.33)*uStirred*n;
      gl_FragColor=vec4(c*uGain,mix(.97,.86,f)); }`,
  });
}
export const liquidBox = (w: number, d: number) => new THREE.BoxGeometry(w, 1, d).translate(0, 0.5, 0);
export const TANK_BOX = [TANK.width - 0.08, TANK.depth - 0.08] as const;
export const CABIN_BOX = [CABIN.width - 0.16, CABIN.depth - 0.16] as const;

/** Panes of the shaft, open where the doors are, and the glass floor in front of the upper door. */
export function shaftPanes() {
  const { x0, x1, z0, z1, top } = SHAFT, hw = DOOR.width / 2 + 0.3, list: Raw[] = [sheet(3, x0, x1, 0, top, z0, 30), sheet(1, 0, top, z0, z1, x0, 30), sheet(1, 0, top, z0, z1, x1, 30)];
  const levels = [FLOOR.lobby, FLOOR.deck];
  list.push(sheet(3, hw, x1, 0, top, z1, 30), sheet(3, x0, -hw, 0, top, z1, 30));
  const a = x0 - 0.22, c = x1 + 0.22, deck = FLOOR.deck; // who rides is seen through it
  list.push(sheet(2, z1 + 0.06, SLAB.front, a, c, deck, 30), sheet(3, a, c, deck - 0.46, deck, SLAB.front, 30));
  levels.forEach((y, i) => list.push(sheet(3, -hw, hw, y + DOOR.height + 0.2, levels[i + 1] ?? top, z1, 30)));
  return merge(list);
}
export const tankPanes = () => { const w = TANK.width / 2, d = TANK.depth / 2, h = TANK.height; return merge([sheet(3, -w, w, 0.1, h, d, 9), sheet(3, -w, w, 0.1, h, -d, 9), sheet(1, 0.1, h, -d, d, w, 9), sheet(1, 0.1, h, -d, d, -w, 9)]); };
/** Old glass: almost nothing straight on, green at the edges, with the lamps smeared over it. */
export function glassMaterial(u: Uniforms, fine: boolean) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, defines: fine ? { FINE: '' } : {}, uniforms: { ...u } as unknown as Record<string, THREE.IUniform>,
    vertexShader: 'varying vec3 vP,vN; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: `uniform float uTime; uniform sampler2D uFoamTex,uStoneTex; varying vec3 vP,vN; ${LAMP_GLSL} void main(){ vec3 V=normalize(cameraPosition-vP), N=normalize(vN); if(dot(N,V)<0.) N=-N;
      float f=1.-max(dot(N,V),0.), e=f*f*f; vec2 q=vec2(vP.x+vP.z,vP.y); float run=texture2D(uFoamTex,q*vec2(.35,.06)).b, dirt=texture2D(uFoamTex,q*vec2(.12,.05)+.3).b;
      float s1=q.x*.8+q.y*.42, sheen=smoothstep(.42,.5,abs(fract(s1*.23+.1)-.5))*.5+smoothstep(.47,.5,abs(fract(s1*.23+.32)-.5))*.35;
      vec3 c=vec3(.030,.095,.080)*(.5+dirt)+vec3(.10,.20,.18)*sheen*(.5+.6*run)+vec3(.05,.20,.17)*e*2.; float a=.07+.10*sheen*run+.30*e+.06*smoothstep(.6,.85,dirt);
      #ifdef FINE
        vec3 m=lampMirror(vP,reflect(-V,normalize(N+vec3((run-.5)*.05))),.10,7)*.035; c+=m; 
      #endif
      gl_FragColor=vec4(c,a); }`,
  });
}
