/* The surfaces of the river with the floor of this room, its lamps, the fluted glass of the booths and the glass of the tubes. */
import * as THREE from 'three';
import { LAMP_GLSL, createUniforms, type Uniforms } from '../../../scene/materials';
import { createMats } from '../../../scene/props';
import { LAMPS } from './layout';

/** A rising sun of green and pale marble that opens from under the desk towards the booths, with a border of brass. */
const FLOOR = /* glsl */ `
      vec2 p=vec2(vWP.x,1.9-vWP.z); float px=max(fwidth(vWP.x),fwidth(vWP.z))*.6, r=length(p), at=atan(p.x,p.y), k=at/3.14159*18.+.5, ray=abs(fract(k)-.5)*2., odd=mod(floor(k),2.);
      float ring=step(1.9,r)*step(r,2.35), ring2=step(8.2,r)*step(r,8.75), rays=step(2.35,r)*step(r,8.2)*odd;
      float d=min(min(abs(r-1.9),abs(r-2.35)),min(abs(r-8.2),abs(r-8.75))); float side=(1.-ray)*.5*r*3.14159/18.; d=min(d,mix(9.,side,step(2.35,r)*step(r,8.2))); d=min(d,abs(abs(vWP.x)-12.9)+step(vWP.z,-3.)*9.);
      float green=clamp(ring+ring2+rays,0.,1.); inlay=(1.-smoothstep(.013,.019+px,d))*clamp(.028/px,.16,1.);
      vec2 g=vWP.xz/vec2(1.2); vec2 gl=abs(fract(g)-.5), gw=fwidth(g)+.004, l=smoothstep(.5-gw-.006,vec2(.5)-gw*.2,gl); joint=max(l.x,l.y)/(1.+16.*max(gw.x,gw.y));
      float tone=.84+.3*fract(sin(dot(floor(g),vec2(12.99,78.2)))*43758.5); vec3 v=texture2D(uMarbleTex,vWP.xz*.21+floor(g)*.37).rgb;
      float vein=smoothstep(.10,.95,v.r); vec3 pale=vec3(.165,.138,.092)*(.5+.75*v.g)+vec3(.30,.27,.205)*vein, dark=vec3(.018,.046,.034)*(.5+.9*v.g)+vec3(.30,.31,.24)*vein*.8;
      diffuseColor.rgb*=mix(max(pale,.03),dark,green)*tone; mar=1.; base=.28; slope*=.08; damp0=.12;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.385,.215),inlay); metal=inlay*.72; gold=inlay;
    `;
export function createRoomUniforms(): Uniforms {
  const u = createUniforms();
  if (LAMPS.length !== u.uLampB.value.length) throw new Error('the records room needs as many lamps as the river');
  u.uLampA.value = LAMPS.map((l) => new THREE.Vector4(l.x, l.y0, l.z, l.r)); u.uLampB.value = LAMPS.map((l) => l.y1); u.uLampC.value = LAMPS.map((l) => new THREE.Vector3(...l.c));
  u.uMoon.value = new THREE.Vector3(0.22, 0.78, 0.58).normalize(); u.uLevel.value = -9; // it is dry here
  return u;
}
export function createRoomMats(u: Uniforms, glow: THREE.ShaderMaterial) {
  const mats = createMats(u, glow), before = mats.stone.onBeforeCompile.bind(mats.stone);
  mats.stone.onBeforeCompile = (s, r) => {
    before(s, r);
    const f = s.fragmentShader, a = f.indexOf('{', f.indexOf('kind>2.5')), z = f.indexOf('} else if(kind>1.5)');
    if (a < 0 || z < a) throw new Error('the shared stone changed: the floor of the records room does not fit');
    s.fragmentShader = f.slice(0, a + 1) + FLOOR + f.slice(z);
  };
  mats.stone.customProgramCacheKey = () => 'records-stone';
  return mats;
}
/** Fluted glass: what is behind is a shadow until the booth speaks (uOpen, one for each booth), and then it clears. aBooth = which one. */
export function fluteMaterial(u: Uniforms, open: { value: number[] }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...u, uOpen: open } as unknown as Record<string, THREE.IUniform>,
    vertexShader: 'attribute float aBooth; uniform float uOpen[4]; varying vec3 vP; varying vec2 vQ; varying float vO; void main(){ vP=position; vQ=uv; vO=uOpen[int(aBooth+.5)]; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uTime; uniform sampler2D uFoamTex; varying vec3 vP; varying vec2 vQ; varying float vO; ${LAMP_GLSL} void main(){
      float k=vQ.x*15., f=fract(k)-.5, ridge=f*2., px=fwidth(k); vec3 V=normalize(cameraPosition-vP), N=normalize(vec3(ridge*.75,0.,1.)); float e=pow(1.-max(dot(N,V),0.),2.);
      float dirt=texture2D(uFoamTex,vQ*vec2(.3,.24)).b, flute=mix(.5+.5*cos(f*6.2832),.5,clamp(px*.7,0.,1.));
      vec3 idle=vec3(.018,.050,.040)*(.5+dirt)+vec3(.060,.110,.088)*flute*(.35+.65*vQ.y)+vec3(.16,.105,.045)*(1.-vQ.y)*.22, lit=vec3(.34,.20,.075)*(.25+.75*flute)*(.45+.55*vQ.y);
      vec3 m=lampMirror(vP,reflect(-V,N),.16,7)*.05; float a=mix(.72+.16*flute,.13+.12*flute+.10*e,vO);
      gl_FragColor=vec4(mix(idle,lit,vO)+m/(1.+2.*m.r)+vec3(.05,.12,.10)*e,a); }`,
  });
}
/** Glass of the tubes: almost nothing in the middle, bright at the edges, and a breath of light that runs with the capsule (uPulse: x of the curve). */
export function pipeMaterial(u: Uniforms, pulse: { value: THREE.Vector4 }) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...u, uPulse: pulse } as unknown as Record<string, THREE.IUniform>,
    vertexShader: 'varying vec3 vP,vN; void main(){ vP=position; vN=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec4 uPulse; varying vec3 vP,vN; ${LAMP_GLSL} void main(){ vec3 V=normalize(cameraPosition-vP), N=normalize(vN); float f=1.-max(dot(N,V),0.), e=f*f*f; vec3 q=vP-uPulse.xyz; float near=exp(-dot(q,q)*2.2)*uPulse.w;
      vec3 m=lampMirror(vP,reflect(-V,N),.12,8)*.10; vec3 c=vec3(.06,.17,.145)*(.25+e*2.6)+m/(1.+1.6*m.r)+vec3(1.1,.62,.20)*near*(.25+e); gl_FragColor=vec4(c,clamp(.10+.55*e+near*.3+m.r*.5,0.,.9)); }`,
  });
}
