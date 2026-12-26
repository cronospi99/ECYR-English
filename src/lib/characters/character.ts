/**
 * Un personaje animado: clon (SkeletonUtils.clone) de una plantilla glTF ya cargada, con LOD por distancia,
 * su propio AnimationMixer, gestos con fundido (crossFadeTo), expresiones faciales por morph targets
 * (parpadeo, sonrisa, sorpresa) y tinte opcional de la ropa (máscara en el canal R del ORM, nodos TSL).
 *
 * Coste: 2 draw calls por personaje (cuerpo + pelo/pestañas con alfa). Fuera de cámara no se actualiza
 * el mixer ni se dibuja.
 */
import * as T from 'three/webgpu';
import { float, mix, texture, uniform, vec3 } from 'three/tsl';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

export interface ClipMeta { duration: number; speed: number; loop: boolean; root: 'static' | 'xy' | 'xyz'; rootY: number }
export type Expression = 'smile' | 'surprise';

/** Lo que comparte un tipo de personaje (lo crea CharacterLibrary). */
export interface CharacterTemplate {
  id: string;
  scene: T.Object3D;
  gender: 'f' | 'm';
  hipsY: number;
  /** Solo LOD1 (versión .lite.glb). */
  lite: boolean;
  /** Clips del género del personaje, por nombre corto (idle, walk…), ya escalados a su altura de cadera. */
  clips: Map<string, T.AnimationClip>;
  meta: Map<string, ClipMeta>;
  /** Proporción altura de cadera personaje / clips (la velocidad de los clips se escala igual). */
  ratio: number;
}

const tmpV = new T.Vector3();
const sphere = new T.Sphere();
const UP = new T.Vector3(0, 1, 0);
const qa = new T.Quaternion(), qb = new T.Quaternion(), qy = new T.Quaternion();
const LOD_FAR = 12, LOD_HYST = 1;

/**
 * Cuánto de la contextura toma cada parte del cuerpo (1 = toda). La cabeza, las manos y los pies no cambian: al
 * ensanchar a la persona entera se le aplastaba la cara y, al doblar un brazo o una pierna, salía torcido.
 */
const GIRTH: [RegExp, number][] = [
  [/Pelvis$|Spine$/, 1], [/Spine1$/, 0.85], [/Spine2$/, 0.6], [/Clavicle$/, 0.3], [/UpperArm$/, 0.7], [/Forearm$/, 0.45],
  [/Thigh$/, 0.85], [/Calf$/, 0.5], [/Neck$/, 0.35],
];
/** Hacia dónde sigue cada hueso de brazo o pierna (su eje: se engrosa alrededor de él). */
const NEXT: [RegExp, string][] = [[/Clavicle$/, 'UpperArm'], [/UpperArm$/, 'Forearm'], [/Forearm$/, 'Hand'], [/Thigh$/, 'Calf'], [/Calf$/, 'Foot'], [/Neck$/, 'Head']];

/** Matrices de unión con el cuerpo engrosado (`k` > 1) o adelgazado alrededor de cada hueso: sin coste por fotograma ni malla propia. */
function girthInverses(sk: T.Skeleton, src: T.Matrix4[], k: number): T.Matrix4[] {
  const at = (i: number) => new T.Vector3().setFromMatrixPosition(new T.Matrix4().copy(src[i]!).invert());
  const find = (re: RegExp) => sk.bones.findIndex((b) => re.test(b.name));
  const hips = find(/Pelvis$/), head = find(/Bip01[ _]?Head$/), chest = find(/Spine2$/);
  if (hips < 0 || head < 0) return src;
  // el eje del tronco, en el espacio de la malla (cada nivel de detalle tiene el suyo)
  const up = at(head).sub(at(hips)).normalize(), mid = at(hips).lerp(at(chest < 0 ? hips : chest), 0.5);
  return src.map((inv, i) => {
    const name = sk.bones[i]!.name, part = GIRTH.find(([re]) => re.test(name));
    if (!part) return inv;
    const f = 1 + (k - 1) * part[1], next = NEXT.find(([re]) => re.test(name)), side = /[ _]([LR])[ _]/.exec(name)?.[1];
    const j = next ? sk.bones.findIndex((b) => b.name.endsWith(next[1]) && (!side || new RegExp(`[ _]${side}[ _]`).test(b.name))) : -1;
    const c = j < 0 ? mid : at(i), a = j < 0 ? up : at(j).sub(c).normalize(), g = 1 - f;
    // x' = c + f (x - c) + (1 - f) a (a · (x - c))
    const m = new T.Matrix4().set(
      f + g * a.x * a.x, g * a.x * a.y, g * a.x * a.z, 0,
      g * a.y * a.x, f + g * a.y * a.y, g * a.y * a.z, 0,
      g * a.z * a.x, g * a.z * a.y, f + g * a.z * a.z, 0, 0, 0, 0, 1);
    const t = c.clone().sub(c.clone().applyMatrix4(m));
    m.setPosition(t);
    return new T.Matrix4().multiplyMatrices(inv, m);
  });
}

