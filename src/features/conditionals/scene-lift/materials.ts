/* The surfaces of the river with the floor of this hotel, and the lamps of this map in the shared uniforms. */
import * as THREE from 'three';
import { createUniforms, type Uniforms } from '../scene/materials';
import { createMats } from '../scene/props';
import { seaMaterial } from '../scene/sea';
import { LAMPS, WALL } from './layout';

/** Rings of green marble and brass around the lift, rays between them, plain slabs outside. */
const FLOOR = /* glsl */ `
      float up2=step(3.,vWP.y); vec2 p=vWP.xz-vec2(.9,mix(1.4,1.0,up2)); float px=max(fwidth(vWP.x),fwidth(vWP.z))*.6, r=length(p*vec2(1.,1.12)), at=atan(p.y,p.x);
      float ring=step(3.1,r)*step(r,3.75)+step(6.6,r)*step(r,7.5), ray=abs(fract(at/6.2832*24.)-.5)*2.;
      float d=min(min(abs(r-3.1),abs(r-3.75)),min(abs(r-6.6),abs(r-7.5))); d=min(d,min(abs(r-3.25),abs(r-6.75)));
      float fanned=step(3.75,r)*step(r,6.6)*step(ray,.5*(1.-smoothstep(3.75,6.6,r))+.06);
      float edge=step(8.6,abs(vWP.x)); d=min(d,min(abs(abs(vWP.x)-8.6),abs(abs(vWP.x)-8.8)));
      float green=clamp(ring+fanned+step(8.6,abs(vWP.x))*step(abs(vWP.x),9.4)+step(5.6,vWP.z)*step(vWP.z,6.2)*(1.-edge),0.,1.);
      inlay=(1.-smoothstep(.014,.02+px,d))*clamp(.028/px,.16,1.);
      vec2 g=vWP.xz/vec2(1.3,1.3); vec2 gl=abs(fract(g)-.5), gw=fwidth(g)+.004, l=smoothstep(.5-gw-.006,vec2(.5)-gw*.2,gl); joint=max(l.x,l.y)/(1.+16.*max(gw.x,gw.y));
      float tone=.84+.3*fract(sin(dot(floor(g),vec2(12.99,78.2)))*43758.5); vec3 v=texture2D(uMarbleTex,vWP.xz*.21+floor(g)*.37).rgb;
      float vein=smoothstep(.10,.95,v.r); vec3 pale=vec3(.150,.136,.100)*(.5+.75*v.g)+vec3(.30,.275,.215)*vein, dark=vec3(.020,.050,.036)*(.5+.9*v.g)+vec3(.30,.31,.24)*vein*.8;
      diffuseColor.rgb*=mix(max(pale,.03),dark,green)*tone; mar=1.; base=.24; slope*=.10;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.385,.215),inlay); metal=inlay*.72; gold=inlay;
    }`;
export function createLiftUniforms(): Uniforms {
  const u = createUniforms();
  if (LAMPS.length !== u.uLampB.value.length) throw new Error('the lift needs as many lamps as the river');
  u.uLampA.value = LAMPS.map((l) => new THREE.Vector4(l.x, l.y0, l.z, l.r));
  u.uLampB.value = LAMPS.map((l) => l.y1);
  u.uLampC.value = LAMPS.map((l) => new THREE.Vector3(...l.c));
  u.uMoon.value = new THREE.Vector3(-0.35, 0.72, 0.6).normalize();
  return u;
}
export function createLiftMats(u: Uniforms, glow: THREE.ShaderMaterial) {
  const mats = createMats(u, glow), before = mats.stone.onBeforeCompile.bind(mats.stone);
  mats.stone.onBeforeCompile = (s, r) => {
    before(s, r);
    const f = s.fragmentShader, a = f.indexOf('{', f.indexOf('kind>2.5')), z = f.indexOf('} else if(kind>1.5)');
    if (a < 0 || z < a) throw new Error('the shared stone changed: the floor of the lift does not fit');
    s.fragmentShader = f.slice(0, a + 1) + FLOOR.replace(/\}\s*$/, '') + f.slice(z);
  };
  mats.stone.customProgramCacheKey = () => 'lift-stone';
  return mats;
}

/** The sea of the river map, with taller towers and a deeper light: here the windows are many and close. */
export function outsideMaterial(u: Uniforms, fine: boolean) {
  const m = seaMaterial(u, fine);
  m.vertexShader = m.vertexShader.replace(/\}\s*$/, 'vP.y=vP.y*.70+.5; }');
  m.fragmentShader = m.fragmentShader.replace('c*1.15', 'c*.86');
  return m;
}
const BEAMS = [[-13.8, 1.3], [-9.2, 1.5], [-4.6, 1.5], [0.9, 2.3], [11, 1.5]] as const;
/** Light of the sea falling through the tall windows: a slanted sheet per window, one draw. */
export function beams() {
  const p: number[] = [], uv: number[] = [], i: number[] = [];
  for (const [x, w] of BEAMS) for (const [dx, y0, drop, z] of [[0, 10.6, 7.5, WALL + 0.6], [0.7, 10.2, 9.0, WALL + 1.5]] as const) {
    const o = p.length / 3;
    for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(x + dx + s * w * (0.55 + 0.35 * t) + t * 2.4, y0 - drop * t, z + t * 1.6); uv.push((s + 1) / 2, t); }
    i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(i);
  return g;
}
export const beamMaterial = (u: Uniforms) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: u.uTime, uFoamTex: u.uFoamTex },
  vertexShader: 'varying vec2 q; varying float x; void main(){ q=uv; x=position.x; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
  fragmentShader: 'uniform float uTime; uniform sampler2D uFoamTex; varying vec2 q; varying float x; void main(){ float n=texture2D(uFoamTex,vec2(q.x*.35+x*.021+uTime*.006,q.y*.05+uTime*.004)).b, a=smoothstep(0.,.35,q.x)*smoothstep(1.,.65,q.x)*pow(1.-q.y,1.4)*smoothstep(0.,.12,q.y); gl_FragColor=vec4(vec3(.060,.175,.160)*a*smoothstep(.25,.85,n)*1.3,1.); }',
});
