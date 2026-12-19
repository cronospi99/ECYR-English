#!/usr/bin/env node
/**
 * Find Them! realista — prueba determinista de la multitud SIN render (Node + jiti, sin navegador ni GPU).
 *   node scripts/test-findthem-avoidance.mjs            (5 escenarios × 3 semillas × calidad normal y ligera, 60 s)
 *   AV_SECONDS=120 AV_SEEDS=4,5,6,7 node scripts/test-findthem-avoidance.mjs
 *
 * Arma cada escenario real (maps.ts, con un lienzo 2D de mentira para las texturas), reparte la gente con el mismo
 * populate() del juego (personajes simulados con las velocidades reales de los clips) y simula 60 s con paso fijo
 * de 1/60 s y otra vez con paso irregular (1/120–1/15 s, como un móvil a tirones). Comprueba:
 *  - 0 interpenetraciones persona–utilería y persona–persona por encima de TOL;
 *  - nadie atascado (cada caminante recorre al menos 1 m en cada ventana de 10 s);
 *  - los pies no patinan: ritmo de la animación × velocidad del clip ≈ avance real;
 *  - quien "is sitting" está en un asiento de verdad y quien está "at the X" está en un sitio de ese lugar;
 *  - nadie sale del área caminable.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SECONDS = Number(process.env.AV_SECONDS || 60);
const TOL = 0.02; // metros
const SEEDS = (process.env.AV_SEEDS || '1,2,3').split(',').map(Number);

// ── lienzo 2D de mentira: las texturas procedurales se "pintan" en el vacío ──
const ctx2d = new Proxy({}, {
  get: (t, k) => {
    if (k === 'getImageData' || k === 'createImageData') return (a, b, w, h) => { const W = w ?? a?.width ?? 1, H = h ?? a?.height ?? 1; return { data: new Uint8ClampedArray(4 * W * H), width: W, height: H }; };
    if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') return () => ({ addColorStop() {} });
    if (k === 'measureText') return () => ({ width: 10 });
    if (k in t) return t[k];
    return () => {};
  },
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx2d }) };
globalThis.self ??= globalThis;

const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const { buildMap, MAP_ORDER } = await jiti.import(path.join(ROOT, 'src/features/findthem/realistic/world/maps.ts'));
const { Kit } = await jiti.import(path.join(ROOT, 'src/features/findthem/realistic/world/kit.ts'));
const { rng } = await jiti.import(path.join(ROOT, 'src/features/findthem/realistic/world/tex.ts'));
const { populate } = await jiti.import(path.join(ROOT, 'src/features/findthem/realistic/populate.ts'));
const { obstacleDist } = await jiti.import(path.join(ROOT, 'src/features/findthem/realistic/crowd.ts'));

/** Velocidades reales de los clips (public/models/rocketbox/animations.glb, m/s a escala 1). */
const SPEED = { f: { walk: 1.2138, run: 2.7653, stroll: 0.9262 }, m: { walk: 1.0117, run: 2.8797, stroll: 0.6932 } };

function mockCharacter(info) {
  const ratio = info.child ? 0.8 : 1;
  return {
    clip: 'idle', ts: 1,
    root: { position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }, rotation: { y: 0 } },
    play(name) { this.clip = name; this.ts = 1; },
    has: () => true,
    speedOf(clip) { return (SPEED[info.gender][clip] ?? 1) * ratio; },
    setTimeScale(s) { this.ts = s; },
    lookYaw() {},
  };
}

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; } else { fail++; console.log('  FAIL', m); } };

