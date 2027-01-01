/* Small life of the room, in two draws: bubbles, drops and dust as points, and breaths of steam. Everything moves in the
   vertex shader, from one clock. With less motion, nothing of this travels: only the dust stays, still. */
import * as THREE from 'three';
import { random } from '../../../scene/builder';
import { LAMP_GLSL, type Uniforms } from '../../../scene/materials';
import { DIVE } from '../physics/motion';
import { LAMPS } from './layout';
import { bedAt } from './tank';

/** Pipes that drip (x, y, z), and valves that breathe (x, y, z, size). The floor draws rings where the drops fall. */
export const DRIPS = [[0.63, 2.55, -4.9], [3.0, 5.35, 1.78]] as const;
const VENTS = [[2.07, 6.45, -4.5, 0.85], [-8.55, 1.75, -4.4, 0.7]] as const, AIR = [[4.55, -1.4, 0.16], [10.1, -1.2, 0.2], [9.5, -2.7, 0.1], [5.2, -2.6, 0.1]] as const;
export function createFx(u: Uniforms, amount: number, uCalm: { value: number }, uStir: { value: number }) {
  const uPx = { value: 800 }, group = new THREE.Group(), r = random(31), p: number[] = [], s: number[] = [], kind: number[] = [], spots = LAMPS.filter((l) => l.group !== 'sea');
  const put = (x: number, y: number, z: number, k: number) => { p.push(x, y, z); s.push(r(), r(), r(), r()); kind.push(k); };
  for (let k = 0; k < Math.round(110 * amount); k++) { const [x, z, w] = AIR[k % AIR.length]; put(x + (r() - 0.5) * w * 2, bedAt(x, z) + 0.05, z + (r() - 0.5) * w * 2, 0); } for (const [x, y, z] of DRIPS) for (let k = 0; k < 3; k++) put(x, y, z, 1); for (let k = 0; k < Math.round(150 * amount); k++) { const l = spots[k % spots.length]; put(l.x + (r() - 0.5) * 4, (l.y0 + l.y1) / 2 + (r() - 0.5) * 3.4, l.z + 1 + (r() - 0.5) * 3.4, 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(s, 4)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1));
  const lampU = { uLampA: u.uLampA, uLampB: u.uLampB, uLampC: u.uLampC }, points = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: u.uTime, uPx, uCalm, uStir, ...lampU },
    vertexShader: `attribute vec4 s; attribute float kind; uniform float uTime,uPx,uCalm,uStir; varying vec4 vC; varying float vK; ${LAMP_GLSL}
      void main(){ vec3 q=position; float size=0.; vK=kind; vC=vec4(0.);
        if(kind<.5){ float rise=${DIVE.water.toFixed(2)}-q.y, v=.55+.75*s.y, t=fract(s.x+uTime*v/rise); q.y+=rise*t; q.x+=sin(uTime*2.3+s.z*40.)*.05*(1.+t)+(s.w-.5)*.35*t; q.z+=cos(uTime*1.9+s.w*50.)*.05; size=(.05+.09*s.y*s.z)*(.7+.5*t); vC=vec4(.16,.44,.38,(1.-uCalm)*.75*smoothstep(0.,.06,t)*smoothstep(1.,.96,t)*step(s.w,.62+.5*uStir)); }
        else if(kind<1.5){ float t=mod(uTime+s.x*5.+s.y*3.,3.2+2.*s.z), fall=.5*9.8*t*t; q.y-=fall; size=.035; vC=vec4(.62,.80,.70,(1.-uCalm)*.9*step(.02,q.y)); }
        else { q+=(1.-uCalm)*vec3(sin(uTime*.13+s.x*40.),sin(uTime*.09+s.y*50.)-.2,cos(uTime*.11+s.z*60.))*.5; size=.014+.018*s.y; vC=vec4(min(lampLight(q),vec3(1.2))*.30+vec3(.02,.025,.02),.35+.3*s.z); }
        vec4 m=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*m; gl_PointSize=vC.a<.02?0.:clamp(size*uPx/-m.z,1.,18.); }`,
    fragmentShader: 'varying vec4 vC; varying float vK; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=length(q); if(d>1.) discard; if(vK<.5){ float rim=smoothstep(.45,.92,d)*smoothstep(1.,.90,d), hot=smoothstep(.34,.05,length(q-vec2(-.35,-.42))); gl_FragColor=vec4(vC.rgb*(.5+rim)+hot*vec3(.22,.34,.30),vC.a*(.18+.6*rim+.5*hot)); } else gl_FragColor=vec4(vC.rgb,vC.a*(1.-d*d)); }',
  })); points.frustumCulled = false; points.renderOrder = 1; points.name = 'motes'; group.add(points);
  const puffs = Math.max(5, Math.round(13 * amount)) * VENTS.length, quad = new THREE.InstancedBufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]); quad.setAttribute('s', new THREE.InstancedBufferAttribute(Float32Array.from({ length: puffs * 4 }, random(9)), 4)); quad.instanceCount = puffs;
  const steam = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: u.uTime, uFoamTex: u.uFoamTex, uVent: { value: VENTS.map((v) => new THREE.Vector4(...v)) }, ...lampU },
    vertexShader: `attribute vec4 s; uniform float uTime; uniform vec4 uVent[${VENTS.length}]; varying vec2 q; varying float a,vS; varying vec3 vC; ${LAMP_GLSL}
      void main(){ int k=gl_InstanceID%${VENTS.length}; float big=uVent[k].w, t=fract(s.x+uTime*(.16+.06*s.y)), breath=smoothstep(-.2,.7,sin(uTime*.55+float(k)*2.4)); vec3 p=uVent[k].xyz+vec3((s.z-.5)*.35+sin(t*4.+s.w*6.)*.22*t,t*1.7,(s.w-.5)*.2+t*.35)*big;
        a=smoothstep(0.,.10,t)*pow(1.-t,1.4)*.30*(.25+.75*breath); vC=vec3(.20,.22,.18)*(.6+min(lampLight(p),vec3(1.))*.7); q=position.xy; vS=s.y*7.+t*.25; vec4 m=viewMatrix*vec4(p,1.); m.xy+=position.xy*(.16+t*.55)*big; gl_Position=projectionMatrix*m; }`,
    fragmentShader: 'uniform sampler2D uFoamTex; varying vec2 q; varying float a,vS; varying vec3 vC; void main(){ float d=dot(q,q); if(d>1.) discard; float n=texture2D(uFoamTex,q*.16+vS).b; gl_FragColor=vec4(vC*(.55+.9*n),a*(1.-d)*(1.-d)*smoothstep(.10,.7,n)); }',
  })); steam.frustumCulled = false; steam.renderOrder = 6; steam.userData.skin = true; steam.name = 'steam'; group.add(steam);
  return { group, uPx, /** Called when the setting of less motion changes. */ still(on: boolean) { steam.visible = !on; } };
}