export class Character {
  readonly root = new T.Group();
  readonly model: T.Object3D;
  readonly mixer: T.AnimationMixer;
  readonly id: string;
  /** 0 = detalle, 1 = lejos / ligero. */
  lod = 0;
  /** Visible en la última actualización (dentro del frustum). */
  onScreen = true;
  private lod0: T.SkinnedMesh[] = [];
  private lod1: T.SkinnedMesh[] = [];
  private actions = new Map<string, T.AnimationAction>();
  private current: T.AnimationAction | null = null;
  private base = 'idle';
  private oneShotEnd: (() => void) | null = null;
  private blinkIn = 2 + Math.random() * 3;
  private blinkT = -1;
  private expr = { smile: 0, surprise: 0 };
  private exprTarget = { smile: 0, surprise: 0 };
  private morphMeshes: { mesh: T.SkinnedMesh; idx: Partial<Record<'blink' | Expression, number>> }[] = [];
  private tint: { color: T.UniformNode<'color', T.Color>; amount: T.UniformNode<'float', number>; mats: T.Material[] } | null = null;
  private disposed = false;
  private skip = 0;
  private skipDt = 0;
  // mirar con la cabeza: giro extra (radianes, respecto al cuerpo) repartido entre cuello y cabeza
  private neck: T.Object3D | null = null;
  private head: T.Object3D | null = null;
  private lookCur = 0;
  private lookGoal = 0;
  private lookSaved: [T.Quaternion, T.Quaternion] | null = null;

  constructor(readonly template: CharacterTemplate, private opts: { lodDistance?: number; forceLod1?: boolean } = {}) {
    this.id = template.id;
    this.model = cloneSkinned(template.scene);
    this.model.name = `${template.id}#model`;
    this.root.name = template.id;
    this.root.add(this.model);
    this.model.traverse((o) => {
      const m = o as T.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      m.frustumCulled = false; // el personaje se descarta entero con su esfera (ver update)
      m.castShadow = !(m.material as T.Material).alphaTest && (m.material as T.Material).transparent !== true;
      const isLod0 = /_LOD0/.test(m.name) || /_LOD0/.test(m.parent?.name ?? '');
      (isLod0 ? this.lod0 : this.lod1).push(m);
      if (isLod0 && m.morphTargetDictionary && m.morphTargetInfluences) {
        const d = m.morphTargetDictionary;
        this.morphMeshes.push({ mesh: m, idx: { blink: d.blink, smile: d.smile, surprise: d.surprise } });
      }
    });
    this.model.traverse((o) => {
      if (/Neck$/i.test(o.name) && !this.neck) this.neck = o;
      else if (/Bip01[ _]?Head$/i.test(o.name) && !this.head) this.head = o;
    });
    if (template.lite || opts.forceLod1 || !this.lod0.length) this.setLod(1, true); else this.setLod(0, true);
    this.mixer = new T.AnimationMixer(this.model);
    this.mixer.addEventListener('finished', this.onFinished);
    this.play('idle', { fade: 0 });
    // fase aleatoria para que no se muevan todos a la vez
    this.mixer.update(Math.random() * 3);
  }

  /** Velocidad (m/s) a la que avanza el clip de caminar/correr con este personaje (para que no patinen los pies). */
  speedOf(clip: string): number {
    return (this.template.meta.get(clip)?.speed ?? 1) * this.template.ratio * this.heightScale;
  }

