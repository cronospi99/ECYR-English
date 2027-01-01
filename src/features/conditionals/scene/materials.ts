/* Light and surfaces. One list of lamps feeds the real lights, the streaks on wet
   floors and water, and the glow in the haze, so they always agree. */
import * as THREE from 'three';
import waterUrl from './tex/water.webp?url';
import foamUrl from './tex/foam.webp?url';
import stoneUrl from './tex/stone.webp?url';
import woodUrl from './tex/wood.webp?url';
import marbleUrl from './tex/marble.webp?url';

/** Main cold light: the sea over the vault and behind the great window. */
export const MOON = new THREE.Vector3(0.2, 0.78, -0.6).normalize();
/** What a stone piece is made of (aSurf.x). */
export const KIND = { cast: 0, marble: 1, paint: 2, floor: 3, cloth: 4 } as const;
/** x, z, bottom, top, radius, colour (linear), light it gives to the haze. `bank` 1 = arrival side. */
interface Lamp { x: number; z: number; y0: number; y1: number; r: number; c: [number, number, number]; haze: number; group: 'warm' | 'door' | 'neon' | 'win' | 'sea' }
export const LAMPS: Lamp[] = [
  { x: -12.35, z: -4.9, y0: 3.75, y1: 4.65, r: 0.2, c: [6.5, 2.9, 0.75], haze: 1.0, group: 'warm' },
  { x: -12.35, z: 0.65, y0: 3.75, y1: 4.65, r: 0.2, c: [6.5, 2.9, 0.75], haze: 1.0, group: 'warm' },
  { x: 12.75, z: -5.5, y0: 1.5, y1: 3.7, r: 0.6, c: [3.8, 2.4, 1.05], haze: 0.8, group: 'door' },
  { x: 12.12, z: -2.3, y0: 2.9, y1: 5.5, r: 0.07, c: [5, 0.2, 0.13], haze: 0.45, group: 'neon' },
  { x: -3.3, z: -19.6, y0: 4.9, y1: 6.0, r: 0.42, c: [4.6, 2.2, 0.62], haze: 0.5, group: 'warm' },
  { x: 3.3, z: -19.6, y0: 4.9, y1: 6.0, r: 0.42, c: [4.6, 2.2, 0.62], haze: 0.5, group: 'warm' },
  { x: 12.35, z: 3.6, y0: 3.75, y1: 4.65, r: 0.2, c: [6.5, 3.2, 0.95], haze: 0.9, group: 'win' },
  { x: -12.9, z: 4.4, y0: 2.8, y1: 6.0, r: 1.5, c: [0.10, 0.30, 0.31], haze: 0.12, group: 'sea' },
  { x: 12.9, z: 0.9, y0: 2.8, y1: 6.0, r: 1.4, c: [0.10, 0.30, 0.31], haze: 0.12, group: 'sea' },
  { x: -12.9, z: -9.9, y0: 2.8, y1: 6.0, r: 1.4, c: [0.10, 0.30, 0.31], haze: 0.12, group: 'sea' },
];
const COUNT = LAMPS.length;
/** The first ones are flames and tubes; the rest are windows. */
export const SMALL_LAMPS = LAMPS.filter((l) => l.group !== 'sea').length;

export function createUniforms() {
  return {
    uTime: { value: 0 }, uFlow: { value: 1 }, uLevel: { value: 0 }, uRun: { value: 0 },
    uMoon: { value: MOON }, uMoonCol: { value: new THREE.Color(0.44, 0.74, 0.72) },
    uLampA: { value: LAMPS.map((l) => new THREE.Vector4(l.x, l.y0, l.z, l.r)) },
    uLampB: { value: LAMPS.map((l) => l.y1) },
    uLampC: { value: LAMPS.map((l) => new THREE.Vector3(...l.c)) },
    uWaterTex: { value: null as THREE.Texture | null }, uFoamTex: { value: null as THREE.Texture | null },
    uStoneTex: { value: null as THREE.Texture | null }, uWoodTex: { value: null as THREE.Texture | null }, uMarbleTex: { value: null as THREE.Texture | null },
  };
}
export type Uniforms = ReturnType<typeof createUniforms>;

