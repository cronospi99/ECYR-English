#!/usr/bin/env node
/**
 * Pass the Doodle y You Draw: entrar tarde, salir y volver, y agregar rondas. Partidas completas sin navegador, con
 * el anfitrión y los celulares reales (game.ts) sobre el relay en memoria de las salas DEMO.
 *   node scripts/test-doodlelab-late.mjs
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openSrc } from './load-src.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = await openSrc(ROOT);
const { YdHost, YdClient } = await src.load('src/features/youdraw/game.ts');
const { DoodleHost, DoodleClient } = await src.load('src/features/doodle/game.ts');
const { route } = await src.load('src/features/doodle/route.ts');
const { AWAY_MS, seatId, nameKey } = await src.load('src/components/doodlelab/seat.ts');

let pass = 0, fail = 0, room = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL', m); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, m, ms = 4000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) { ok(false, `no llegó: ${m}`); return false; } await sleep(15); } return true; };
const code = () => `DEMO${100 + room++}`;
/** El relay publicado puede avisar la salida de la conexión vieja cuando el celular ya volvió con otra. */
const ghostLeave = (host, id) => host.onMsg({ f: '_sys', d: { type: 'peer-leave', id, role: 'player' } });

/* ---------------------------------------------------------------- You Draw */
async function youdraw() {
  const c = code(), h = new YdHost(c), ps = [];
  const join = (id, name = id) => { const p = new YdClient(c, id, name, 1); ps.push(p); return p; };
  const at = (ph) => until(() => h.phase === ph, `You Draw en ${ph}`, 9000);
  const hurry = () => { h.endsAt = Date.now(); };
  const P = (id) => h.players.get(id);
  const a = join('pana', 'Ana'), b = join('pbeto', 'Beto'), d = join('pcata', 'Cata');
  await until(() => h.list.length === 3, 'tres en la sala');
  h.configure({ rounds: 3 }); h.start();
  const late = [];
  h.onLate = (p) => late.push(p.name);

  // ronda 1: alguien entra en la ruleta, con el dibujo empezado y al final
  await at('spin');
  const spin = h.endsAt, dr0 = h.drawer;
  const e = join('pdani', 'Dani');
  await until(() => P('pdani'), 'entra durante la ruleta');
  ok(h.endsAt === spin && h.drawer === dr0, 'YD: entrar no mueve la ruleta ni su reloj (la música va con ella)');
  hurry(); await at('choose'); hurry(); await at('draw');
  const clock = h.endsAt, word = h.word;
  const others = () => [a, b, d, e].filter((x) => x.peer !== h.drawer);
  others()[0].guess(word); await until(() => h.list.some((x) => x.guessed), 'primer acierto');
  const f = join('pelsa', 'Elsa');
  await until(() => P('pelsa') && f.st?.ph === 'draw', 'entra a mitad del dibujo');
  const low = Math.min(...h.list.filter((x) => x.peer !== 'pelsa').map((x) => x.score));
  ok(P('pelsa').score === low && P('pelsa').drawn === 0, `YD: empieza con el puntaje más bajo (${P('pelsa').score})`);
  ok(h.endsAt === clock, 'YD: entrar no mueve el reloj del dibujo');
  for (const x of others().slice(1)) x.guess(word);
  await until(() => h.endsAt < clock, 'con todos los que estaban, el turno se cierra sin esperar a quien acaba de entrar');
  await at('result');
  ok(h.drawerGain === 400, `YD: quien dibuja no pierde puntos por quien llegó tarde (${h.drawerGain})`);
  ok(late.join() === 'Dani,Elsa', `YD: avisa quién llegó (${late})`);

  // rondas de más y de menos
  h.addRounds(2); ok(h.set.rounds === 5, 'YD: +2 rondas'); h.addRounds(-9); ok(h.set.rounds === 1, 'YD: nunca menos que la que se juega'); h.addRounds(1);
  await until(() => a.st.rounds === 2, 'los celulares ven las rondas nuevas');
  h.next(); await at('spin'); ok(h.round === 2, 'YD: sigue la ronda 2');
  ok(P(h.drawer).drawn === 0, 'YD: gira entre quienes no han dibujado, los nuevos incluidos');

  // quien dibuja recarga: el turno lo espera y el dibujo vuelve
  hurry(); await at('choose'); hurry(); await at('draw');
  const D = ps.find((x) => x.peer === h.drawer), did = D.peer, dn = D.name;
  await until(() => D.drawing, 'el dibujante dibuja'); D.draw(1, 0, 1, [10, 10, 50, 50]); await until(() => h.ink.strokes.length === 1, 'llega el trazo');
  D.close(); await sleep(150);
  ok(h.phase === 'draw' && P(did).online, 'YD: la salida de quien dibuja no corta el turno de una vez');
  const D2 = join(did, dn);
  await until(() => D2.word === h.word && D2.ink.strokes.length === 1, 'quien dibuja vuelve con su palabra y su dibujo');
  ok(h.list.length === 5, 'YD: volver no duplica');
  ghostLeave(h, did); await sleep(AWAY_MS + 300);
  ok(h.phase === 'draw' && P(did).online, 'YD: el aviso tardío de la conexión vieja no saca a quien sigue ahí');
  h.endRound(); await at('result');
  const before = h.ranking().map((x) => [x.name, x.score]);
  h.next(); await at('end');

  // desde el podio: entra otro, y siguen con los mismos puntos
  const g = join('pfabi', 'Fabi'); await until(() => P('pfabi') && g.st?.ph === 'end', 'entra en el podio');
  h.keepPlaying(3); await at('spin');
  ok(h.set.rounds === 5 && h.round === 3, `YD: el podio agrega 3 rondas (${h.round}/${h.set.rounds})`);
  ok(before.every(([n, s]) => h.list.find((x) => x.name === n).score === s), 'YD: los puntos siguen');

  // un celular se va de verdad, y vuelve desde otro navegador con el mismo nombre
  const gone = [...h.players.keys()].find((k) => k !== h.drawer && P(k).score > 0 && k !== did) ?? 'pana', G = ps.findLast((x) => x.peer === gone), gs = P(gone).score, gd = P(gone).drawn, gn = G.name;
  G.close(); await until(() => !P(gone).online, 'se marca ausente', AWAY_MS + 1500);
  const n0 = h.list.length, back = join('potro', gn.toUpperCase());
  await until(() => back.same, 'el celular pregunta si es la misma persona'); ok(h.list.length === n0, 'YD: mientras responde no se crea otro');
  back.answer(true); await until(() => P('potro'), 'recupera su lugar');
  ok(h.list.length === n0 && P('potro').score === gs && P('potro').drawn === gd && P('potro').online && !P(gone), 'YD: vuelve con sus puntos y sin duplicarse');
  // y un tocayo es otra persona
  const c2 = ps.find((x) => x.peer !== 'potro' && P(x.peer)?.online && x.peer !== h.drawer && x !== D), c2n = c2.name; c2.close(); await until(() => !P(c2.peer).online, 'otro ausente', AWAY_MS + 1500);
  const twin = join('ptocayo', c2n); await until(() => twin.same, 'pregunta al tocayo'); twin.answer(false); await until(() => P('ptocayo'), 'entra el tocayo');
  ok(P(c2.peer) && P('ptocayo') !== P(c2.peer), 'YD: el tocayo es otro jugador y el lugar del ausente queda guardado');

  // terminar antes y volver a la sala: las rondas elegidas al principio
  h.endGame(); h.again(); ok(h.set.rounds === 3 && h.list.every((x) => x.score === 0 && x.online), 'YD: jugar otra vez vuelve a las 3 rondas de la sala');
  h.kick('potro'); await until(() => back.status === 'kicked', 'expulsar sigue funcionando');
  ps.forEach((x) => x.close()); h.close();
}

