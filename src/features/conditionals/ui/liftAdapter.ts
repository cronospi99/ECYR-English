/* The Pressure Lift behind the SceneController contract, like sceneAdapter.ts for the river.
   The rules decide; ../physics/lift acts it out (it is all clockwork: no engine to download); ../scene-lift draws it. */
import { LIFT, weigh, type LiftState, type LiftVars, type LiftWhatIf } from '../maps/lift';
import { createLiftPhysics, LEVEL, rideOf, type LiftEvent, type LiftPhysics, type Shown } from '../physics/lift';
import { boardingOf, kindOf, type PersonId } from '../roster';
import { KINDS, total, zero, type Counts } from '../rules';
import { createLiftScene } from '../scene-lift';
import type { SceneController, SceneEvent, SceneFactory, SceneState, Target } from '../view';
import { createPeople, type LiftCrowd, type LiftPeople } from './liftPeople';

const HOLOGRAM: Record<LiftWhatIf, string> = { 'full-tank': 'tank', 'tight-brake': 'brake', 'brake-current': 'panel', 'dry-lobby': 'drain' };
const PLAYED: readonly string[] = ['runaway', 'level', 'too-heavy', 'too-light', 'no-lever'] satisfies LiftEvent[];
/** What an experiment about a law shows: the piece it talks about and how the lift moves. */
const SHOWS: Record<string, readonly [string, LiftEvent?]> = {
  balance: ['tank', 'level'], down: ['cabin', 'too-light'], lever: ['lever', 'no-lever'], brake: ['brake'], doors: ['door-bottom'], circuits: ['panel'], empties: ['tank'], 'by-hand': ['pump'], dark: ['panel'],
};
/** What can be touched, by the names the map uses (LiftPiece); null = scenery. */
const TOUCHED: Record<string, string | null> = { wheel: 'cable', gear: 'cable', drain: 'pump', sea: null, exit: null };
/** What the alarm points at when something goes wrong. */
const BLAME: Record<string, string> = { brake: 'brake', fuse: 'panel' };
/** Small and high up: even a big screen leans in to see them. */
const SMALL = ['brake', 'cable'];
const small = () => window.innerWidth < 700 || window.innerHeight < 500;
// the weights are the same in the three levels; only the liveliness of the ride comes from here
const DEF = LIFT.difficulties.hard, START: Shown = { vars: LIFT.start, raftSide: 0, tides: 0 };
const countsOf = (ids: readonly PersonId[]): Counts => { const c = { X: 0, Y: 0, Z: 0 }; for (const id of ids) c[kindOf(id)]++; return c; };

