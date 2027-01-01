/* The surfaces of the river with the floor of this room, its lamps, the light inside the booths, and two glasses of our own:
   the etched one of the booths and the one of the tubes. */
import * as THREE from 'three';
import { LAMP_GLSL, createUniforms, lightPerson, type Uniforms } from '../../../scene/materials';
import { createMats } from '../../../scene/props';
import { BOOTH, BOOTH_LAMP, LAMPS } from './layout';

/** A rising sun of green and pale marble that opens from under the desk towards the booths, with a border of brass. */
const FLOOR = /* glsl */ `
      vec2 p=vec2(vWP.x,1.9-vWP.z); float px=max(fwidth(vWP.x),fwidth(vWP.z))*.6, r=length(p), at=atan(p.x,p.y), k=at/3.14159*18.+.5, ray=abs(fract(k)-.5)*2., odd=mod(floor(k),2.);
      float ring=step(1.9,r)*step(r,2.35), ring2=step(8.2,r)*step(r,8.75), rays=step(2.35,r)*step(r,8.2)*odd;
      float d=min(min(abs(r-1.9),abs(r-2.35)),min(abs(r-8.2),abs(r-8.75))); float side=(1.-ray)*.5*r*3.14159/18.; d=min(d,mix(9.,side,step(2.35,r)*step(r,8.2))); d=min(d,abs(abs(vWP.x)-12.9)+step(vWP.z,-3.)*9.);
      float scale=abs(fract(at*9.549)-.5)*.72; d=min(d,abs(r-8.34-scale)); // a wave of brass inside the border
      float green=clamp(ring+ring2+rays,0.,1.); inlay=(1.-smoothstep(.013,.019+px,d))*clamp(.028/px,.16,1.);
      vec2 g=vWP.xz/vec2(1.2); vec2 gl=abs(fract(g)-.5), gw=fwidth(g)+.004, l=smoothstep(.5-gw-.006,vec2(.5)-gw*.2,gl); joint=max(l.x,l.y)/(1.+16.*max(gw.x,gw.y));
      float tone=.84+.3*fract(sin(dot(floor(g),vec2(12.99,78.2)))*43758.5); vec3 v=texture2D(uMarbleTex,vWP.xz*.21+floor(g)*.37).rgb;
      float vein=smoothstep(.10,.95,v.r); vec3 pale=vec3(.165,.138,.092)*(.5+.75*v.g)+vec3(.30,.27,.205)*vein, dark=vec3(.018,.046,.034)*(.5+.9*v.g)+vec3(.30,.31,.24)*vein*.8;
      diffuseColor.rgb*=mix(max(pale,.03),dark,green)*tone; mar=1.; base=.28; slope*=.08; damp0=.12;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.385,.215),inlay); metal=inlay*.72; gold=inlay;
    `;
/** The lamp of each booth lights only what is inside it: a key from over the glass, and a wash on the back. Cool and low while
 *  the booth listens; warm when it speaks. It is the same for everybody, and it costs no light of the renderer. */
