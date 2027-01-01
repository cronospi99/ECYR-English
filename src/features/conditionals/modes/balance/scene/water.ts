/* Water of the tank: the surface and the face against the glass, in the sea green of the other maps. What is under it is seen
   through it, bent and tinted. */
import * as THREE from 'three';
import { LAMP_GLSL, type Uniforms } from '../../../scene/materials';
import { DIVE } from '../physics/motion';
import { TANK } from './layout';

export const createTankWater = () => ({ uGrab: { value: null as THREE.Texture | null }, uScreen: { value: new THREE.Vector2(1, 1) }, /** x, z, age, size */ uRing: { value: new THREE.Vector4(0, 0, 99, 0) }, uStir: { value: 0 } });
export type TankWater = ReturnType<typeof createTankWater>;
const WAVE = `uniform float uTime,uStir; uniform vec4 uRing; vec3 wave(vec2 p){ float a=p.x*1.7+uTime*1.1, b=p.y*2.3-uTime*.9+p.x*.6, c=p.x*3.9-uTime*1.9+p.y*1.3, k=.018+.05*uStir, r=length(p-uRing.xy)-uRing.z*1.9, e=exp(-r*r*2.6)*uRing.w*exp(-uRing.z*1.1)*.34, s=sin(r*5.);
  return vec3((sin(a)+sin(b)*.8+sin(c)*.35)*k+e*s,(cos(a)*1.7+cos(b)*.48+cos(c)*1.36)*k,(cos(b)*1.84+cos(c)*.45)*k); }`;
