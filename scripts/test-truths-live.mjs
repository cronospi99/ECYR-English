#!/usr/bin/env node
/** Two Truths & a Lie en vivo: partidas simuladas con varios celulares en una sala DEMO (sin red).
    Cubre todas las frases por ronda, votos con varias mentiras, Discussion Time, jugadores tardíos y el
    reenvío de frases (editar y volver a enviar, respuestas perdidas, sin pantalla del profe). npm run test:truths */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jiti = createJiti(import.meta.url, { interopDefault: true, alias: { '@': path.join(ROOT, 'src') } });
const g = globalThis;
const store = new Map();
g.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
g.location = { protocol: 'http:', hostname: 'localhost', pathname: '/truths', host: 'localhost' };
const { TruthsHost, TruthsClient, WIN, LOSE } = await jiti.import(path.join(ROOT, 'src/features/truths/live.ts'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ok = 0, bad = 0;
const check = (c, m) => { if (c) ok++; else { bad++; console.log('FAIL', m); } };

async function game(truths, lies) {
  const code = 'DEMO' + truths + lies;
  const host = new TruthsHost({ code, at: Date.now(), set: { truths, lies, voteS: 10 }, phase: 'lobby', idx: -1, players: [], rounds: [] });
  host.configure({ truths, lies, voteS: 10 });
  const names = ['Ana', 'Beto', 'Caro', 'Dani'];
  const cs = names.map((n, i) => new TruthsClient(code, 'peer-' + n.toLowerCase() + i, n));
  await sleep(300);
  check(host.list.length === 4, `${truths}+${lies}: 4 joined (${host.list.length})`);
  host.openWriting(); await sleep(100);
  cs.forEach((c, k) => c.send(Array.from({ length: truths }, (_, i) => `I like true thing number ${i} ${c.name}`), Array.from({ length: lies }, (_, i) => `I own fake thing number ${i} ${c.name}`)));
  await sleep(300);
  check(host.authors.length === 4, `${truths}+${lies}: all sent`);
  host.ignite(); await sleep(100);
  check(host.rounds.length === 4, `${truths}+${lies}: one round per student (${host.rounds.length})`);
  for (const r of host.rounds) { check(r.sents.length === truths + lies, `round has ${truths + lies} sentences (${r.sents.length})`); check(r.lies.length === lies, 'lies count'); check(r.lies.every((i) => r.sents[i].includes('fake')), 'lie indexes point at lies'); }
  // skip spin
  host.endsAt = Date.now() - 1; await sleep(400);
  check(host.phase === 'vote', 'vote phase');
  for (const c of cs) { const r = c.pub.round; if (c.me.author) continue; check(r.sents.length === truths + lies, `phone sees ${truths + lies} options (${r.sents.length})`); check(r.need === lies, 'phone need'); check(r.lies.length === 0, 'lies hidden while voting'); }
  const r = host.cur; const author = r.author;
  const voters = cs.filter((c) => c.peer !== author);
  // voter 0: marks all lies; voter 1: marks truths only; voter 2: no vote
  const truthIdx = r.sents.map((_, i) => i).filter((i) => !r.lies.includes(i));
  for (const i of r.lies) voters[0].toggle(i);
  const m = Math.min(lies, truthIdx.length); for (let k = 0; k < m; k++) voters[1].toggle(truthIdx[k]);
  // try marking more than allowed: should keep only `lies` marks
  if (truthIdx.length > lies) voters[1].toggle(truthIdx[lies]);
  await sleep(300);
  check(voters[1].me.vote.length === m, `cap at ${m} marks (${voters[1].me.vote.length})`);
  check((host.cur.votes.get(voters[1].peer) ?? []).length === m, 'host caps marks');
  host.reveal(); await sleep(300);
  const d0 = host.players.get(voters[0].peer).delta, d1 = host.players.get(voters[1].peer).delta, d2 = host.players.get(voters[2].peer).delta;
  check(d0 === WIN * lies, `all lies found = +${WIN * lies} (${d0})`);
  check(d1 === LOSE * m, `truths marked = ${LOSE * m} (${d1})`);
  check(d2 === LOSE, `no vote = ${LOSE} (${d2})`);
  check(host.players.get(author).delta === 0, 'author 0');
  const pr = voters[0].pub.round;
  check(pr.lies.length === lies && pr.votes.length === truths + lies && pr.who.length === truths + lies, 'reveal data sized right');
  // Discussion Time: the reveal waits with no limit, phones see it, Continue moves on
  let disc = []; host.onDiscuss = (on) => disc.push(on);
  host.startDiscussion(); host.endsAt = Date.now() - 1; await sleep(500);
  check(host.phase === 'reveal' && host.discussing, 'discussion holds the reveal past its clock');
  check(voters[0].pub.discuss === true, 'phones see discussion');
  check(voters[0].discussMs() >= 400, `phone clock counts up (${voters[0].discussMs()})`);
  host.toggleHold(); check(host.hold === true, 'pause button ignored during discussion');
  const idxBefore = host.idx;
  host.endDiscussion(); await sleep(200);
  check(!host.discussing && (host.phase === 'spin' || host.phase === 'podium') && host.idx === idxBefore + 1, 'continue starts the next round');
  check(voters[0].pub.discuss === false, 'phones see discussion ended');
  check(disc.join() === 'true,false', `discuss events (${disc.join()})`);
  // back to a reveal for the rest of the checks
  host.endsAt = Date.now() - 1; await sleep(300); host.reveal(); await sleep(200);
  host.startDiscussion(); host.next(); await sleep(150);
  check(!host.discussing && disc.join() === 'true,false,true,false', 'Next also ends the discussion');
  host.endsAt = Date.now() - 1; await sleep(300); host.reveal(); await sleep(200);
  // late joiner gets one round
  const late = new TruthsClient(code, 'peer-late9', 'Eva'); await sleep(200);
  late.send(Array.from({ length: truths }, (_, i) => `Late true sentence number ${i}`), Array.from({ length: lies }, (_, i) => `Late fake sentence number ${i}`)); await sleep(200);
  check(host.rounds.length === 5 && host.rounds[4].sents.length === truths + lies, `late joiner adds one full round (${host.rounds.length})`);
  // save/restore round trip
  const saved = TruthsHost.saved(); check(!!saved && (saved.rounds[0]).lies.length === lies, 'saved rounds keep lies');
  // run to podium
  while (host.phase !== 'podium') { if (host.phase === 'reveal') host.next(); else if (host.phase === 'spin') host.endsAt = Date.now() - 1; else if (host.phase === 'vote') host.reveal(); await sleep(250); }
  check(host.phase === 'podium', 'podium reached');
  [...cs, late].forEach((c) => c.close()); host.close();
}
async function resend() {
  const code = 'DEMORS';
  const host = new TruthsHost({ code, at: Date.now(), set: { truths: 2, lies: 1, voteS: 10 }, phase: 'lobby', idx: -1, players: [], rounds: [] });
  const a = new TruthsClient(code, 'peer-ana01', 'Ana'), b = new TruthsClient(code, 'peer-beto02', 'Beto'), c = new TruthsClient(code, 'peer-caro03', 'Caro');
  await sleep(300); host.openWriting(); await sleep(150);
  const T = (k) => [`I have a red bike ${k}`, `I like green apples ${k}`], L = (k) => [`I can fly a plane ${k}`];
  a.send(T('one'), L('one')); check(a.sending, 'sending while waiting'); await sleep(200);
  check(!a.sending && a.saved === 1 && a.me.sent, `first send done (${a.sending} ${a.saved})`);
  // the reported bug: edit and send again
  a.send(T('two'), L('two')); await sleep(200);
  check(!a.sending, 'edit + resend: no longer stuck on Sending');
  check(a.saved === 2, `edit counted as saved (${a.saved})`);
  check(host.players.get(a.peer).truths[0] === 'I have a red bike two', 'host has the edited sentences');
  check(host.pieces.length === 3, `edit adds no extra sphere pieces (${host.pieces.length})`);
  // resend with no changes, and several edits in a row
  a.send(T('two'), L('two')); await sleep(150); check(!a.sending && a.saved === 3, 'resend unchanged ok');
  for (const k of ['x', 'y', 'z']) { a.send(T(k), L(k)); await sleep(120); }
  check(!a.sending && a.saved === 6 && host.players.get(a.peer).lies[0] === 'I can fly a plane z', `several edits ok (${a.saved})`);
  // an invalid edit answers with an error, never sticks
  a.send(['short', 'x'], L('q')); await sleep(150); check(!a.sending && a.me.err === 'invalid', `invalid edit returns error (${a.me.err})`);
  // the host's answer gets lost: the phone retries and the host treats it as the same send
  const realSend = host.relay.send.bind(host.relay); let dropped = 0;
  (host.relay).send = (msg, to) => { if (msg?.k === 'me' && to === b.peer && dropped < 1) { dropped++; return; } return realSend(msg, to); };
  b.send(T('b'), L('b')); await sleep(400); check(b.sending, 'still waiting after a lost answer');
  await sleep(3800); check(!b.sending && b.saved === 1 && !b.me.err, `retry after lost answer ok (${b.sending} ${b.me.err})`);
  check(host.pieces.length === 6, `retry adds no duplicate pieces (${host.pieces.length})`);
  (host.relay).send = realSend;
  // late joiner whose answer is lost: the retry must not come back as "locked"
  host.ignite(); await sleep(150);
  const late = new TruthsClient(code, 'peer-late04', 'Dani'); await sleep(250);
  dropped = 0; (host.relay).send = (msg, to) => { if (msg?.k === 'me' && to === late.peer && dropped < 1) { dropped++; return; } return realSend(msg, to); };
  late.send(T('late'), L('late')); await sleep(4300);
  check(!late.sending && late.saved === 1 && late.me.err === '', `late send retried, not locked (${late.me.err})`);
  check(host.rounds.filter((r) => r.author === late.peer).length === 1, 'late joiner has exactly one round');
  (host.relay).send = realSend;
  // the teacher's screen is gone: the phone gives up with a message instead of hanging
  host.close();
  c.send(T('c'), L('c')); await sleep(14000);
  check(!c.sending && c.me.err === 'noanswer', `no host: gives up (${c.sending} ${c.me.err})`);
  [a, b, c, late].forEach((x) => x.close());
}
(async () => {
  await resend();
  for (const [t, l] of [[2, 1], [3, 1], [4, 2], [6, 3], [2, 3]]) await game(t, l);
  // legacy save with `lie`
  const h = new TruthsHost({ code: 'DEMOLEG', at: Date.now(), set: { truths: 2, lies: 1, voteS: 30 }, phase: 'reveal', idx: 0, players: [], rounds: [{ author: 'x', sents: ['a', 'b', 'c'], lie: 2, done: true }] });
  check(h.rounds[0].lies[0] === 2, 'legacy save converts lie → lies'); h.close();
  console.log(`ok ${ok} fail ${bad}`); process.exit(bad ? 1 : 0);
})();