  /** Talla de esta copia (1 = la del modelo): más alta o más baja, y más ancha o más delgada. */
  heightScale = 1;
  widthScale = 1;
  /** Matrices de unión del modelo, sin talla. */
  private unions = new Map<T.Skeleton, T.Matrix4[]>();
  /**
   * Cambia la talla de esta persona sin tocar la plantilla: `height` escala todo (el paso se alarga igual, así
   * que la velocidad de los clips también: los pies no patinan) y `width` engrosa o adelgaza el tronco, los brazos
   * y las piernas (no la cabeza, las manos ni los pies).
   */
  setBodyScale(height: number, width = 1) {
    this.heightScale = height;
    this.widthScale = width;
    this.model.scale.setScalar(height);
    for (const m of [...this.lod0, ...this.lod1]) {
      const sk = m.skeleton;
      let src = this.unions.get(sk);
      if (!src) this.unions.set(sk, (src = sk.boneInverses));
      sk.boneInverses = Math.abs(width - 1) < 0.01 ? src : girthInverses(sk, src, width);
    }
  }

  has(clip: string) { return this.template.clips.has(clip); }

  private action(name: string): T.AnimationAction | null {
    let a = this.actions.get(name);
    if (!a) {
      const clip = this.template.clips.get(name);
      if (!clip) return null;
      a = this.mixer.clipAction(clip);
      this.actions.set(name, a);
    }
    return a;
  }

  /** Reproduce un clip con fundido. Los de bucle quedan como estado base; los de una vez vuelven a la base al terminar. */
  play(name: string, o: { fade?: number; once?: boolean; timeScale?: number; onEnd?: () => void; phase?: number } = {}) {
    const next = this.action(name);
    if (!next) return;
    const meta = this.template.meta.get(name);
    const once = o.once ?? !(meta?.loop ?? true);
    const fade = o.fade ?? 0.3;
    if (!once) this.base = name;
    this.oneShotEnd = once ? (o.onEnd ?? null) : null;
    next.reset();
    next.setLoop(once ? T.LoopOnce : T.LoopRepeat, Infinity);
    next.clampWhenFinished = once;
    next.setEffectiveTimeScale(o.timeScale ?? 1);
    next.setEffectiveWeight(1);
    if (o.phase !== undefined) next.time = (o.phase % next.getClip().duration + next.getClip().duration) % next.getClip().duration;
    if (this.current && this.current !== next && fade > 0) {
      next.play();
      this.current.crossFadeTo(next, fade, false);
    } else {
      if (this.current && this.current !== next) this.current.stop();
      next.play();
    }
    this.current = next;
  }

  /** Gesto de una vez (saludar, señalar, celebrar…) y vuelta al estado base. */
  gesture(name: string, onEnd?: () => void) { this.play(name, { once: true, onEnd }); }

  /** Cambia el ritmo del clip actual (p. ej. caminar más lento sin patinar: mover a speedOf('walk') × escala). */
  setTimeScale(s: number) { this.current?.setEffectiveTimeScale(s); }

  get state() { return this.current?.getClip().name.replace(/^[fm]_/, '') ?? ''; }

  /**
   * Sentarse: "sitDown" desplaza la cadera hacia atrás hasta la silla; al terminar se pasa a "sit" (sin fundido,
   * es la misma pose) y se mueve la raíz lo mismo, para que no salte.
   */
  sitDown(onSeated?: () => void) {
    const clip = this.template.clips.get('sitDown');
    if (!clip) { this.play('sit'); onSeated?.(); return; }
    const track = clip.tracks.find((t) => t.name === 'Bip01.position');
    const v = track?.values;
    const dz = v ? v[v.length - 1] - v[2] : 0;
    const dx = v ? v[v.length - 3] - v[0] : 0;
    this.play('sitDown', {
      once: true,
      onEnd: () => {
        tmpV.set(dx, 0, dz).applyQuaternion(this.root.quaternion);
        this.root.position.add(tmpV);
        this.play('sit', { fade: 0 });
        onSeated?.();
      },
    });
  }

