/* The final scene and the physical river behind the SceneController contract.
   The rules decide; the physics acts it out; the scene draws it. */
import { createRiverPhysics, type RiverPhysics } from '../physics';
import { KINDS, type Kind } from '../rules';
import { createRiverScene } from '../scene';
import type { WhatIfId } from '../sentences';
import { boarding, createPeople, type Crowd, type RiverPeople } from './scenePeople';
import type { SceneController, SceneEvent, SceneFactory, SceneState, Target } from '../view';

const HOLOGRAM: Record<WhatIfId, Target> = { stronger: 'raft', rope: 'rope', gate: 'gate', bridge: 'bridge' };
const small = () => window.innerWidth < 700 || window.innerHeight < 500;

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
  await view.loading; // the loading bar stays up until there is something to see
  const lost = (e: Event) => { e.preventDefault(); onLost(); };
  canvas.addEventListener('webglcontextlost', lost);
  let folk: RiverPeople | null = null;
  try {
    folk = await createPeople(view, small() || view.tier === 'low');
  } catch (e) {
    console.info('Conditionals: the people could not be loaded.', e);
  }
  const stop = river.onImpact((hit) => {
    onImpact?.({ tipo: hit.tipo, fuerza: hit.fuerza });
    if (hit.tipo === 'splash') view.react('splash', { x: hit.x, y: hit.y, z: hit.z });
  });
  // for the browser tests
  const probe = { engine: river.engine, stats: view.stats, disposed: false, busy: () => river.busy };
  (window as unknown as { __cndScene?: typeof probe }).__cndScene = probe;

  let prev: { key: string; tides: number; riders: Kind[]; crowd: Crowd; on: string[] } | null = null;
  let reduced = false, event = 0, lights = '', holo: WhatIfId | null = null, focused = '', asked = '', closeUp = 0, trip = 0;
  const focus = (want: string) => {
    if (want === focused) return;
    focused = want;
    (view as { setFocus?: (n: string) => void }).setFocus?.(want);
  };

  return {
    applyState(s) {
      const next = { vars: s.vars, raftSide: s.raftSide };
      const key = JSON.stringify(next), riders = aboard(s.load);
      const crowd: Crowd = { people: s.people, far: s.far, raftSide: s.raftSide };
      const on = boarding(crowd, s.load);
      view.setCrank(s.vars.crank === 'fitted' ? 'fitted' : 'loose');
      if (!prev) {
        river.applyState(next, riders.length);
        folk?.place(crowd, on);
      } else if (key !== prev.key) {
        const sailing = prev.riders.length ? prev.riders : riders;
        const id = ++trip;
        // undo, rewind and restart go back in time
        if (s.tides < prev.tides) {
          if (reduced) river.applyState(next, riders.length);
          else void river.reverse(1.4, next);
          folk?.place(crowd, on, true);
        } else {
          // whoever was on the raft stays on it until it arrives
          const crossing = next.raftSide !== prev.crowd.raftSide && prev.on.length > 0;
          folk?.place(crossing ? prev.crowd : crowd, crossing ? prev.on : on, crossing || reduced);
          if (crossing) folk?.finish();
          void river.playTo(next, { riders: sailing.length, duracionMax: reduced ? 0 : undefined })
            .then(() => { if (id === trip && prev) { folk?.place(prev.crowd, prev.on, reduced); river.setRiders(prev.riders.length); } });
        }
      } else if (on.join() !== prev.on.join()) {
        trip++;
        river.skip();
        river.setRiders(riders.length);
        folk?.place(crowd, on, reduced);
      } else if (KINDS.some((k) => s.far[k] !== prev!.crowd.far[k])) folk?.place(crowd, on);
      prev = { key, tides: s.tides, riders, crowd, on };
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
      // 'hold': the result of an action is being shown, the camera stays
      if (name === 'hold' || name === asked) return;
      asked = name;
      // a phone follows the action; a big screen sees the whole river and only leans in at the bridge
      closeUp = !small() && name === 'bridge' ? 2.6 : 0;
      focus(small() || closeUp > 0 ? name : 'all');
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
      if (closeUp > 0 && (closeUp -= dt) <= 0) focus('all');
      folk?.update(dt, river.busy);
      view.render(dt, river.time);
    },
    resize(width, height) { if (width && height) view.resize({ width, height }); },
    tap(x, y) {
      if (river.busy || folk?.busy) {
        river.skip();
        folk?.finish();
        return null;
      }
      const who = folk?.pick(x, y);
      if (who) return { type: 'person', ...who };
      const target = view.pick(x, y)[0] as Target | undefined;
      return target ? { type: 'thing', target } : null;
    },
    dispose() {
      stop();
      canvas.removeEventListener('webglcontextlost', lost);
      river.dispose();
      folk?.dispose(); // before the scene: it owns what the people use
      view.dispose();
      // hands the context back at once: browsers only allow a few
      view.renderer.forceContextLoss();
      probe.disposed = true;
    },
  };
};
