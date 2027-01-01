/* Someone playing a classic battle of Language Defenders: collects ideas, plants, improves, rings the bell.
   WHO: acc = share of right answers · react = seconds between one decision and the next · sun / miss = how long an idea waits,
   and how many are never picked up · lumis = lamps they want · plan = how often they do the clever thing · sharp = knows the best tricks. */
export const WHO = {
  expert:   { acc: 1.0,  react: 0.9, sun: 0.8, miss: 0,    lumis: 7, plan: 1, sharp: true },
  perfect:  { acc: 1.0,  react: 1.4, sun: 1.2, miss: 0.03, lumis: 5, plan: 0.95, sharp: true },
  good:     { acc: 0.88, react: 1.8, sun: 1.6, miss: 0.05, lumis: 5, plan: 0.9 },
  regular:  { acc: 0.7,  react: 2.6, sun: 2.4, miss: 0.12, lumis: 4, plan: 0.7 },
  struggles:{ acc: 0.45, react: 3.8, sun: 3.2, miss: 0.25, lumis: 3, plan: 0.5 },
};
const colOf = (x) => Math.round(x + 4);
export function power(mod, id, level = 1) {
  const d = mod.PLANTS[id], s = mod.plantStats(id, level);
  let p = s.dps || 0;
  if (d.special === 'chain') p = d.dmg * Math.pow(1.5, level - 1) * 2 / (d.every * Math.pow(0.82, level - 1));
  if (d.pierce) p *= 1.9; if (d.aoe) p *= 1.8; else if (d.kind === 'lob') p *= 1.35;
  if (d.slow) p *= 1.5; if (d.burn) p *= 1.5; if (d.lanes3) p *= 1.2;
  return p;
}
const worth = (mod, id, sharp) => sharp ? power(mod, id, 3) * (mod.PLANTS[id].lanes3 ? 2 : 1) / (mod.PLANTS[id].cost * 4.25) ** 0.7 : power(mod, id) / Math.sqrt(mod.PLANTS[id].cost);
export function loadout(mod, levelIdx, stageIdx, who) {
  const list = mod.availablePlants(levelIdx, stageIdx), P = mod.PLANTS, has = (x) => list.includes(x);
  const max = Math.min(8, list.length);
  if (who.plan < 0.6) return list.slice(0, Math.min(6, list.length));      // whoever does not choose: the ones the game ticks
  const out = ['sunny', 'dblsunny', 'wallnut', 'cherry'].filter(has);
  if (levelIdx >= 2 && has('cactus')) out.push('cactus');
  const atk = list.filter((id) => power(mod, id) > 0 && !out.includes(id)).sort((a, b) => worth(mod, b, who.sharp) - worth(mod, a, who.sharp));
  if (who.sharp) for (const id of ['potato']) if (has(id) && out.length < max) out.push(id);
  while (out.length < max && atk.length) out.push(atk.shift());
  for (const id of list) if (out.length < max && !out.includes(id)) out.push(id);
  return out.slice(0, max);
}
/** Plays one battle to the end. `flat` switches the adaptive difficulty off, to compare; `more` = times they press "Keep playing". */
export async function play(mod, newGame, { level, unit, diff, waves = 5, who, rnd = Math.random, more = 0, onWave, cfg = {}, flat = false }) {
  const W = WHO[who] || who, stageIdx = unit - 1, log = [];
  const g = newGame(mod, () => rnd() < W.acc);
  g.startStage({ level: ['A1', 'A2', 'B1', 'B2', 'C1'][level], levelIdx: level, unit, stageIdx, mode: 'classic', difficulty: diff, waves, loadout: loadout(mod, level, stageIdx, W), ...cfg });
  if (flat) g.pace = new mod.Pace(0, false);
  const P = mod.PLANTS, pw = (p) => power(mod, p.type, p.level);
  let next = 1, seenWave = 0, cur = null, t = 0, kept = more, lost = 0;
  const rm = g._removePlant.bind(g); g._removePlant = (p, now) => { if (p.hp <= 0 && !p.def.mine && p.def.cost) { lost++; if (cur) cur.lost++; } rm(p, now); };
  const plant = async (id, r, c) => { g.selectCard(id); g._cellAt = () => ({ r, c }); await g._onClick({}); };
  const free = (r, c) => !g.grid[r][c];
  const act = async () => {
    const can = (id) => { const k = g.cards.find((x) => x.id === id); return k && k.cd <= 0 && g.sunAmount >= P[id].cost; };
    const has = (id) => { const k = g.cards.find((x) => x.id === id); return k && k.cd < 6; };
    const need0 = () => [0, 1, 2, 3, 4].every((r) => atk(r).length);
    const Z = g.zombies.filter((z) => !z.dying), inRow = (r) => Z.filter((z) => g._zInRow(z, r));
    const atk = (r) => g.plants.filter((p) => pw(p) > 0 && (p.r === r || (p.def.lanes3 && Math.abs(p.r - r) === 1)));
    const near = Z.filter((z) => z.mesh.position.x < -2.2).sort((a, b) => a.mesh.position.x - b.mesh.position.x);
    if (near.length && rnd() < W.plan) { const z = near[0]; if (can('cherry')) return plant('cherry', ...spot()); if (!z.flying && can('chili')) return plant('chili', ...spotIn(z.r)); }
    const walkers = Z.filter((z) => !z.emerge && !z.def.boss).length;
    if (walkers >= (W.sharp ? 6 : 9) && can('cherry') && (W.sharp || g.sunAmount > 260) && rnd() < W.plan * 0.7) return plant('cherry', ...spot());
    // it is worth waiting for the bell when a crowd is coming
    if (W.sharp && walkers >= 4 && g.cards.some((c) => c.id === 'cherry' && c.cd < 3) && g.sunAmount < 200 && need0()) return;
    // opening with very little: a surprise in the lane, and the bell when several lanes are open at once
    const open = [0, 1, 2, 3, 4].filter((r) => inRow(r).some((z) => !z.flying) && !atk(r).length && !g.plants.some((p) => p.r === r && p.def.mine));
    if (W.sharp && open.length) {
      const r = open.sort((a, b) => Math.min(...inRow(a).map((z) => z.mesh.position.x)) - Math.min(...inRow(b).map((z) => z.mesh.position.x)))[0], x = Math.min(...inRow(r).map((z) => z.mesh.position.x));
      if (can('potato') && x > -1.5) { const c = Math.max(0, colOf(x) - 3); if (free(r, c)) return plant('potato', r, c); }
      if (open.length >= 3 && has('cherry') && g.sunAmount < 250 && x > -4) { if (can('cherry') && x < 0) return plant('cherry', ...spot()); if (g.plants.filter((p) => p.def.sun).length >= 2) return; }
    }
    // flyers are coming: one defender per lane that can reach them
    if (g.zombiePool.some((z) => z.t === 'balloon')) { const r = [0, 1, 2, 3, 4].find((r) => !g.plants.some((p) => p.r === r && (p.def.antiAir || p.def.anyHeight))), id = ['ace', 'cactus'].find(can), s = r !== undefined && place(r); if (id && s && g.plants.filter((p) => pw(p) > 0).length >= 4) return plant(id, ...s); }
    const lamps = g.plants.filter((p) => p.def.sun), calm = !Z.some((z) => z.mesh.position.x < 1.5);
    const need = [0, 1, 2, 3, 4].map((r) => { const th = inRow(r).reduce((s, z) => s + z.hp * (1 + Math.max(0, 4 - z.mesh.position.x) / 6), 0); return { r, th, p: atk(r).reduce((s, p) => s + pw(p), 0) }; });
    if (lamps.length < 2 || (calm && lamps.length < W.lumis && !need.some((n) => n.th && !n.p))) {
      const id = lamps.length >= 2 && can('dblsunny') ? 'dblsunny' : 'sunny', c = [0, 1].find((c) => [0, 1, 2, 3, 4].some((r) => free(r, c)));
      if (can(id) && c !== undefined) return plant(id, [0, 1, 2, 3, 4].find((r) => free(r, c)), c);
      if (lamps.length < 2 && calm) return;
    }
    const cards = g.cards.map((c) => c.id).filter((id) => power(mod, id) > 0);
    // the lane that needs it most: threatened first, then the weakest
    const order = need.slice().sort((a, b) => (b.th / (b.p + 8)) - (a.th / (a.p + 8)) || a.p - b.p), low = order[0];
    const fly = Z.find((z) => z.flying && !g.plants.some((p) => (p.def.antiAir || p.def.anyHeight) && p.r === z.r));
    if (fly) { const id = ['cactus', 'ace'].find(can); const s = place(fly.r); if (id && s) return plant(id, ...s); }
    const empty = need.filter((n) => !n.p).sort((a, b) => b.th - a.th)[0];
    const target = empty || low, best = cards.slice().sort((a, b) => (W.sharp ? worth(mod, b, true) - worth(mod, a, true) : power(mod, b) - power(mod, a)));
    const s = place(target.r);
    const improve = () => g.plants.filter((p) => p.level < 3 && pw(p) > 0 && p.def.kind !== 'lob' && g.evolveCost(p) <= g.sunAmount).sort((a, b) => need[a.r].p - need[b.r].p || pw(b) - pw(a))[0];
    if (W.sharp && !empty) { const u = improve(); if (u) { g.openImprove(); await g._tryEvolve(u); g.closeImprove(); return; } }
    if (s && (empty || target.p < 400)) {
      const urgent = target.th > 0 && !target.p;
      const ok = best.filter(can), rich = g.sunAmount > 300;
      const id = urgent ? ok.sort((a, b) => P[a].cost - P[b].cost)[0] : rich || ok.length && (W.sharp || power(mod, ok[0]) >= power(mod, best[0]) * 0.55) ? ok[0] : null;
      if (id) return plant(id, ...s);
    }
    // a wall in front of a lane that already shoots
    const wall = ['nut', 'wallnut'].find(can);
    if (wall && rnd() < W.plan) { const r = need.filter((n) => n.p && !g.plants.some((p) => p.r === n.r && p.type.endsWith('nut'))).sort((a, b) => b.th - a.th)[0]; if (r) { const c = [6, 5, 7].find((c) => free(r.r, c) && !inRow(r.r).some((z) => colOf(z.mesh.position.x) <= c + 0)); if (c !== undefined) return plant(wall, r.r, c); } }
    // improve: the shooter of the weakest lane
    const up = g.plants.filter((p) => p.level < 3 && pw(p) > 0 && g.evolveCost(p) <= g.sunAmount - 50).sort((a, b) => need[a.r].p - need[b.r].p || pw(b) - pw(a))[0]
      || (rnd() < W.plan && g.plants.find((p) => p.level < 3 && p.def.sun && g.evolveCost(p) <= g.sunAmount - 150));
    if (up && rnd() < W.plan) { g.openImprove(); await g._tryEvolve(up); g.closeImprove(); }
  };
  const spot = () => { for (let c = 8; c >= 0; c--) for (let r = 0; r < 5; r++) if (free(r, c)) return [r, c]; return [0, 0]; };
  const spotIn = (r) => { for (let c = 8; c >= 0; c--) if (free(r, c)) return [r, c]; return spot(); };
  const place = (r) => { for (const c of [2, 3, 1, 4, 5]) if (free(r, c) && !g.zombies.some((z) => !z.dying && g._zInRow(z, r) && Math.abs(colOf(z.mesh.position.x) - c) < 1)) return [r, c]; return null; };
  const sunAt = new Map();
  while (t < 3600) {
    if (g.state !== 'playing') { if (g.state === 'won' && kept > 0) { g.keepPlaying(3); kept--; } else break; }
    g._animate(); t += 1 / 30;
    for (const s of g.suns) if (!s.collected) {
      if (!sunAt.has(s)) sunAt.set(s, rnd() < W.miss ? Infinity : t + W.sun * (0.6 + rnd() * 0.8) + (s.fromSky ? 1 : 0));
      if (t >= sunAt.get(s)) g._collectSun(s);
    }
    if (g.waveNum !== seenWave) { seenWave = g.waveNum; cur = { n: seenWave, reach: 0, lost: 0, t0: t, total: g.waveTotal }; log.push(cur); onWave?.(g, cur); }
    if (cur) { for (const z of g.zombies) if (!z.dying && !z.emerge && !z.flying) cur.reach = Math.max(cur.reach, Math.min(1, (4.5 - z.mesh.position.x) / 9)); cur.sun = g.sunAmount; cur.end = g.pace?.level; }
    if (t >= next) { next = t + W.react * (0.7 + rnd() * 0.6); await act(); }
  }
  return { won: g.state === 'won', state: g.state, t, log, books: g.mowers.filter((m) => m.used).length, lost, waves: g.waveNum, acc: g.quiz.accuracy, asked: g.quiz.stats.asked, game: g };
}
