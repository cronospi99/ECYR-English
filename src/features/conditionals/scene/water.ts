/* The river: the shared wave surface, plus ripples, foam, lamp streaks, depth
   colour and (medium and high) refraction of what was drawn before it. */
import * as THREE from 'three';
import { WAVE_GLSL } from './waves';
import { LAMP_GLSL, SMALL_LAMPS, type Uniforms } from './materials';
import { RIVER } from './layout';
import { LEAKS } from './dock';

export const MAX_FLOATERS = 8;
export interface WaterUniforms {
  uGrab: { value: THREE.Texture | null }; uScreen: { value: THREE.Vector2 };
  /** raft: x, z, cos, sin. */
  uRaft: { value: THREE.Vector4 };
  /** Speed of the raft across the river, -1..1. */
  uWake: { value: number };
  /** things floating: x, z, radius, strength. */
  uFloat: { value: THREE.Vector4[] };
  /** foam at the bridge, foam at the net, gate opening 0..1, open water beyond (1 = lake). */
  uFoamAt: { value: THREE.Vector4 };
  /** rings from a splash: x, z, age, size. */
  uRing: { value: THREE.Vector4 };
  /** where the leaks hit the water: x, z, strength. */
  uDrip: { value: THREE.Vector3[] };
}
export const createWaterUniforms = (): WaterUniforms => ({
  uGrab: { value: null }, uScreen: { value: new THREE.Vector2(1, 1) }, uRaft: { value: new THREE.Vector4(-3.9, 0, 1, 0) }, uWake: { value: 0 },
  uFloat: { value: Array.from({ length: MAX_FLOATERS }, () => new THREE.Vector4(0, 0, 0, 0)) },
  uFoamAt: { value: new THREE.Vector4(1, 1, 1, 0) }, uRing: { value: new THREE.Vector4(0, 0, 99, 0) },
  uDrip: { value: LEAKS.map((l) => new THREE.Vector3(l[0] + l[3], l[2], Math.min(1, l[4] * 5))) },
});