export function tankMaterial(u: Uniforms, w: TankWater, face: boolean, refract: boolean) {
  return new THREE.ShaderMaterial({
    transparent: !refract, depthWrite: refract || !face, side: THREE.DoubleSide, uniforms: { ...u, ...w } as unknown as Record<string, THREE.IUniform>, defines: refract ? { REFRACT: '' } : {},
    vertexShader: `varying vec3 vP,vS; varying float vDepth; ${WAVE} void main(){ vec3 p=position; vS=wave(p.xz); if(p.y>.5) p.y=${DIVE.water.toFixed(3)}+vS.x; else p.y=${TANK.floor.toFixed(3)}; vP=p; vec4 m=viewMatrix*vec4(p,1.); vDepth=-m.z; gl_Position=projectionMatrix*m; }`,
    fragmentShader: /* glsl */ `uniform float uTime,uStir; uniform vec4 uRing; uniform sampler2D uWaterTex,uFoamTex,uGrab; uniform vec2 uScreen; varying vec3 vP,vS; varying float vDepth; ${LAMP_GLSL}
vec3 through(vec2 off, vec3 body){
  #ifdef REFRACT
    vec2 uv=gl_FragCoord.xy/uScreen; vec4 g=texture2D(uGrab,uv+off); if(g.a<vDepth) g=texture2D(uGrab,uv); float th=clamp(g.a-vDepth,0.,9.); vec3 k=exp(-th*vec3(.135,.036,.046)); return g.rgb*k+body*(1.-k);
  #else
    return body;
  #endif
}
void main(){
  vec3 V=normalize(cameraPosition-vP), lamps=min(lampLight(vP),vec3(2.)); float h=clamp((vP.y-${TANK.floor.toFixed(2)})/4.4,0.,1.); vec3 body=mix(vec3(.014,.110,.108),vec3(.050,.330,.300),h)+lamps*vec3(.018,.040,.030), col; float a=1.;
  ${face ? /* glsl */ `
  vec2 q=vP.xy; float down=${DIVE.water.toFixed(3)}+vS.x-vP.y; vec2 n=vec2(sin(q.y*2.3+uTime*1.1+sin(q.x*1.7)),sin(q.x*1.9-uTime*.9+q.y))*.5+(texture2D(uWaterTex,q*.055+uTime*.008).rg-.5)*1.2;
  col=through(n*.0036*(1.+uStir),body); float ca=texture2D(uWaterTex,vec2(q.x*.13,q.y*.045)+n*.03+uTime*.009).b, cb=texture2D(uWaterTex,vec2(q.x*.21+.4,q.y*.06)-uTime*.011).b;
  col+=vec3(.050,.170,.140)*smoothstep(.30,.85,ca*.6+cb*.5)*exp(-down*.45)*.75; float line=smoothstep(.085,.02,abs(down-.035)); col=mix(col,vec3(.40,.86,.72),line*.78)+vec3(.06,.20,.16)*exp(-down*3.4)*(.6+uStir);
  if(uStir>.01){ float f=texture2D(uFoamTex,vec2(q.x*.16,q.y*.30+uTime*.10)).b; col=mix(col,vec3(.30,.56,.50),smoothstep(.45,.95,f+.25*uStir)*uStir*exp(-down*1.2)*.6); } a=mix(.54,.36,h); // low: what is inside must be seen without the bent picture
` : /* glsl */ `
  vec2 q=vP.xz; vec2 A=texture2D(uWaterTex,(q+vec2(uTime*.05,uTime*.04))*vec2(.13,.20)).rg-.5, B=texture2D(uWaterTex,(q.yx-vec2(uTime*.07,uTime*.03))*vec2(.36,.22)+.37).gr-.5; vec2 sl=(A+B*.55)*(.17+.20*uStir); float rd=length(q-uRing.xy)-uRing.z*1.9, ring=exp(-rd*rd*4.)*uRing.w*exp(-uRing.z*1.1);
  vec3 N=normalize(vec3(-vS.y*1.2-sl.x,1.,-vS.z*1.2-sl.y)); float nv=max(dot(N,V),0.), F=.035+.80*pow(1.-nv,4.4); vec3 R=reflect(-V,normalize(vec3(N.x*.5,N.y,N.z*1.1))); R.y=abs(R.y); vec3 wall=mix(vec3(.060,.045,.026),vec3(.05,.19,.18),smoothstep(.15,.75,R.y));
  col=through(N.xz*vec2(.035,.045),body+vec3(.006,.03,.026)*(vS.x*4.+A.x*2.)); col=mix(col,wall+lampMirror(vP,R,.055,7)*1.5,F)+min(lampMirror(vP,R,.03,7),vec3(3.))*.12;
  float amt=clamp(uStir*.5+ring*1.2+.06,0.,1.1); vec3 f1=texture2D(uFoamTex,(q+sl*.5)*.30).rgb, f2=texture2D(uFoamTex,(q+sl*.5)*.66+.4-uTime*.01).rgb; float w=f1.r*.62+f2.r*.42+f1.g*.12, t2=1.02-amt*.86, foam=smoothstep(t2,t2+.42,w)*(.55+.45*f2.g)*smoothstep(.02,.2,amt); col=mix(col,vec3(.19,.34,.30)+lamps*.28,clamp(foam,0.,1.)*.8); a=.88;`}
  gl_FragColor=vec4(min(col,vec3(1.2)),a);
}`,
  });
}
const E = 0.07;
const grid = (nx: number, nz: number, at: (u: number, v: number) => [number, number, number]) => { const p: number[] = [], i: number[] = []; for (let j = 0; j <= nz; j++) for (let k = 0; k <= nx; k++) p.push(...at(k / nx, j / nz)); for (let j = 0; j < nz; j++) for (let k = 0; k < nx; k++) { const o = j * (nx + 1) + k, q = o + nx + 1; i.push(o, q, o + 1, o + 1, q, q + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); return g; };
export const tankTop = () => grid(44, 20, (x, z) => [TANK.x0 + E + (TANK.x1 - TANK.x0 - E * 2) * x, 1, TANK.z0 + (TANK.z1 - E - TANK.z0) * z]);
export const tankFace = () => grid(44, 1, (x, y) => [TANK.x0 + E + (TANK.x1 - TANK.x0 - E * 2) * x, y, TANK.z1 - E]);