/* ---------------------------------------------------------------- Pass the Doodle */
async function doodle() {
  const c = code(), h = new DoodleHost(c), ps = [];
  const join = (id, name = id) => { const p = new DoodleClient(c, id, name, 1); ps.push(p); return p; };
  const live = () => ps.filter((p) => h.order.includes(p.peer) && p.relay.status === 'open' && !p.off_);
  const text = (p) => (p.task.kind === 'draw' ? 'data:image/webp;base64,AAAA' + p.name : `${p.name} says ${p.task.s}`);
  const step = (s) => until(() => h.phase === 'play' && h.step === s && live().every((p) => p.task?.s === s), `Doodle en el paso ${s}`);
  const hand = (list = live()) => list.forEach((p) => p.submit(text(p)));
  const sane = (m) => {
    ok(h.chains.length === h.order.length && new Set(h.hands).size === h.order.length, `${m}: una historia para cada uno`);
  };
  /** Nadie sigue lo que acaba de hacer, y ninguna historia pierde un paso. */
  const audit = (m) => {
    ok(h.chains.every((x) => x.items.length === h.steps && x.items.every((it) => it && it.v)), `${m}: todas las historias completas (${h.chains.map((x) => x.items.map((i) => (i?.v ? 1 : 0)).join('')).join(' ')})`);
    ok(h.chains.every((x) => x.items.every((it, i) => !i || it.by !== x.items[i - 1].by)), `${m}: nadie continúa lo suyo`);
  };
  ['Ana', 'Beto', 'Cata', 'Dani'].forEach((n) => join('p' + n.toLowerCase(), n));
  const W = new DoodleClient(c, 'pwatch', 'Host', 0, true);
  await until(() => h.lobby.size === 4 && W.players.length === 4, 'cuatro en la sala');
  const late = []; h.onLate = (p) => late.push(p.name + (p.now ? '!' : ''));

  // partida normal: reparto de siempre
  h.start('normal', 6); await step(0);
  ok(h.steps === 4, 'DD: tantos pasos como jugadores');
  for (let s = 0; s < 4; s++) { await step(s); ok(h.hands.every((x, pi) => x === (((pi - s) % 4) + 4) % 4), `DD: partida normal, paso ${s} con el reparto de siempre`); hand(); }
  await until(() => h.phase === 'reveal', 'revelación'); audit('DD normal');
  let shown = 1; while (h.phase === 'reveal') { h.next(); shown++; }
  ok(shown === 17, `DD: la revelación normal pasa por los 16 cuadros (${shown - 1})`);
  await until(() => W.phase === 'end' && ps[0].phase === 'end', 'final'); ok(W.album.length === 16 && ps[0].album.length === 16, 'DD: álbum completo');

  // otra ronda, con alguien que llegó durante el final; el álbum se queda
  const e = join('pelsa', 'Elsa'); await until(() => h.lobby.size === 5 && e.phase === 'end', 'entra en el final');
  h.another(); await step(0);
  ok(h.order.length === 5 && h.steps === 5 && W.album.length === 16, `DD: otra ronda con 5 y el álbum anterior (${h.order.length}, ${h.steps}, ${W.album.length})`);
  // tarde mientras todos escriben: su propia historia
  const clock = h.endsAt, f = join('pfabi', 'Fabi'); await until(() => f.task?.kind === 'write', 'escribe de una vez');
  ok(h.endsAt === clock, 'DD: entrar no mueve el reloj (la música va con él)'); sane('DD entra escribiendo');
  ok(f.order.includes('pfabi') && W.order.length === 6 && ps[0].order.length === 6, 'DD: todos ven a la tripulación nueva');
  hand(); await step(1);
  // tarde con tiempo: juega ya con una copia; varias entradas seguidas
  hand(live().slice(0, 2)); await until(() => h.done.size === 2, 'dos entregas');
  const g = join('pgabo', 'Gabo'), i = join('phugo', 'Hugo'); await until(() => g.task?.s === 1 && i.task?.s === 1, 'dibujan de una vez');
  ok(g.task.kind === 'draw' && g.task.prompt && i.task.prompt && g.task.prompt !== i.task.prompt, 'DD: dos tardíos, dos historias distintas');
  ok(h.done.size === 2, 'DD: no se pierde lo entregado'); sane('DD copias');
  // tarde sin tiempo: mira y entra en el paso siguiente
  h.endsAt = Date.now() + 20_000;
  const j = join('pirma', 'Irma'); await until(() => j.queued, 'espera mirando');
  ok(!h.order.includes('pirma') && j.phase === 'play' && !j.task, 'DD: sin tiempo, mira hasta el paso siguiente');
  hand(live().filter((p) => !h.done.has(p.peer)));
  await step(2); await until(() => j.task?.s === 2, 'entra en el paso siguiente'); ok(j.task.kind === 'describe' && !j.queued, 'DD: describe una copia'); sane('DD entra en el siguiente');

  // historias más largas
  h.addSteps(2); ok(h.steps === 7, 'DD: +2 pasos'); h.addSteps(20); ok(h.steps === 10, 'DD: tope de 10'); h.addSteps(-20); ok(h.steps === 3, 'DD: nunca menos que el paso actual'); h.addSteps(3);
  await until(() => ps[0].task.steps === 6, 'los celulares ven los pasos nuevos');

  // recargar: mismo puesto y mismo encargo
  const A = ps[0], prompt = A.task.prompt, size = h.order.length; A.close(); A.off_ = true; await sleep(120);
  ok(!h.gone.has('pana'), 'DD: una recarga no lo da por ido');
  const A2 = join('pana', 'Ana'); await until(() => A2.task?.prompt === prompt, 'vuelve su encargo'); ok(h.order.length === size, 'DD: volver no duplica');
  ghostLeave(h, 'pana');
  // otro se va de verdad: el paso no lo espera más de la cuenta, y vuelve desde otro celular
  const B = ps[1], bp = B.task.prompt; B.close(); B.off_ = true;
  hand(live().filter((p) => p !== B)); await sleep(500); ok(h.step === 2, 'DD: espera unos segundos a quien se cayó');
  const B2 = join('potro', ' beto '); await until(() => B2.same, 'pregunta si es él'); B2.answer(true); await until(() => B2.task?.prompt === bp, 'recupera su encargo en otro celular');
  ok(h.order.length === size && !h.order.includes('pbeto') && h.lobby.size === size, 'DD: sin duplicarse');
  hand([B2]); await step(3); ok(!h.gone.has('pana'), 'DD: el aviso tardío no saca a quien sigue');
  const C = ps[2]; C.close(); C.off_ = true; hand(); await until(() => h.step === 4, 'sigue sin quien se fue', AWAY_MS + 2000); ok(h.gone.has('pcata'), 'DD: ausente');
  const hole = h.chains.filter((x) => x.items[3].v === null).length; ok(hole === 1, `DD: solo falta lo suyo (${hole})`);
  for (let s = 4; s < h.steps; s++) { await until(() => live().every((p) => p.task?.s === s), `paso ${s}`); sane(`DD paso ${s}`); hand(); await until(() => h.step > s || h.phase === 'reveal', 'cierra'); }
  ok(h.chains.every((x) => x.items.every((it, k) => !k || it.by !== x.items[k - 1].by)), 'DD: con tardíos, nadie continúa lo suyo');

  // la revelación: cada copia va tras su original y arranca donde se separa
  const seen = []; while (h.phase === 'reveal') { seen.push([h.rc, h.ri]); h.next(); }
  const copies = h.chains.filter((x) => x.from !== undefined);
  ok(copies.length === 3 && copies.every((x) => { const k = h.chains.indexOf(x); return seen.find(([r]) => r === k)[1] === x.from && h.chains[k - 1].items[0].v === x.items[0].v; }), `DD: las copias (${copies.length}) se muestran tras su original, desde donde cambian`);
  await until(() => W.phase === 'end' && A2.phase === 'end', 'final 2');
  ok(W.album.length === 16 + h.chains.length * h.steps, `DD: el álbum guarda las dos rondas completas (${W.album.length})`);
  ok(new Set(W.album.map((x) => x.c)).size === 4 + h.chains.length && W.album.at(-1).r === 1, 'DD: historias numeradas sin repetirse');
  ok(W.album.some((x) => / \+ /.test(x.owner)), 'DD: la copia lleva los dos nombres');
  ok(late.join() === 'Elsa,Fabi!,Gabo!,Hugo!,Irma', `DD: avisa quién llegó (${late})`);
  h.again(); ok(h.phase === 'lobby' && !h.lobby.has('pcata') && h.told === 0, 'DD: jugar otra vez vuelve a la sala');
  await until(() => W.phase === 'lobby' && W.album.length === 0, 'álbum vacío');
  [...ps, W].forEach((x) => x.close()); h.close();
}

