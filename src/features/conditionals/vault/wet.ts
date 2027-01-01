/* Everything wet in the vault: sea behind the eyes, mirror floor, jets through the joint, drops and
   dust, the mass that comes in and the picture seen from under water. All of it follows one clock,
   so any moment of the film can be drawn on its own. */
import * as THREE from 'three';
import { LAMP_GLSL, surface, type Uniforms } from '../scene/materials';
import { seaMaterial } from '../scene/sea';
import { random } from '../scene/builder';
import { BULBS, C, EYES, EYE_R, HINGE, HOLE, TUBES, TUBE_H, TUBE_R, WINDOW, archLine } from './model';

export interface Wet {
  front: THREE.IUniform<number>; level: THREE.IUniform<number>; nose: THREE.IUniform<THREE.Vector2>; fill: THREE.IUniform<THREE.Vector2>; speed: THREE.IUniform<THREE.Vector2>; body: THREE.IUniform<THREE.Vector2>; shock: THREE.IUniform<number>; steam: THREE.IUniform<number>; boil: THREE.IUniform<number>; power: THREE.IUniform<number>; leaf: THREE.IUniform<number>; leak: THREE.IUniform<number>;
  line: THREE.IUniform<number>; struck: THREE.IUniform<number[]>; film: THREE.IUniform<number>;
  grab: THREE.IUniform<THREE.Texture | null>; mirror: THREE.IUniform<THREE.Texture | null>; res: THREE.IUniform<THREE.Vector2>; near: THREE.IUniform<THREE.Vector2>; px: THREE.IUniform<number>;
}
export const createWet = (): Wet => ({
  front: { value: -1 }, level: { value: 0 }, nose: { value: new THREE.Vector2(-20, -20) }, fill: { value: new THREE.Vector2() }, speed: { value: new THREE.Vector2(2, 9) }, body: { value: new THREE.Vector2() }, shock: { value: 99 }, steam: { value: 0 }, boil: { value: 0 }, power: { value: 0 }, leaf: { value: 0 }, leak: { value: 0 }, line: { value: 0 }, struck: { value: [99, 99, 99, 99] }, film: { value: 0 },
  grab: { value: null }, mirror: { value: null }, res: { value: new THREE.Vector2(1, 1) }, near: { value: new THREE.Vector2(1, 60) }, px: { value: 100 },
});