  private onFinished = (e: { action: T.AnimationAction }) => {
    if (e.action !== this.current) return;
    const cb = this.oneShotEnd;
    this.oneShotEnd = null;
    if (cb) cb(); else this.play(this.base, { fade: 0.35 });
  };

  /** Calidad adaptativa: fuerza el modelo ligero (LOD1) aunque esté cerca. */
  setForceLod1(on: boolean) {
    this.opts = { ...this.opts, forceLod1: on };
    if (on) this.setLod(1);
  }

  /** Mallas visibles ahora (para métricas: cada una es un draw call). */
  visibleMeshes(): T.SkinnedMesh[] {
    if (!this.root.visible) return [];
    return (this.lod === 0 ? this.lod0 : this.lod1.length ? this.lod1 : this.lod0).filter((m) => m.visible);
  }

  /**
   * Gira la cabeza hacia un lado (radianes respecto a hacia dónde mira el cuerpo; + = a su izquierda),
   * con el cuello acompañando. Se aproxima suavemente; 0 vuelve al frente. Tope ±70°.
   */
  lookYaw(rad: number) { this.lookGoal = Math.max(-1.22, Math.min(1.22, rad)); }

  private applyLook(dt: number) {
    const neck = this.neck, head = this.head;
    this.lookCur += (this.lookGoal - this.lookCur) * (1 - Math.exp(-dt * 3.5));
    if (!neck || !head || !neck.parent || Math.abs(this.lookCur) < 0.004) { this.lookSaved = null; return; }
    if (!this.lookSaved) this.lookSaved = [new T.Quaternion(), new T.Quaternion()];
    this.lookSaved[0].copy(neck.quaternion); this.lookSaved[1].copy(head.quaternion);
    // rotación alrededor del eje vertical del mundo, llevada al espacio local de cada hueso (vale para cualquier esqueleto)
    neck.parent.updateWorldMatrix(true, false);
    neck.parent.getWorldQuaternion(qa);
    const turn = (bone: T.Object3D, parentQ: T.Quaternion, angle: number) => {
      qy.setFromAxisAngle(UP, angle);
      qb.copy(parentQ).invert().multiply(qy).multiply(parentQ);
      bone.quaternion.premultiply(qb);
    };
    turn(neck, qa, this.lookCur * 0.4);
    qa.multiply(neck.quaternion);
    turn(head, qa, this.lookCur * 0.6);
  }

  /** Expresión facial (0–1); se aproxima suavemente. Solo con LOD0. */
  setExpression(e: Expression, amount: number) { this.exprTarget[e] = Math.min(1, Math.max(0, amount)); }

  private setLod(l: number, force = false) {
    if (l === this.lod && !force) return;
    this.lod = l;
    for (const m of this.lod0) m.visible = l === 0;
    for (const m of this.lod1) m.visible = l === 1 || !this.lod0.length;
  }

  /**
   * Por fotograma. Devuelve false si el personaje está fuera de cámara (no se animó ni se dibujará).
   * @param frustum frustum de la cámara de este fotograma
   */
  update(dt: number, camera: T.Camera, frustum: T.Frustum): boolean {
    if (this.disposed) return false;
    this.root.getWorldPosition(tmpV);
    sphere.center.set(tmpV.x, tmpV.y + 0.9 * this.heightScale, tmpV.z);
    sphere.radius = 1.15 * this.heightScale;
    this.onScreen = frustum.intersectsSphere(sphere);
    this.root.visible = this.onScreen;
    if (!this.onScreen) return false;
    if (!(this.template.lite || this.opts.forceLod1) && this.lod0.length) {
      const d = camera.getWorldPosition(tmpV).distanceTo(sphere.center);
      const far = this.opts.lodDistance ?? LOD_FAR;
      if (this.lod === 0 && d > far + LOD_HYST) this.setLod(1);
      else if (this.lod === 1 && d < far - LOD_HYST) this.setLod(0);
    }
    // lejos (LOD1) basta animar a medio ritmo: ahorra CPU con multitudes grandes
    if (this.lod === 1 && !this.template.lite) {
      this.skipDt += dt;
      if ((this.skip = (this.skip + 1) % 2) !== 0) return true;
      dt = this.skipDt;
    }
    this.skipDt = 0;
    // deshace el giro de cabeza del fotograma anterior antes de que el mezclador ponga la pose nueva
    if (this.lookSaved && this.neck && this.head) { this.neck.quaternion.copy(this.lookSaved[0]); this.head.quaternion.copy(this.lookSaved[1]); }
    this.mixer.update(dt);
    this.applyLook(dt);
    if (this.lod === 0 && this.morphMeshes.length) this.updateFace(dt);
    return true;
  }