/** What a mirror ray sees of the lamps; `spread` = how rough the mirror is. */
export const LAMP_GLSL = /* glsl */ `
uniform vec4 uLampA[${COUNT}]; uniform float uLampB[${COUNT}]; uniform vec3 uLampC[${COUNT}];
vec3 lampMirror(vec3 p, vec3 r, float spread, int count){
  vec3 sum=vec3(0.); float h=max(dot(r.xz,r.xz),1e-4);
  for(int i=0;i<count;i++){
    vec4 a=uLampA[i]; vec2 d=a.xz-p.xz; float s=dot(d,r.xz)/h; if(s<=0.) continue;
    vec3 q=p+r*s; float side=length(q.xz-a.xz), up=max(max(a.y-q.y,q.y-uLampB[i]),0.);
    float w=a.w+s*spread*.55, v=a.w+s*spread*1.5;
    float k=side*side/(w*w)+up*up/(v*v);
    sum+=uLampC[i]*exp(-k*1.4)*(a.w/w)*min(1.,(a.w+uLampB[i]-a.y)/(v+uLampB[i]-a.y));
  }
  return sum;
}
/** Soft light of the lamps on something that scatters it (foam, murky water, dust). */
vec3 lampLight(vec3 p){
  vec3 sum=vec3(0.);
  for(int i=0;i<${COUNT};i++){ vec4 a=uLampA[i]; vec3 d=vec3(a.x,clamp(p.y,a.y,uLampB[i]),a.z)-p; sum+=uLampC[i]*(a.w*(a.w+uLampB[i]-a.y))/(dot(d,d)+1.5); }
  return sum;
}
`;

export async function loadTextures(u: Uniforms, aniso: number) {
  const loader = new THREE.TextureLoader();
  const list: [keyof Uniforms, string][] = [['uWaterTex', waterUrl], ['uFoamTex', foamUrl], ['uStoneTex', stoneUrl], ['uWoodTex', woodUrl], ['uMarbleTex', marbleUrl]];
  return Promise.all(list.map(async ([key, url]) => {
    const t = await loader.loadAsync(url);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    t.colorSpace = THREE.NoColorSpace;
    (u[key] as { value: THREE.Texture | null }).value = t;
    return t;
  }));
}