const VERT = /* glsl */ `
uniform float uTime,uFlow,uLevel; varying vec3 vP; varying vec3 vS; varying float vDepth; varying vec2 vUvw;
${WAVE_GLSL}
void main(){
  vec3 p=position; vUvw=uv;
  #ifdef CHUTE
    vS=vec3(0.,normal.x,normal.z); p.y+=uLevel*uv.y+.05*sin(p.x*5.+uTime*9.)*uv.y;
  #elif defined(LAKE)
    vS=waveSample(p.x*.6,p.z*.6,uTime*.6,0.)*.5; p.y+=uLevel*.4;
  #else
    vS=waveSample(p.x,p.z,uTime,uFlow); p.y+=vS.x+uLevel;
  #endif
  vP=p; vec4 m=viewMatrix*vec4(p,1.); vDepth=-m.z; gl_Position=projectionMatrix*m;
}`;
const FRAG = /* glsl */ `
uniform float uTime,uFlow,uLevel,uRun; uniform vec3 uMoon,uMoonCol; uniform sampler2D uWaterTex,uFoamTex,uGrab; uniform vec2 uScreen;
uniform vec3 uDrip[4]; uniform float uWake; uniform vec4 uRaft,uFloat[${MAX_FLOATERS}],uFoamAt,uRing;
varying vec3 vP,vS; varying float vDepth; varying vec2 vUvw;
${LAMP_GLSL}
#ifdef FINE
${WAVE_GLSL}
#endif
// what the water mirrors besides the lamps: the glass vault with its ribs, the great window, the side walls
vec3 mirror(vec3 p, vec3 r){
  float s=min((9.5-p.y)/max(r.y,.03),(-23.-p.z)/min(r.z,-.02)); vec3 h=p+r*s;
  float roof=smoothstep(7.,9.4,h.y), rib=smoothstep(.02,.34,abs(fract(h.z/4.6)-.5)), pane=1.;
  vec3 vault=vec3(.040,.125,.132)*exp(-h.x*h.x*.045)*(.35+.65*rib);
  float win=smoothstep(10.5,6.5,abs(h.x))*smoothstep(2.4,6.,h.y);
  vec3 sea=mix(vec3(.09,.30,.32),vec3(.20,.55,.56),smoothstep(3.,9.,h.y))*win;
  float side=smoothstep(9.,15.,abs(h.x)); // the ray met a side wall first
  vec3 c=mix(sea,vault,roof)*(1.-side)+vec3(.010,.026,.026);
  return c;
}
float box(vec2 p, vec2 b){ vec2 d=abs(p)-b; return length(max(d,0.))+min(max(d.x,d.y),0.); }
void main(){
  vec3 V=normalize(cameraPosition-vP);
  #if defined(FINE) && !defined(CHUTE) && !defined(LAKE)
    vec3 S=waveSample(vP.x,vP.z,uTime,uFlow);
  #else
    vec3 S=vS;
  #endif
  vec2 q=vP.xz; float run=uRun;
  // the current drags the ripples; slower next to the walls
  float shore=6.-abs(q.x), drag=mix(.55,1.,smoothstep(0.,1.6,shore));
  vec2 bend=vec2(sin(q.y*.7+q.x*.4),cos(q.x*.9-q.y*.3))*.10;
  vec2 a=texture2D(uWaterTex,(q+bend-vec2(0.,run*drag))*vec2(.105,.20)).rg-.5;
  vec2 b=texture2D(uWaterTex,(q.yx*vec2(.83,1.)-bend+vec2(-run*.62*drag,uTime*.10))*vec2(.42,.19)+.37).gr-.5;
  vec2 c=texture2D(uWaterTex,(q-vec2(uTime*.13,run*.35))*.052+.11).rg-.5;
  float rough=mix(.24,.46,uFlow);
  vec2 sl=(a*1.0+b*.62+c*.7)*rough;
  #ifdef CHUTE
    sl=(texture2D(uWaterTex,vec2(q.x*.5,vUvw.y*.7+uTime*1.4)).rg-.5)*1.4;
  #endif
  #ifdef LAKE
    sl*=.5;
  #endif
  float ringD=length(q-uRing.xy)-uRing.z*2.1, ring=exp(-ringD*ringD*5.)*uRing.w*exp(-uRing.z*1.6);
  sl+=normalize(q-uRing.xy+1e-3)*ring*cos(ringD*9.)*.9;
  #if !defined(CHUTE) && !defined(LAKE)
    for(int i=0;i<4;i++){ vec2 d=q-uDrip[i].xy; float r=length(d); if(r<2.6) sl+=d/max(r,.05)*cos(r*15.-uTime*11.)*.42*uDrip[i].z*exp(-r*1.5); }
  #endif
  vec3 N=normalize(vec3(-S.y*1.25-sl.x,1.,-S.z*1.25-sl.y));
  float nv=max(dot(N,V),0.), F=.035+.965*pow(1.-nv,4.2);
  vec3 R=reflect(-V,N); R.y=abs(R.y);

  // ---- light coming back from below
  vec3 lamps=lampLight(vP);
  float crest=clamp(S.x*2.2+.35+a.x*.8,0.,1.);
  vec3 deep=vec3(.0034,.0135,.0150), murk=vec3(.011,.046,.046);
  vec3 body=mix(deep,murk,crest*.62)*(.55+uMoonCol*.75)+murk*lamps*.55;
  body+=vec3(.008,.032,.030)*pow(max(dot(normalize(uMoon+N*.6),-V)*.5+.5,0.),3.)*crest;
  float near=0.;
  #if defined(REFRACT) && !defined(CHUTE) && !defined(LAKE)
    vec2 uv=gl_FragCoord.xy/uScreen; float d0=texture2D(uGrab,uv).a-vDepth;
    vec2 off=N.xz*vec2(.045,.06)*clamp(d0,0.,1.2)*14./vDepth; vec4 g=texture2D(uGrab,uv+off);
    float th=g.a-vDepth; if(th<0.){ g=texture2D(uGrab,uv); th=max(d0,0.); }
    vec3 gone=exp(-th*vec3(1.75,.78,.72)); body=body*(1.-gone*.75)+g.rgb*gone;
    near=smoothstep(.42,.0,max(d0,0.))*step(d0,6.)*smoothstep(.10,.45,shore);
  #else
    body*=mix(.62,1.,smoothstep(0.,1.5,shore));
  #endif

  // ---- mirror
  // the long streaks of a wet mirror: slopes across the view count less than slopes along it
  vec3 Rl=reflect(-V,normalize(vec3(N.x*.34,N.y,N.z*1.15))); Rl.y=abs(Rl.y);
  vec3 refl=mirror(vP,normalize(mix(R,Rl,.6)));
  float wall=step(6.,abs(vP.x+R.x*3.))*step(R.y*3.,.8); refl=mix(refl,vec3(.012,.020,.019),wall*.8);
  refl+=lampMirror(vP,Rl,.070+.035*uFlow,${SMALL_LAMPS})*2.1;
  vec3 H=normalize(uMoon+V); refl+=uMoonCol*pow(max(dot(N,H),0.),480.)*(1.4+1.*uFlow)*smoothstep(8.,-6.,vP.z);
  body*=.80+.75*clamp(.5+N.x*1.6-N.z*2.6,0.,1.); // slopes that look at the great window are lighter
  vec3 col=mix(body,refl,F);
  // thin film of sparkle that keeps the surface readable from above
  col+=min(lampMirror(vP,Rl,.030+.018*uFlow,${SMALL_LAMPS}),vec3(3.4))*.20;

  // ---- foam
  float foam=0.;
  #ifndef LAKE
    float fl=uFlow, down=vP.z;
    float big=texture2D(uFoamTex,(q-vec2(0.,run*.8))*vec2(.09,.05)).b, amt=0.;
    float torn=smoothstep(.50,.78,texture2D(uFoamTex,vec2(q.x*.02+.3*sign(q.x),(q.y-run*.35)*.071)).b+.25*(big-.5)); amt+=smoothstep(.55,.05,shore+.4*(big-.5))*torn*(.10+.42*fl); // only here and there along the walls
    float br=down-(${RIVER.bridgeZ.toFixed(1)}); amt+=uFoamAt.x*fl*(smoothstep(-1.3,.2,br)*exp(-max(br,0.)*.42))*(.38+.75*big);
    float ga=down-(${RIVER.gateZ.toFixed(1)}); amt+=uFoamAt.z*fl*exp(-max(ga,0.)*.30)*(.75+.55*big)+.12*exp(-max(ga,0.)*.9);
    float ne=down-(${RIVER.netZ.toFixed(1)})+.35*cos(vP.x*.52); amt+=uFoamAt.y*(.10+.95*fl)*(smoothstep(-2.1,-.1,ne)*exp(-max(ne,0.)*.55))*(.45+.8*big);
    vec2 rp=q-uRaft.xy; rp=vec2(rp.x*uRaft.z-rp.y*uRaft.w,rp.x*uRaft.w+rp.y*uRaft.z); float rd=box(rp,vec2(1.5,1.7));
    amt+=smoothstep(.55+.35*fl,0.,rd)*(.30+.45*fl)+fl*.35*smoothstep(1.5,.6,abs(rp.x))*smoothstep(1.6,1.8,rp.y)*exp(-(rp.y-1.7)*.7);
    float wk=abs(uWake); if(wk>.02){ float aft=-rp.x*sign(uWake)-1.45, side=abs(rp.y); // foam left behind, wider and thinner with the distance, and a little pushed at the front
      amt+=wk*(smoothstep(0.,.3,aft)*exp(-max(aft,0.)*.45)*smoothstep(2.1+.22*aft,.9,side)*(.35+.4*big)+smoothstep(.45,.05,-aft-2.95)*step(2.8,-aft)*smoothstep(1.9,1.4,side)*.35); }
    for(int i=0;i<${MAX_FLOATERS};i++){ vec4 o=uFloat[i]; if(o.w<=0.) continue; vec2 d=q-o.xy; amt+=o.w*smoothstep(o.z+.55,o.z*.6,length(d*vec2(1.,d.y>0.?.6:1.)))*(.35+.4*fl); }
    for(int i=0;i<4;i++){ vec2 d=q-uDrip[i].xy; d.y-=.25*fl; amt+=uDrip[i].z*1.15*smoothstep(.62,.08,length(d*vec2(1.,.8))); }
    amt+=near*(.35+.35*fl)+ring*1.3;
    amt+=fl*smoothstep(.12,.26,S.x)*.40*big+fl*.10*smoothstep(.62,.9,big);
    #ifdef CHUTE
      amt=.95;
    #endif
    amt=clamp(amt,0.,1.15);
    if(amt>.02){
      vec2 fq=q-vec2(0.,run); fq+=sl*.35+bend;
      #ifdef CHUTE
        fq=vec2(q.x*2.1+sin(vUvw.y*3.+q.x)*.05,vUvw.y*.62+uTime*1.9);
      #endif
      vec3 f1=texture2D(uFoamTex,fq*vec2(.42,.27)).rgb, f2=texture2D(uFoamTex,(fq+vec2(.0,run*.22))*vec2(.95,.62)+.4).rgb;
      float w=f1.r*.62+f2.r*.42+f1.g*.12; float th=1.02-amt*.86;
      foam=smoothstep(th,th+.42,w)*(.55+.45*f2.g)*smoothstep(.02,.2,amt);
      foam=max(foam,smoothstep(.75,1.15,amt)*(.35+.5*f2.g));
    }
    vec3 lit=vec3(.082,.102,.092)+uMoonCol*(.12+.34*max(dot(N,uMoon),0.))+lamps*.62;
    col=mix(col,lit*.92,clamp(foam,0.,1.)*mix(.55,.84,smoothstep(.1,.9,shore)));
  #endif
  gl_FragColor=vec4(min(col,vec3(1.05)),1.); // under the bloom threshold: only lamps bloom
}`;

export function waterMaterial(u: Uniforms, w: WaterUniforms, defines: Record<string, string>) {
  return new THREE.ShaderMaterial({ uniforms: { ...u, ...w } as unknown as Record<string, THREE.IUniform>, defines, vertexShader: VERT, fragmentShader: FRAG });
}
/** River grid from the gate to past the camera's bottom edge. */
export function riverGrid(nx: number, nz: number) {
  const g = new THREE.PlaneGeometry(12.06, 36, nx, nz);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, 1.6);
  const p = g.attributes.position; // the last row goes on, for the tall screens that see further down
  for (let i = p.count - nx - 1; i < p.count; i++) p.setZ(i, 46);
  return g;
}
/** Water falling under the raised gate. uv.y = 1 at the top. */
export function chuteGrid() {
  const nx = 24, nz = 14, p: number[] = [], n: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const t = j / nz, y = 1.35 * (1 - t ** 1.7) - 0.05;
    p.push(-4.5 + (9 * i) / nx, y, -16.5 + t * 2.5);
    n.push(0, 0.5, 0.85); uv.push(i / nx, 1 - t);
  }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = j * (nx + 1) + i, w = o + nx + 1; idx.push(o, w, o + 1, o + 1, w, w + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