const BOOTH_GLSL = /* glsl */ `
uniform float uBooth[4];
bool inBooth(vec3 p){ return p.z<${(BOOTH.front - 0.02).toFixed(2)}&&p.z>-4.8&&abs(p.x)<4.72&&p.y>.3&&p.y<3.72; }
// the lamps of the room come in through the glass only in part, and less when the booth is quiet
vec3 boothLight(vec3 p, vec3 n, out float rest){
  float k=clamp(floor((p.x+4.72)/2.36),0.,3.), g=uBooth[int(k)], x=-3.54+2.36*k;
  vec3 a=vec3(x,${BOOTH_LAMP.y.toFixed(2)},${BOOTH_LAMP.z.toFixed(2)})-p, c=vec3(x,3.5,-3.95)-p; float da=dot(a,a), dc=dot(c,c); rest=mix(.60,.88,smoothstep(.35,1.,g));
  float key=(.22+.78*max(dot(n,a)/sqrt(da),0.))/(da+.70), wash=(.15+.85*max(dot(n,c)/sqrt(dc),0.))/(dc+.5);
  return (mix(vec3(.66,.70,.50),vec3(1.,.70,.40),smoothstep(.35,1.1,g))*key*1.5+vec3(.95,.62,.33)*wash*.46)*g;
}`;
const inBooth = (m: THREE.Material, u: Booths, albedo: string, tag: string) => {
  const before = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    before(s, r); s.uniforms.uBooth = u; const own = s.vertexShader.includes('varying vec3 vWP'); // the surfaces of the river already know where they are
    if (!own) s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${own ? '' : 'varying vec3 vWP;'}\n${BOOTH_GLSL}\nvoid main() {`)
      .replace('roughnessFactor=clamp(rough,.05,1.);', `roughnessFactor=clamp(${tag === 'rope' ? 'vSurf.x>.01?vSurf.x:' : ''}rough,.05,1.);`)
      .replace('#include <opaque_fragment>', `if(inBooth(vWP)){ float rest; vec3 own=boothLight(vWP,inverseTransformDirection(normal,viewMatrix),rest); outgoingLight=outgoingLight*rest+${albedo}*own; }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `${key}|booth-${tag}`; m.needsUpdate = true;
};
export interface Booths { value: number[] }
export function createRoomUniforms(): Uniforms {
  const u = createUniforms();
  if (LAMPS.length !== u.uLampB.value.length) throw new Error('the records room needs as many lamps as the river');
  u.uLampA.value = LAMPS.map((l) => new THREE.Vector4(l.x, l.y0, l.z, l.r)); u.uLampB.value = LAMPS.map((l) => l.y1); u.uLampC.value = LAMPS.map((l) => new THREE.Vector3(...l.c));
  u.uMoon.value = new THREE.Vector3(0.22, 0.78, 0.58).normalize(); u.uLevel.value = -9; // it is dry here
  return u;
}
export function createRoomMats(u: Uniforms, glow: THREE.ShaderMaterial, booths: Booths) {
  const mats = createMats(u, glow), before = mats.stone.onBeforeCompile.bind(mats.stone);
  mats.stone.onBeforeCompile = (s, r) => {
    before(s, r);
    const f = s.fragmentShader, a = f.indexOf('{', f.indexOf('kind>2.5')), z = f.indexOf('} else if(kind>1.5)');
    if (a < 0 || z < a) throw new Error('the shared stone changed: the floor of the records room does not fit');
    s.fragmentShader = f.slice(0, a + 1) + FLOOR + f.slice(z);
  };
  mats.stone.customProgramCacheKey = () => 'records-stone';
  const shade = '(1.-.8*vSurf.y)'; inBooth(mats.stone, booths, `diffuseColor.rgb*${shade}`, 'stone'); inBooth(mats.wood, booths, `diffuseColor.rgb*${shade}`, 'wood'); inBooth(mats.rope, booths, `diffuseColor.rgb*${shade}`, 'rope'); inBooth(mats.metal, booths, `diffuseColor.rgb*.8*${shade}`, 'metal');
  return mats;
}
const SEEN = new WeakSet<THREE.Material>();
/** A witness under the lamp of the booth where they stand. Safe to repeat. */
export function lightWitness(root: THREE.Object3D, booths: Booths) {
  lightPerson(root);
  root.traverse((o) => { const list = (o as THREE.Mesh).material; for (const m of (Array.isArray(list) ? list : list ? [list] : [])) if ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial && !SEEN.has(m)) { SEEN.add(m); inBooth(m, booths, 'diffuseColor.rgb*1.15', 'person'); } });
}
/** Clear glass, etched only along its edges: a fillet, a foot of scales and rays in the cut corners. A booth that is not open
 *  yet has its glass misted (uOpen, one for each booth). aBooth = which one. */
