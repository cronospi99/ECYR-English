/* Everything wet in the vault: sea behind the eyes, mirror floor, jets through the joint, drops and
   dust, the mass that comes in and the picture seen from under water. All of it follows one clock,
   so any moment of the film can be drawn on its own. */
import * as THREE from 'three';
import { LAMP_GLSL, surface, type Uniforms } from '../scene/materials';
import { seaMaterial } from '../scene/sea';
import { random } from '../scene/builder';
import { BULBS, C, EYES, EYE_R, HINGE, TUBES, WINDOW, archLine } from './model';

export interface Wet {
  front: THREE.IUniform<number>; level: THREE.IUniform<number>; head: THREE.IUniform<number>; reach: THREE.IUniform<number>; power: THREE.IUniform<number>; leaf: THREE.IUniform<number>; leak: THREE.IUniform<number>;
  line: THREE.IUniform<number>; struck: THREE.IUniform<number[]>; film: THREE.IUniform<number>;
  grab: THREE.IUniform<THREE.Texture | null>; mirror: THREE.IUniform<THREE.Texture | null>; res: THREE.IUniform<THREE.Vector2>; near: THREE.IUniform<THREE.Vector2>; px: THREE.IUniform<number>;
}
export const createWet = (): Wet => ({
  front: { value: -1 }, level: { value: 0 }, head: { value: 0 }, reach: { value: 0.3 }, power: { value: 0 }, leaf: { value: 0 }, leak: { value: 0 }, line: { value: 0 }, struck: { value: [99, 99, 99, 99] }, film: { value: 0 },
  grab: { value: null }, mirror: { value: null }, res: { value: new THREE.Vector2(1, 1) }, near: { value: new THREE.Vector2(1, 60) }, px: { value: 100 },
});

