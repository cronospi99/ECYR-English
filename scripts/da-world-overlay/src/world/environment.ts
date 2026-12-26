import * as THREE from "three";
import { graded, GRADED_END } from "../core/grade";
import { sunState } from "../core/post";
import { interiorUniforms } from "../city/pbr";
import { PALETTE } from "../city/palette";
import type { SkySample } from "../city/daynight";
import { ShadowCache } from "./shadowcache";

/**
 * Sky, light and air over the city.
 *
 * The island version of this file was one fixed golden afternoon: hand-picked
 * sky colours, a sun bolted at one angle, and a grade that turned the whole
 * thing warm. The city brings a clock with it, so every one of those numbers is
 * now a function of the hour — but the *shapes* are the island's, and they are
 * why the picture still reads as a painting rather than a simulation:
 *
 *   - a genuinely coloured sky dome with a drifting cloud sheet and a bright
 *     haze band sitting exactly on the skyline;
 *   - fog in the horizon colour, close enough that distance dissolves;
 *   - indirect light that *colours* the shadows instead of only darkening
 *     them, which is what stops a low-poly city looking like flat plastic;
 *   - and, on top of both, a pre-filtered environment map so every surface
 *     picks up sky from above and ground bounce from below.
 */

/** Far enough for the towers and the woodland belt, near enough to stay cheap. */
export const CAMERA_NEAR = 0.25;
export const CAMERA_FAR = 320;

export interface Environment {
  sun: THREE.DirectionalLight;
  sky: THREE.Mesh;
  /** Re-tint everything from one sample of the clock. */
  apply(sample: SkySample): void;
  /** Per-frame: keeps the dome, the stars and the shadow box on the player. */
  follow(elapsed: number, target: THREE.Vector3): void;
  /**
   * Dec 2026: what stands still for good (it must not cast by itself). Its shadows are kept in a
   * map of their own (world/shadowcache.ts); null, and the light follows its target every frame
   * and draws everything, as before (Taxi Rush).
   */
  setStill(casters: THREE.BufferGeometry[] | null): void;
  /** Resize the sun's shadow map when the quality tier changes. */
  setShadowQuality(size: number, radius: number): void;
  /**
   * Dec 2026: stop drawing the sun's shadows, and draw them again. The lights keep their shape, so
   * no material is compiled anew (switching `castShadow` off recompiles the whole city in play).
   */
  pauseShadows(paused: boolean): void;
  /**
   * ECYR rebuild: live reflections. 0 keeps the painted sky dome; otherwise the
   * cube face size of a probe that photographs the city around the player.
   */
  setReflections(size: number): void;
  /** ECYR perf: refresh the reflection probe at most every `seconds`, or after moving `metres`. */
  setProbeCadence(seconds: number, metres: number): void;
  /** ECYR perf: shrink the sky dome and stars to fit a shorter camera far plane. */
  setDomeScale(k: number): void;
}

/* ------------------------------------------------------------------ *
 * Sky                                                                 *
 * ------------------------------------------------------------------ */