const kit = new Kit({ lite: true, tex: 32, aniso: 1, shadows: false });
const t0 = Date.now();
for (const id of MAP_ORDER) {
  const map = buildMap(id, kit);
  const seatKey = new Set(map.spots.filter((s) => s.kind === 'seat').map((s) => `${s.x.toFixed(3)}|${s.z.toFixed(3)}`));
  const placeSpots = [...map.spots, ...map.pairs.flat()].filter((s) => s.place);
  for (const lite of [false, true]) for (const seed of SEEDS) for (const jitter of [false, true]) {
    const tag = `${id}/${lite ? 'lite' : 'full'}/s${seed}/${jitter ? 'dt-irregular' : 'dt-1/60'}`;
    const crowd = populate(map, rng(seed * 7919 + 13), { lite, reducedMotion: false, make: (p) => mockCharacter(p.info), discard: () => {} });
    const A = crowd.agents;
    const movers = A.filter((a) => a.moving);
    // ── reparto: sentados en asientos reales, quietos con lugar en un sitio de ese lugar ──
    const sitting = A.filter((a) => a.action === 'sitting');
    ok(sitting.length > 0, `${tag}: hay gente sentada (${sitting.length})`);
    ok(sitting.every((a) => seatKey.has(`${a.x.toFixed(3)}|${a.z.toFixed(3)}`)), `${tag}: todos los sentados están en un asiento`);
    ok(A.filter((a) => !a.moving && a.place && a.action !== 'sitting').every((a) => placeSpots.some((s) => s.place === a.place && Math.hypot(s.x - a.x, s.z - a.z) < 0.01)),
      `${tag}: cada persona quieta "at/near X" está en un sitio de X`);
    // ── simulación ──
    const R = rng(seed);
    let t = 0, maxPA = 0, maxPO = 0, worst = '', outside = 0, slide = 0, frames = 0;
    // ventana de 10 s: lo más lejos que llegó cada caminante desde donde estaba al empezarla
    const win = movers.map((a) => ({ x: a.x, z: a.z, t: 0, far: 0 }));
    let stuckWorst = Infinity;
    while (t < SECONDS) {
      const dt = jitter ? 1 / 120 + R() * (1 / 15 - 1 / 120) : 1 / 60;
      crowd.update(dt);
      t += dt; frames++;
      for (let i = 0; i < A.length; i++) {
        const a = A[i];
        for (let j = i + 1; j < A.length; j++) {
          const b = A[j];
          const p = a.r + b.r - Math.hypot(a.x - b.x, a.z - b.z);
          if (p > maxPA) { maxPA = p; worst = `persona ${a.action}#${a.idx} / ${b.action}#${b.idx} t=${t.toFixed(1)}`; }
        }
        if (a.action !== 'sitting') {
          for (const o of map.obstacles) {
            const p = a.r - obstacleDist(o, a.x, a.z, { d: 0, nx: 0, nz: 0 }).d;
            if (p > maxPO) { maxPO = p; worst = `utilería ${a.action}#${a.idx} t=${t.toFixed(1)}`; }
          }
        }
        if (a.moving && !map.area.inside(a.x, a.z)) outside++;
      }
      // pies: el clip avanza a speedOf(gait) × ritmo; debe coincidir con la velocidad real (salvo arrancando/frenando muy lento)
      for (const a of movers) {
        const anim = a.c.speedOf(a.gait) * a.c.ts;
        if (a.spd > 0.3 * a.c.speedOf(a.gait)) slide = Math.max(slide, Math.abs(anim - a.spd) / a.spd);
      }
      movers.forEach((a, k) => {
        const w = win[k];
        w.far = Math.max(w.far, Math.hypot(a.x - w.x, a.z - w.z));
        if (t - w.t >= 10) { stuckWorst = Math.min(stuckWorst, w.far); w.x = a.x; w.z = a.z; w.t = t; w.far = 0; }
      });
    }
    const relocs = movers.reduce((s, a) => s + a.relocated, 0);
    const browsed = movers.filter((a) => a.lastPoi >= 0).length;
    ok(maxPA <= TOL, `${tag}: persona–persona ${maxPA.toFixed(3)} m (≤ ${TOL}) ${maxPA > TOL ? worst : ''}`);
    ok(maxPO <= TOL, `${tag}: persona–utilería ${maxPO.toFixed(3)} m (≤ ${TOL}) ${maxPO > TOL ? worst : ''}`);
    ok(outside === 0, `${tag}: nadie fuera del área (${outside})`);
    // en una sala se camina despacio entre muebles: basta con que nadie se quede parado (0,6 m en 10 s)
    ok(stuckWorst >= (map.crowd ? 0.6 : 1), `${tag}: nadie atascado (mínimo recorrido en 10 s: ${stuckWorst.toFixed(2)} m)`);
    ok(slide < 0.05, `${tag}: pies sin patinar (desfase máx ${(slide * 100).toFixed(1)} %)`);
    // en una sala (pocos caminantes y poco espacio) basta con que alguno pase junto a algo interesante
    ok(browsed >= (map.crowd ? 1 : Math.min(3, movers.length)), `${tag}: caminantes que visitaron un punto de interés: ${browsed}/${movers.length}`);
    console.log(`  ${tag.padEnd(36)} ${A.length} personas (${movers.length} en marcha, ${sitting.length} sentadas) · pen ${maxPA.toFixed(3)}/${maxPO.toFixed(3)} m · min 10 s ${stuckWorst.toFixed(1)} m · reubicados ${relocs} · visitas ${browsed} · ${frames} pasos`);
  }
}
console.log(`\n${pass} ok, ${fail} fallos · ${((Date.now() - t0) / 1000).toFixed(1)} s`);
process.exit(fail ? 1 : 0);
