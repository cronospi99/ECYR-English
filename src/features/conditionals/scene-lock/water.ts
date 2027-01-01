/* Water seen in section: the same water fills the sea behind its glass and, little by little, the tower. Two shapes
   each: the surface, and the face against the glass. A bright line marks the level so that it reads at a glance. */
import * as THREE from 'three';
import { LAMP_GLSL, type Uniforms } from '../scene/materials';
import { CHAMBER, PLINTH, SEA_GLASS, SEA_Y } from '../physics/lock/layout';
import { SIDE, WALL } from './layout';

export const createLockWater = () => ({
  uGrab: { value: null as THREE.Texture | null }, uScreen: { value: new THREE.Vector2(1, 1) },
  /** rings of a splash: x, z, age, size. */
  uRing: { value: new THREE.Vector4(0, 0, 99, 0) },
  /** 0..1: how stirred the water of the tower is, and how many bubbles rise through it. */
  uStir: { value: 0 }, uBubbles: { value: 0 },
});
export type LockWater = ReturnType<typeof createLockWater>;
const VERT = `uniform float uTop,uTime; varying vec3 vP; varying float vDepth; varying float vUp;
  float ripple(vec2 q){ return sin(q.x*2.1+uTime*1.3)*.012+sin(q.y*2.9-uTime*1.7+q.x)*.010+sin((q.x+q.y)*5.1+uTime*2.6)*.005; }
  void main(){ vec3 p=position; vUp=p.y; p.y=p.y>.5?uTop+ripple(p.xz):uFoot; vP=p; vec4 m=viewMatrix*vec4(p,1.); vDepth=-m.z; gl_Position=projectionMatrix*m; }`;

