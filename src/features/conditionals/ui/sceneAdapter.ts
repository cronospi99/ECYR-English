/* The final scene and the physical river behind the SceneController contract.
   The rules decide; the physics acts it out; the scene draws it. */
import { createRiverPhysics, type RiverPhysics } from '../physics';
import { KINDS, type Kind } from '../rules';
import { createRiverScene } from '../scene';
import type { WhatIfId } from '../sentences';
import { boarding, createPeople, type Crowd, type RiverPeople } from './scenePeople';
import type { SceneController, SceneEvent, SceneFactory, SceneState, Target } from '../view';

const HOLOGRAM: Record<WhatIfId, Target> = { stronger: 'raft', rope: 'rope', gate: 'gate', bridge: 'bridge' };
/** Seconds between the last one aboard and the first push: the gangway goes up, and a breath. */
const CAST = 1;
const small = () => window.innerWidth < 700 || window.innerHeight < 500;

const aboard = (load: SceneState['load']) => KINDS.flatMap((k) => Array<Kind>(load[k]).fill(k));

export const createScene: SceneFactory = async (canvas, onLost, onImpact): Promise<SceneController> => {
  const view = createRiverScene(canvas, { quality: 'auto' });
  let river: RiverPhysics | undefined, folk: RiverPeople;
  try {
    const kinematic = new URLSearchParams(location.search).get('physics') === 'kinematic';
    // Jolt that cannot be downloaded falls back by itself; pictures or people that cannot, fail the scene
    river = await createRiverPhysics({ heightAt: view.heightAt, engine: kinematic ? 'kinematic' : 'jolt' });
    folk = await createPeople(view, small() || view.tier === 'low');
    await view.loading; // the loading bar stays up until there is something to see
  } catch (e) {
    river?.dispose();
    view.dispose();
    view.renderer.forceContextLoss();
    throw e;
  }
  const lost = (e: Event) => { e.preventDefault(); onLost(); };
  canvas.addEventListener('webglcontextlost', lost);
  /** People are on their way over; and somebody asked to see the end at once. */
  let crossing = false, hasty = false;
  const stop = river.onImpact((hit) => {
    onImpact?.({ tipo: hit.tipo, fuerza: hit.fuerza });
    if (hit.tipo === 'splash') view.react('splash', { x: hit.x, y: hit.y, z: hit.z, size: crossing ? 0.5 : 1 }); // an oar is not a plank
  });
  // for the browser tests
  const jolt = river;
  const probe = { engine: jolt.engine, stats: view.stats, disposed: false, busy: () => jolt.busy || folk.busy, view, people: folk.trace, focus: (n: string) => (view as { setFocus?: (n: string) => void }).setFocus?.(n) };
  (window as unknown as { __cndScene?: typeof probe }).__cndScene = probe;

  let prev: { key: string; tides: number; riders: Kind[]; crowd: Crowd; on: string[] } | null = null;
  let size = { width: 0, height: 0 }, party = false;
  let framed = '';
  const frameFor = () => {
    const { width, height } = size;
    if (!width || !height) return;
    // during the celebration the panel covers part of the canvas
    const tall = height > width * 0.75 && window.innerHeight > window.innerWidth;
    const safe = party ? (tall ? { x: 0, y: 50, width, height: height * 0.34 } : { x: 0, y: 0, width: width * (window.innerHeight < 500 ? 0.46 : 0.6), height: height * 0.9 })
      : small() ? { x: 0, y: window.innerHeight < 500 ? 46 : 40, width, height: height - (window.innerHeight < 500 ? 50 : 96) } // upright: clear of the gauges and the legend
      : focused === 'sail' || focused.startsWith('board-') || focused === 'near' || focused === 'far' ? { x: 0, y: height * 0.22, width, height: height * 0.74 } : undefined;
    const next = JSON.stringify([width, height, safe]);
    if (next === framed) return;
    view.resize({ width, height, safe, ease: !!framed && !reduced });
    framed = next;
  };
  let reduced = false, event = 0, lights = '', holo: WhatIfId | null = null, focused = '', asked = '', closeUp = 0, trip = 0;
  /** The raft waits for whoever is still on the steps; this is its departure. */
  let sail: { go: () => void; cast: number } | null = null;
  let stage = '';
  /** Everybody is on: the gangway goes up and the rowers take their places. */
  const castOff = () => { sail!.cast = 0; view.gangways.away = true; folk.ready(); };
  const depart = () => { const go = sail?.go; sail = null; folk.hurry(false); go?.(); };
  const sailing = () => river.busy || !!sail;
  /** To the end of whatever is moving. */
  const jump = () => { hasty = !!sail || crossing; folk.finish(); depart(); river.skip(); folk.finish(); };
  const focus = (want: string) => {
    if (want === focused) return;
    focused = want;
    frameFor(); // a close look keeps clear of the gauges at the top
    (view as { setFocus?: (n: string) => void }).setFocus?.(want);
  };
  /** Choosing who crosses wants the people waiting (and the raft) in view. */
  const look = () => (asked === 'raft' && (crossing || (sail && sail.cast >= 0)) ? 'sail' : asked === 'raft' && !river.busy ? (!!prev?.crowd.raftSide !== !!sail ? 'board-far' : 'board-near') : small() ? asked || 'all' : closeUp > 0 ? asked : 'all');

  return {
    hands: view.hands,
    applyState(s) {
      const next = { vars: s.vars, raftSide: s.raftSide };
      const key = JSON.stringify(next), riders = aboard(s.load);
      const crowd: Crowd = { people: s.people, far: s.far, raftSide: s.raftSide, order: s.crew?.order };
      const on = boarding(crowd, s.load, s.crew?.aboard);
      if (sail && (key !== prev?.key || on.join() !== prev.on.join())) { folk.finish(); depart(); }
      if (prev && (key !== prev.key || s.tides < prev.tides)) view.hands.release(); // something to see: back to the camera of the game
      view.setCrank(s.vars.crank === 'fitted' ? 'fitted' : 'loose');
      if (!prev) {
        river.applyState(next, riders.length);
        folk.place(crowd, on);
      } else if (key !== prev.key) {
        const riding = prev.riders.length ? prev.riders : riders;
        const id = ++trip;
        // undo, rewind and restart go back in time
        if (s.tides < prev.tides) {
          if (reduced) river.applyState(next, riders.length);
          else void river.reverse(1.4, next);
          folk.place(crowd, on, true);
        } else {
          // whoever was on the raft stays on it until it arrives
          const over = next.raftSide !== prev.crowd.raftSide && prev.on.length > 0;
          const go = () => {
            crossing = over && !reduced;
            void river.playTo(next, { riders: riding.length, duracionMax: reduced ? 0 : undefined }).then(() => {
              const now = reduced || hasty;
              hasty = false;
              if (over) { crossing = false; view.gangways.away = false; }
              if (id === trip && prev) { folk.place(prev.crowd, prev.on, now); river.setRiders(prev.riders.length); }
            });
          };
          if (!over) folk.place(crowd, on, reduced);
          else if (reduced) folk.finish();
          // it leaves when everybody is on, the gangway is up and the oars are out
          if (over && !reduced) { sail = { go, cast: -1 }; folk.hurry(true); } else go();
        }
      } else if (on.join() !== prev.on.join()) {
        trip++;
        river.skip();
        river.setRiders(riders.length);
        folk.place(crowd, on, reduced);
      } else if (KINDS.some((k) => s.far[k] !== prev!.crowd.far[k])) folk.place(crowd, on);
      const turned = !!prev && prev.crowd.raftSide !== crowd.raftSide;
      const again = party && !!prev && s.tides < prev.tides; // another level or another try: the celebration is over
      prev = { key, tides: s.tides, riders, crowd, on };
      if (again) { party = false; focus(look()); frameFor(); }
      // «Who goes back?»: look at the bank the raft is on now (with less motion there is no voyage to follow)
      if (turned && !party && asked === 'raft' && !sailing()) focus(look());
    },
    play(e: SceneEvent | null) {
      if (!e || e.id === event) return;
      event = e.id;
      if (e.type === 'mishap') view.hands.release();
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
      if (party) return; // kept for when the celebration ends
      // a phone follows the action; a big screen sees the whole river and only leans in at the bridge
      closeUp = !small() && name === 'bridge' ? 2.6 : 0;
      focus(look());
    },
    project: (name) => (name === 'planks' && prev?.key.includes('"planks":"none"') ? null : view.project(name)),
    react(cue) {
      if (cue.name === 'actionOk') view.react('success');
    },
    frame(dt) {
      view.setPaused(dt === 0);
      if (sail && !folk.busy) { if (sail.cast < 0) castOff(); else if ((sail.cast += dt) > CAST) depart(); }
      if (dt === 0) river.pause();
      else {
        river.resume();
        river.update(dt);
      }
      view.applyTransforms(river.transforms());
      view.setNetHit(river.net[0], river.net[1]);
      if (closeUp > 0 && (closeUp -= dt) <= 0) focus('all');
      folk.update(dt, river.stroke);
      // the camera goes over with them
      const now = crossing || (sail && sail.cast >= 0) ? 'sail' : sail ? 'wait' : river.busy ? 'play' : 'rest';
      if (now !== stage) { stage = now; if (!party && asked === 'raft') focus(look()); }
      view.render(dt, river.time);
    },
    resize(width, height) { size = { width, height }; frameFor(); },
    busy: () => sailing() || folk.busy,
    voyage: () => !!sail || crossing,
    finish: jump,
    celebrate() {
      party = true;
      view.hands.release();
      folk.finish();
      view.react('win');
      folk.cheer();
      closeUp = 0;
      focus('far');
      frameFor();
    },
    heads: () => folk.heads(),
    who(x, y) { const p = folk.pick(x, y); return p && `${p.kind}${p.index}`; },
    stats: () => view.stats(),
    tap(x, y) {
      if (sailing() || folk.busy) {
        jump();
        return null;
      }
      const who = folk.pick(x, y);
      if (who) return { type: 'person', ...who };
      const target = view.pick(x, y)[0] as Target | undefined;
      return target ? { type: 'thing', target } : null;
    },
    dispose() {
      sail = null;
      stop();
      canvas.removeEventListener('webglcontextlost', lost);
      river.dispose();
      folk.dispose(); // before the scene: it owns what the people use
      view.dispose();
      // hands the context back at once: browsers only allow a few
      view.renderer.forceContextLoss();
      probe.disposed = true;
    },
  };
};
