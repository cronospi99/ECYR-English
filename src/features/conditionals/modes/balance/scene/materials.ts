/* The surfaces of the river with the floor of this room and its own lamps. */
import * as THREE from 'three';
import { createUniforms, type Uniforms } from '../../../scene/materials';
import { createMats } from '../../../scene/props';
import { seaCalm } from '../../../scene/sea';
import { DRIPS } from './fx';
import { LAMPS, SCALE } from './layout';

/** A compass of brass and green marble under the scale, slabs around it and a dark border by the tank. */
const FLOOR = /* glsl */ `
      vec2 p=vWP.xz-vec2(${SCALE.x.toFixed(2)},${SCALE.z.toFixed(2)}); float px=max(fwidth(vWP.x),fwidth(vWP.z))*.6, r=length(p), at=atan(p.x,p.y), q8=abs(fract(at/6.2832*8.+.5)-.5)*2., q16=abs(fract(at/6.2832*16.)-.5)*2.;
      float star=step(r,1.9+2.5*(1.-q8)*(1.-q8)), small=step(r,3.4)*step(q16,.24*(1.-smoothstep(1.9,3.4,r))), ring=step(4.55,r)*step(r,5.2), edge=step(1.9,vWP.x);
      float d=min(abs(r-4.55),abs(r-5.2)); d=min(d,abs(r-1.9-2.5*(1.-q8)*(1.-q8))*.62); d=min(d,abs(vWP.x-1.9)); d=mix(d,min(d,abs(vWP.z-2.05)),edge);
      vec2 ripple=vec2(0.); float green=clamp(star+ring+small*.0+edge*step(vWP.z,2.05),0.,1.); inlay=(1.-smoothstep(.014,.02+px,d))*clamp(.028/px,.16,1.);
      vec2 g=vWP.xz/vec2(1.3); vec2 gl=abs(fract(g)-.5), gw=fwidth(g)+.004, l=smoothstep(.5-gw-.006,vec2(.5)-gw*.2,gl); joint=max(l.x,l.y)/(1.+16.*max(gw.x,gw.y));
      float tone=.84+.3*fract(sin(dot(floor(g),vec2(12.99,78.2)))*43758.5); vec3 v=texture2D(uMarbleTex,vWP.xz*.21+floor(g)*.37).rgb;
      float vein=smoothstep(.10,.95,v.r); vec3 pale=vec3(.158,.138,.098)*(.5+.75*v.g)+vec3(.30,.275,.215)*vein, dark=vec3(.020,.046,.036)*(.5+.9*v.g)+vec3(.30,.31,.24)*vein*.8;
      diffuseColor.rgb*=mix(max(pale,.03),dark,green)*tone; mar=1.; base=.30; slope*=.10; damp0=.35;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.385,.215),inlay); metal=inlay*.72; gold=inlay;
      // standing water: along the gutter of the tank and under the two pipes that drip, with the rings of their drops
      float ragged=texture2D(uFoamTex,vWP.xz*.09+.3).b*.75+texture2D(uFoamTex,vWP.xz*.31).b*.25, by=exp(-pow((vWP.z-2.05)/.75,2.))*smoothstep(1.6,3.2,vWP.x)*smoothstep(13.6,11.5,vWP.x)*.62;
      ${DRIPS.map(([x, , z]) => `{ vec2 o=vWP.xz-vec2(${x.toFixed(2)},${z.toFixed(2)}); float e=length(o); by=max(by,exp(-e*e*1.1)*.9); ripple+=o/(e+.05)*sin(e*26.-uTime*7.)*exp(-e*3.2)*.5*(1.-uCalm); }`).join(' ')}
      float puddle=smoothstep(.40,.47,ragged*.55+by*.62); diffuseColor.rgb*=1.-.55*puddle; slope=mix(slope,ripple*.35,puddle); base=mix(base,.05,puddle); metal*=1.-puddle*.5; wet=.95*puddle;
    `;
export function createRoomUniforms(): Uniforms {
  const u = createUniforms();
  if (LAMPS.length !== u.uLampB.value.length) throw new Error('the ballast room needs as many lamps as the river');
  u.uLampA.value = LAMPS.map((l) => new THREE.Vector4(l.x, l.y0, l.z, l.r)); u.uLampB.value = LAMPS.map((l) => l.y1); u.uLampC.value = LAMPS.map((l) => new THREE.Vector3(...l.c));
  u.uMoon.value = new THREE.Vector3(-0.34, 0.76, 0.56).normalize(); u.uLevel.value = -9;
  return u;
}
export function createRoomMats(u: Uniforms, glow: THREE.ShaderMaterial) {
  const mats = createMats(u, glow), before = mats.stone.onBeforeCompile.bind(mats.stone);
  mats.stone.onBeforeCompile = (s, r) => {
    before(s, r);
    const f = s.fragmentShader, a = f.indexOf('{', f.indexOf('kind>2.5')), z = f.indexOf('} else if(kind>1.5)');
    if (a < 0 || z < a) throw new Error('the shared stone changed: the floor of the ballast room does not fit');
    s.uniforms.uCalm = seaCalm; s.fragmentShader = `uniform float uCalm;\n${f.slice(0, a + 1)}${FLOOR}${f.slice(z)}`;
  };
  mats.stone.customProgramCacheKey = () => 'ballast-stone';
  return mats;
}