function createSky(): THREE.Mesh {
  const geometry = new THREE.SphereGeometry(CAMERA_FAR * 0.9, 40, 24);

  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: graded({
      uColorHorizon: { value: new THREE.Color("#caf0fe") },
      uColorHorizonOverlay: { value: new THREE.Color("#d8eeff") },
      uColorSky: { value: new THREE.Color("#248fd5") },
      uColorClouds: { value: new THREE.Color("#ffe5c4") },
      /** Clouds thin out at night; at 0 the sheet disappears entirely. */
      uCloudAmount: { value: 0.85 },
      uTime: { value: 0 },
      /** ECYR rebuild: a real sun in the sky — the disc, its halo and its glints. */
      uSunDir: { value: new THREE.Vector3(-0.55, 1, 0.42).normalize() },
      uSunColor: { value: new THREE.Color(0, 0, 0) },
    }),
    vertexShader: /* glsl */ `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize( position );
        // on the far plane, and drawn after everything solid: only the sky one can see is painted
        gl_Position = ( projectionMatrix * modelViewMatrix * vec4( position, 1.0 ) ).xyww;
        gl_Position.z *= 0.999999;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorHorizon;
      uniform vec3 uColorHorizonOverlay;
      uniform vec3 uColorSky;
      uniform vec3 uColorClouds;
      uniform float uCloudAmount;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;

      varying vec3 vDirection;

      float hash( vec2 p ) {
        return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453123 );
      }

      float noise( vec2 p ) {
        vec2 i = floor( p );
        vec2 f = fract( p );
        vec2 u = f * f * ( 3.0 - 2.0 * f );
        return mix(
          mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), u.x ),
          mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + vec2( 1.0, 1.0 ) ), u.x ),
          u.y
        );
      }

      float fbm( vec2 p ) {
        float value = 0.0;
        float amplitude = 0.5;
        for ( int i = 0; i < 5; i++ ) {
          value += noise( p ) * amplitude;
          p *= 2.03;
          amplitude *= 0.5;
        }
        return value;
      }

      float fit( float v, float a, float b, float c, float d ) {
        return clamp( ( v - a ) / ( b - a ), 0.0, 1.0 ) * ( d - c ) + c;
      }

      void main() {
        float h = vDirection.y;

        float t = fit( h, -0.2, 0.35, 0.0, 1.0 );
        t = t * t * ( 3.0 - 2.0 * t );
        vec3 color = mix( uColorHorizon, uColorSky, t );

        vec2 cloudUv = vDirection.xz / max( abs( h ) + 0.18, 0.001 );
        float clouds = fbm( cloudUv * 0.55 + vec2( uTime * 0.006, uTime * 0.003 ) );
        clouds = smoothstep( 0.48, 0.86, clouds ) * smoothstep( -0.02, 0.22, h );
        color = mix( color, uColorClouds, clouds * uCloudAmount );

        color = mix( color, uColorHorizonOverlay, fit( h, -0.04, 0.07, 1.0, 0.0 ) );

        // The sun: an HDR disc (bright enough to bloom and to glint in every
        // reflection), a tight corona and a wide warm haze; clouds dim it.
        float cosA = dot( normalize( vDirection ), normalize( uSunDir ) );
        float disc = smoothstep( 0.99965, 0.99985, cosA );
        float corona = pow( max( cosA, 0.0 ), 900.0 );
        float haze = pow( max( cosA, 0.0 ), 12.0 );
        float above = smoothstep( -0.05, 0.02, h );
        // (Dec 2026: the flare round it used to be a lens effect of the last pass)
        float flare = pow( max( cosA, 0.0 ), 160.0 );
        color += uSunColor * above * ( disc * 9.0 * ( 1.0 - clouds * 0.7 ) + corona * 0.9 + flare * 0.16 + haze * 0.018 );

        gl_FragColor = vec4( color, 1.0 );
        ${GRADED_END}
        // a step of dither: eight bits are not enough for a clean gradient
        gl_FragColor.rgb += ( hash( gl_FragCoord.xy ) - 0.5 ) / 255.0;
      }
    `,
  });

  const sky = new THREE.Mesh(geometry, material);
  sky.name = "sky";
  sky.frustumCulled = false;
  sky.renderOrder = 1000;
  return sky;
}

/** A dome of stars, invisible by day and faded in after dusk. */
function createStars(): THREE.Points {
  const count = 1100;
  const pos = new Float32Array(count * 3);
  let seed = 20260812;
  const rnd = (): number => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    // Upper hemisphere only — stars below the horizon are wasted vertices.
    const theta = rnd() * Math.PI * 2;
    const y = 0.05 + rnd() * 0.95;
    const r = Math.sqrt(1 - y * y);
    pos[i * 3] = Math.cos(theta) * r * 260;
    pos[i * 3 + 1] = y * 260;
    pos[i * 3 + 2] = Math.sin(theta) * r * 260;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: "#eaf2ff",
      size: 1.6,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
  );
  stars.renderOrder = -999;
  stars.frustumCulled = false;
  stars.visible = false;
  return stars;
}

/* ------------------------------------------------------------------ *
 * Indirect light                                                      *
 * ------------------------------------------------------------------ */

/**
 * Pre-filter a miniature street into an environment map.
 *
 * One call at boot, and every surface in the city gets soft directional ambient for free, and
 * chrome and glass something to show. Dec 2026: it is what low and medium keep for good (the live
 * probe is for the stronger tiers), so it is a small painted street now — a sky that pales
 * towards the horizon, a warm sun, blocks of buildings against it and a grey ground — instead of
 * a blue bowl on a lawn, which turned every wall in the shade green.
 */