export function boothGlass(u: Uniforms, open: Booths) {
  const { w, sill, top } = BOOTH;
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: { ...u, uOpen: open } as unknown as Record<string, THREE.IUniform>,
    vertexShader: 'attribute float aBooth; uniform float uOpen[4]; varying vec3 vP; varying vec2 vQ; varying float vO; void main(){ vP=position; vQ=uv; vO=uOpen[int(aBooth+.5)]; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uTime; uniform sampler2D uFoamTex; varying vec3 vP; varying vec2 vQ; varying float vO; ${LAMP_GLSL}
      float line(float d,float w,float px){ return (1.-smoothstep(w,w+px,abs(d)))*clamp(w*2./px,.25,1.); }
      void main(){
        vec2 q=vec2((vQ.x-.5)*${w.toFixed(2)},vQ.y*${(top - sill).toFixed(2)}); float px=fwidth(q.x)+fwidth(q.y), up=${(top - sill).toFixed(2)}-q.y, side=${(w / 2).toFixed(2)}-abs(q.x);
        float d=min(min(side,q.y),min(up,(side+up-.42)*.7071)), e=1.-smoothstep(.035,.035+px,d); e=max(e,line(d-.085,.006,px)*.9); e=max(e,line(d-.115,.0025,px)*.7);
        vec2 c=vec2(side-.03,up-.03); float r=length(c), a=atan(c.x,c.y)/1.5708*7.; // rays in the upper corners
        e=max(e,step(.115,d)*(1.-smoothstep(.16,.20,abs(fract(a)-.5)))*smoothstep(.34,.36,r)*(1.-smoothstep(.56+.1*mod(floor(a),2.),.58+.1*mod(floor(a),2.),r))*.55);
        for(int i=0;i<2;i++){ float o=float(i), y=(q.y-.115)/.105-o*.5; vec2 s=vec2(q.x/.14+o*.5,y); float row=floor(s.y), f=fract(s.y), x=abs(fract(s.x)-.5); float R=length(vec2(x,f)); e=max(e,step(0.,row)*step(row,1.-o*.0)*(line(R-.46,.045,px/.12)+line(R-.28,.03,px/.12)*.7)*(.75-.3*(row+o*.5))*step(.115,d)); } // a foot of scales
        float dirt=texture2D(uFoamTex,vQ*vec2(.3,.24)).b, mist=1.-smoothstep(.02,.4,vO), on=smoothstep(.62,1.,vO);
        float k=vQ.x*15., flute=mix(.5+.5*cos(k*6.2832),.5,clamp(fwidth(k)*.9,0.,1.));
        vec3 V=normalize(cameraPosition-vP), N=vec3(0.,0.,1.); float fres=.05+.95*pow(1.-max(dot(N,V),0.),4.);
        vec3 etched=mix(vec3(.085,.135,.110),vec3(.34,.225,.105),on); float ae=clamp(e,0.,1.)*.62, af=mist*(.20+.20*flute)*(.75+.5*dirt);
        float sheen=smoothstep(.10,.0,abs(fract((q.x*.8+q.y*.55)*.62+.18)-.5)-.10)*(.4+.6*dirt); // one soft slanted light across the pane
        vec3 m=lampMirror(vP,reflect(-V,N),.14,8)*fres*.9; m=m/(1.+2.5*m.r)+vec3(.055,.085,.078)*sheen*.30+vec3(.04,.10,.09)*fres*.5;
        vec3 fog=vec3(.030,.066,.054)*(.6+.5*flute)+vec3(.05,.035,.015)*(1.-vQ.y);
        gl_FragColor=vec4(etched*ae+fog*af*(1.-ae)+m,1.-(1.-ae)*(1.-af)*(1.-.04)); }`,
  });
}
/** Glass of the tubes: a wall you can see (its two edges and two long lights), clear in the middle, and a breath of light that
 *  runs with the capsule (uPulse: where it is, and how much). */
export function pipeMaterial(u: Uniforms, pulse: { value: THREE.Vector4 }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: { ...u, uPulse: pulse } as unknown as Record<string, THREE.IUniform>,
    vertexShader: 'varying vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec4 uPulse; varying vec3 vP,vN; ${LAMP_GLSL} void main(){
      vec3 V=normalize(cameraPosition-vP), N=normalize(vN); float c=max(dot(N,V),0.), s=sqrt(1.-c*c); vec3 q=vP-uPulse.xyz; float near=exp(-dot(q,q)*2.2)*uPulse.w;
      float wall=smoothstep(.74,.86,s)*(1.-.55*smoothstep(.90,.985,s)), rim=smoothstep(.93,1.,s); // the thickness of the glass, seen through
      vec3 H1=normalize(vec3(-.55,.55,.9)), H2=normalize(vec3(.8,-.1,.55)); float l1=pow(max(dot(reflect(-V,N),H1),0.),26.), l2=pow(max(dot(reflect(-V,N),H2),0.),40.);
      vec3 m=lampMirror(vP,reflect(-V,N),.14,8)*.16; m=m/(1.+1.4*m.r);
      vec3 body=vec3(.050,.110,.092)*(.5+wall*1.5+rim*1.3); float a=.10+.34*wall+.45*rim;
      gl_FragColor=vec4(body*(a+.1)+m+vec3(.36,.42,.35)*l1*.55+vec3(.42,.30,.16)*l2*.35+vec3(1.1,.62,.20)*near*(.10+.35*wall+.3*rim),a); }`,
  });
}