export const createScene: SceneFactory = async (canvas, onLost, onImpact, onRide): Promise<SceneController> => {
  const view = createLiftScene(canvas, { quality: 'auto' });
  let lift: LiftPhysics | undefined, folk: LiftPeople;
  try {
    lift = await createLiftPhysics({ state: START });
    folk = await createPeople(view, small() || view.tier === 'low');
    await view.loading; // the loading bar stays up until there is something to see
  } catch (e) {
    lift?.dispose();
    view.dispose();
    view.renderer.forceContextLoss();
    throw e;
  }
  const gone = (e: Event) => { e.preventDefault(); onLost(); };
  canvas.addEventListener('webglcontextlost', gone);
  const stop = lift.onImpact((hit) => {
    onImpact?.({ tipo: hit.tipo, fuerza: hit.fuerza });
    if (hit.tipo === 'splash') view.react('splash', { x: hit.x, y: hit.y, z: hit.z });
  });
  // for the browser tests
  const clockwork = lift;
  const probe = { engine: clockwork.engine, stats: view.stats, disposed: false, busy: () => clockwork.busy || folk.busy, focus: (n: string) => view.setFocus(n), looking: () => view.focus, people: folk.where, view };
  (window as unknown as { __cndScene?: typeof probe }).__cndScene = probe;

  interface Seen { key: string; shown: Shown; crowd: LiftCrowd; on: PersonId[] }
  let prev: Seen | null = null;
  let size = { width: 0, height: 0 }, party = false, stage = '', disposed = false;
  let reduced = false, event = 0, lights = '', holo: string | null = null, focused = '', asked = '', closeUp = 0, trip = 0;
  /** The cabin waits for whoever is still walking to it; this is its departure. */
  let sail: (() => void) | null = null;
  /** People are on their way; and somebody asked to see the end at once. */
  let crossing = false, hasty = false;
  const depart = () => { const go = sail; sail = null; folk.hurry(false); go?.(); };
  /** To the end of whatever is moving. */
  const jump = () => { hasty = !!sail || crossing; folk.finish(); depart(); clockwork.skip(); folk.finish(); };
  /** The last ones who were in the cabin: what goes wrong with them is told after they were taken off the list. */
  let riders: readonly PersonId[] = [];
  // the motor of the cabin: the trip on which it bolted, and whether it is sounding
  let bolting = -1, humming = false;
  const hum = (dt: number) => {
    const runaway = bolting === trip && clockwork.busy;
    const speed = dt === 0 ? 0 : Math.abs(clockwork.levels()[LEVEL.speed]) / (runaway ? 4.6 : 2);
    if (speed > 0.01 || humming) onRide?.(speed, { runaway });
    humming = speed > 0.01;
  };

  let framed = '';
  const frameFor = () => {
    const { width, height } = size;
    if (!width || !height) return;
    // during the celebration the panel covers part of the canvas
    const tall = height > width * 0.75 && window.innerHeight > window.innerWidth;
    const safe = party ? (tall ? { x: 0, y: 50, width, height: height * 0.34 } : { x: 0, y: 0, width: width * (window.innerHeight < 500 ? 0.52 : 0.6), height: height * 0.9 })
      : small() ? { x: 0, y: window.innerHeight < 500 ? 46 : 40, width, height: height - (window.innerHeight < 500 ? 50 : 96) } // upright: clear of the gauges and the legend
      : focused === 'bottom' || focused === 'top' || focused === 'cabin' ? { x: 0, y: height * 0.22, width, height: height * 0.74 } : undefined;
    const next = JSON.stringify([width, height, safe]);
    if (next === framed) return;
    view.resize({ width, height, safe, ease: !!framed && !reduced });
    framed = next;
  };
  const focus = (want: string) => {
    if (want === focused) return;
    focused = want;
    frameFor(); // a close look keeps clear of the gauges at the top
    view.setFocus(want);
  };
  /** Choosing who rides wants the people waiting in view. */
  const look = () => (asked === 'raft' && crossing ? 'cabin' : asked === 'raft' && !clockwork.busy ? (!!prev?.crowd.raftSide !== !!sail ? 'top' : 'bottom') : small() ? asked || 'all' : closeUp > 0 ? asked : 'all');
  const weightOf = (ids: readonly PersonId[]) => weigh(countsOf(ids), DEF.weights);
  /** People and weight of the state, once the cabin has stopped. */
  const arrive = (id: number, now = reduced) => { if (id === trip && prev && !disposed) { clockwork.setRiders(weightOf(prev.on)); folk.place(prev.crowd, prev.on, now); } };

  return {
    hands: view.hands,
    applyState(s: SceneState) {
      const shown: Shown = { vars: s.vars as unknown as LiftVars, raftSide: s.raftSide, tides: s.tides };
      const key = JSON.stringify([shown.vars, shown.raftSide]);
      const crowd: LiftCrowd = { people: s.people, far: s.far, raftSide: s.raftSide, order: s.crew?.order };
      const on = boardingOf(crowd, s.load, s.crew);
      if (on.length) riders = on;
      if (sail && (key !== prev?.key || on.join() !== prev.on.join())) { folk.finish(); depart(); }
      if (!prev || key !== prev.key || s.tides !== prev.shown.tides) view.setState(shown);
      if (prev && (key !== prev.key || s.tides < prev.shown.tides)) view.hands.release(); // something to see: back to the camera of the game
      if (!prev) {
        clockwork.applyState(shown, weightOf(on));
        folk.place(crowd, on);
      } else if (s.tides < prev.shown.tides) {
        // undo, rewind and restart go back in time
        trip++;
        if (reduced) clockwork.applyState(shown, weightOf(on));
        else void clockwork.reverse(1.4, shown);
        folk.place(crowd, on, true);
      } else if (key !== prev.key) {
        // whoever was in the cabin stays in it until it arrives
        const riding = shown.raftSide !== prev.shown.raftSide && prev.on.length > 0, id = ++trip;
        if (!riding || reduced) folk.place(riding ? prev.crowd : crowd, riding ? prev.on : on, riding || reduced);
        const ride = riding ? rideOf(prev.shown as LiftState, countsOf(prev.on), DEF) : { weight: 0 };
        const go = () => {
          crossing = riding && !reduced;
          void clockwork.playTo(shown, { ...ride, duracionMax: reduced ? 0 : undefined }).then(() => {
            const now = reduced || hasty;
            hasty = false;
            if (riding) crossing = false;
            arrive(id, now);
          });
        };
        // the doors close when everybody is in
        if (riding && !reduced && folk.busy) { sail = go; folk.hurry(true); } else go();
      } else {
        // a tide more: a little more water down there
        if (s.tides > prev.shown.tides) void clockwork.playTo(shown, { weight: weightOf(on), duracionMax: reduced ? 0 : undefined });
        if (on.join() !== prev.on.join() || KINDS.some((k) => s.far[k] !== prev!.crowd.far[k])) {
          trip++;
          if (s.tides === prev.shown.tides) clockwork.skip();
          clockwork.setRiders(weightOf(on));
          folk.place(crowd, on, reduced);
        }
      }
      const turned = !!prev && prev.shown.raftSide !== shown.raftSide;
      const again = party && !!prev && s.tides < prev.shown.tides; // another level or another try: the celebration is over
      prev = { key, shown, crowd, on };
      if (again) { party = false; focus(look()); frameFor(); }
      // «Who goes back?»: look at the floor the cabin is on now (with less motion there is no trip to follow)
      if (turned && !party && asked === 'raft' && !clockwork.busy) focus(look());
    },
    play(e: SceneEvent | null) {
      if (!e || e.id === event) return;
      event = e.id;
      if (e.type === 'mishap') view.hands.release();
      if (e.type === 'mishap' || e.type === 'refused') {
        const kind: string = e.kind, load = e.load ?? zero();
        // a ride that goes wrong is a mishap of the brake, with people
        const acted = (kind === 'brake' && total(load) ? 'runaway' : kind) as LiftEvent;
        if (PLAYED.includes(acted) && prev) {
          // the state may say that they are out again; first they live what happened inside
          const same = KINDS.every((k) => countsOf(riders)[k] === load[k]), id = ++trip;
          const ids = (e.type === 'mishap' && e.who) || (same ? riders : boardingOf(prev.crowd, load, { order: prev.crowd.order }));
          if (ids.length) folk.place(prev.crowd, ids, true);
          clockwork.setRiders(weightOf(ids));
          if (acted === 'runaway') bolting = id;
          void clockwork.play(acted, { weight: weightOf(ids), duracionMax: reduced ? 0 : undefined }).then(() => arrive(id));
        }
        if (e.type === 'mishap') view.react('error', BLAME[kind]);
        else view.react('select', kind === 'no-lever' ? 'lever' : 'tank');
      } else if (e.type === 'law') {
        const [piece, acted] = SHOWS[e.law] ?? [];
        if (piece) view.react('select', piece);
        if (acted && !clockwork.busy) void clockwork.play(acted, { weight: weightOf(prev?.on ?? []), duracionMax: reduced ? 0 : undefined });
      } else if (e.type === 'splash') view.react('splash');
      else if (e.type === 'jam') view.react('error', 'cable');
      else if (e.type === 'spark') view.react('error', 'panel');
      else if (e.type === 'nobody') view.react('error');
    },
    setFlow() { /* there is no river here */ },
    setGate() { /* nor a gate: the doors are part of the state */ },
    highlight(targets) {
      if (targets.join() === lights) return;
      lights = targets.join();
      view.highlight(targets);
    },
    setHolo(next) {
      if (next === holo) return;
      const thing = (id: string | null) => (id ? HOLOGRAM[id as LiftWhatIf] : undefined), before = thing(holo), after = thing(next);
      if (before) view.react('hologram', before, false);
      holo = next;
      if (after) view.react('hologram', after, true);
    },
    setReducedMotion(on) { reduced = on; view.setReducedMotion(on); },
    setQuality: (q) => view.setQuality(q),
    setFocus(name) {
      // 'hold': the result of an action is being shown, the camera stays
      if (name === 'hold' || name === asked) return;
      asked = name;
      if (party) return; // kept for when the celebration ends
      closeUp = !small() && SMALL.includes(name) ? 2.6 : 0;
      focus(look());
    },
    project: (name) => view.project(name),
    react(cue) {
      if (cue.name === 'actionOk') view.react('success');
    },
    frame(dt) {
      view.setPaused(dt === 0);
      if (sail && !folk.busy) depart();
      if (dt === 0) clockwork.pause();
      else {
        clockwork.resume();
        clockwork.update(dt);
      }
      const rows = clockwork.transforms(), cabin = view.objects.cabin;
      view.applyTransforms(rows, clockwork.levels());
      // the riders are placed on where the cabin will be drawn, not where it was one frame ago
      cabin.position.fromArray(rows, 0);
      cabin.quaternion.fromArray(rows, 3);
      folk.update(dt);
      if (closeUp > 0 && (closeUp -= dt) <= 0) focus('all');
      // the camera goes with the cabin, close enough to see the riders behind the glass
      const now = crossing ? 'ride' : sail ? 'wait' : clockwork.busy ? 'play' : 'rest';
      if (now !== stage) { stage = now; if (!party && asked === 'raft') focus(look()); }
      view.render(dt, clockwork.time);
      hum(dt);
    },
    resize(width, height) { size = { width, height }; frameFor(); },
    busy: () => clockwork.busy || !!sail || folk.busy,
    voyage: () => !!sail || crossing,
    finish: jump,
    celebrate() {
      party = true;
      view.hands.release();
      folk.finish();
      view.react('win');
      folk.cheer();
      closeUp = 0;
      focus('top');
      frameFor();
    },
    heads: () => folk.heads(),
    who(x, y) { const p = folk.pick(x, y); return p && `${p.kind}${p.index}`; },
    stats: () => view.stats(),
    tap(x, y) {
      if (clockwork.busy || sail || folk.busy) {
        jump();
        return null;
      }
      const who = folk.pick(x, y);
      if (who) return { type: 'person', ...who };
      const target = view.pick(x, y).map((n) => (n in TOUCHED ? TOUCHED[n] : n)).find((n) => n);
      return target ? { type: 'thing', target: target as Target } : null;
    },
    dispose() {
      disposed = true;
      hum(0);
      stop();
      canvas.removeEventListener('webglcontextlost', gone);
      clockwork.dispose();
      folk.dispose(); // before the scene: it owns what the people use
      view.dispose();
      // hands the context back at once: browsers only allow a few
      view.renderer.forceContextLoss();
      probe.disposed = true;
    },
  };
};