/* ---------------------------------------------------------------- reparto y asientos */
function sharing() {
  // grupos de 2 a 40 con tardíos en cualquier paso: nadie sigue lo suyo, y repetir historia es lo último
  let bad = 0, repeat = 0, n = 0;
  for (let g = 2; g <= 40; g += g < 10 ? 1 : 6) for (let k = 1; k <= 4; k++) {
    const order = Array.from({ length: g }, (_, i) => 'p' + i), seen = order.map(() => []);
    for (let s = 0; s < Math.min(10, g + k); s++) {
      if (s && s <= k) { order.push('t' + s); seen.push([...seen[s % g]]); }
      const hands = route(order, seen, s); n++;
      if (new Set(hands).size !== order.length) bad++;
      hands.forEach((c, pi) => { if (seen[c].at(-1) === order[pi]) bad++; else if (seen[c].includes(order[pi]) && s < g / 2) repeat++; });
      hands.forEach((c, pi) => seen[c].push(order[pi]));
    }
  }
  ok(bad === 0 && repeat === 0, `reparto: ${n} pasos sin choques (${bad}) ni repetidos evitables (${repeat})`);
  const box = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
  globalThis.localStorage = box(); globalThis.sessionStorage = box();
  let id = 0; const mk = () => 'x' + ++id, tab = () => { globalThis.sessionStorage = box(); };
  const one = seatId('dd', 'ABCD', 'José', mk); ok(seatId('dd', 'ABCD', 'José', mk) === one, 'asiento: recargar conserva el puesto');
  tab(); ok(seatId('dd', 'ABCD', 'jose ', mk) === one, 'asiento: cerrar la pestaña y volver por el QR, también');
  tab(); ok(seatId('dd', 'ABCD', 'Luis', mk) !== one, 'asiento: otro nombre en el mismo equipo es otro jugador');
  tab(); ok(seatId('dd', 'WXYZ', 'José', mk) !== one, 'asiento: otra sala, otro puesto');
  ok(nameKey('  JOSÉ   Luis') === 'jose luis', 'nombres sin tildes ni espacios');
}

sharing();
await Promise.all([youdraw(), doodle()]).catch((e) => { fail++; console.log('  FAIL', e.stack); });
console.log(`Llegar tarde y más rondas: ${pass} bien, ${fail} mal`);
await src.close();
process.exit(fail ? 1 : 0);
