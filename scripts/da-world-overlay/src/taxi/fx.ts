/**
 * Taxi Rush — arcade effects, all in one place and all cheap:
 *
 * - **Exhaust flame** behind the cab while the turbo or a Crazy Dash pushes it: two additive
 *   cones with a flickering shader (blue-white core, orange tips). 2 draw calls, only when lit.
 * - **Speed lines**: thin streaks around the edge of the view once the cab passes ~70 km/h, the
 *   way arcade racers sell speed. One instanced mesh (1 draw call); off on the "low" tier.
 * - **Shockwave**: a ring that bursts out of the tarmac on a hard landing or a dash.
 * - **Headlight pools**: at night two soft pools of light lead the cab down the road (an additive
 *   decal, no real light: no extra shadow or lighting cost).
 *
 * Nothing here allocates per frame; everything is hidden (and skipped by the renderer) when idle.
 */
import * as THREE from 'three';
import { graded, GRADED_END } from '../core/grade';
import { look } from './look/sky';

const LINES = 44;

export interface FxFrame {
  x: number; y: number; z: number; yaw: number;
  /** Height of the street under the cab (ECYR hills). */
  ground?: number;
  /** Height of the street where the headlight pool lands, 10.5 m ahead. */
  groundAhead?: number;
  /** Forward speed, m/s. */
  speed: number;
  /** 0..1: how hard the turbo/dash is pushing. */
  thrust: number;
  /** 0 day .. 1 night. */
  night: number;
  /** "low" | "medium" | "high" | "ultra". */
  tier: string;
}

export class ArcadeFx {
  readonly group = new THREE.Group();
  private flames: THREE.Mesh[] = [];
  private flameMat: THREE.ShaderMaterial;
  private flameLevel = 0;
  private lines: THREE.InstancedMesh;
  private lineMat: THREE.ShaderMaterial;
  private lineSeed = new Float32Array(LINES * 4);
  private lineLevel = 0;
  private ring: THREE.Mesh;
  private ringMat: THREE.ShaderMaterial;
  private ringT = 9;
  private ringPower = 1;
  private pool: THREE.Mesh;
  private poolMat: THREE.ShaderMaterial;
  private readonly m4 = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  private readonly zAxis = new THREE.Vector3(0, 0, 1);
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private time = 0;