export type Surface = 'stone' | 'metal' | 'wood' | 'rope';
const SURFACES: Record<Surface, string> = {
  stone: /* glsl */ `
    vec3 t=texture2D(uStoneTex,vTuv).rgb, m=texture2D(uMarbleTex,vTuv*.8+.13).rgb;
    float up=smoothstep(.75,.96,wn.y), stain=texture2D(uFoamTex,vWP.xz*.045+vWP.y*.03).b, kind=vSurf.x, joint=0., inlay=0., mar=0., damp0=1.;
    slope=(t.rg*2.-1.)*1.1; float base=.82-.18*t.b;
    float edge0=1.-length(vNormal), worn=smoothstep(.02,.16,edge0)*(.45+.75*t.b); // the soft edges of a block are where it wears
    if(kind>3.5){ // ---- heavy cloth with a woven border, uv 0..1 across and metres down
      float e=min(vTuv.x,1.-vTuv.x)*1.5, tip=vTuv.y, thread=.82+.18*sin(vTuv.x*900.)*sin(vTuv.y*620.);
      diffuseColor.rgb*=thread*(.62+.6*texture2D(uFoamTex,vTuv*vec2(.5,.22)).b); float gold=max(step(.06,e)*step(e,.11),step(.15,e)*step(e,.165));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.24,.085)*thread,gold); base=.92; slope*=.15; damp0=0.;
    } else if(kind>2.5){ // ---- floor: pale and green marble with brass lines, drawn in place
      vec2 p=vec2(abs(vWP.x)-6.6,vWP.z); float px=max(fwidth(p.x),fwidth(p.y)), border, lines, cd, chev, green;
      if(vWP.y>1.5){ // landing: one large lozenge
        vec2 q=abs(vec2(vWP.x+11.3,vWP.z+8.4)); float e=max(q.x*1.5,q.y*.66); cd=q.x*.95+q.y*.52; border=step(2.05,e);
        lines=abs(e-2.05); chev=min(min(abs(cd-1.55),abs(cd-1.35)),abs(cd-.6)); green=max(step(cd,.6),step(1.35,cd)*step(cd,1.55));
      } else { // quay: a dark border and a file of chevrons that point to the gate
        float zig=abs(fract((p.x+1.)/6.4)-.5)*6.4; cd=abs(fract((p.y+zig*.9)/4.6)-.5)*4.6; border=max(step(p.x,.62),step(5.5,p.x));
        lines=min(min(abs(p.x-.62),abs(p.x-.80)),min(abs(p.x-5.5),abs(p.x-5.32))); chev=min(min(abs(cd-.46),abs(cd-.66)),abs(cd-1.12)); green=step(cd,.46);
      }
      green=max(green,border); chev=mix(chev,9.,border);
      float d=min(lines,chev); inlay=(1.-smoothstep(.0085,.0135+px*.7,d))*clamp(.020/px,.14,1.);
      vec2 g=p/vec2(1.18,1.533); vec2 gl=abs(fract(g)-.5), gw=fwidth(g)+.004; vec2 l=smoothstep(.5-gw-.006,vec2(.5)-gw*.2,gl); joint=max(l.x,l.y)/(1.+16.*max(gw.x,gw.y));
      float tone=.84+.3*fract(sin(dot(floor(g),vec2(12.99,78.2)))*43758.5); vec3 v=texture2D(uMarbleTex,vWP.xz*.21+floor(g)*.37).rgb;
      float vein=smoothstep(.10,.95,v.r); vec3 pale=vec3(.128,.118,.088)*(.5+.75*v.g)+vec3(.30,.275,.215)*vein, dark=vec3(.022,.046,.034)*(.5+.9*v.g)+vec3(.30,.31,.24)*vein*.8;
      diffuseColor.rgb*=mix(max(pale,.03),dark,green)*tone; mar=1.; base=.3; slope*=.10;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.385,.215),inlay); metal=inlay*.72; gold=inlay;
    } else if(kind>1.5){ // ---- painted steel, flaking over rust
      float old=texture2D(uMarbleTex,vTuv*.62+.2).b*.62+texture2D(uFoamTex,vTuv*1.3).b*.26+.2*(1.-t.b)+.22*vSurf.y;
      float drip=texture2D(uWoodTex,vec2(vTuv.x*1.1,vTuv.y*.35)).b; old+=.16*(.5-drip);
      float flake=smoothstep(.58,.62,old), edge=smoothstep(.52,.58,old)*(1.-flake);
      diffuseColor.rgb*=(.62+.62*t.b)*mix(.72,1.22,drip);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+.012,edge*.6);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.040,.030,.020),vec3(.082,.056,.031),t.b),flake);
      slope=slope*(.5+flake)+edge*vec2(.22,-.22); base=mix(.46,.86,flake); wet=.12*(1.-flake);
      float seam=abs(fract(vTuv.x*3./2.44)-.5); seam=smoothstep(.492,.498,seam)*.6; diffuseColor.rgb*=1.-seam*.6;
    } else {
      mar=clamp(kind,0.,1.);
      vec3 plain=diffuseColor.rgb*(.5+.95*t.b)*mix(vec3(1.12,1.,.84),vec3(.88,.98,.90),stain);
      vec3 dark=diffuseColor.rgb*(.5+.9*m.g)+vec3(.26,.28,.21)*m.r*m.r*.8;
      if(mar<.5&&up<.3){ vec2 g=vec2(vTuv.x*3./1.35,vTuv.y*3./.64+.1); g.x+=.5*mod(floor(g.y),2.); vec2 gl=abs(fract(g)-.5), gw=fwidth(g)+.003, l=smoothstep(.5-gw-vec2(.010,.022),vec2(.5)-gw*.2,gl);
        joint=max(l.x,l.y)/(1.+9.*max(gw.x,gw.y)); plain*=.80+.4*fract(sin(dot(floor(g),vec2(12.99,78.2)))*43758.5); }
      plain=mix(plain,plain*1.9+vec3(.020,.018,.013),worn);
      diffuseColor.rgb=mix(plain,dark,mar); slope*=mix(1.,.1,mar); base=mix(base,.22,mar);
      float line=abs(vWP.x)<6.7||vWP.y<.9?vWP.y-uLevel+.12*t.b:9., low=1.-smoothstep(.10,.75,line);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.030,.020)*(.5+t.b),low*.85); base=mix(base,.2,low*.8); wet=low*.35;
    }
    float pool=smoothstep(.50,.74,stain+.22*texture2D(uFoamTex,vWP.xz*.17).b+.1*(1.-t.b))*up*step(vWP.y,2.4);
    float damp=clamp((kind>2.5?.72:.5)*up*step(vWP.y,3.6)+pool,0.,1.)*damp0;
    diffuseColor.rgb*=mix(1.,.72,damp)*(1.-.6*joint);
    slope*=mix(1.,.3,pool);
    if(up>.01&&vWP.y<2.4) slope+=(texture2D(uWaterTex,vWP.xz*.22+uTime*.010).rg-.5)*(.05+.09*pool);
    rough=mix(base,mix(.22,.06,pool),damp); rough=mix(rough,.3,inlay);
    wet=max(wet,damp*(1.-joint)*mix(.5,1.,pool)+mar*.13*(1.-up));`,
  metal: /* glsl */ `
    vec3 t=texture2D(uStoneTex,vTuv*1.7).rgb, m=texture2D(uMarbleTex,vTuv*.9+vWP.zx*.07).rgb;
    float green=smoothstep(.52,.86,m.b*.8+.95*vSurf.y+vSurf.x+.16*(1.-t.b)-.05); float worn=smoothstep(.02,.14,1.-length(vNormal)); green*=1.-.85*worn;
    diffuseColor.rgb*=.62+.6*t.b;
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.062,.140,.105)*(.55+.8*t.b),green*.82);
    diffuseColor.rgb*=1.+.55*worn;
    metal=1.-.82*green; rough=mix(.24+.26*(1.-t.b),.78,green);
    slope=(t.rg*2.-1.)*(.35+.6*green);`,
  wood: /* glsl */ `
    vec3 t=texture2D(uWoodTex,vTuv).rgb; float s=texture2D(uFoamTex,vWP.xz*.11).b;
    diffuseColor.rgb*=(.16+1.75*t.b*t.b)*(.72+.5*s);
    slope=(t.rg*2.-1.)*1.3;
    float low=1.-smoothstep(.02,.4,vWP.y-uLevel+.1*t.b);
    diffuseColor.rgb*=mix(1.,.45,low); float soak=smoothstep(.35,.75,s); rough=mix(.68-.2*t.b,.24,max(low,.7*soak)); wet=low*.35+(.10+.26*soak)*smoothstep(.7,.95,wn.y);`,
  rope: /* glsl */ `
    float k=vTuv.x*uTwist+vTuv.y*2., f=fract(k), c=abs(f-.5)*2.;
    diffuseColor.rgb*=(.35+.8*(1.-c*c))*(.8+.4*texture2D(uFoamTex,vTuv*vec2(3.,1.)).g);
    slope=vec2(0.,(f-.5)*1.2); rough=.85;`,
};
/** A standard material with our textures, contact shade, damp and lamp reflections. */
export function surface(u: Uniforms, kind: Surface, o: THREE.MeshStandardMaterialParameters & { twist?: number } = {}) {
  const { twist = 60, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: kind === 'metal' ? 1 : 0, ...rest });
  const uTwist = { value: twist };
  m.userData.uTwist = uTwist;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { uTwist });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aSurf; varying vec2 vSurf, vTuv; varying vec3 vWP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vSurf=aSurf; vTuv=uv; vec4 wp=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp=instanceMatrix*wp; vTuv+=vec2(.37,.61)*float(gl_InstanceID);
        #endif
        vWP=(modelMatrix*wp).xyz;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vSurf, vTuv; varying vec3 vWP; uniform float uTime,uLevel,uTwist;
        uniform sampler2D uStoneTex,uMarbleTex,uFoamTex,uWoodTex,uWaterTex; ${LAMP_GLSL}
        float wet=0., gold=0.;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness;')
      .replace('#include <normal_fragment_maps>', `{
        vec3 wn=inverseTransformDirection(normal,viewMatrix); vec2 slope=vec2(0.); float rough=.7, metal=metalness;
        ${SURFACES[kind]}
        // slopes follow the texture directions
        vec3 q0=dFdx(-vViewPosition), q1=dFdy(-vViewPosition); vec2 s0=dFdx(vTuv), s1=dFdy(vTuv);
        vec3 a=cross(q1,normal), b=cross(normal,q0), T=a*s0.x+b*s1.x, B=a*s0.y+b*s1.y; float l=max(dot(T,T),dot(B,B));
        if(l>0.) normal=normalize(normal-(T*slope.x+B*slope.y)*inversesqrt(l)*faceDirection);
        diffuseColor.rgb*=1.-.72*vSurf.y;
        roughnessFactor=clamp(rough,.05,1.); metalnessFactor=metal;
      }`)
      .replace('#include <opaque_fragment>', `
        { float occ=1.-.8*vSurf.y; outgoingLight-=(reflectedLight.indirectDiffuse+reflectedLight.indirectSpecular)*(1.-occ);
          if(wet>.02){ vec3 V=normalize(cameraPosition-vWP), Nw=inverseTransformDirection(normal,viewMatrix), R=reflect(-V,Nw);
            float F=.035+.965*pow(1.-max(dot(V,Nw),0.),5.);
            vec3 mir=lampMirror(vWP,R,.05+roughnessFactor*.34,${COUNT})*F*wet*1.9; outgoingLight+=mir/(1.+1.5*max(mir.r,max(mir.g,mir.b)))*occ; if(gold>.02) outgoingLight+=min(lampMirror(vWP,R,.11,${COUNT}),vec3(2.))*vec3(.9,.74,.48)*gold*.26*occ; } }
        #include <opaque_fragment>`)
      .replace('#include <aomap_fragment>', kind === 'metal' ? '' : 'reflectedLight.directSpecular=min(reflectedLight.directSpecular*.07,vec3(.06)); // the lamps are mirrored by shape further down');
  };
  m.customProgramCacheKey = () => `river-${kind}`;
  return m;
}
const LIT = new WeakSet<THREE.Material>(); // not in userData: clone() would copy the mark without the shader
/** People stand out without washing the picture: a soft fill that keeps the colour of their clothes, and a thin cold
 *  edge from the great window. Call it once per character (safe to repeat); it only touches their own materials. */
