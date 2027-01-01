/* Water seen in section: the same water fills the sea behind its glass and, little by little, the tower. Two shapes
   each: the surface, and the face against the glass. A bright line marks the level so that it reads at a glance. */
import * as THREE from 'three';
import { LAMP_GLSL, type Uniforms } from '../scene/materials';
import { WAVE_GLSL } from '../scene/waves';
import { CHAMBER, PLINTH, SEA_GLASS, SEA_Y } from '../physics/lock/layout';
import { SIDE, WALL } from './layout';

export const createLockWater = () => ({
  uGrab: { value: null as THREE.Texture | null }, uScreen: { value: new THREE.Vector2(1, 1) },
  /** rings of a splash: x, z, age, size. */
  uRing: { value: new THREE.Vector4(0, 0, 99, 0) },
  /** 0..1: how stirred the water of the tower is, and how much it turns round. */
  uStir: { value: 0 }, uWhirl: { value: 0 },
  /** Water on the floor of the hall: where it comes from (x, z) and how far it has got. */
  uSpill: { value: new THREE.Vector3(0, 0, 0) },
});
export type LockWater = ReturnType<typeof createLockWater>;
const VERT = `uniform float uTop,uTime,uFoot,uSwell,uStir,uWhirl; varying vec3 vP,vS; varying float vDepth; ${WAVE_GLSL}
  void main(){ vec3 p=position; vS=waveSample(p.x,p.z,uTime,0.)*uSwell*(1.+uStir*INSIDE_*1.6); float top=uTop+vS.x; if(INSIDE_>.5) top-=uWhirl*1.25*exp(-dot(p.xz,p.xz)*.55); p.y=p.y>.5?top:uFoot; vP=p; vec4 m=viewMatrix*vec4(p,1.); vDepth=-m.z; gl_Position=projectionMatrix*m; }`;

/** `inside` = the water of the tower. The surface is that of the river of the first map (same waves, mirrors and foam),
 *  in sea green; the face against the glass is smooth, with slow curtains of light. */
