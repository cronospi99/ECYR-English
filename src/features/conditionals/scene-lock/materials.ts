/* The surfaces of the river with the floor of this hall, the lamps of this map, and the open sea behind the lock. */
import * as THREE from 'three';
import { createUniforms, type Uniforms } from '../scene/materials';
import { createMats } from '../scene/props';
import { seaMaterial } from '../scene/sea';
import { LAMPS } from './layout';

/** Rings of brass and green marble around the tower that open like a tide, plain slabs outside. It is a dry floor. */
const FLOOR = /* glsl */ `
      vec2 p=vWP.xz; float px=max(fwidth(vWP.x),fwidth(vWP.z))*.6, r=length(p), at=atan(p.x,p.y), high=step(3.,vWP.y);
      float tide=5.1+.34*sin(at*9.), ring=step(4.35,r)*step(r,tide)+step(7.6,r)*step(r,8.3), d=min(min(abs(r-4.35),abs(r-tide)),min(abs(r-7.6),abs(r-8.3))); d=min(d,abs(r-tide-.16));
      float ray=abs(fract(at/6.2832*28.)-.5)*2., fan=step(tide+.16,r)*step(r,7.6)*step(ray,.42*(1.-smoothstep(5.,7.6,r))+.05), green=clamp(ring+fan,0.,1.)*(1.-high);
      float rail=abs(abs(p.y+2.9)-.62); d=mix(d,9.,high); inlay=(1.-smoothstep(.014,.02+px,d))*clamp(.028/px,.16,1.);
      vec2 g=vWP.xz/vec2(1.3); vec2 gl=abs(fract(g)-.5), gw=fwidth(g)+.004, l=smoothstep(.5-gw-.006,vec2(.5)-gw*.2,gl); joint=max(l.x,l.y)/(1.+16.*max(gw.x,gw.y));
      float tone=.84+.3*fract(sin(dot(floor(g),vec2(12.99,78.2)))*43758.5); vec3 v=texture2D(uMarbleTex,vWP.xz*.21+floor(g)*.37).rgb;
      float vein=smoothstep(.10,.95,v.r); vec3 pale=vec3(.158,.138,.098)*(.5+.75*v.g)+vec3(.30,.275,.215)*vein, dark=vec3(.020,.046,.036)*(.5+.9*v.g)+vec3(.30,.31,.24)*vein*.8;
      diffuseColor.rgb*=mix(max(pale,.03),dark,green)*tone; mar=1.; base=.30; slope*=.10; damp0=.35;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.385,.215),inlay); metal=inlay*.72; gold=inlay;
    }`;
export function createLockUniforms(): Uniforms {
  const u = createUniforms();
  if (LAMPS.length !== u.uLampB.value.length) throw new Error('the lock needs as many lamps as the river');
  u.uLampA.value = LAMPS.map((l) => new THREE.Vector4(l.x, l.y0, l.z, l.r));
  u.uLampB.value = LAMPS.map((l) => l.y1);
  u.uLampC.value = LAMPS.map((l) => new THREE.Vector3(...l.c));
  u.uMoon.value = new THREE.Vector3(0.42, 0.72, 0.55).normalize();
  u.uLevel.value = -9; // no river bank to darken here
  return u;
}
export function createLockMats(u: Uniforms, glow: THREE.ShaderMaterial) {
  const mats = createMats(u, glow), before = mats.stone.onBeforeCompile.bind(mats.stone);
  mats.stone.onBeforeCompile = (s, r) => {
    before(s, r);
    const f = s.fragmentShader, a = f.indexOf('{', f.indexOf('kind>2.5')), z = f.indexOf('} else if(kind>1.5)');
    if (a < 0 || z < a) throw new Error('the shared stone changed: the floor of the lock does not fit');
    s.fragmentShader = f.slice(0, a + 1) + FLOOR.replace(/\}\s*$/, '') + f.slice(z);
  };
  mats.stone.customProgramCacheKey = () => 'lock-stone';
  return mats;
}
/** The city of the river map behind the windows, a little deeper. */
export function cityMaterial(u: Uniforms, fine: boolean) {
  const m = seaMaterial(u, fine);
  m.fragmentShader = m.fragmentShader.replace('c*1.15', 'c*.92');
  return m;
}
/** Open water, with no city: light that falls in shafts, reefs that get lost in the distance and a shoal. `uOut` = how
 *  far the way out has lit up. */
export function deepMaterial(u: Uniforms, uOut: { value: number }) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: u.uTime, uFoamTex: u.uFoamTex, uOut },
    vertexShader: 'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: /* glsl */ `uniform float uTime,uOut; uniform sampler2D uFoamTex; varying vec3 vP;
      float reef(float x, float s, float h){ vec2 t=texture2D(uFoamTex,vec2(x*.031*s+s*.37,.31*s)).rb; return h*(.35+1.1*t.x+.5*t.y*t.y); }
      void main(){ vec3 r=normalize(vP-cameraPosition); vec2 q=vP.xy; float h=clamp(q.y/5.3,0.,1.);
        vec3 c=mix(vec3(.012,.085,.105),vec3(.075,.400,.415),h*h*.75+.25*h); vec3 far=c; c+=vec3(.05,.16,.15)*exp(-pow((q.x-13.5)*.16,2.));
        for(int i=0;i<3;i++){ float k=float(i), d=4.-k*1.3; float x=q.x+r.x*d*9., y=reef(x,1.+k*.6,1.1+.3*k)-.1*k; float s=smoothstep(.10+.05*d,-.05,q.y-y); c=mix(c,mix(far*.72,vec3(.008,.040,.046),k*.33+.15),s*.9); }
        float a=q.x+(5.3-q.y)*.42, n=texture2D(uFoamTex,vec2(a*.06+uTime*.0035,.2)).b*texture2D(uFoamTex,vec2(a*.17-uTime*.005,.7)).r; c+=vec3(.13,.36,.31)*smoothstep(.16,.62,n)*h*h*1.1;
        float gold=texture2D(uFoamTex,q*.05+vec2(-uTime*.006,0.)).b; c*=.82+.36*gold;
        for(int i=0;i<9;i++){ float k=float(i), t=uTime*.16+k*.55; vec2 f=vec2(11.2+4.2*sin(t*.7)+fract(k*.37)*2.1,2.9+.5*sin(t*1.3+k)+fract(k*.71)*1.1), e=(q-f); float dir=sign(cos(t*.7)); e.x*=dir; e.y*=2.3+2.*smoothstep(0.,-.16,e.x); c=mix(c,far*.34,smoothstep(.17,.13,length(e))); }
        c+=vec3(.10,.42,.30)*uOut*exp(-pow((q.x-13.)*.20,2.)-pow((q.y-2.6)*.5,2.)); gl_FragColor=vec4(c*.80,1.); }`,
  });
}