/** Glass of the eyes: dim sea with slow shafts, bubbles that rise and beads of condensation near the rim. */
export function eyes(u: Uniforms) {
  const g = new THREE.BufferGeometry(), p: number[] = [], q: number[] = [], i: number[] = [], n = 36;
  for (const [x, y] of EYES) { const o = p.length / 3; p.push(x, y, 0.17); q.push(0, 0); for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2; p.push(x + Math.cos(a) * EYE_R * 1.02, y + Math.sin(a) * EYE_R * 1.02, 0.14); q.push(Math.cos(a), Math.sin(a)); if (k) i.push(o, o + k, o + k + 1); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(i);
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: u.uTime, uFoamTex: u.uFoamTex, uWaterTex: u.uWaterTex }, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vQ; varying vec3 vP,vR; void main(){ vQ=uv; vP=(modelMatrix*vec4(position,1.)).xyz; vR=position; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: /* glsl */ `uniform float uTime; uniform sampler2D uFoamTex,uWaterTex; varying vec2 vQ; varying vec3 vP,vR;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){
  vec3 r=normalize(vP-cameraPosition); float rim=length(vQ); vec2 q=vR.xy, d=r.xy/max(.3,abs(r.z));
  // the glass is thick: it bends what is seen near the rim, and beads bend it again
  vec3 drop=texture2D(uWaterTex,q*1.35).rgb; float bead=texture2D(uFoamTex,q*1.9+.3).g, damp=smoothstep(.45,1.,rim)*.8+.12; bead=smoothstep(.62,.72,bead)*damp;
  d+=vQ*rim*rim*.35+(drop.rg-.5)*(.1+.5*bead);
  float v=clamp((q.y-4.45)*.62+d.y*.55,0.,1.); vec3 c=mix(vec3(.004,.030,.032),vec3(.045,.225,.205),v*v);
  vec2 s=q+d*3.; float a=s.x*1.5-s.y*.75; c+=vec3(.05,.19,.16)*(pow(.5+.5*sin(a*2.1+sin(uTime*.21)),4.)+.6*pow(.5+.5*sin(a*4.7+1.4-uTime*.17),5.))*v;
  c*=.72+.5*texture2D(uFoamTex,s*.11+vec2(0.,uTime*.006)).b;
  // rocks and tall weeds far below
  float weed=smoothstep(.0,.25,sin(s.x*5.+sin(s.y*1.3+uTime*.5)*.5)+.35-(s.y-3.5)*.9); c=mix(c,vec3(.003,.022,.021),weed*.75*smoothstep(5.4,3.6,s.y));
  for(int k=0;k<3;k++){ float f=float(k); vec2 g=(q+d*(.5+f*.9))*(4.6+f*2.6)-vec2(sin(uTime*.9+f*2.)*.12,uTime*(.85-.16*f)), id=floor(g); float e=h(id+f*17.); if(e<.66) continue;
    vec2 o=fract(g)-.5-vec2(sin(uTime*2.+e*40.)*.12+(e-.83)*1.2,0.); float R=.07+.14*h(id+3.), l=length(o)/R; c+=vec3(.20,.56,.50)*(smoothstep(1.,.82,l)*smoothstep(.55,.95,l)+smoothstep(.3,.1,length(o/R-vec2(-.35,.4)))*.9)*(.9-.22*f); }
  float edge=smoothstep(.72,1.,rim); c*=1.-.72*edge; c=mix(c,c*.5+vec3(.02,.055,.05),bead*.7);
  c+=vec3(.5,.24,.07)*smoothstep(.09,.0,abs(rim-.93))*(.35+.65*smoothstep(.0,-.8,vQ.y))*.5; // lamps caught by the bevel
  c+=vec3(.10,.13,.115)*smoothstep(.05,.0,abs(vQ.x*.8+vQ.y-.55))*smoothstep(.9,.4,rim)*.5;
  gl_FragColor=vec4(c,1.); }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'eyes';
  return mesh;
}

/** The metal of the scene with brighter verdigris, blue-green and in flakes, where pieces meet. */
export function agedMetal(u: Uniforms) {
  const m = surface(u, 'metal'), before = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (s, r) => {
    before(s, r);
    s.fragmentShader = s.fragmentShader.replace('vec3(.062,.140,.105)*(.55+.8*t.b)', 'mix(vec3(.050,.105,.082),vec3(.085,.285,.255),smoothstep(.35,.7,t.b))*(.5+.8*t.b)').replace('float green=smoothstep(.52,.86,', 'float green=smoothstep(.60,.76,')
      .replace('#include <opaque_fragment>', `{ vec3 k=reflectedLight.directSpecular; outgoingLight-=k-k/(1.+.55*max(k.r,max(k.g,k.b))); } // a lamp on polished copper glows, it does not burn
        { vec3 c=outgoingLight; float k=smoothstep(.04,.75,c.r); c.g=max(c.g,c.r*mix(.37,.53,k)); c.b=max(c.b,c.r*mix(.17,.29,k)); c.r*=1.-.16*k; float l=dot(c,vec3(.3,.59,.11)); outgoingLight=mix(vec3(l),c,.86); } // brown in the shade, rose gold in the light, never orange paint
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'vault-metal-2';
  return m;
}
/** Black marble with clearer veins. */
export function veined(u: Uniforms) {
  const m = surface(u, 'stone'), before = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (s, r) => { before(s, r); s.fragmentShader = s.fragmentShader.replace('vec3(.26,.28,.21)*m.r*m.r*.8', 'vec3(.23,.30,.26)*(m.r*m.r*.9+.16*smoothstep(.25,.6,m.r))'); };
  m.customProgramCacheKey = () => 'vault-stone';
  return m;
}
/** The drowned city behind the great window, kept dim: the title goes in front. */
export function city(u: Uniforms, fine: boolean) {
  const shape = new THREE.Shape(archLine(WINDOW.w / 2, WINDOW.h).map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ShapeGeometry(shape, 1).translate(WINDOW.x, WINDOW.y, 0.07), m = seaMaterial(u, fine);
  m.fragmentShader = m.fragmentShader.replace('city(p*.62', 'city(p*1.9').replace('city(p*.78', 'city(p*2.3').replace('city(p,6.6', 'city(p*2.7,6.6').replace('gl_FragColor=vec4(c*1.15,1.);', 'gl_FragColor=vec4(c*vec3(.31,.37,.365)*smoothstep(-1.5,3.,vP.y),1.);')
    .replace('mist*.36,t.x*.94', 'mist*.60,t.x*.72').replace('mist*.22+vec3(.002,.012,.013),t.x*.95', 'mist*.46,t.x*.78').replace('t.y*.72', 't.y*.24').replace('t.y*.80', 't.y*.26').replace('t.y*.5;', 't.y*.18;');
  const mesh = new THREE.Mesh(g, m); mesh.name = 'city'; return mesh;
}
/** Wet black marble. With a mirror it shows the room upside down; without one, the lamps as streaks. */
export function floor(u: Uniforms, w: Wet, mirror: boolean) {
  const x0 = -24, x1 = 13, z1 = 11.9, g = new THREE.PlaneGeometry(x1 - x0, z1 + 0.6, 24, 10).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, z1 / 2 - 0.3), n = g.attributes.position.count, P = g.attributes.position, uv: number[] = [], s: number[] = [];
  for (let k = 0; k < n; k++) { const z = P.getZ(k); uv.push(P.getX(k) / 3, z / 3); s.push(1, 0.55 * Math.max(0, 1 - z / 1.5)); }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSurf', new THREE.Float32BufferAttribute(s, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).map((_, k) => [0.02, 0.026, 0.024][k % 3]), 3));
  const m = surface(u, 'stone'), before = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (sh, r) => {
    before(sh, r);
    Object.assign(sh.uniforms, { uMirror: w.mirror, uRes: w.res });
    let f = sh.fragmentShader;
    // large slabs with thin brass lines, in place of blocks
    f = f.replace('float pool=smoothstep', `{ vec2 g=vec2(vWP.x/2.4,vWP.z/2.05), gl=abs(fract(g)-.5), gw=fwidth(g)+.002, l=smoothstep(.5-gw-.004,vec2(.5)-gw*.2,gl); joint=max(l.x,l.y)/(1.+10.*max(gw.x,gw.y));
      diffuseColor.rgb*=.8+.4*fract(sin(dot(floor(g),vec2(12.99,78.2)))*43758.5); }
      float pool=smoothstep`);
    if (mirror) f = f.replace(/vec3 mir=lampMirror\([^;]*;/, `
            vec2 suv=gl_FragCoord.xy/uRes; suv.x=1.-suv.x; suv+=(Nw.xz*vec2(-.9,.55))*.34; float far=.012+.07*roughnessFactor; vec3 mir=vec3(0.); float sum=0.;
            for(int i=0;i<7;i++){ float k=float(i)-3., q=exp(-k*k*.16); mir+=min(texture2D(uMirror,suv+vec2(k*.0012,k*far*.5)).rgb,vec3(5.))*q; sum+=q; }
            mir=mir/sum*(F*2.1+.13)*(wet+.2)*1.15;`);
    else f = f.replace('*F*wet*1.9;', '*(F*2.4+.05)*wet*1.9;');
    sh.fragmentShader = f.replace('uniform float uTime,uLevel,uTwist;', 'uniform float uTime,uLevel,uTwist; uniform sampler2D uMirror; uniform vec2 uRes;');
  };
  m.customProgramCacheKey = () => `vault-floor-${mirror}`;
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'floor'; mesh.receiveShadow = true;
  return mesh;
}

const HEIGHT = /* glsl */ `
uniform float uTime,uFront,uLevel,uPower;
// depth of the water on the floor; f = how much of it there is here
float flood(vec2 p, out float f){
  float z=max(p.y,0.), t=uTime, ax=abs(p.x), a=p.x*.8;
  float r=length(vec2(a,z))+.55*sin(p.x*.85+1.)+.34*sin(p.x*2.1+t*1.2+z*.6)+.20*sin(p.x*4.7-t*2.+z*1.4); f=smoothstep(uFront,uFront-1.1,r);
  float roll=exp(-pow((r-uFront+1.)/.7,2.))*(.20+.10*sin(p.x*1.7+t*2.))*uPower, w=(.075+.02*uLevel)*(sin(r*2.3-t*6.)+.45*sin(r*3.9-t*9.+p.x*1.1)+.5*sin(p.x*1.6+t*2.4+p.y));
  float back=exp(-z*.9)*smoothstep(7.,2.,ax)*.35*uPower; // it piles up against the wall
  return max(0.,(uLevel+roll+back+w*uPower)*f);
}`;
const OPEN = `uniform sampler2D uGrab,uMirror,uWaterTex,uFoamTex; uniform vec2 uRes,uNear; float eyeZ(float d){ return uNear.x*uNear.y/(uNear.y-d*(uNear.y-uNear.x)); }`;
const share = (u: Uniforms, w: Wet) => ({ uTime: w.film, uFront: w.front, uLevel: w.level, uNose: w.nose, uFill: w.fill, uSpeed: w.speed, uBody: w.body, uShock: w.shock, uSteam: w.steam, uBoil: w.boil, uPower: w.power, uLeaf: w.leaf, uLeak: w.leak, uLine: w.line, uStruck: w.struck, uGrab: w.grab, uMirror: w.mirror, uRes: w.res, uNear: w.near, uPx: w.px, uWaterTex: u.uWaterTex, uFoamTex: u.uFoamTex, uLampA: u.uLampA, uLampB: u.uLampB, uLampC: u.uLampC });

/** The mass of water: one grid whose shape is a function of the moment. */
export function flood(u: Uniforms, w: Wet, nx: number, nz: number, mirror: boolean) {
  const p: number[] = [], i: number[] = [];
  for (let b = 0; b <= nz; b++) for (let a = 0; a <= nx; a++) { const s = (a / nx) * 2 - 1, v = b / nz; p.push(Math.sign(s) * Math.abs(s) ** 1.35 * 15, 0, 0.17 + 13.1 * v); }
  for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) { const o = b * (nx + 1) + a, d = o + nx + 1; i.push(o, d, o + 1, o + 1, d, d + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i);
  const m = new THREE.ShaderMaterial({
    uniforms: share(u, w), side: THREE.DoubleSide, transparent: true, depthWrite: true, defines: mirror ? { MIRROR: '' } : {},
    vertexShader: `${HEIGHT} varying vec3 vP,vN; varying vec3 vF; void main(){ vec2 p=position.xz; float f,a; float y=flood(p,f), e=.09, yx=flood(p+vec2(e,0.),a), yz=flood(p+vec2(0.,e),a);
      vF=vec3(f,0.,y); vN=normalize(vec3(y-yx,e,y-yz)); vP=vec3(p.x,y+.015,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: /* glsl */ `uniform float uTime,uPower,uLevel,uLine; uniform vec2 uNose; ${OPEN} ${LAMP_GLSL} varying vec3 vP,vN,vF;
void main(){
  if(vF.x<.03) discard;
  vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
  // the texture runs with the current: down the fall and out over the floor
  vec2 run=vec2(vP.x/(1.+.10*max(vP.z,0.)),vP.z-vP.y*.9); float t=uTime;
  vec3 a=texture2D(uWaterTex,run*.17+vec2(0.,-t*.95)).rgb, b=texture2D(uWaterTex,run*.41+vec2(.3+t*.07,-t*1.7)).rgb; vec2 s=(a.rg-.5)*1.2+(b.rg-.5)*.9; N=normalize(N+vec3(s.x,0.,s.y)*(.35+.25*uPower));
  vec2 uv=gl_FragCoord.xy/uRes; float z=eyeZ(gl_FragCoord.z); vec2 bend=N.xz*vec2(-.05,.045)*min(1.,vF.z*1.6); vec4 g=texture2D(uGrab,uv+bend); if(g.a<z) g=texture2D(uGrab,uv);
  float deep=clamp(g.a-z,0.,6.)+.18*vF.z; vec3 glow=lampLight(vP)*.022;
  vec3 body=vec3(.0015,.019,.0160)+vec3(.007,.050,.042)*clamp(vF.z*.2,0.,1.)+glow*vec3(.5,.8,.5); vec3 amber=lampLight(vP)*vec3(1.,.62,.24)*(.035+.17*pow(1.-clamp(N.y,0.,1.),2.))*exp(-.22*vF.z); body+=amber*(.5+1.1*a.r); // lamplight crosses the thin parts
  vec3 c=g.rgb*exp(-deep*vec3(1.15,.42,.52)); c=mix(c,body,1.-exp(-deep*.85));
  float F=.03+.97*pow(1.-max(dot(N,V),0.),5.); F=min(F,.34); vec3 R=reflect(-V,N); R.y=abs(R.y);
  #ifdef MIRROR
    vec2 m=vec2(1.-uv.x,uv.y)+vec2(-N.x,N.z)*.16; c=mix(c,min(texture2D(uMirror,m).rgb,vec3(4.)),F*smoothstep(2.6,.3,vF.z));
  #endif
  vec3 lamp=lampMirror(vP,R,.34,7); c+=lamp/(1.+.4*lamp)*F*1.3+vec3(.02,.07,.06)*F;
  // foam: torn in the fall, thick at the front, thin veins behind
  float drop=smoothstep(.04,.45,vF.y); vec2 st=mix(vec2(1.),vec2(1.9,.42),drop); float n1=texture2D(uFoamTex,run*.15*st+vec2(0.,-t*.62)).r, n2=texture2D(uFoamTex,run*.39*st+vec2(.4,-t*1.15)).g, n3=texture2D(uFoamTex,run*.95*st+vec2(.1,-t*2.1)).g, n=n1*.5+n2*.4+n3*.26;
  float edge=smoothstep(.92,.2,vF.x)*(1.-step(.3,vF.y)), rip=smoothstep(.55,.12,vF.y)*smoothstep(.0,.05,vF.y), crest=smoothstep(.10,.42,length(s))*smoothstep(.55,.95,N.y); float want=clamp(edge*1.05+rip*.62+.17*drop+.30*crest*uPower+.62*smoothstep(.3,1.5,uNose.y)*smoothstep(1.7,.2,abs(vP.z-clamp(uNose.y+.9,1.,5.6)))*smoothstep(4.6,2.4,abs(vP.x)),0.,1.); // where the column strikes
  float foam=smoothstep(1.06-want*.92,1.36-want*.84,n+.18); foam=clamp(foam,0.,.96);
  vec3 lit=vec3(.205,.345,.285)*(.42+.75*max(N.y,0.))+lampLight(vP)*.15; lit*=(.12+.72*n2+.72*n3)*mix(.25,1.,smoothstep(-2.,.8,vP.z)); c=mix(c,lit,foam);
  float al=max(smoothstep(.12,.42,vF.x+.9*(n-.55)),smoothstep(.06,.30,vF.y+.34*(n-.55))); gl_FragColor=vec4(c,al*(1.-.95*smoothstep(.85,1.15,uLine))); }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'flood'; mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 2; mesh.visible = false;
  return mesh;
}

/** What comes out of the round mouth: a sheet that breaks over the sill and then the whole section of the passage,
 *  a column of water with a torn nose. It falls by its own weight, spreads on the floor and slides along the leaf. */
export function burst(u: Uniforms, w: Wet, around: number, along: number, mirror: boolean) {
  const g = new THREE.InstancedBufferGeometry(), p: number[] = [], i: number[] = [];
  for (let b = 0; b <= along; b++) for (let a = 0; a <= around; a++) p.push((a / around) * Math.PI * 2, b / along, 0);
  for (let b = 0; b < along; b++) for (let a = 0; a < around; a++) { const o = b * (around + 1) + a, d = o + around + 1; i.push(o, d, o + 1, o + 1, d, d + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i); g.instanceCount = 2;
  const m = new THREE.ShaderMaterial({
    uniforms: share(u, w), side: THREE.DoubleSide, transparent: true, depthWrite: true, defines: mirror ? { MIRROR: '' } : {},
    vertexShader: /* glsl */ `uniform vec2 uNose,uFill,uSpeed,uBody; uniform float uTime,uLeaf,uLevel; varying vec3 vP,vN; varying vec4 vF; varying float vI;
float hh(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z)*2.-1.; }
vec3 at(float a, float v, int i, out vec4 f){
  float nose=uNose[i], sp=uSpeed[i], t=uTime, main_=float(i), R=${(HOLE - 0.06).toFixed(2)}, vv=min(v/.7,1.), c=max(0.,(v-.7)/.3), bend=c*1.5708;
  float from=i==0?-3.5:-12.6, z=mix(from,nose,pow(vv,.75)), out0=max(z,0.);
  float cb=cos(bend), sb=sin(bend); vec2 dir=vec2(sin(a),cos(a)), q=dir*R;
  float top=-R+2.*R*uFill[i]+.06*sin(q.x*3.+z*2.-t*6.)*(1.-main_); float over=max(0.,q.y-top); q.y=min(q.y,top+over*.03);
  float mid=.5*(top-R); q=vec2(q.x*cb,mix(mid,q.y,cb));
  // lumps that travel with the water and turn over; they grow once it is free of the mouth, most of all at the nose
  vec3 k=vec3(q,(z-sp*t)*.62+sb*1.2+t*1.1); float n=vn(k*1.1+vec3(0.,0.,3.))*.5+vn(k*2.6+7.)*.36+vn(k*5.2+t*.9)*.24, amp=mix(.05,.07,main_)+main_*(.16*smoothstep(0.,3.,out0)+.20*smoothstep(.55,.9,v)*smoothstep(-6.,1.,nose));
  q+=dir*cb*n*amp*(z<0.?.35:1.); float up=clamp((q.y+R)/(2.*R),0.,1.), loose=main_*smoothstep(.3,3.,out0); z+=sb*(mix(.5,1.5,main_)+n*amp*2.6)-loose*up*up*(.5+2.1*smoothstep(.35,.95,v)); q.y-=loose*up*smoothstep(.45,1.,v)*(1.15+.5*n);  float out_=max(z,0.);
  q.x*=mix(1.-.16*smoothstep(0.,1.5,out_),1.+.035*out_,main_);
  vec3 p=vec3(q.x,${C.y.toFixed(2)}+q.y,z); float tau=out_/sp; p.y-=4.9*tau*tau;
  float ground=.05+uLevel+.10*(n+.4), under=max(0.,ground-p.y)*step(.15,z); p.y=max(p.y,z>.15?ground:-9.); p.x+=sign(p.x)*under*.42*smoothstep(0.,.5,abs(p.x)); p.z+=under*.16;
  // the leaf is in the way: what reaches it runs along its wet side
  vec2 nl=vec2(sin(uLeaf),-cos(uLeaf)); float d=dot(p.xz-vec2(${HINGE.x.toFixed(2)},${HINGE.z.toFixed(2)}),nl), hit=max(0.,1.22-d)*step(.1,uLeaf)*step(-.7,z); p.xz+=nl*hit;
  f=vec4(c,smoothstep(0.,.9,under),min(hit,1.),n); return p; }
void main(){ int i=gl_InstanceID; vec4 f,x; float a=position.x, v=position.y; vec3 p=at(a,v,i,f), pa=at(a+.07/max(cos(f.x*1.5708),.10),v,i,x), pv=at(a,min(v+.02,.995),i,x), pb=at(a,v-.02,i,x); vec3 n=cross(pv-pb,pa-p); vN=normalize(mix(normalize(n+vec3(0.,1e-5,0.)),vec3(0.,.15,.98),smoothstep(.70,1.,f.x))); vP=p; vF=f; vI=float(i); gl_Position=uBody[i]<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: /* glsl */ `uniform float uTime,uLine; uniform vec2 uNose,uBody; ${OPEN} ${LAMP_GLSL} varying vec3 vP,vN; varying vec4 vF; varying float vI;
void main(){
  bool main_=vI>.5; if(vP.z<.12&&length(vP.xy-vec2(0.,${C.y.toFixed(2)}))>2.95) discard;
  vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; vec3 N=normalize(vN); if(dot(N,V)<0.) N=-N;
  float t=uTime, sp=main_?9.2:2.6, far=max(vP.z,0.)/sp, ang=atan(vP.x,vP.y-${C.y.toFixed(2)}+4.9*far*far), cap=vF.x, face=smoothstep(.45,.85,abs(N.z));
  vec2 side=vec2(ang*1.9,(vP.z-sp*t)*.30), front=vec2(vP.x*1.05+.12*sin(vP.y*1.7+t),vP.y*.24)+vec2(0.,t*1.3);
  vec2 s=mix((texture2D(uWaterTex,side*.42).rg-.5)*1.1+(texture2D(uWaterTex,side*1.1+.3).rg-.5),(texture2D(uWaterTex,front*.42).rg-.5)*1.1+(texture2D(uWaterTex,front*1.1+.3).rg-.5),face); float a_=.5+s.x*.5;
  vec3 T=normalize(cross(vec3(0.,1.,.01),N)+1e-4), B=cross(N,T); N=normalize(N+(T*s.x+B*s.y)*.6);
  vec2 uv=gl_FragCoord.xy/uRes; float z=eyeZ(gl_FragCoord.z); vec4 g=texture2D(uGrab,clamp(uv+N.xy*.035,.003,.997)); if(g.a<z) g=texture2D(uGrab,uv);
  float thick=main_?2.4*max(dot(N,V),.12)+.5:.35, deep=min(clamp(g.a-z,0.,8.),thick);
  float inside=smoothstep(-5.5,.6,vP.z); vec3 glow=lampLight(vP);
  vec3 body=vec3(.0012,.017,.0145)+vec3(.006,.046,.037)*(.35+.65*max(N.y,0.))*inside+glow*vec3(.012,.018,.010); float thin=pow(1.-max(dot(N,V),0.),2.5);
  body+=(glow*vec3(1.,.62,.26)*.075+vec3(.012,.060,.050)*inside)*thin*(.5+a_); // light crosses where it is thin
  vec3 c=g.rgb*exp(-deep*vec3(.95,.34,.42)); c=mix(c,body,1.-exp(-deep*.75));
  float F=.03+.97*pow(1.-max(dot(N,V),0.),5.); F=min(F,.4); vec3 R=reflect(-V,N); vec3 lamp=lampMirror(vP,R,.26,7); c+=lamp/(1.+.4*lamp)*(F*1.9+.012)+vec3(.05,.17,.155)*F*inside; c+=(vec3(.05,.13,.12)*pow(max(dot(R,normalize(vec3(-.62,.55,.56))),0.),26.)+vec3(.13,.08,.035)*pow(max(dot(R,normalize(vec3(.35,.8,.48))),0.),40.))*inside; // window and hanging lamps in the wet skin
  // foam: streaks drawn out along the stream, a broken crown at the nose, white where it strikes the floor and the leaf
  float n1=mix(texture2D(uFoamTex,side*.42).r,texture2D(uFoamTex,front*.42).r,face), n2=mix(texture2D(uFoamTex,side*1.5+.37).g,texture2D(uFoamTex,front*1.5+.37).g,face), n3=mix(texture2D(uFoamTex,side*4.1+.11).g,texture2D(uFoamTex,front*4.1+.11).g,face), n=n1*.5+n2*.4+n3*.28;
  float want=main_?.20+.20*smoothstep(.0,.5,cap)*(1.-.5*smoothstep(.55,1.,cap))+.26*smoothstep(-.1,.4,vF.w)+.13*smoothstep(1.,4.5,vP.z):.16+.45*smoothstep(.1,.9,cap); want=clamp(want+.50*vF.y+.40*smoothstep(0.,.35,vF.z),0.,1.);
  float foam=smoothstep(1.06-want*.92,1.34-want*.82,n+.15); foam=min(foam,.97);
  vec3 lit=(vec3(.20,.335,.285)*(.16+.80*max(N.y,0.)+.20*max(N.z,0.)+.25*max(-N.x,0.))+glow*.26)*(.28+.50*n2+.62*n3)*mix(.16,1.,inside)*mix(.55,1.1,smoothstep(-.5,.4,vF.w)); c=mix(c,lit,foam);
  float fray=smoothstep(.0,.30,dot(normalize(vN)*sign(dot(normalize(vN),V)),V)+(n-.50)*1.1), al=main_?(1.-smoothstep(.30,.62,vF.y+(n-.6)*.5))*mix(1.,fray,smoothstep(.2,1.4,vP.z)):smoothstep(.1,.4,1.05-cap*1.1+(n-.6)*1.1); al*=(main_?uBody.y:uBody.x)*(1.-smoothstep(.85,1.15,uLine)); if(al<.01) discard; gl_FragColor=vec4(c,al); }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'burst'; mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 2.5; mesh.visible = false;
  return mesh;
}

/** Glass columns: a thick wall, a green liquid that is brighter below and bubbles that climb faster as the pressure grows. */
export function liquid(u: Uniforms, w: Wet, n: number) {
  const g = new THREE.BufferGeometry(), p: number[] = [], nn: number[] = [], h: number[] = [], i: number[] = [];
  for (const [x, y, z] of TUBES) { const o = p.length / 3; for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); for (const q of [0, 1]) { p.push(x + c * TUBE_R, y + q * TUBE_H, z + s * TUBE_R); nn.push(c, 0, s); h.push(q * TUBE_H, x); } if (k) { const d = o + k * 2; i.push(d - 2, d - 1, d, d, d - 1, d + 1); } } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(h, 2)); g.setIndex(i);
  const m = new THREE.ShaderMaterial({
    uniforms: { ...share(u, w), uTime: u.uTime, uGain: { value: 1 } },
    vertexShader: 'varying vec3 vP,vN; varying vec2 vH; void main(){ vH=uv; vN=normal; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */ `uniform float uTime,uBoil,uGain; uniform sampler2D uFoamTex; varying vec3 vP,vN; varying vec2 vH; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){
  vec3 V=normalize(cameraPosition-vP), N=normalize(vN), S=normalize(cross(vec3(0.,1.,0.),V)); float s=dot(N,S), f=sqrt(max(0.,1.-s*s)), as=abs(s), y=vH.x, rise=uTime*.5+uBoil;
  float level=${(TUBE_H * 0.93).toFixed(3)}+.012*sin(s*5.+rise*6.), in_=s/.80, core=sqrt(max(0.,1.-in_*in_)), wet=step(as,.80)*smoothstep(level+.012,level-.004,y);
  float stir=texture2D(uFoamTex,vec2(in_*.16+vH.y*.3,y*.22-rise*.10)).b, low=1.-y/${TUBE_H.toFixed(2)};
  vec3 liq=mix(vec3(.0010,.030,.017),vec3(.010,.34,.165),pow(core,1.6)*(.30+.55*low*low+.40*stir)); liq+=vec3(.03,.42,.20)*exp(-y*3.2)*core*.8; // the lamp in its foot
  for(int k=0;k<4;k++){ float q=float(k), S2=3.6+q*2.4; vec2 g=vec2(asin(clamp(in_,-1.,1.))*(.55-.08*q)*S2*.62+sin(y*5.+rise*2.+q)*.10,y*S2-rise*(2.1-.3*q)-q*3.3), id=floor(g); float e=h(id+q*19.+vH.y); if(e<.42) continue;
    vec2 o=fract(g)-.5-vec2((e-.7)*.7,(h(id+3.)-.5)*.5); float R=.07+.16*h(id+7.)*h(id+1.), l=length(o)/R; liq+=(vec3(.10,.95,.52)*smoothstep(1.,.80,l)*smoothstep(.40,.95,l)*.55+vec3(.55,1.1,.75)*smoothstep(.34,.08,length(o/R-vec2(-.3,.4)))*.8-vec3(.0,.05,.025)*smoothstep(1.,.6,l))*core*(1.-.17*q); }
  liq+=vec3(.25,.85,.52)*exp(-pow((y-level+.01)/.016,2.))*core*.8; // the surface
  vec3 c=mix(vec3(.004,.012,.010)+vec3(.010,.05,.035)*f,liq,wet)*uGain;
  // the glass itself: dark lip, two bright lines from the lamps, a pale one from the window
  c*=mix(1.,.30,smoothstep(.72,.84,as)*(1.-smoothstep(.90,.99,as))); float side=sign(vP.x)*s;
  c+=vec3(.95,.52,.20)*exp(-pow((side-.66)/.045,2.))*.55+vec3(.24,.42,.38)*exp(-pow((s+.52)/.05,2.))*.55+vec3(.10,.17,.15)*exp(-pow((s-.18)/.02,2.))*.4+vec3(.06,.16,.12)*smoothstep(.88,1.,as);
  gl_FragColor=vec4(c,1.); }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.name = 'liquid'; return mesh;
}
/** The bulbs of the sill, one instance each, so the water can put them out one by one. */
export function bulbs(n: number) {
  const g = new THREE.InstancedBufferGeometry(), l = new THREE.LatheGeometry([[0.03, 0], [0.058, 0.04], [0.062, 0.07], [0.04, 0.115], [0.0001, 0.13]].map(([x, y]) => new THREE.Vector2(x, y)), n), on = new THREE.InstancedBufferAttribute(new Float32Array(BULBS.n).fill(1), 1), at: number[] = [];
  for (let k = 0; k < BULBS.n; k++) at.push(BULBS.half * ((2 * k) / (BULBS.n - 1) - 1));
  g.index = l.index; g.setAttribute('position', l.attributes.position); g.setAttribute('normal', l.attributes.normal); g.setAttribute('aX', new THREE.InstancedBufferAttribute(new Float32Array(at), 1)); g.setAttribute('aOn', on); g.instanceCount = BULBS.n;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    vertexShader: `attribute float aX,aOn; varying vec3 vN,vV; varying float vO; void main(){ vec4 p=viewMatrix*vec4(position+vec3(aX,.145,${BULBS.z.toFixed(2)}),1.); vN=mat3(viewMatrix)*normal; vV=-p.xyz; vO=aOn; gl_Position=projectionMatrix*p; }`,
    fragmentShader: 'varying vec3 vN,vV; varying float vO; void main(){ float f=max(dot(normalize(vN),normalize(vV)),0.); gl_FragColor=vec4(vec3(4.6,1.9,.42)*(.45+.75*f*f)*vO*vO+vec3(.030,.030,.024)*(1.-vO)*(1.3-f),1.); }',
  }));
  mesh.name = 'bulbs'; mesh.frustumCulled = false;
  return { mesh, on };
}

/** Low haze that drifts over the floor, and the pale light of the sea falling on the quiet wall. */
export function mist(u: Uniforms, w: Wet) {
  const g = new THREE.PlaneGeometry(34, 9.5).translate(-7, 4.75, 1.35), m = new THREE.ShaderMaterial({
    uniforms: { ...share(u, w), uTime: u.uTime }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uTime,uPower; uniform sampler2D uFoamTex; ${LAMP_GLSL} varying vec3 vP; void main(){
      float n=texture2D(uFoamTex,vec2(vP.x*.045+uTime*.006,vP.y*.07-uTime*.002)).b*.6+texture2D(uFoamTex,vec2(vP.x*.11-uTime*.009,vP.y*.15)).b*.4, away=smoothstep(-4.4,-7.5,vP.x);
      float low=smoothstep(2.6,0.,vP.y)*smoothstep(0.,.25,vP.y), a=low*smoothstep(.25,.8,n)*(.10+.26*away);
      vec3 c=(vec3(.030,.100,.096)*(.35+away)+lampLight(vP)*.035)*a;
      float s=vP.x+vP.y*.42; float ray=exp(-pow((s+7.6)/1.5,2.))+.75*exp(-pow((s+12.2)/2.1,2.)); ray*=(.55+.45*sin(s*5.+uTime*.12))*.4+.6; c+=vec3(.010,.046,.045)*ray*smoothstep(.5,8.5,vP.y)*away*(.5+.8*n);
      gl_FragColor=vec4(c,a*.45); }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'mist'; mesh.layers.set(1); mesh.renderOrder = 1;
  return mesh;
}

/** Thin jets under pressure through the joint of the door. */
export function jets(u: Uniforms, w: Wet, count: number) {
  const g = new THREE.InstancedBufferGeometry(), base = new THREE.PlaneGeometry(1, 1, 1, 10), r = random(91), at: number[] = [], dir: number[] = [];
  g.index = base.index; g.setAttribute('position', base.attributes.position);
  for (let k = 0; k < count; k++) { // through the joint, all the way round; longer on the free side, where the gap is wider
    const a = Math.PI * 2 * ((k + 0.7 * r()) / count), x = Math.cos(a), y = Math.sin(a), far = 0.65 + 0.35 * x, s = (0.9 + 1.9 * r()) * far;
    at.push(x * 3.0, C.y + y * 3.0, 0.2, r()); dir.push(x * 1.5 * s + (r() - 0.5) * 0.5, y * 1.1 * s + 0.4 * r(), 0.9 + s * 1.3);
  }
  const streams = Math.round(count * 0.6);
  for (let k = 0; k < streams; k++) { const a = Math.PI * 2 * ((k + r()) / streams), R = 2.45, s = r(), x = Math.cos(a), y = Math.sin(a); at.push(x * R, C.y + y * R, 0.05, 1 + s); dir.push(x * (0.6 + 1.2 * r()), y * 0.8 + 0.3 * r(), 4.5 + 4.5 * r()); } // tatters that fly off the edge of the mass
  count += streams;
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('aDir', new THREE.InstancedBufferAttribute(new Float32Array(dir), 3)); g.instanceCount = count;
  const m = new THREE.ShaderMaterial({
    uniforms: share(u, w), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aAt; attribute vec3 aDir; uniform float uLeak,uTime,uPower,uLeaf; varying vec2 vQ; varying float vS,vBig; varying vec3 vP;
      vec3 way(float s){ vec3 p=aAt.xyz+aDir*s*.75; p.y-=4.9*s*s*.55; return p; }
      void main(){ float s=position.y+.5, big=step(1.,aAt.w), on=mix(smoothstep(aAt.w*.7,aAt.w*.7+.3,uLeak),smoothstep(.45+.2*(aAt.w-1.),.95,uPower),big); s*=on; vBig=big; vec3 p=way(s), d=normalize(way(s+.03)-p), side=normalize(cross(d,cameraPosition-p)); float wob=.9+.1*sin(uTime*31.+aAt.w*40.);
        p+=side*position.x*mix(.016+.17*s*s,.06+.26*s,big)*wob; p.y=max(p.y,.02); vQ=vec2(position.x+.5,s); vS=aAt.w; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float uTime,uLeak,uLine; uniform sampler2D uFoamTex; ${LAMP_GLSL} varying vec2 vQ; varying float vS,vBig; varying vec3 vP; void main(){
      float n=texture2D(uFoamTex,vec2(vQ.x*.22+vS*3.,vQ.y*.55-uTime*2.3)).g, c=1.-abs(vQ.x-.5)*2., a=smoothstep(.0,.5,c)*mix(1.,smoothstep(.35,.75,n+.3*c),smoothstep(.05,.45,vQ.y))*smoothstep(1.,.45,vQ.y)*(1.-.45*vQ.y)*min(1.,uLeak*3.);
      if(vBig>.5){ float e=texture2D(uFoamTex,vec2(vQ.x*.5+vS*5.,vQ.y*.40-uTime*1.5)).r*.55+n*.5; a=smoothstep(.34+.34*vQ.y,.62+.3*vQ.y,e*smoothstep(0.,.55,c)+.12)*smoothstep(1.,.5,vQ.y)*smoothstep(0.,.08,vQ.y)*.85*(1.-smoothstep(.2,.6,uLine)); }
      vec3 l=vec3(.22,.38,.32)+lampLight(vP)*.13; gl_FragColor=vec4(l*a,a*.6); }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'jets'; mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 3; mesh.visible = false;
  return mesh;
}

/** Dust in the air, drips, puffs of dust where each bolt strikes and the spray of the flood. */
export function specks(u: Uniforms, w: Wet, k: number, bolts: readonly (readonly [number, number, number])[]) {
  const at: number[] = [], s: number[] = [], r = random(17), put = (kind: number, n: number, f: () => [number, number, number]) => { for (let i = 0; i < n; i++) { at.push(...f()); s.push(kind, r(), r(), r()); } };
  put(0, Math.round(110 * k), () => [-7 + 14 * r(), 0.3 + 7 * r(), 0.8 + 7 * r()]);
  put(1, Math.max(6, Math.round(14 * k)), () => { const a = r() * Math.PI * 2; return r() < 0.6 ? [Math.sin(a) * 3.1, C.y - Math.abs(Math.cos(a)) * 3.05, 0.42] : [(r() < 0.5 ? -1 : 1) * (5.85 + 0.2 * r()), 7.3, 0.45]; });
  put(2, Math.round(1100 * k), () => [0, 0, 0.3]);
  put(3, Math.round(64 * k), () => { const q = Math.floor(r() * 4); return ([[5.85, 2.1, 0.75], [-4, 5.15, 0.6], [4, 5.15, 0.6], [-5.85, 5.2, 0.7]] as [number, number, number][])[q]; });
  put(8, Math.round(90 * k), () => [-4.5 + 9 * r(), 7.1 + 1.2 * r(), 0.5 + 2.6 * r()]);
  bolts.forEach((b, i) => put(4 + i, Math.round(26 * k), () => [b[0] + (r() - 0.5) * 0.3, b[1] + (r() - 0.5) * 0.3, b[2] + 0.1]));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: { ...share(u, w), uLive: u.uTime }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aS; uniform float uLive,uTime,uPower,uPx,uFront,uShock,uSteam,uStruck[4]; uniform vec2 uNose; varying vec4 vC; varying float vSoft; ${LAMP_GLSL}
      void main(){ vec3 p=position; float size=.012, a=0.; vec3 tint=vec3(0.); vSoft=1.;
        if(aS.x<.5){ float t=uLive*(.03+.05*aS.y); p+=vec3(sin(t*3.+aS.z*40.)*.5,sin(t*2.1+aS.w*40.)*.35,cos(t*2.3+aS.y*40.)*.4); size=.009+.014*aS.z; a=.34*(1.-uPower); tint=lampLight(p)*.14+vec3(.012,.018,.014); }
        else if(aS.x<1.5){ float per=2.4+3.5*aS.y, t=mod(uLive+aS.z*per,per), hang=.9; t-=hang; if(t<0.){ size=.022*(1.+t/hang); a=.8; } else { p.y-=4.9*t*t; size=.026; a=p.y>0.?.8:0.; } tint=vec3(.10,.17,.14)+lampLight(p)*.16; }
        else if(aS.x<2.5){ float life=.55+.5*aS.y, t=mod(uTime*(.8+.4*aS.w)+aS.z*life,life); vec3 v; float q=fract(aS.y*7.3), g=aS.z*6.2832; if(q<.45){ float k=(aS.z-.5)*2.6, f=max(uFront-.9,.3); p=vec3(sin(k)*f*1.2,.30,cos(k)*f); v=vec3(sin(k)*2.2,1.4+3.2*aS.w*q*1.8,cos(k)*3.2); } else { float h=q*2.-1., far=clamp(uNose.y,0.,10.)*h*h; p=vec3(sin(g)*2.6,${C.y.toFixed(2)}+cos(g)*2.6-4.9*pow(far/9.2,2.),.3+far); v=vec3(sin(g)*(1.+2.*aS.w),cos(g)*1.6+1.4,3.+4.*aS.w)*smoothstep(-.5,1.,uNose.y); if(uNose.y<-.5) p.y=-1.; } p+=v*t; p.y-=4.9*t*t; if(p.y<.05) a=0.; else a=uPower*(1.-t/life); size=.016+.05*aS.y*aS.y; vSoft=0.; tint=vec3(.24,.38,.32)+lampLight(p)*.20; if(aS.w>.74){ size=.45+1.7*t; a*=.15; vSoft=1.; p.y+=.2; } }
        else if(aS.x<3.5){ float life=.9+.7*aS.y, t=mod(uTime*(.9+.3*aS.w)+aS.z*life,life), q=t/life; p+=vec3((aS.y-.5)*.9*q+sin(aS.z*30.)*.05,.25*q+.75*q*q,.15+.8*q*(.4+aS.w)); size=.08+.75*q; a=uSteam*.42*(1.-q)*smoothstep(0.,.1,q); tint=vec3(.085,.105,.090)+lampLight(p)*.06; }
        else if(aS.x>7.5){ float t=uShock-.05*aS.y, life=1.1+.8*aS.z; if(t>0.&&t<life){ float d=min(t,.35); p.y-=4.9*d*d+(t-d)*(1.1+1.1*aS.w); p.x+=sin(t*3.+aS.y*20.)*.06; size=aS.w>.7?.16+.35*t:.013+.014*aS.y; vSoft=aS.w>.7?1.:0.; a=(aS.w>.7?.10:.55)*(1.-t/life)*(1.-uPower); tint=vec3(.075,.068,.050)+lampLight(p)*.12; } }
        else { int i=int(aS.x-3.5); float t=uStruck[i], life=.55+.9*aS.y; if(t<life){ float q=1.-exp(-t*5.); vec3 v=vec3((aS.y-.5)*1.5,(aS.z-.4)*1.3,.5+1.2*aS.w); if(aS.w>.45){ p+=v*q*.8; p.y-=.25*t; size=.05+.30*q; a=.17*(1.-t/life); tint=vec3(.055,.050,.036)+lampLight(p)*.05; } else if(aS.w>.22){ p+=v*t*1.6; p.y-=4.9*t*t; size=.016; a=.7*(1.-t/life); vSoft=0.; tint=vec3(.12,.12,.09)+lampLight(p)*.2; } else if(t<.3){ p+=v*t*3.4; p.y-=4.9*t*t; size=.018; a=1.-t/.3; vSoft=0.; tint=vec3(2.6,1.15,.28)*a; } } }
        vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; float px=size*uPx/max(.2,-q.z); gl_PointSize=clamp(px,1.3,90.); a*=min(1.,px/1.3+.25)*smoothstep(.4,1.4,-q.z); if(a<.004) gl_Position=vec4(2.,2.,2.,1.); vC=vec4(tint*a,a); }`,
    fragmentShader: 'varying vec4 vC; varying float vSoft; void main(){ float d=length(gl_PointCoord-.5)*2., k=mix(smoothstep(1.,.5,d),exp(-d*d*3.)*smoothstep(1.,.7,d),vSoft); gl_FragColor=vec4(vC.rgb*k,vC.a*k*.75); }',
  });
  const mesh = new THREE.Points(g, m);
  mesh.name = 'specks'; mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 4;
  return mesh;
}

/** The camera goes under: a wavy line climbs the picture and below it everything is bent, green and soft. */
export function lens(u: Uniforms, w: Wet) {
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = new THREE.ShaderMaterial({
    uniforms: share(u, w), transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: /* glsl */ `uniform float uTime,uLine; ${OPEN} varying vec2 vUv; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){
  float asp=uRes.x/uRes.y, t=uTime; vec2 q=vec2(vUv.x*asp,vUv.y);
  float line=uLine-.10+.05*sin(q.x*3.1+t*5.)+.028*sin(q.x*7.3-t*8.)+.05*(texture2D(uWaterTex,vec2(q.x*.35+t*.3,t*.2)).r-.5); if(vUv.y>line) discard;
  float d=line-vUv.y, in1=smoothstep(0.,.10,d);
  vec2 o=(texture2D(uWaterTex,q*.33+vec2(t*.05,-t*.16)).rg-.5)*.10+(texture2D(uWaterTex,q*.95+vec2(-t*.10,-t*.3)).rg-.5)*.035; o*=.4+.6*in1; vec2 uv=clamp(vUv+o+vec2(0.,.05*exp(-d*22.)),.003,.997);
  float sp=.005+.012*in1; vec3 c=min(texture2D(uGrab,uv).rgb,vec3(3.))*.28; for(int i=0;i<6;i++){ float a=float(i)*1.047; c+=min(texture2D(uGrab,clamp(uv+vec2(cos(a)/asp,sin(a))*sp,.003,.997)).rgb,vec3(3.))*.12; }
  c=c*vec3(.34,.58,.46)*mix(.95,.55,smoothstep(0.,.9,d))+vec3(.0012,.011,.0095)*(.35+1.1*vUv.y);
  float a=(q.x-1.1*asp)/(2.1-q.y)*3.1; float ray=pow(.5+.5*sin(a*5.+t*.7),3.)+.7*pow(.5+.5*sin(a*11.3-t*1.1),4.)+.5*pow(.5+.5*sin(a*23.+t*1.7),5.); c+=(vec3(.008,.052,.042)+vec3(.030,.018,.004)*smoothstep(.45,.75,vUv.x))*ray*vUv.y*vUv.y*smoothstep(.1,.6,d); // light from above, in slanting shafts
  // bubbles dragged in by the wave, then climbing
  for(int k=0;k<4;k++){ float f=float(k), S=4.5+f*4.2; vec2 g=q*S+vec2(sin(t*1.9+f)*.25,-t*(3.2+f*1.1)+f*3.7), id=floor(g); float e=h(id+f*31.); if(e<.52) continue;
    vec2 v=fract(g)-.5-vec2(sin(t*5.+e*50.)*.10+(e-.76)*.9,(h(id+9.)-.5)*.4); float R=.05+.17*h(id+5.)*h(id+2.), l=length(v)/R; c+=(vec3(.10,.34,.26)*smoothstep(1.,.86,l)*smoothstep(.45,.95,l)+vec3(.34,.50,.34)*smoothstep(.34,.1,length(v/R-vec2(-.34,.42)))+vec3(.006,.03,.022)*smoothstep(1.,.8,l))*(1.05-.2*f); }
  float foam=texture2D(uFoamTex,q*1.9+vec2(t*.15,-t*.9)).g*.6+texture2D(uFoamTex,q*.7+vec2(-t*.1,-t*.5)).r*.5; c+=vec3(.05,.115,.098)*smoothstep(.45,.95,foam)*exp(-d*13.);
  c+=vec3(.13,.24,.20)*(.35+.9*foam)*exp(-pow((d-.004)/.0045,2.)); c=mix(c,vec3(.002,.018,.014),exp(-pow((d-.024)/.012,2.))*.5); // bright lip of the surface and its dark fold
  gl_FragColor=vec4(c,1.); }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'lens'; mesh.frustumCulled = false; mesh.layers.set(2); mesh.visible = false;
  return mesh;
}

/** What the bronze sees around it: amber lamps at both sides, emerald glass, a dim teal ceiling and a warm room behind. */
export function roomLight(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene(), ball = new THREE.SphereGeometry(10, 32, 20), m = new THREE.ShaderMaterial({
    side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; float blob(vec3 v, vec3 c, vec2 s){ c=normalize(c); vec3 r=normalize(cross(vec3(0,1,0),c)), u=cross(c,r); vec2 q=vec2(dot(v,r),dot(v,u))/s; return dot(v,c)>0.?exp(-dot(q,q)):0.; }
      void main(){ vec3 v=normalize(d), c=mix(vec3(.016,.023,.023),vec3(.045,.086,.084),smoothstep(-.2,.9,v.y)); c=mix(c,vec3(.010,.011,.009),smoothstep(.02,-.3,v.y));
        c+=vec3(2.2,1.2,.5)*(blob(v,vec3(-1.,.34,.16),vec2(.10,.30))+blob(v,vec3(1.,.34,.16),vec2(.10,.30)));
        c+=vec3(.10,1.25,.62)*(blob(v,vec3(-1.,.1,.42),vec2(.05,.55))+blob(v,vec3(1.,.1,.42),vec2(.05,.55)));
        c+=vec3(1.5,.66,.2)*blob(v,vec3(0.,-.55,.6),vec2(.95,.07));
        c+=vec3(.44,.45,.38)*blob(v,vec3(-.55,.62,1.),vec2(.34,.26))+vec3(.15,.34,.30)*blob(v,vec3(.5,.9,.8),vec2(.5,.2))+vec3(.22,.13,.06)*blob(v,vec3(.45,.1,1.),vec2(.16,.5));
        c+=vec3(.10,.38,.37)*blob(v,vec3(-1.,.35,.9),vec2(.16,.4))+vec3(.06,.26,.24)*blob(v,vec3(.1,1.,.2),vec2(.6,.5)); gl_FragColor=vec4(c,1.); }`,
  });
  scene.add(new THREE.Mesh(ball, m));
  const pmrem = new THREE.PMREMGenerator(renderer), target = pmrem.fromScene(scene, 0.012, 0.1, 50);
  pmrem.dispose(); ball.dispose(); m.dispose();
  return target;
}
export const TUBE_LIGHT = TUBES.map(([x, y, z]) => new THREE.Vector3(x, y + 1.9, z + 0.7));
export const LOW_LIGHT = [new THREE.Vector3(-2, 0.42, BULBS.z + 0.35), new THREE.Vector3(2, 0.42, BULBS.z + 0.35)];