function paintStreet(pmrem: THREE.PMREMGenerator, size = 256): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene(), junk: { dispose(): void }[] = [];
  const dome = new THREE.SphereGeometry(40, 32, 24), p = dome.attributes.position, col = new Float32Array(p.count * 3);
  const c = new THREE.Color(), zenith = new THREE.Color("#5d9fdc"), pale = new THREE.Color("#cfdfe8"), ground = new THREE.Color("#7f7a72"), sun = new THREE.Vector3(-0.5, 0.62, 0.42).normalize(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    if (v.y < -0.02) c.copy(ground).multiplyScalar(0.85); else c.copy(pale).lerp(zenith, Math.min(1, Math.pow(Math.max(0, v.y), 0.6) * 1.15));
    const s = Math.pow(Math.max(0, v.dot(sun)), 24);
    col[i * 3] = c.r + s * 2.6; col[i * 3 + 1] = c.g + s * 2.2; col[i * 3 + 2] = c.b + s * 1.5;
  }
  dome.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const sky = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(dome, sky)); junk.push(dome, sky);
  // the street's two sides, in the greys and sands of the city
  const box = new THREE.BoxGeometry(1, 1, 1); junk.push(box);
  const walls = ["#8d8478", "#6e7883", "#a08e76", "#59626d", "#94897c", "#7a6f66"].map((h) => { const m = new THREE.MeshBasicMaterial({ color: h }); junk.push(m); return m; });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2, h = 7 + ((i * 7) % 5) * 2.6, m = new THREE.Mesh(box, walls[i % walls.length]);
    m.position.set(Math.cos(a) * 24, h / 2 - 1, Math.sin(a) * 24); m.scale.set(8, h, 8); m.rotation.y = -a; envScene.add(m);
  }
  const out = pmrem.fromScene(envScene, 0.015, 1, 100, { size });
  for (const j of junk) j.dispose();
  return out;
}

function buildEnvironmentMap(renderer: THREE.WebGLRenderer, scene: THREE.Scene): void {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = paintStreet(pmrem).texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
}

/* ------------------------------------------------------------------ *
 * The whole thing                                                     *
 * ------------------------------------------------------------------ */

/** Half-width of the sun's shadow box. Big enough for a block and its towers. */
const SHADOW_EXTENT = 44;
/** How dark the sun's shadows are: they sit over the ambient light, they do not replace it. */
const SHADOW_DEPTH = 0.82;