  constructor() {
    /* ---- exhaust flame: a cone pointing backwards, drawn additive ---- */
    const cone = new THREE.ConeGeometry(0.16, 1, 12, 4, true);
    cone.translate(0, 0.5, 0); // base at the pipe (y = 0), tip at y = 1
    cone.rotateX(-Math.PI / 2); // tip towards -z (behind the cab)
    this.flameMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
      uniforms: graded({ uTime: { value: 0 }, uLevel: { value: 0 } }),
      vertexShader: /* glsl */ `
        uniform float uTime; uniform float uLevel;
        varying float vT; varying vec3 vN; varying vec3 vV;
        void main() {
          vT = clamp(-position.z, 0.0, 1.0);
          vec3 p = position;
          float wob = sin(uTime * 61.0 + vT * 9.0) * 0.05 + sin(uTime * 37.0 + vT * 5.0) * 0.04;
          p.xy *= 1.0 + wob * vT;
          p.z *= 0.55 + uLevel * 0.75 + sin(uTime * 47.0) * 0.08 * uLevel;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uLevel;
        varying float vT; varying vec3 vN; varying vec3 vV;
        void main() {
          float rim = pow(abs(dot(vN, vV)), 1.6);
          vec3 core = vec3(0.55, 0.8, 1.6);
          vec3 tip = vec3(1.9, 0.75, 0.18);
          vec3 c = mix(core, tip, smoothstep(0.1, 0.7, vT));
          float a = rim * (1.0 - vT) * (1.0 - vT) * uLevel;
          gl_FragColor = vec4(c * 1.6, a); // additive: the blend multiplies by a
          ${GRADED_END}
        }`,
    });
    for (const side of [-1, 1]) {
      const f = new THREE.Mesh(cone, this.flameMat);
      f.userData.side = side;
      f.frustumCulled = false;
      f.renderOrder = 6;
      this.flames.push(f);
      this.group.add(f);
    }

    /* ---- speed lines: streaks parented to the camera each frame ---- */
    const quad = new THREE.PlaneGeometry(1, 1);
    this.lineMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: graded({ uLevel: { value: 0 } }),
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uLevel; varying vec2 vUv;
        void main() {
          float a = smoothstep(0.0, 0.5, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y)) * (1.0 - abs(vUv.x - 0.5) * 2.0);
          gl_FragColor = vec4(vec3(1.0, 0.97, 0.9), a * uLevel * 0.55);
          ${GRADED_END}
        }`,
    });
    this.lines = new THREE.InstancedMesh(quad, this.lineMat, LINES);
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 20;
    this.lines.visible = false;
    for (let i = 0; i < LINES; i++) this.reseed(i, true);

    /* ---- shockwave ring on the tarmac ---- */
    const ringG = new THREE.RingGeometry(0.6, 1, 48, 1);
    ringG.rotateX(-Math.PI / 2);
    this.ringMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: graded({ uT: { value: 1 }, uPower: { value: 1 } }),
      vertexShader: /* glsl */ `
        varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uT; uniform float uPower; varying vec2 vUv;
        void main() {
          float r = length(vUv - 0.5) * 2.0;
          float band = smoothstep(0.6, 0.85, r) * (1.0 - smoothstep(0.88, 1.0, r));
          float a = band * (1.0 - uT) * (1.0 - uT) * uPower;
          gl_FragColor = vec4(vec3(1.0, 0.92, 0.7), a);
          ${GRADED_END}
        }`,
    });
    this.ring = new THREE.Mesh(ringG, this.ringMat);
    this.ring.visible = false;
    this.ring.renderOrder = 4;
    this.group.add(this.ring);

    /* ---- headlight pools: one additive decal in front of the cab ---- */
    const poolG = new THREE.PlaneGeometry(1, 1);
    poolG.rotateX(-Math.PI / 2);
    this.poolMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: graded({ uNight: { value: 0 } }),
      vertexShader: /* glsl */ `
        varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uNight; varying vec2 vUv;
        float beam(vec2 uv, float cx) {
          // a cone from the bumper (v = 0) widening down the road (v = 1)
          float v = uv.y;
          float w = 0.07 + v * 0.2;
          float d = abs(uv.x - cx) / w;
          return (1.0 - smoothstep(0.15, 1.0, d)) * smoothstep(0.0, 0.12, v) * (1.0 - smoothstep(0.35, 1.0, v));
        }
        void main() {
          float b = max(beam(vUv, 0.38), beam(vUv, 0.62)) + beam(vUv, 0.5) * 0.35;
          float a = b * uNight * 0.42;
          gl_FragColor = vec4(vec3(1.0, 0.9, 0.68), a);
          ${GRADED_END}
          #ifdef TONE_MAPPING
            // straight to the canvas the light is added to a display value, not to light: a faint
            // beam on dark tarmac needs more of it to look the same
            gl_FragColor.a = pow(gl_FragColor.a, 0.6);
          #endif
        }`,
    });
    this.pool = new THREE.Mesh(poolG, this.poolMat);
    this.pool.scale.set(6.5, 1, 16);
    this.pool.visible = false;
    this.pool.renderOrder = 3;
    this.group.add(this.pool);
  }

  /** The speed lines live in front of the camera; put them in the scene once. */
  get speedLines(): THREE.InstancedMesh { return this.lines; }

  /** A ring bursts out of the road at (x, z). */
  shock(x: number, z: number, power = 1, y = 0): void {
    this.ring.position.set(x, 0.06 + y, z);
    this.ringT = 0;
    this.ringPower = Math.max(0.3, Math.min(1.3, power));
    this.ring.visible = true;
  }

  private reseed(i: number, anywhere: boolean): void {
    const o = i * 4;
    // polar position around the view axis, kept away from the middle (the cab sits there)
    const a = Math.random() * Math.PI * 2;
    const r = 0.55 + Math.random() * 0.6;
    this.lineSeed[o] = Math.cos(a) * r * 1.6; // x (screen-ish units at depth 1)
    this.lineSeed[o + 1] = Math.sin(a) * r;
    this.lineSeed[o + 2] = anywhere ? -2 - Math.random() * 14 : -14 - Math.random() * 3; // depth
    this.lineSeed[o + 3] = 0.6 + Math.random() * 0.8; // length factor
  }

  update(dt: number, f: FxFrame, camera: THREE.PerspectiveCamera): void {
    this.time += dt;
    const sp = Math.abs(f.speed);
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), rx = fz, rz = -fx;

    /* flame */
    const wantFlame = f.thrust > 0.02 && f.speed > 1 ? Math.min(1, f.thrust) : 0;
    this.flameLevel += (wantFlame - this.flameLevel) * Math.min(1, dt * (wantFlame > this.flameLevel ? 18 : 7));
    const flameOn = this.flameLevel > 0.02;
    this.flameMat.uniforms.uTime.value = this.time;
    this.flameMat.uniforms.uLevel.value = this.flameLevel;
    for (const fl of this.flames) {
      fl.visible = flameOn;
      if (!flameOn) continue;
      const side = fl.userData.side as number;
      fl.position.set(f.x - fx * 2.3 + rx * side * 0.42, f.y + 0.38, f.z - fz * 2.3 + rz * side * 0.42);
      fl.rotation.set(0, f.yaw, 0);
      const k = 0.85 + Math.random() * 0.3;
      fl.scale.set(k, k, 1);
    }

    /* speed lines */
    const wantLines = f.tier === 'low' ? 0 : Math.max(0, Math.min(1, (sp - 19) / 14)) * (0.6 + f.thrust * 0.6);
    this.lineLevel += (wantLines - this.lineLevel) * Math.min(1, dt * 5);
    this.lineMat.uniforms.uLevel.value = this.lineLevel;
    this.lines.visible = this.lineLevel > 0.02;
    if (this.lines.visible) {
      const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
      const rush = sp * (1.4 + f.thrust);
      for (let i = 0; i < LINES; i++) {
        const o = i * 4;
        this.lineSeed[o + 2] += rush * dt;
        if (this.lineSeed[o + 2] > -1.2) this.reseed(i, false);
        const zc = this.lineSeed[o + 2];
        const len = (1.5 + sp * 0.12) * this.lineSeed[o + 3];
        // place in camera space: x/y spread scales with depth so the streaks fan out from the centre
        this.v.set(this.lineSeed[o] * -zc * tan * camera.aspect / 1.6, this.lineSeed[o + 1] * -zc * tan, zc);
        this.v.applyMatrix4(camera.matrixWorld);
        // a thin quad lying along the view direction (+y onto -z), turned about the view axis so
        // its width runs round the circle and its face looks back at the camera
        const ang = Math.atan2(this.lineSeed[o + 1], this.lineSeed[o] / 1.6) + Math.PI / 2;
        this.q.setFromAxisAngle(this.zAxis, ang).multiply(this.qx).premultiply(camera.quaternion);
        this.s.set(0.035 + (-zc) * 0.004, len, 1);
        this.m4.compose(this.v, this.q, this.s);
        this.lines.setMatrixAt(i, this.m4);
      }
      this.lines.instanceMatrix.needsUpdate = true;
    }

    /* shockwave */
    if (this.ring.visible) {
      this.ringT += dt / 0.55;
      if (this.ringT >= 1) this.ring.visible = false;
      else {
        const r = 1.5 + this.ringT * 7.5;
        this.ring.scale.set(r, 1, r);
        this.ringMat.uniforms.uT.value = this.ringT;
        this.ringMat.uniforms.uPower.value = this.ringPower;
      }
    }

    /* headlight pools */
    const night = Math.max(0, Math.min(1, (f.night - 0.25) / 0.5));
    const gnd = f.ground ?? 0;
    this.pool.visible = !look.on && night > 0.02 && f.y - gnd < 0.4;
    if (this.pool.visible) {
      this.poolMat.uniforms.uNight.value = night;
      const ga = f.groundAhead ?? gnd;
      this.pool.position.set(f.x + fx * 10.5, 0.04 + ga + (f.y - gnd) * 0.5, f.z + fz * 10.5);
      this.pool.rotation.set(Math.atan2(ga - gnd, 10.5), f.yaw + Math.PI, 0, 'YXZ');
    }
  }

  /** Everything off (between shifts). */
  reset(): void {
    this.flameLevel = 0; this.lineLevel = 0; this.ringT = 9;
    for (const fl of this.flames) fl.visible = false;
    this.lines.visible = false; this.ring.visible = false; this.pool.visible = false;
  }

  dispose(): void {
    this.flames[0].geometry.dispose();
    this.flameMat.dispose();
    this.lines.geometry.dispose(); this.lineMat.dispose(); this.lines.dispose();
    this.ring.geometry.dispose(); this.ringMat.dispose();
    this.pool.geometry.dispose(); this.poolMat.dispose();
  }
}
