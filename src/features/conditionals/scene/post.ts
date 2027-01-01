/* One HDR picture, one half-size bloom and one final pass: haze, tone, edges,
   vignette and grain together. No multisampling, so it is safe on iOS. The
   half-float chain follows the game-creator skill's engine:
   Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) – MIT */
import * as THREE from 'three';
import { LAMPS, LAMP_GLSL, type Uniforms } from './materials';

const TRI = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const VERT = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines = {}) =>
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false });
const DEPTH = 'uniform sampler2D uDepth; uniform vec2 uNearFar; float eye(vec2 uv){ float d=texture2D(uDepth,uv).r; return uNearFar.x*uNearFar.y/(uNearFar.y-d*(uNearFar.y-uNearFar.x)); }';

export interface Look { exposure: number; bloom: number; haze: number; vignette: number; grain: number; alarm: number; warm: number }

export class Post {
  main: THREE.WebGLRenderTarget;
  grab: THREE.WebGLRenderTarget | null = null;
  private mips: THREE.WebGLRenderTarget[] = [];
  private scene = new THREE.Scene();
  private quad = new THREE.Mesh(TRI);
  private cam = new THREE.Camera();
  private down: THREE.ShaderMaterial;
  private up: THREE.ShaderMaterial;
  private copy: THREE.ShaderMaterial;
  private final: THREE.ShaderMaterial;
  look: Look = { exposure: 0.76, bloom: 0.38, haze: 1, vignette: 0.5, grain: 0.028, alarm: 0, warm: 0 };