export function waterMaterial(u: Uniforms, w: LockWater, face: boolean, inside: boolean, fine: boolean, refract: boolean, uTop: { value: number } = { value: SEA_Y }) {
  return new THREE.ShaderMaterial({
    transparent: !refract, depthWrite: refract || !face, side: THREE.DoubleSide,
    uniforms: { ...u, ...w, uTop, uFoot: { value: inside ? CHAMBER.floor : 0.2 }, uSwell: { value: inside ? 0.16 : 0.34 } } as unknown as Record<string, THREE.IUniform>,
    defines: { INSIDE_: inside ? '1.' : '0.', ...(fine ? { FINE: '' } : {}), ...(refract ? { REFRACT: '' } : {}) },
    vertexShader: VERT,
    fragmentShader: /* glsl */ `
uniform float uTime,uTop,uFoot,uStir,uWhirl; uniform vec3 uMoonCol; uniform vec4 uRing; uniform sampler2D uWaterTex,uFoamTex,uGrab; uniform vec2 uScreen;
varying vec3 vP,vS; varying float vDepth; ${LAMP_GLSL}
/* What is behind, dimmed and tinted by the water in between. Warm colours last longer in the sea than in truth: the copper has to shine. */
vec3 through(vec2 off, vec3 body){
  #ifdef REFRACT
    vec2 uv=gl_FragCoord.xy/uScreen; vec4 g=texture2D(uGrab,uv+off); if(g.a<vDepth) g=texture2D(uGrab,uv); float th=clamp(g.a-vDepth,0.,12.);
    vec3 k=exp(-th*${inside ? 'vec3(.088,.034,.044)' : 'vec3(.070,.036,.046)'}); return g.rgb*k+body*(1.-k);
  #else
    return body;
  #endif
}
void main(){
  vec3 V=normalize(cameraPosition-vP), lamps=min(lampLight(vP),vec3(2.)); float h=clamp((vP.y-uFoot)/5.,0.,1.);
  vec3 body=mix(vec3(.016,.120,.118),vec3(.055,.345,.315),h)+lamps*vec3(.018,.040,.030); float a=1.; vec3 col;
  ${face ? /* glsl */ `
  vec2 q=vec2(vP.x+vP.z*.6,vP.y); float down=uTop+vS.x-vP.y, st=uStir*INSIDE_;
  vec2 n=vec2(sin(q.y*2.3+uTime*1.1+sin(q.x*1.7)),sin(q.x*1.9-uTime*.9+q.y))*.5+(texture2D(uWaterTex,q*.055+uTime*.008).rg-.5)*1.2;
  col=through(n*.0030*(1.+st*1.4),body);
  float ca=texture2D(uWaterTex,vec2(q.x*.13,q.y*.045)+n*.03+uTime*.009).b, cb=texture2D(uWaterTex,vec2(q.x*.21+.4,q.y*.06)-uTime*.011).b;
  col+=vec3(.050,.170,.140)*smoothstep(.30,.85,ca*.6+cb*.5)*exp(-down*.45)*.75;
  float line=smoothstep(.085,.02,abs(down-.035)); col=mix(col,vec3(.40,.86,.72),line*.78)+vec3(.06,.20,.16)*exp(-down*3.4)*(.6+st);
  if(st>.01){ float f=texture2D(uFoamTex,vec2(q.x*.16,q.y*.30+uTime*.10)).b; col=mix(col,vec3(.30,.56,.50),smoothstep(.35,.95,f+.35*st)*st*exp(-down*1.5)*.7); }
  a=mix(.70,.52,h);` : /* glsl */ `
  vec2 q=vP.xz; float run=uTime*.12;
    if(uWhirl*INSIDE_>.01){ float r=length(q), t=uWhirl*(5.5/(r+.7)+uTime*1.6); q=mat2(cos(t),-sin(t),sin(t),cos(t))*q; }
  vec2 A=texture2D(uWaterTex,(q+vec2(run,uTime*.05))*vec2(.13,.20)).rg-.5, B=texture2D(uWaterTex,(q.yx-vec2(uTime*.07,-run))*vec2(.36,.22)+.37).gr-.5, C=texture2D(uWaterTex,(q-vec2(uTime*.05,run))*.05+.11).rg-.5;
  vec2 sl=(A+B*.55+C*.7)*(.17+.20*uStir*INSIDE_); float rd=length(vP.xz-uRing.xy)-uRing.z*2.1, ring=exp(-rd*rd*5.)*uRing.w*exp(-uRing.z*1.6); sl+=normalize(vP.xz-uRing.xy+1e-3)*ring*cos(rd*9.)*.8;
  vec3 N=normalize(vec3(-vS.y*1.2-sl.x,1.,-vS.z*1.2-sl.y)); float nv=max(dot(N,V),0.), F=.035+.80*pow(1.-nv,4.4); vec3 R=reflect(-V,normalize(vec3(N.x*.5,N.y,N.z*1.1))); R.y=abs(R.y);
  vec3 wall=mix(vec3(.030,.030,.022),vec3(.05,.19,.18),smoothstep(.15,.75,R.y)); ${inside ? 'wall=mix(wall,vec3(.115,.060,.026),smoothstep(.5,.1,R.y));' : 'wall+=vec3(.05,.20,.19)*smoothstep(.36,.28,abs(fract((vP.x+R.x*3.-6.5)/7.)-.5));'}
  col=through(N.xz*vec2(.035,.045),body+vec3(.006,.03,.026)*(vS.x*4.+A.x*2.));
  vec3 refl=wall+lampMirror(vP,R,.055,7)*1.7; col=mix(col,refl,F)+min(lampMirror(vP,R,.03,7),vec3(3.))*.14;
  float amt=clamp(uStir*INSIDE_*.55+ring*1.2+.08+uWhirl*INSIDE_*.5,0.,1.1); vec2 fq=q+sl*.5-vec2(run*.5,0.); vec3 f1=texture2D(uFoamTex,fq*.30).rgb, f2=texture2D(uFoamTex,fq*.66+.4-uTime*.01).rgb; float w=f1.r*.62+f2.r*.42+f1.g*.12, t2=1.02-amt*.86, foam=smoothstep(t2,t2+.42,w)*(.55+.45*f2.g)*smoothstep(.02,.2,amt);
  col=mix(col,vec3(.19,.34,.30)+lamps*.28,clamp(foam,0.,1.)*.8); a=.88;`}
  gl_FragColor=vec4(min(col,vec3(1.2)),a);
}`,
  });
}
/** Water on the floor of the hall, thin, with its front of foam. */
export function spillMaterial(u: Uniforms, w: LockWater) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...u, uSpill: w.uSpill } as unknown as Record<string, THREE.IUniform>,
    vertexShader: 'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: `uniform float uTime; uniform vec3 uSpill; uniform sampler2D uWaterTex,uFoamTex; varying vec3 vP; ${LAMP_GLSL} void main(){ vec2 q=vP.xz, d=q-uSpill.xy; float n=texture2D(uFoamTex,q*.09+.2).b, e=uSpill.z*(.72+.5*n)-length(d*vec2(.8,1.)); if(e<0.) discard;
      vec2 run=normalize(d+1e-3)*uTime*.35; vec2 s=(texture2D(uWaterTex,q*.20-run*.35).rg-.5)*.34; vec3 V=normalize(cameraPosition-vP), N=normalize(vec3(-s.x,1.,-s.y)), R=reflect(-V,N); R.y=abs(R.y); float F=.06+.8*pow(1.-max(dot(N,V),0.),3.);
      float f=texture2D(uFoamTex,q*.45-run*.5).r, foam=smoothstep(.55,.0,e)*.9+smoothstep(.45,.9,f)*.4; vec3 c=vec3(.03,.17,.155)+vec3(.05,.15,.14)*F+lampMirror(vP,R,.07,7)*F*1.6; c=mix(c,vec3(.34,.52,.46),clamp(foam,0.,1.)*.75); gl_FragColor=vec4(min(c,vec3(1.1)),smoothstep(0.,.12,e)*mix(.62,.9,clamp(foam,0.,1.))); }`,
  });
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
  for (let j = 0; j <= nz; j++) for (let k = 0; k <= nx; k++) { const z = SEA_GLASS.z + ((WALL - SEA_GLASS.z) * j) / nz, out = CHAMBER.r + CHAMBER.wall - 0.05, x0 = Math.sqrt(Math.max(0, out * out - z * z)) || 0, from = Math.max(z < -out ? 0.6 : x0, z > CHAMBER.cut ? SEA_GLASS.x0 - 0.1 : 0.6); p.push(from + ((SIDE + 7 - from) * k) / nx, 1, z); }
  for (let j = 0; j < nz; j++) for (let k = 0; k < nx; k++) { const o = j * (nx + 1) + k, q = o + nx + 1; i.push(o, o + 1, q, o + 1, q + 1, q); }
  return grid(p, i);
}
/** Dry floor that can get wet: the hall in front of the lock and beside it. */
export const spillFloor = () => new THREE.PlaneGeometry(26, 13).rotateX(-Math.PI / 2).translate(-4, 0.025, 0.4);