export function createEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
): Environment {
  scene.fog = new THREE.Fog(new THREE.Color("#dbe9f3"), 26, 130);
  scene.background = new THREE.Color("#dbe9f3");

  const sky = createSky();
  scene.add(sky);
  const stars = createStars();
  scene.add(stars);

  // The city sits on an endless lawn: without it the blocks look like a model
  // on a table instead of a place that continues past the horizon.
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(1600, 1600).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: PALETTE.grassDark, roughness: 1 }),
  );
  lawn.position.y = -0.09;
  lawn.name = "lawn";
  scene.add(lawn);

  // Indirect light is what *colours* the shadows: where the sun is blocked,
  // this is all that is left. Hue in the shadow rather than only darkness is
  // the difference between an illustration and a render.
  const hemi = new THREE.HemisphereLight("#dff0ff", "#86a06a", 0.32);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight("#ffffff", 0.05);
  scene.add(ambient);

  const sun = new THREE.DirectionalLight("#fff2dc", 2.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 220;
  sun.shadow.camera.left = -SHADOW_EXTENT;
  sun.shadow.camera.right = SHADOW_EXTENT;
  sun.shadow.camera.top = SHADOW_EXTENT;
  sun.shadow.camera.bottom = -SHADOW_EXTENT;
  sun.shadow.normalBias = 0.05;
  sun.shadow.bias = -0.0005;
  sun.shadow.radius = 2;
  // A tight frustum is worth more than a big map: the same texels spread over
  // one block instead of the whole city is the difference between a shadow with
  // an edge and a shadow with a staircase.
  // Shadows sit *over* the ambient rather than replacing it, so they stay
  // coloured and never crush to black.
  sun.shadow.intensity = SHADOW_DEPTH;
  scene.add(sun, sun.target);

  buildEnvironmentMap(renderer, scene);

  const skyMaterial = sky.material as THREE.ShaderMaterial;
  const starMaterial = stars.material as THREE.PointsMaterial;
  const lawnMaterial = lawn.material as THREE.MeshStandardMaterial;
  const lawnDay = new THREE.Color(PALETTE.grassDark);
  const lawnNight = new THREE.Color("#2c3a3a");
  const cloudWarm = new THREE.Color("#fff0d4");
  const nightBounce = new THREE.Color("#b8803f"), nightSky = new THREE.Color("#8f8078");
  const fog = scene.fog as THREE.Fog;
  const sunDirection = new THREE.Vector3(-0.55, 1, 0.42);
  const snapRight = new THREE.Vector3(), snapUp = new THREE.Vector3(), snapAt = new THREE.Vector3();

  // Keep the shadow frustum glued to the player, so the whole map is spent on what is on screen.
  // ECYR quality: snap the frustum to whole shadow texels across the light's view, so
  // the shadow edges stay still instead of crawling while the car moves.
  const placeSun = (target: THREE.Vector3, dir: THREE.Vector3): void => {
    const d = SHADOW_EXTENT * 1.4;
    const texel = (2 * SHADOW_EXTENT) / Math.max(1, sun.shadow.mapSize.x);
    snapRight.set(dir.z, 0, -dir.x);
    if (snapRight.lengthSq() < 1e-6) snapRight.set(1, 0, 0);
    snapRight.normalize();
    snapUp.crossVectors(dir, snapRight).normalize();
    snapAt.set(target.x, 0, target.z);
    const r = snapAt.dot(snapRight), u = snapAt.dot(snapUp);
    snapAt.addScaledVector(snapRight, Math.round(r / texel) * texel - r).addScaledVector(snapUp, Math.round(u / texel) * texel - u);
    sun.position.set(snapAt.x + dir.x * d, snapAt.y + Math.max(6, dir.y * d), snapAt.z + dir.z * d);
    sun.target.position.copy(snapAt);
    sun.target.updateMatrixWorld();
  };
  let still: ShadowCache | null = null;

  /* ---- ECYR rebuild: a reflection probe ----
   * A cube camera a few metres above the player photographs the real city —
   * buildings, sky, sun, cars — and PMREM turns it into the environment every
   * PBR material reflects and is lit by. Glass, car paint and chrome show the
   * actual street, at the actual time of day. It is refreshed every couple of
   * seconds, and sooner when the player has moved a block. */
  let probeSize = 0;
  let probeTarget: THREE.WebGLCubeRenderTarget | null = null;
  let probeCam: THREE.CubeCamera | null = null;
  let probePmrem: THREE.PMREMGenerator | null = null;
  let probeOut: THREE.WebGLRenderTarget | null = null;
  const domeEnvironment = scene.environment;
  const probeAt = new THREE.Vector3(1e9, 0, 0);
  let probeAge = 1e9;
  let lastElapsed = 0;
  // ECYR perf: how stale the reflections may get. A taxi crosses a block a second, so chasing
  // "every 18 m" re-photographed the city all the time (six extra city renders + PMREM per refresh).
  let probeEvery = 2.5, probeMove = 18;
  // One face per frame, so a refresh never costs more than a sixth of a city.
  let face = -1;
  const captureFace = () => {
    if (!probeCam || !probeTarget || !probePmrem || face < 0) return;
    // Dec 2026: no sun map yet (the first frame, or the governor has just resized it): a probe
    // drawn now has every lit surface refused by the driver (a depth sampler with no depth map)
    if (renderer.shadowMap.enabled && sun.castShadow && !sun.shadow.map) return;
    const cam = probeCam.children[face] as THREE.PerspectiveCamera;
    const prev = renderer.getRenderTarget();
    const autoShadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false; // the sun's map from this frame is good enough
    const fogFar = fog.far;
    fog.far = Math.max(fogFar, 170);
    renderer.setRenderTarget(probeTarget, face);
    renderer.render(scene, cam);
    renderer.setRenderTarget(prev);
    fog.far = fogFar;
    renderer.shadowMap.autoUpdate = autoShadows;
    face++;
    if (face === 6) {
      face = -1;
      probeOut = probePmrem.fromCubemap(probeTarget.texture, probeOut);
      scene.environment = probeOut.texture;
    }
  };
  const startCapture = (target: THREE.Vector3) => {
    if (!probeCam) return;
    probeCam.position.set(target.x, 4.5, target.z);
    probeCam.updateMatrixWorld(true);
    probeAt.copy(target);
    probeAge = 0;
    face = 0;
  };

  return {
    sun,
    sky,

    setStill(casters: THREE.BufferGeometry[] | null) {
      still?.dispose();
      still = casters?.length ? new ShadowCache(renderer, sun, scene, casters, placeSun) : null;
    },

    setDomeScale(k: number) {
      sky.scale.setScalar(k); stars.scale.setScalar(k);
    },

    setProbeCadence(seconds: number, metres: number) {
      probeEvery = seconds; probeMove = metres;
    },

    setReflections(size: number) {
      if (size === probeSize) return;
      probeSize = size;
      probeTarget?.dispose();
      probeOut?.dispose();
      probePmrem?.dispose();
      probeTarget = null; probeCam = null; probePmrem = null; probeOut = null;
      if (!size) { scene.environment = domeEnvironment; return; }
      probeTarget = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: false });
      probeCam = new THREE.CubeCamera(0.5, CAMERA_FAR, probeTarget);
      probeCam.coordinateSystem = renderer.coordinateSystem;
      probeCam.updateCoordinateSystem();
      face = -1;
      probePmrem = new THREE.PMREMGenerator(renderer);
      // until its first photograph, the painted street at the probe's own size: the shaders are made
      // for that size, and with the usual one every program prepared while loading was made again
      // (and those of whoever came later, in the middle of the drive)
      probeOut = paintStreet(probePmrem, size); scene.environment = probeOut.texture;
      probeAt.set(1e9, 0, 0);
    },

    pauseShadows(paused: boolean) {
      if (paused === !sun.shadow.autoUpdate) return;
      sun.shadow.autoUpdate = !paused;
      sun.shadow.intensity = paused ? 0 : SHADOW_DEPTH;
    },

    setShadowQuality(size: number, radius: number) {
      sun.castShadow = size > 0;
      if (size > 0) sun.shadow.mapSize.set(size, size);
      sun.shadow.radius = radius;
      // The map is allocated lazily, so throwing the old one away is all it
      // takes to have the next frame build one at the new size.
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.needsUpdate = true; // (once more even if they are paused: the shaders need a map to read)
    },

    apply(s: SkySample) {
      skyMaterial.uniforms.uColorSky.value.copy(s.top);
      skyMaterial.uniforms.uColorHorizon.value.copy(s.bottom);
      skyMaterial.uniforms.uColorHorizonOverlay.value.copy(s.fog);
      // The cloud sheet takes the horizon's colour, pulled halfway to cream so
      // it still catches the light at dawn and dusk; at night it fades out.
      skyMaterial.uniforms.uColorClouds.value.copy(s.bottom).lerp(cloudWarm, 0.5);
      skyMaterial.uniforms.uCloudAmount.value = 0.85 * (1 - s.night * 0.85);

      fog.color.copy(s.fog);
      fog.near = s.fogNear;
      // A touch further than the city's own camera used, because this one sits
      // at street level and needs to see down a boulevard.
      fog.far = s.fogFar * 1.35;
      (scene.background as THREE.Color).copy(s.fog);

      sun.color.copy(s.sun);
      sun.intensity = s.sunIntensity;
      sunDirection.set(s.dirX, s.dirY, s.dirZ).normalize();
      skyMaterial.uniforms.uSunDir.value.copy(sunDirection);
      (skyMaterial.uniforms.uSunColor.value as THREE.Color).copy(s.sun).multiplyScalar(Math.max(0, 1 - s.night * 1.4) * Math.min(1, s.sunIntensity / 1.5));
      interiorUniforms.uDwNight.value = s.night;
      sunState.dir.copy(sunDirection);
      sunState.strength = Math.max(0, 1 - s.night * 1.6) * THREE.MathUtils.smoothstep(sunDirection.y, -0.02, 0.12);

      hemi.color.copy(s.hemiSky);
      hemi.groundColor.copy(s.hemiGround);
      // without the probe nobody photographs the lit windows: their warmth comes off the ground
      hemi.intensity = s.hemiIntensity;
      if (!probeSize && s.night > 0) { hemi.groundColor.lerp(nightBounce, s.night * 0.8); hemi.color.lerp(nightSky, s.night * 0.55); hemi.intensity *= 1 + 0.45 * s.night; }
      ambient.intensity = s.ambient;
      scene.environmentIntensity = s.envIntensity;

      lawnMaterial.color.copy(lawnDay).lerp(lawnNight, s.night);

      starMaterial.opacity = Math.max(0, s.night - 0.25) / 0.75;
      stars.visible = starMaterial.opacity > 0.02;
    },

    follow(elapsed: number, target: THREE.Vector3) {
      probeAge += Math.max(0, elapsed - lastElapsed);
      lastElapsed = elapsed;
      if (face >= 0) captureFace();
      else if (probeCam && (probeAge > probeEvery || probeAt.distanceToSquared(target) > probeMove * probeMove)) startCapture(target);
      skyMaterial.uniforms.uTime.value = elapsed;
      sky.position.set(target.x, 0, target.z);
      stars.position.set(target.x, 0, target.z);
      lawn.position.set(target.x, -0.09, target.z);

      if (still) still.aim(target, sunDirection); else placeSun(target, sunDirection);
    },
  };
}