/** `inside` = the water of the tower. */
export function waterMaterial(u: Uniforms, w: LockWater, face: boolean, inside: boolean, fine: boolean, refract: boolean) {
  const m = new THREE.ShaderMaterial({
    transparent: !refract, depthWrite: refract || !face, side: THREE.DoubleSide,
    uniforms: { ...u, ...w, uTop: { value: SEA_Y }, uFoot: { value: inside ? CHAMBER.floor : 0.2 } } as unknown as Record<string, THREE.IUniform>,
    defines: { ...(fine ? { FINE: '' } : {}), ...(refract ? { REFRACT: '' } : {}), ...(inside ? { INSIDE: '' } : {}) },
    vertexShader: `uniform float uFoot; ${VERT}`,
    fragmentShader: /* glsl */ `
uniform float uTime,uTop,uFoot,uStir,uBubbles; uniform vec3 uMoonCol; uniform vec4 uRing; uniform sampler2D uWaterTex,uFoamTex,uGrab; uniform vec2 uScreen;
varying vec3 vP; varying float vDepth; ${LAMP_GLSL}
/** What is behind, dimmed and tinted by the water in between. */
vec3 through(vec2 off, vec3 body, out float gone){
  #ifdef REFRACT
    vec2 uv=gl_FragCoord.xy/uScreen; vec4 g=texture2D(uGrab,uv+off); if(g.a<vDepth) g=texture2D(uGrab,uv); float th=clamp(g.a-vDepth,0.,14.);
    vec3 k=exp(-th*vec3(.26,.060,.075)); gone=1.-k.g; return g.rgb*k*.95+body*(1.-k);
  #else
    gone=.5; return body;
  #endif
}
void main(){
  vec3 V=normalize(cameraPosition-vP), lamps=min(lampLight(vP),vec3(2.)); float h=clamp((vP.y-uFoot)/5.,0.,1.);
  vec3 body=mix(vec3(.016,.105,.105),vec3(.050,.310,.285),h)+lamps*vec3(.020,.045,.034); float gone=0., a=1.; vec3 col;
  ${face ? /* glsl */ `
  vec2 q=vec2(vP.x+vP.z*.6,vP.y); vec2 n=texture2D(uWaterTex,q*vec2(.22,.16)+vec2(uTime*.012,-uTime*.02)).rg-.5, n2=texture2D(uWaterTex,q*.5+.3+uTime*.02).rg-.5;
  float down=uTop-vP.y, ca=texture2D(uWaterTex,vec2(q.x*.33,q.y*.10)+n*.15+uTime*.016).b;
  col=through((n+n2*.5)*.0065*(1.+uStir*2.),body,gone);
  col+=vec3(.050,.170,.140)*smoothstep(.45,.95,ca)*exp(-down*.55)*.8;
  float line=smoothstep(.075,.02,abs(down-.03)); col=mix(col,vec3(.34,.78,.64),line*.72)+vec3(.06,.20,.16)*exp(-down*3.4)*(.6+uStir);
  #ifdef INSIDE
    float f=texture2D(uFoamTex,q*vec2(.5,.35)-vec2(0.,uTime*(.25+.5*uStir))).g; col=mix(col,vec3(.22,.42,.37),smoothstep(.62,.92,f+uStir*.35)*uStir*exp(-down*.5)*.75);
    #ifdef FINE
      if(uBubbles>.01){ for(int i=0;i<2;i++){ float s=2.6+float(i)*2.1; vec2 b=vec2(q.x*s,q.y*s-uTime*(2.6+float(i)))+float(i)*7.; vec2 c=floor(b), e=fract(b)-.5; float r=fract(sin(dot(c,vec2(12.9,78.2)))*43758.5); e.x+=(r-.5)*.5; float R=.12+.2*fract(r*7.), l=length(e)/R; col+=vec3(.20,.42,.36)*step(1.-uBubbles*.6,r)*smoothstep(1.,.8,l)*smoothstep(.2,.95,l); } }
    #endif
  #endif
  a=mix(.74,.56,h);` : /* glsl */ `
  vec2 q=vP.xz; vec2 s=(texture2D(uWaterTex,q*.16+vec2(uTime*.016,uTime*.011)).rg-.5)+(texture2D(uWaterTex,q.yx*.37-uTime*.019).gr-.5)*.6;
  s*=.16+.5*uStir; float rd=length(q-uRing.xy)-uRing.z*2.1, ring=exp(-rd*rd*5.)*uRing.w*exp(-uRing.z*1.6); s+=normalize(q-uRing.xy+1e-3)*ring*cos(rd*9.)*.8;
  vec3 N=normalize(vec3(-s.x,1.,-s.y)); float F=.04+.62*pow(1.-max(dot(N,V),0.),4.); vec3 R=reflect(-V,N); R.y=abs(R.y);
  col=through(N.xz*.05,body,gone); vec3 refl=vec3(.035,.085,.080)+vec3(.05,.17,.16)*smoothstep(.1,.7,R.y)+lampMirror(vP,R,.06,7)*1.7; col=mix(col,refl,F);
  float foam=texture2D(uFoamTex,q*.34+s*.3).r*.6+texture2D(uFoamTex,q*.8-uTime*.01).r*.45; col=mix(col,vec3(.20,.34,.30)+lamps*.1,smoothstep(.95-.55*uStir,1.35-.55*uStir,foam+ring)*.7);
  a=.86;`}
  gl_FragColor=vec4(min(col,vec3(1.3)),a);
}`,
  });
  return m;
}
const grid = (p: number[], i: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); return g; };
/** Face of the water against a line of points on the floor; y = 0 at the foot, 1 at the surface. */
function curtain(line: [number, number][]) {
  const p: number[] = [], i: number[] = [];
  line.forEach(([x, z], k) => { p.push(x, 0, z, x, 1, z); if (k) i.push(k * 2 - 2, k * 2, k * 2 - 1, k * 2 - 1, k * 2, k * 2 + 1); });
  return grid(p, i);
}
export const R_IN = CHAMBER.r - 0.01, FRONT = PLINTH - 0.2;
/** Front glass of the tower: an arc a little wider than the steel so that it closes against the cut edges. */
export const frontArc = (r: number, n: number): [number, number][] => { const a = Math.asin(CHAMBER.cut / r); return Array.from({ length: n + 1 }, (_, k) => { const t = -a - ((Math.PI - 2 * a) * k) / n; return [Math.cos(t) * r, -Math.sin(t) * r]; }); };
export const towerFace = () => curtain(frontArc(FRONT, 40));
export function towerTop() {
  const p: number[] = [0, 1, 0], i: number[] = [], back = Array.from({ length: 33 }, (_, k) => { const t = Math.PI + 0.14 - ((Math.PI + 0.28) * k) / 32; return [Math.cos(t) * R_IN, -Math.sin(t) * R_IN]; });
  const line = [...frontArc(FRONT, 32), ...back];
  for (const r of [0.5, 1]) for (const [x, z] of line) p.push(x * r, 1, z * r);
  const n = line.length; for (let k = 0; k < n; k++) { const m = (k + 1) % n; i.push(0, 1 + k, 1 + m, 1 + k, 1 + n + k, 1 + n + m, 1 + k, 1 + n + m, 1 + m); }
  return grid(p, i);
}
export const seaFace = () => curtain(Array.from({ length: 9 }, (_, k) => [SEA_GLASS.x0 + ((SIDE - SEA_GLASS.x0) * k) / 8, SEA_GLASS.z]));
export function seaTop() {
  const p: number[] = [], i: number[] = [], nx = 20, nz = 10;
  for (let j = 0; j <= nz; j++) for (let k = 0; k <= nx; k++) { const z = SEA_GLASS.z + ((WALL - SEA_GLASS.z) * j) / nz, out = CHAMBER.r + CHAMBER.wall - 0.05, x0 = Math.sqrt(Math.max(0, out * out - z * z)) || 0, from = Math.max(z < -out ? 0.6 : x0, 0.6); p.push(from + ((SIDE - from) * k) / nx, 1, z); }
  for (let j = 0; j < nz; j++) for (let k = 0; k < nx; k++) { const o = j * (nx + 1) + k, q = o + nx + 1; i.push(o, o + 1, q, o + 1, q + 1, q); }
  return grid(p, i);
}