export function lightPerson(root: THREE.Object3D) {
  root.traverse((o) => {
    const list = (o as THREE.Mesh).material;
    for (const m of (Array.isArray(list) ? list : list ? [list] : []) as THREE.MeshStandardMaterial[]) {
      if (!m.isMeshStandardMaterial || LIT.has(m)) continue;
      LIT.add(m);
      const before = m.onBeforeCompile.bind(m), key = m.customProgramCacheKey();
      m.onBeforeCompile = (s, r) => {
        before(s, r);
        s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{
          vec3 Np=inverseTransformDirection(normal,viewMatrix); float e=1.-max(dot(normalize(vViewPosition),normal),0.);
          outgoingLight+=diffuseColor.rgb*vec3(.235,.215,.180)*(.62+.38*Np.y);
          outgoingLight+=vec3(.060,.125,.130)*e*e*e*smoothstep(-.5,.7,Np.y*.7-Np.z*.7); }
          #include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => `${key}|person`;
      m.needsUpdate = true;
    }
  });
}
/** Lit glass and tubes. aSurf.x picks which group of lamps it belongs to. */
export const GLOW = { warm: 0, door: 1, neon: 2, win: 3, dial: 4, vial: 5, relief: 6, arch: 7 } as const;
export function glowMaterial(u: Uniforms, gain: { value: number[] }) {
  return new THREE.ShaderMaterial({
    uniforms: { uGain: gain, uTime: u.uTime }, vertexColors: true,
    vertexShader: 'attribute vec2 aSurf; uniform float uGain[8]; varying vec3 vC,vN,vV,vW; varying float vL; void main(){ vL=step(abs(aSurf.x-5.),.4); vW=(modelMatrix*vec4(position,1.)).xyz; vC=color*uGain[int(aSurf.x+.5)]; vec4 p=modelViewMatrix*vec4(position,1.); vV=-p.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*p; }',
    fragmentShader: `varying vec3 vC,vN,vV,vW; varying float vL; uniform float uTime; void main(){ float f=max(dot(normalize(vN),normalize(vV)),0.);
      vec3 c=vC*(.45+.75*f*f)+vC.g*.16*f; // lamps are hotter in the middle
      if(vL>.5){ float w=sin(vW.y*9.-uTime*1.7+sin(vW.x*31.+vW.y*4.)*1.4)*.5+.5, b=smoothstep(.93,1.,sin(vW.y*23.-uTime*3.1+vW.z*60.)*sin(vW.x*47.+vW.y*7.)); float side=1.-f; c=vC*(.10+.30*w*w+.75*f*f*f)+vC*b*.8+vec3(.30,.34,.26)*smoothstep(.10,.0,abs(side-.45)); }
      gl_FragColor=vec4(c,1.); }`,
  });
}

/** A small gallery around the metal: great window upstream, glass vault above, warm lamps and windows at the sides, dark water below. */
export function createEnvironment(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d;
      float blob(vec3 v, vec3 c, vec2 s){ vec3 r=normalize(cross(vec3(0,1,0),c)), u=cross(c,r); vec2 q=vec2(dot(v,r),dot(v,u))/s; return dot(v,c)>0.?exp(-dot(q,q)):0.; }
      void main(){ vec3 v=normalize(d);
        vec3 c=mix(vec3(.034,.034,.026),vec3(.092,.104,.082),smoothstep(-.2,.8,v.y));
        c=mix(c,vec3(.014,.018,.014),smoothstep(.0,-.35,v.y));
        c+=vec3(.52,.80,.74)*1.1*blob(v,normalize(vec3(.05,.34,-1.)),vec2(.50,.36));
        float rib=smoothstep(.15,.4,abs(fract(v.z*3.2)-.5)*2.); c+=vec3(.46,.52,.42)*rib*blob(v,normalize(vec3(.05,1.,-.1)),vec2(.36,.95));
        c+=vec3(.14,.40,.42)*blob(v,normalize(vec3(-1.,.2,.62)),vec2(.24,.16))+vec3(.14,.40,.42)*blob(v,normalize(vec3(1.,.2,.12)),vec2(.24,.16));
        c+=vec3(5.,2.6,.9)*blob(v,normalize(vec3(-1.,.26,-.3)),vec2(.08,.15));
        c+=vec3(5.,2.6,.9)*blob(v,normalize(vec3(-1.,.24,.22)),vec2(.08,.15));
        c+=vec3(3.0,1.8,.75)*blob(v,normalize(vec3(1.,.10,-.42)),vec2(.13,.24));
        c+=vec3(3.8,.18,.12)*blob(v,normalize(vec3(1.,.28,-.12)),vec2(.03,.2));
        c+=vec3(.75,.42,.17)*blob(v,normalize(vec3(-.45,.5,1.)),vec2(.34,.24))+vec3(.24,.20,.13)*blob(v,normalize(vec3(.6,.35,1.)),vec2(.5,.35));
        gl_FragColor=vec4(c,1.); }`,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m);
  scene.add(ball);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.01, 0.1, 50);
  pmrem.dispose();
  ball.geometry.dispose();
  m.dispose();
  return target;
}
