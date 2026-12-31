/**
 * Personas de «Conditionals» en three.js (WebGLRenderer): carga el GLB (completo o .lite) y sus clips, y crea copias que
 * comparten geometría y texturas. Cada copia puede cambiar de color de ropa: solo clona el material teñible.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

export async function loadPerson(renderer, id = 'watchman-y', { base = '/models/conditionals/', lite = false } = {}) {
  const ktx = new KTX2Loader().setTranscoderPath('/vendor/basis/').setWorkerLimit(1).detectSupport(renderer);
  const loader = new GLTFLoader().setKTX2Loader(ktx).setMeshoptDecoder(MeshoptDecoder);
  const [model, anim] = await Promise.all([loader.loadAsync(`${base}${id}${lite ? '.lite' : ''}.glb`), loader.loadAsync(`${base}${id}.clips.glb`)]);
  ktx.dispose();
  return { scene: model.scene, clips: new Map(anim.animations.map((c) => [c.name.slice(2), c])), meta: anim.scene.userData.rocketboxClips };
}

export class Person {
  /** coat: color de la ropa en el juego (null = amarillo original); height: talla (1 = 1,80 m). */
  constructor(kit, { coat = null, height = 1, lod = 0 } = {}) {
    this.kit = kit; this.root = clone(kit.scene); this.root.scale.setScalar(height); this.own = []; this.meshes = []; this.actions = new Map(); this.current = null;
    let dyed = null;
    this.root.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.meshes.push(o);
      if (coat !== null && o.material.userData.tintable) { if (!dyed) { dyed = o.material.clone(); dyed.color.set(coat); this.own.push(dyed); } o.material = dyed; }
    });
    this.mixer = new THREE.AnimationMixer(this.root); this.setLod(lod); this.play('idle', 0);
  }
  setLod(l) { const has = this.meshes.some((m) => m.name.endsWith(`LOD${l}`)); for (const m of this.meshes) m.visible = !has || m.name.endsWith(`LOD${l}`); }
  play(name, fade = .3) {
    let a = this.actions.get(name); if (!a) { a = this.mixer.clipAction(this.kit.clips.get(name)); this.actions.set(name, a); if (!this.kit.meta[`m_${name}`].loop) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
    if (a === this.current) return; a.reset().play(); if (this.current) { if (fade) this.current.crossFadeTo(a, fade, false); else this.current.stop(); } this.current = a;
  }
  pose(name, time) { this.play(name, 0); this.current.time = time; this.mixer.update(0); }
  update(dt) { this.mixer.update(dt); }
  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.root); this.own.forEach((m) => m.dispose()); this.meshes.forEach((m) => m.skeleton.dispose()); this.root.removeFromParent(); }
}
