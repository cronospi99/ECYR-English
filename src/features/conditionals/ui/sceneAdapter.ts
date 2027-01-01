/* The final scene and the physical river behind the SceneController contract.
   The rules decide; the physics acts it out; the scene draws it. */
import * as THREE from 'three';
import { createRiverPhysics, SEATS, type RiverPhysics } from '../physics';
import { KINDS, type Kind } from '../rules';
import { createRiverScene } from '../scene';
import type { WhatIfId } from '../sentences';
import type { SceneController, SceneEvent, SceneFactory, SceneState, Target } from '../view';

const HOLOGRAM: Record<WhatIfId, Target> = { stronger: 'raft', rope: 'rope', gate: 'gate', bridge: 'bridge' };
const COLOUR: Record<Kind, number> = { X: 0xffa62b, Y: 0xf4df4e, Z: 0xff5a48 };
const small = () => window.innerWidth < 700 || window.innerHeight < 500;

/** Stand-ins on the raft until ../people arrives: one plain figure per seat, coloured by group. */
function seatPeople(raft: THREE.Object3D) {
  const body = new THREE.CapsuleGeometry(0.28, 0.75, 4, 10);
  const figures = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(body, new THREE.MeshStandardMaterial({ roughness: 0.8 }));
    m.name = 'seat-person';
    m.visible = false;
    m.castShadow = true;
    raft.add(m);
    return m;
  });
  return (riders: readonly Kind[]) => {
    const places = SEATS[Math.min(3, riders.length)];
    figures.forEach((m, i) => {
      const at = places[i];
      m.visible = !!at;
      if (!at) return;
      m.position.set(at[0], 0.82, at[1]);
      (m.material as THREE.MeshStandardMaterial).color.setHex(COLOUR[riders[i]]);
    });
  };
}

const aboard = (load: SceneState['load']) => KINDS.flatMap((k) => Array<Kind>(load[k]).fill(k));

export const createScene: SceneFactory = async (canvas, onLost, onImpact): Promise<SceneController> => {
  const view = createRiverScene(canvas, { quality: 'auto' });
  let river: RiverPhysics;
  try {
    const kinematic = new URLSearchParams(location.search).get('physics') === 'kinematic';
    river = await createRiverPhysics({ heightAt: view.heightAt, engine: kinematic ? 'kinematic' : 'jolt' });
  } catch (e) {
    view.dispose();
    throw e;
  }
  const lost = (e: Event) => { e.preventDefault(); onLost(); };
  canvas.addEventListener('webglcontextlost', lost);
  const seat = seatPeople(view.objects.raft);
  const stop = river.onImpact((hit) => {
    onImpact?.({ tipo: hit.tipo, fuerza: hit.fuerza });
    if (hit.tipo === 'splash') view.react('splash', { x: hit.x, y: hit.y, z: hit.z });
  });
  // for the browser tests
  const probe = { engine: river.engine, stats: view.stats, disposed: false, busy: () => river.busy };
  (window as unknown as { __cndScene?: typeof probe }).__cndScene = probe;

  let prev: { key: string; tides: number; riders: Kind[]; seats: number } | null = null;
  let reduced = false, event = 0, lights = '', holo: WhatIfId | null = null, focused = '', trip = 0;

  return {
    applyState(s) {
      const next = { vars: s.vars, raftSide: s.raftSide };
      const key = JSON.stringify(next), riders = aboard(s.load);
      view.setCrank(s.vars.crank === 'fitted' ? 'fitted' : 'loose');
      if (!prev) {
        river.applyState(next, riders.length);
        seat(riders);
      } else if (key !== prev.key) {
        const sailing = prev.riders.length ? prev.riders : riders;
        const id = ++trip;
        // undo, rewind and restart go back in time
        if (s.tides < prev.tides) {
          if (reduced) river.applyState(next, riders.length);
          else void river.reverse(1.4, next);
          seat(riders);
        } else {
          seat(sailing);
          void river.playTo(next, { riders: sailing.length, duracionMax: reduced ? 0 : undefined })
            .then(() => { if (id === trip && prev) { seat(prev.riders); river.setRiders(prev.riders.length); } });
        }
      } else if (riders.join() !== prev.riders.join()) {
        river.skip();
        river.setRiders(riders.length);
        seat(riders);
      }
      prev = { key, tides: s.tides, riders, seats: s.seats };
    },
    play(e: SceneEvent | null) {
      if (!e || e.id === event) return;
      event = e.id;
      if (e.type === 'mishap' && (e.kind === 'flare' || e.kind === 'bankfire')) view.react('flare', e.kind === 'flare' ? 'raft' : 'departure');
      else if (e.type === 'splash') view.react('splash');
      else if (e.type === 'jam') view.react('error');
      else if (e.type === 'spark') view.react('error', 'gate');
      else if (e.type === 'nobody') view.react('error', 'raft');
    },
    setFlow: (flow) => view.setFlow(flow),
    setGate: (open) => view.setGate(1 - open),
    highlight(targets) {
      if (targets.join() === lights) return;
      lights = targets.join();
      view.highlight(targets);
    },
    setHolo(next) {
      if (next === holo) return;
      if (holo) view.react('hologram', HOLOGRAM[holo], false);
      holo = next;
      if (holo) view.react('hologram', HOLOGRAM[holo], true);
    },
    setReducedMotion(on) { reduced = on; view.setReducedMotion(on); },
    setQuality: (q) => view.setQuality(q),
    setFocus(name) {
      // the camera only closes in where the whole river would be too small to read
      const want = small() ? name : 'all';
      if (want === focused) return;
      focused = want;
      (view as { setFocus?: (n: string) => void }).setFocus?.(want);
    },
    project: (name) => (name === 'planks' && prev?.key.includes('"planks":"none"') ? null : view.project(name)),
    react(cue) {
      if (cue.name === 'win') view.react('win');
      else if (cue.name === 'actionOk') view.react('success');
    },
    frame(dt) {
      view.setPaused(dt === 0);
      if (dt === 0) river.pause();
      else {
        river.resume();
        river.update(dt);
      }
      view.applyTransforms(river.transforms());
      view.setNetHit(river.net[0], river.net[1]);
      view.render(dt, river.time);
    },
    resize(width, height) { if (width && height) view.resize({ width, height }); },
    tap(x, y) {
      if (river.busy) {
        river.skip();
        return null;
      }
      const target = view.pick(x, y)[0] as Target | undefined;
      return target ? { type: 'thing', target } : null;
    },
    dispose() {
      stop();
      canvas.removeEventListener('webglcontextlost', lost);
      river.dispose();
      view.dispose();
      // hands the context back at once: browsers only allow a few
      view.renderer.forceContextLoss();
      probe.disposed = true;
    },
  };
};