  private updateFace(dt: number) {
    let blink = 0;
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      const t = this.blinkT / 0.16;
      blink = t < 0.5 ? t * 2 : Math.max(0, 2 - t * 2);
      if (t >= 1) { this.blinkT = -1; this.blinkIn = 2 + Math.random() * 4; }
    } else if ((this.blinkIn -= dt) <= 0) this.blinkT = 0;
    const k = 1 - Math.exp(-dt * 8);
    this.expr.smile += (this.exprTarget.smile - this.expr.smile) * k;
    this.expr.surprise += (this.exprTarget.surprise - this.expr.surprise) * k;
    for (const { mesh, idx } of this.morphMeshes) {
      const inf = mesh.morphTargetInfluences!;
      if (idx.blink !== undefined) inf[idx.blink] = Math.max(blink, this.expr.surprise > 0.5 ? 0 : blink);
      if (idx.smile !== undefined) inf[idx.smile] = this.expr.smile;
      if (idx.surprise !== undefined) inf[idx.surprise] = this.expr.surprise;
    }
  }

  /**
   * Tiñe la ropa (no la piel ni el pelo) usando la máscara del canal R del ORM. `null` quita el tinte.
   * Crea un material propio para este personaje (mismos draw calls). `gain`: cuánto aclara la tela antes de teñirla
   * (la ropa oscura necesita más: si no, el color no se ve y la copia parece la misma persona).
   */
  setOutfitTint(color: T.ColorRepresentation | null, amount = 0.85, gain = 2.1) {
    if (color === null) { if (this.tint) this.tint.amount.value = 0; return; }
    if (!this.tint) {
      const tintColor = uniform(new T.Color(color));
      const tintAmount = uniform(amount);
      const mats: T.Material[] = [];
      const swapped = new Map<T.Material, T.Material>();
      for (const m of [...this.lod0, ...this.lod1]) {
        const src = m.material as T.MeshStandardMaterial;
        if (!src.metalnessMap || !src.map) continue; // solo el material opaco lleva máscara
        let dst = swapped.get(src);
        if (!dst) {
          const n = new T.MeshStandardNodeMaterial();
          n.name = `${src.name}#tint`;
          n.map = src.map; n.normalMap = src.normalMap; n.normalScale.copy(src.normalScale);
          n.roughnessMap = src.roughnessMap; n.metalnessMap = src.metalnessMap;
          n.roughness = src.roughness; n.metalness = src.metalness; n.side = src.side;
          const base = texture(src.map);
          const lum = base.rgb.dot(vec3(0.299, 0.587, 0.114));
          const dyed = tintColor.mul(lum.mul(gain).min(float(1.15)));
          const mask = texture(src.metalnessMap).r.mul(tintAmount);
          n.colorNode = mix(base.rgb, dyed, mask);
          swapped.set(src, n);
          mats.push(n);
          dst = n;
        }
        m.material = dst;
      }
      this.tint = { color: tintColor, amount: tintAmount, mats };
    } else {
      this.tint.color.value.set(color);
      this.tint.amount.value = amount;
    }
  }

  /** Libera lo propio de esta instancia (la geometría y las texturas son de la plantilla compartida). */
  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.mixer.removeEventListener('finished', this.onFinished);
    this.mixer.stopAllAction();
    for (const a of this.actions.values()) this.mixer.uncacheAction(a.getClip(), this.model);
    this.mixer.uncacheRoot(this.model);
    this.tint?.mats.forEach((m) => m.dispose());
    this.model.traverse((o) => { const m = o as T.SkinnedMesh; if (m.isSkinnedMesh) m.skeleton.dispose(); });
    this.root.removeFromParent();
  }
}