/** Glass of the eyes: dim sea with slow shafts, bubbles that rise and beads of condensation near the rim. */
export function eyes(u: Uniforms) {
  const g = new THREE.BufferGeometry(), p: number[] = [], q: number[] = [], i: number[] = [], n = 36;
  for (const [x, y] of EYES) { const o = p.length / 3; p.push(x, y, 0.27); q.push(0, 0); for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2; p.push(x + Math.cos(a) * EYE_R * 1.02, y + Math.sin(a) * EYE_R * 1.02, 0.2); q.push(Math.cos(a), Math.sin(a)); if (k) i.push(o, o + k, o + k + 1); } }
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
  float v=clamp((q.y-3.4)*.42+d.y*.55,0.,1.); vec3 c=mix(vec3(.004,.030,.032),vec3(.045,.225,.205),v*v);
  vec2 s=q+d*3.; float a=s.x*1.5-s.y*.75; c+=vec3(.05,.19,.16)*(pow(.5+.5*sin(a*2.1+sin(uTime*.21)),4.)+.6*pow(.5+.5*sin(a*4.7+1.4-uTime*.17),5.))*v;
  c*=.72+.5*texture2D(uFoamTex,s*.11+vec2(0.,uTime*.006)).b;
  // rocks and tall weeds far below
  float weed=smoothstep(.0,.25,sin(s.x*5.+sin(s.y*1.3+uTime*.5)*.5)+.35-(s.y-2.2)*.75); c=mix(c,vec3(.003,.022,.021),weed*.75*smoothstep(4.6,2.6,s.y));
  for(int k=0;k<3;k++){ float f=float(k); vec2 g=(q+d*(.5+f*.9))*(3.4+f*2.)-vec2(sin(uTime*.9+f*2.)*.12,uTime*(.85-.16*f)), id=floor(g); float e=h(id+f*17.); if(e<.66) continue;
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
uniform float uTime,uFront,uLevel,uHead,uReach,uPower,uLeaf;
// height of the water over the floor; f = how much of it there is here; j = how much of it falls from the door
float flood(vec2 p, out float f, out float j){
  float z=max(p.y,0.), t=uTime, ax=abs(p.x), side=p.x<0.?0.:2.1, wide=2.55+.34*z+min(z,1.2)*(.30*sin(z*2.9-t*9.+side)+.22*sin(z*6.7-t*15.+side*2.)+.12*sin(z*12.-t*23.));
  float q0=min(ax/wide,1.), lat=sqrt(max(0.,1.-q0*q0)), gap=${HINGE.x.toFixed(2)}+(z-.1)*cos(uLeaf)/max(.05,sin(uLeaf)); lat*=smoothstep(gap-.5,gap+.7,p.x); // only past the free edge of the leaf
  float s0=clamp(z/uReach,0.,1.), k=1.-s0, pr=1.-s0*s0*(1.35-.35*s0);
  j=pr*lat; float rough=sin(p.x*2.3+t*3.1)*.5+sin(p.x*4.1-p.y*3.3+t*9.)*.3+sin(p.y*5.2-t*13.+p.x*1.7)*.35;
  float jet=j*(uHead+rough*(.10+.55*s0))+(p.y<0.?.72:0.);
  float a=p.x*.8, r=length(vec2(a,z))+.55*sin(p.x*.85+1.)+.34*sin(p.x*2.1+t*1.2+z*.6)+.20*sin(p.x*4.7-t*2.+z*1.4); f=p.y<0.?1.:smoothstep(uFront,uFront-1.1,r);
  float roll=exp(-pow((r-uFront+1.1)/.8,2.))*(.55+.25*sin(p.x*1.7+t*2.))*uPower, w=(.10+.05*uLevel)*(sin(r*2.7-t*7.)+.6*sin(r*4.9-t*10.+p.x*1.3)+.5*sin(p.x*2.2+t*2.4+p.y));
  float back=exp(-z*.9)*smoothstep(7.,2.,ax)*.5*uPower; // it piles up against the wall
  return max(0.,(uLevel+roll+back+w*uPower)*f)+jet;
}`;
const OPEN = `uniform sampler2D uGrab,uMirror,uWaterTex,uFoamTex; uniform vec2 uRes,uNear; float eyeZ(float d){ return uNear.x*uNear.y/(uNear.y-d*(uNear.y-uNear.x)); }`;
const share = (u: Uniforms, w: Wet) => ({ uTime: w.film, uFront: w.front, uLevel: w.level, uHead: w.head, uReach: w.reach, uPower: w.power, uLeaf: w.leaf, uLeak: w.leak, uLine: w.line, uStruck: w.struck, uGrab: w.grab, uMirror: w.mirror, uRes: w.res, uNear: w.near, uPx: w.px, uWaterTex: u.uWaterTex, uFoamTex: u.uFoamTex, uLampA: u.uLampA, uLampB: u.uLampB, uLampC: u.uLampC });

/** The mass of water: one grid whose shape is a function of the moment. */
export function flood(u: Uniforms, w: Wet, nx: number, nz: number, mirror: boolean) {
  const p: number[] = [], i: number[] = [];
  for (let b = 0; b <= nz; b++) for (let a = 0; a <= nx; a++) { const s = (a / nx) * 2 - 1, v = b / nz; p.push(Math.sign(s) * Math.abs(s) ** 1.35 * 15, 0, -6.4 + 19.6 * v); }
  for (let b = 0; b < nz; b++) for (let a = 0; a < nx; a++) { const o = b * (nx + 1) + a, d = o + nx + 1; i.push(o, d, o + 1, o + 1, d, d + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(i);
  const m = new THREE.ShaderMaterial({
    uniforms: share(u, w), side: THREE.DoubleSide, transparent: true, depthWrite: true, defines: mirror ? { MIRROR: '' } : {},
    vertexShader: `${HEIGHT} varying vec3 vP,vN; varying vec3 vF; void main(){ vec2 p=position.xz; if(p.y<-.05) p.x=clamp(p.x*.36,-2.6,2.6); else p.y=max(p.y,.17);
      float f,j,a,b; float y=flood(p,f,j), e=.09, yx=flood(p+vec2(e,0.),a,b), yz=flood(p+vec2(0.,e),a,b); vF=vec3(f,j,y); vN=normalize(vec3(y-yx,e,y-yz)); vP=vec3(p.x,y+.015,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: /* glsl */ `uniform float uTime,uPower,uLevel,uLine; ${OPEN} ${LAMP_GLSL} varying vec3 vP,vN,vF;
void main(){
  if(vF.x<.03&&vF.y<.02) discard; if(vP.z<.165&&length(vP.xy-vec2(0.,3.44))>2.98) discard;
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
  float edge=smoothstep(.92,.2,vF.x)*(1.-step(.3,vF.y)), rip=smoothstep(.55,.12,vF.y)*smoothstep(.0,.05,vF.y), crest=smoothstep(.10,.42,length(s))*smoothstep(.55,.95,N.y); float want=clamp(edge*1.05+rip*.62+.17*drop+.30*crest*uPower,0.,1.);
  float foam=smoothstep(1.06-want*.92,1.36-want*.84,n+.18); foam=clamp(foam,0.,.96);
  vec3 lit=vec3(.205,.345,.285)*(.42+.75*max(N.y,0.))+lampLight(vP)*.15; lit*=(.12+.72*n2+.72*n3)*mix(.25,1.,smoothstep(-2.,.8,vP.z)); c=mix(c,lit,foam);
  float al=max(smoothstep(.12,.42,vF.x+.9*(n-.55)),smoothstep(.06,.30,vF.y+.34*(n-.55))); gl_FragColor=vec4(c,al*(1.-.9*smoothstep(.45,.95,uLine))); }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.name = 'flood'; mesh.frustumCulled = false; mesh.layers.set(1); mesh.renderOrder = 2; mesh.visible = false;
  return mesh;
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
  for (let k = 0; k < count; k++) { // mostly from the free side, away from the hinge
    const a = Math.PI * (0.38 - 0.95 * ((k + 0.5 * r()) / count)) , R = 3.0, x = Math.cos(a), y = Math.sin(a), s = 1.5 + 2.4 * r();
    at.push(x * R, C.y + y * R, 0.3, r()); dir.push(x * 0.12 * s + (r() - 0.5) * 1.1, y * 0.2 * s + 0.5 * r(), 1.2 + s * (0.5 + r()));
  }
  const streams = Math.round(count * 0.7);
  for (let k = 0; k < streams; k++) { const a = Math.PI * (0.42 - 0.72 * ((k + r()) / streams)), R = 2.2 + 0.35 * r(), s = r(); at.push(Math.cos(a) * R, C.y + Math.sin(a) * R, 0.1, 1 + s); dir.push(0.5 + 1.5 * r(), 0.4 + 1.7 * r() * Math.max(0.2, Math.sin(a) + 0.6), 3 + 3.2 * r()); }
  count += streams;
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); g.setAttribute('aDir', new THREE.InstancedBufferAttribute(new Float32Array(dir), 3)); g.instanceCount = count;
  const m = new THREE.ShaderMaterial({
    uniforms: share(u, w), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aAt; attribute vec3 aDir; uniform float uLeak,uTime,uPower,uLeaf; varying vec2 vQ; varying float vS,vBig; varying vec3 vP;
      vec3 way(float s){ vec3 p=aAt.xyz+aDir*s*.75; p.y-=4.9*s*s*.55; return p; }
      void main(){ float s=position.y+.5, big=step(1.,aAt.w), on=mix(smoothstep(aAt.w*.7,aAt.w*.7+.3,uLeak),smoothstep(.1+.25*(aAt.w-1.),.75,uPower)*smoothstep(.12,.3,uLeaf),big); s*=on; vBig=big; vec3 p=way(s), d=normalize(way(s+.03)-p), side=normalize(cross(d,cameraPosition-p)); float wob=.9+.1*sin(uTime*31.+aAt.w*40.);
        p+=side*position.x*mix(.022+.20*s*s,.16+.62*s,big)*wob; p.y=max(p.y,.02); vQ=vec2(position.x+.5,s); vS=aAt.w; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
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
  put(2, Math.round(1100 * k), () => [(r() - 0.5) * 4.6, 0.7 + 3.6 * r(), 0.3]);
  bolts.forEach((b, i) => put(4 + i, Math.round(26 * k), () => [b[0] + (r() - 0.5) * 0.3, b[1] + (r() - 0.5) * 0.3, b[2] + 0.1]));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(s, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: { ...share(u, w), uLive: u.uTime }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aS; uniform float uLive,uTime,uPower,uPx,uFront,uReach,uStruck[4]; varying vec4 vC; varying float vSoft; ${LAMP_GLSL}
      void main(){ vec3 p=position; float size=.012, a=0.; vec3 tint=vec3(0.); vSoft=1.;
        if(aS.x<.5){ float t=uLive*(.03+.05*aS.y); p+=vec3(sin(t*3.+aS.z*40.)*.5,sin(t*2.1+aS.w*40.)*.35,cos(t*2.3+aS.y*40.)*.4); size=.009+.014*aS.z; a=.34*(1.-uPower); tint=lampLight(p)*.14+vec3(.012,.018,.014); }
        else if(aS.x<1.5){ float per=2.4+3.5*aS.y, t=mod(uLive+aS.z*per,per), hang=.9; t-=hang; if(t<0.){ size=.022*(1.+t/hang); a=.8; } else { p.y-=4.9*t*t; size=.026; a=p.y>0.?.8:0.; } tint=vec3(.10,.17,.14)+lampLight(p)*.16; }
        else if(aS.x<2.5){ float life=.55+.5*aS.y, t=mod(uTime*(.8+.4*aS.w)+aS.z*life,life); vec3 v; float q=fract(aS.y*7.3); if(q<.55){ float g=(aS.z-.5)*2.5, f=max(uFront-.9,.3); p=vec3(sin(g)*f*1.2,.35+.4*uPower,cos(g)*f); v=vec3(sin(g)*2.2,1.6+3.6*aS.w*q*1.8,cos(g)*3.2); } else { float h=q*2.2-1.2; p=vec3(${(HINGE.x + 1).toFixed(2)}+4.6*aS.z,1.2+3.9*aS.w*(1.-.5*aS.z),.55+1.4*aS.z*min(1.,uReach*.3)); p.x=mix(p.x,2.2,.4); v=vec3(.9+h,1.2+2.2*h,2.5+3.*aS.z)*min(1.,uReach*.25); } p+=v*t; p.y-=4.9*t*t; if(p.y<.05) a=0.; else a=uPower*(1.-t/life); size=.016+.05*aS.y*aS.y; vSoft=0.; tint=vec3(.24,.38,.32)+lampLight(p)*.20; if(aS.w>.80){ size=.30+1.0*t; a*=.16; vSoft=1.; p.y+=.2; } }
        else { int i=int(aS.x-3.5); float t=uStruck[i], life=.55+.9*aS.y; if(t<life){ float q=1.-exp(-t*5.); vec3 v=vec3((aS.y-.5)*1.5,(aS.z-.4)*1.3,.5+1.2*aS.w); if(aS.w>.45){ p+=v*q*.8; p.y-=.25*t; size=.05+.30*q; a=.17*(1.-t/life); tint=vec3(.055,.050,.036)+lampLight(p)*.05; } else { p+=v*t*1.6; p.y-=4.9*t*t; size=.02; a=.8*(1.-t/life); vSoft=0.; tint=vec3(.12,.15,.11)+lampLight(p)*.2; } } }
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
  c=c*vec3(.44,.66,.50)*.92+vec3(.0012,.011,.0095)*(.35+1.1*vUv.y);
  float a=q.x*1.2-q.y*.5; c+=vec3(.005,.030,.025)*(pow(.5+.5*sin(a*5.+t*.9),3.)+.7*pow(.5+.5*sin(a*11.-t*1.3),4.))*vUv.y;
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