  constructor(private renderer: THREE.WebGLRenderer, u: Uniforms, private levels: number, refraction: boolean, private fine: boolean) {
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const half = { type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false } as const;
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    if (refraction) this.grab = new THREE.WebGLRenderTarget(4, 4, half);
    for (let i = 0; i < levels; i++) this.mips.push(new THREE.WebGLRenderTarget(4, 4, half));
    this.copy = pass(`${DEPTH} uniform sampler2D t; varying vec2 vUv; void main(){ gl_FragColor=vec4(min(texture2D(t,vUv).rgb,vec3(4.)),eye(vUv)); }`,
      { t: { value: null }, uDepth: { value: null }, uNearFar: { value: new THREE.Vector2(1, 100) } });
    this.down = pass(`uniform sampler2D t; uniform vec2 px; uniform float cut; varying vec2 vUv;
      vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(14.)); if(cut>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(cut,cut*1.7,l); c/=1.+.12*l; } return c; }
      void main(){ gl_FragColor=vec4((s(vec2(-1.))+s(vec2(1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.)))*.17+s(vec2(0.))*.32,1.); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0 } });
    this.up = pass(`uniform sampler2D t; uniform vec2 px; uniform float gain; varying vec2 vUv;
      void main(){ vec3 c=texture2D(t,vUv).rgb*4.; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?1.:-1.,(i==0||i==2)?1.:-1.); c+=texture2D(t,vUv+o*px).rgb*2.+texture2D(t,vUv+vec2(o.x*(i==0||i==3?1.5:0.),o.y*(i==0||i==3?0.:1.5))*px).rgb; } gl_FragColor=vec4(c/16.*gain,1.); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, gain: { value: 1 } });
    this.up.blending = THREE.CustomBlending;
    this.up.blendSrc = this.up.blendDst = THREE.OneFactor;
    this.final = pass(/* glsl */ `
      ${DEPTH} uniform sampler2D t,b; uniform vec2 px; uniform mat4 uUnproject; uniform vec3 uEye,uFwd; uniform float uTime;
      uniform float exposure,bloom,haze,vignette,grain,alarm,warm; varying vec2 vUv;
      ${LAMP_GLSL}
      float L(vec3 c){ c=min(c*exposure,vec3(8.)); return sqrt(dot(c/(1.+c),vec3(.3,.59,.11))); }
      vec3 S(vec2 uv){ return texture2D(t,uv).rgb; }
      vec3 tone(vec3 c){ // filmic shoulder with a gentle toe; keeps lamp colour instead of burning to white
        c=max(c-.0052,0.); vec3 k=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); float l=dot(k,vec3(.25,.66,.09)); return clamp(mix(vec3(l),k,1.06),0.,1.); }
      void main(){
        vec2 uv=vUv;
        // edges first: slide the sample along the edge it finds
        float n=L(S(uv+vec2(0.,px.y))), s=L(S(uv-vec2(0.,px.y))), e=L(S(uv+vec2(px.x,0.))), w=L(S(uv-vec2(px.x,0.))); vec3 m0=S(uv); float m=L(m0);
        float lo=min(m,min(min(n,s),min(e,w))), hi=max(m,max(max(n,s),max(e,w)));
        #ifdef FINE
          float ne=L(S(uv+px)), sw=L(S(uv-px)), nw=L(S(uv+vec2(-px.x,px.y))), se=L(S(uv+vec2(px.x,-px.y)));
          vec2 dir=vec2(-((nw+ne)-(sw+se)),((nw+sw)-(ne+se)));
        #else
          vec2 dir=vec2(-(n-s),(w-e))*2.;
        #endif
        vec3 c=m0;
        if(hi-lo>max(.035,hi*.11)){
          float r=1./(min(abs(dir.x),abs(dir.y))+.03); dir=clamp(dir*r,-6.,6.)*px;
          vec3 A=.5*(min(S(uv-dir*.17),vec3(9.))+min(S(uv+dir*.17),vec3(9.))), B=A*.5+.25*(min(S(uv-dir*.5),vec3(9.))+min(S(uv+dir*.5),vec3(9.)));
          float lb=L(B); c=(lb<lo||lb>hi)?A:B;
        }
        // haze with height, brighter where the moon stands behind it, and glowing around the lamps
        vec4 h=uUnproject*vec4(vUv*2.-1.,1.,1.); vec3 ray=normalize(h.xyz/h.w-uEye); float cosv=max(dot(ray,uFwd),.2);
        float z=eye(vUv), d=min(z/cosv,170.); vec3 P=uEye+ray*d;
        float fall=.16, y0=uEye.y, dy=ray.y*fall; float dens=.0135*exp(-(y0-1.)*fall)*(abs(dy)>1e-4?(1.-exp(-d*dy))/dy:d)+.0042*max(d-18.,0.);
        float back=smoothstep(-12.,-26.,P.z); dens+=back*.16;
        vec3 mist=mix(vec3(.010,.011,.008),mix(vec3(.062,.074,.056),vec3(.045,.125,.128),back),smoothstep(10.,46.,d)*.65+.35*back);
        float k=1.-exp(-dens*haze); c=mix(c,mist,k);
        vec3 halo=vec3(0.);
        for(int i=0;i<LAMPS_N;i++){ vec3 q=vec3(uLampA[i].x,.5*(uLampA[i].y+uLampB[i]),uLampA[i].z)-uEye; float along=dot(q,ray), off=sqrt(max(dot(q,q)-along*along,.0))+.32;
          halo+=uLampC[i]*uHaze[i]*(atan((d-along)/off)+atan(along/off))/off*uLampA[i].w*(uLampB[i]-uLampA[i].y+.3); }
        c+=halo*.0105*haze;
        c+=texture2D(b,vUv).rgb*bloom;
        c*=exposure; vec2 v=(vUv-.5)*vec2(1.05,1.); float vg=1.-vignette*smoothstep(.16,.62,dot(v,v)*1.45);
        c*=vg; c+=vec3(.16,.012,.006)*alarm*smoothstep(.05,.5,dot(v,v))+vec3(.10,.055,.016)*warm*smoothstep(.55,.0,dot(v,v));
        c=tone(c); float l=dot(c,vec3(.3,.59,.11));
        c=mix(c*vec3(1.035,1.,.93),c*vec3(1.05,1.,.92),smoothstep(.04,.5,l)); // olive shade, warm light; the blue is only in the sea
        c*=1.-.49*smoothstep(.40,1.,l); // lamps stay below paper white, so the labels win
        c=pow(c,vec3(1./2.12));
        float g=fract(sin(dot(gl_FragCoord.xy+fract(uTime*7.)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;
        c+=g*grain*(1.-.6*l);
        gl_FragColor=vec4(c,1.);
      }`.replaceAll('LAMPS_N', String(LAMPS.length)).replace('uniform float uTime;', `uniform float uTime,uHaze[${LAMPS.length}];`), {
      t: { value: null }, b: { value: null }, uDepth: { value: null }, uNearFar: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() },
      uUnproject: { value: new THREE.Matrix4() }, uEye: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3() }, uHaze: { value: LAMPS.map((l) => l.haze) },
      uTime: u.uTime, uLampA: u.uLampA, uLampB: u.uLampB, uLampC: u.uLampC,
      exposure: { value: 1 }, bloom: { value: 1 }, haze: { value: 1 }, vignette: { value: 0 }, grain: { value: 0 }, alarm: { value: 0 }, warm: { value: 0 },
    }, this.fine ? { FINE: '' } : {});
  }
  setSize(w: number, h: number) {
    this.main.setSize(w, h);
    this.grab?.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    this.mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }
  private run(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.scene, this.cam);
  }
  /** Keeps a small copy of what is under the water, with its distance. */
  takeGrab(camera: THREE.PerspectiveCamera) {
    if (!this.grab) return;
    const u = this.copy.uniforms;
    u.t.value = this.main.texture; u.uDepth.value = this.main.depthTexture; u.uNearFar.value.set(camera.near, camera.far);
    this.run(this.copy, this.grab);
  }
  finish(camera: THREE.PerspectiveCamera) {
    const d = this.down.uniforms, p = this.up.uniforms;
    this.mips.forEach((m, i) => {
      const from = i ? this.mips[i - 1] : this.main;
      d.t.value = from.texture; d.px.value.set(1 / from.width, 1 / from.height); d.cut.value = i ? 0 : 1.7;
      this.run(this.down, m);
    });
    for (let i = this.levels - 1; i > 0; i--) {
      p.t.value = this.mips[i].texture; p.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); p.gain.value = 0.85;
      this.run(this.up, this.mips[i - 1]);
    }
    const f = this.final.uniforms;
    f.t.value = this.main.texture; f.b.value = this.mips[0].texture; f.uDepth.value = this.main.depthTexture;
    f.uNearFar.value.set(camera.near, camera.far); f.px.value.set(1 / this.main.width, 1 / this.main.height);
    f.uUnproject.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    f.uEye.value.setFromMatrixPosition(camera.matrixWorld);
    camera.getWorldDirection(f.uFwd.value);
    for (const [k, v] of Object.entries(this.look)) f[k].value = v;
    this.run(this.final, null);
  }
  dispose() {
    this.main.depthTexture?.dispose();
    [this.main, this.grab, ...this.mips].forEach((t) => t?.dispose());
    [this.copy, this.down, this.up, this.final].forEach((m) => m.dispose());
    TRI.dispose();
  }
}
