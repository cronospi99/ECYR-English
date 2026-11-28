#!/usr/bin/env node
/**
 * Pruebas de los "clue hunts": valida el esquema de cada paquete src/content/clue-hunts/<id>.json
 * y ejecuta los casos ok/no de <id>.cases.json con el motor real (src/lib/clueHunt/match.ts).
 *   npm run test:hunt
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createJiti } from 'jiti';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'src/content/clue-hunts');
const jiti = createJiti(import.meta.url, { interopDefault: true });
const { match, matchAnswer, matchCode, normalize, compileRx } = await jiti.import(path.join(ROOT, 'src/lib/clueHunt/match.ts'));

const { trySolve, emptyProg, fiftyFifty, cpDone, hitCount, missCount, normalizePack } = await jiti.import(path.join(ROOT, 'src/lib/clueHunt/progress.ts'));

let pass = 0, fail = 0;
const bad = (m) => { fail++; console.log('  FAIL', m); };
const ok = (c, m) => (c ? pass++ : bad(m));
const bi = (v, fr = true) => v && typeof v.en === 'string' && v.en && (!fr || (typeof v.fr === 'string' && v.fr));

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json') && !f.endsWith('.cases.json'));
ok(files.length > 0, 'no hay paquetes');
for (const f of files) {
  const slug = f.replace(/\.json$/, '');
  console.log(`# ${slug}`);
  const p = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
  ok(p.id && p.version, `${slug}: id/version`);
  const LV = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
  const level = p.level ?? 'A2', lang = p.lang ?? ['en', 'fr'], theme = p.theme ?? 'diwali';
  ok(LV.includes(level), `${slug}: level ${level}`);
  ok(Array.isArray(lang) && lang.includes('en') && lang.every((l) => ['en', 'fr'].includes(l)), `${slug}: lang ${JSON.stringify(lang)}`);
  ok(['diwali', 'short-circuit', 'cellphone-case'].includes(theme), `${slug}: theme ${theme}`);
  const FR = lang.includes('fr');
  const bi2 = (v) => bi(v, FR) && (FR || v.fr === undefined || typeof v.fr === 'string');
  ok(bi2(p.title) && bi2(p.subtitle), `${slug}: title/subtitle ${FR ? 'EN+FR' : 'EN'}`);
  const usesPassage = (p.checkpoints ?? []).some((cp) => cp.passage);
  ok(p.scoring && p.scoring.correct > 0 && p.scoring.hintCost >= 0 && p.scoring.minPerCard >= 0, `${slug}: scoring`);
  ok(Array.isArray(p.supportLinks) && Array.isArray(p.pending), `${slug}: supportLinks/pending`);
  const cpIds = new Set(), codes = new Set(), cardIds = new Set();
  const cards = [];
  for (const cp of p.checkpoints ?? []) {
    ok(!cpIds.has(cp.id), `${slug}: checkpoint id repetido ${cp.id}`); cpIds.add(cp.id);
    ok(/^[A-Z0-9]{3,12}$/.test(cp.code), `${slug}/${cp.id}: code en MAYÚSCULAS`);
    ok(!codes.has(cp.code), `${slug}: code repetido ${cp.code}`); codes.add(cp.code);
    ok(bi2(cp.title) && bi2(cp.blurb), `${slug}/${cp.id}: title/blurb idioma`);
    if (usesPassage) ok(bi2(cp.passage), `${slug}/${cp.id}: falta passage (el paquete lo usa)`);
    ok(typeof cp.icon === 'string' && cp.icon, `${slug}/${cp.id}: icon ${cp.icon}`);
    for (const c of cp.cards ?? []) {
      ok(!cardIds.has(c.id), `${slug}: card id repetido ${c.id}`); cardIds.add(c.id);
      cards.push(c);
      const choice = c.kind === 'mc' || c.kind === 'tf';
      ok(bi2(c.label) && bi2(c.prompt) && bi2(c.funFact) && (choice || bi2(c.answer)) && (c.kind === 'tf' ? !c.hint || bi2(c.hint) : bi2(c.hint)), `${slug}/${c.id}: textos ${FR ? 'EN+FR' : 'EN'}`);
      ok(['clue', 'question', 'riddle', 'mc', 'tf'].includes(c.kind), `${slug}/${c.id}: kind`);
      if (c.kind === 'mc') {
        ok(Array.isArray(c.options) && c.options.length === 4 && c.options.every((o) => typeof o === 'string' && o.trim()), `${slug}/${c.id}: mc necesita 4 opciones no vacías`);
        ok(new Set((c.options ?? []).map((o) => normalize(o))).size === 4, `${slug}/${c.id}: opciones repetidas`);
        ok(Number.isInteger(c.correct) && c.correct >= 0 && c.correct <= 3, `${slug}/${c.id}: correct fuera de rango`);
        ok(!c.accept?.length, `${slug}/${c.id}: mc no lleva accept`);
      }
      if (c.kind === 'tf') { ok(typeof c.correct === 'boolean', `${slug}/${c.id}: tf necesita correct boolean`); ok(!c.accept?.length, `${slug}/${c.id}: tf no lleva accept`); }
      ok(typeof c.enabled === 'boolean' && typeof c.needsConfirmation === 'boolean', `${slug}/${c.id}: flags`);
      for (const r of [...(c.accept ?? []), ...(c.reject ?? [])]) { try { compileRx(r); pass++; } catch (e) { bad(`${slug}/${c.id}: regex no compila ${r}`); } }
      if (c.enabled && !choice) ok(c.accept?.length >= 1, `${slug}/${c.id}: tarjeta activa sin accept`);
      for (const r of c.nudge ?? []) { try { compileRx(r); pass++; } catch (e) { bad(`${slug}/${c.id}: nudge no compila ${r}`); } }
      ok(!c.enabled || bi2(c.shortLabel), `${slug}/${c.id}: falta shortLabel`);
      for (const w of c.fuzzy ?? []) ok(normalize(w).length >= 4, `${slug}/${c.id}: fuzzy "${w}" < 4 letras`);
    }
  }
  const cf = path.join(DIR, `${slug}.cases.json`);
  if (!fs.existsSync(cf)) { if (cards.some((c) => c.kind !== 'mc' && c.kind !== 'tf')) bad(`${slug}: falta ${slug}.cases.json`); else for (const cp of p.checkpoints) ok(matchCode(cp.code, cp.code), `${slug}/${cp.id}: code`); continue; }
  const cases = JSON.parse(fs.readFileSync(cf, 'utf8'));
  for (const c of cards) {
    const k = cases[c.id];
    if (!k) { if (c.enabled && c.kind !== 'mc' && c.kind !== 'tf') bad(`${slug}/${c.id}: tarjeta activa sin casos`); continue; }
    for (const s of k.ok ?? []) ok(matchAnswer(c, s), `${slug}/${c.id}: debía ACEPTAR ${JSON.stringify(s)}`);
    for (const s of k.no ?? []) ok(!matchAnswer(c, s), `${slug}/${c.id}: debía RECHAZAR ${JSON.stringify(s)}`);
    for (const s of k.nudge ?? []) ok(match(c, s) === 'nudge', `${slug}/${c.id}: debía dar 'nudge' ${JSON.stringify(s)} (dio ${match(c, s)})`);
  }
  for (const cp of p.checkpoints) {
    ok(matchCode(cp.code, cp.code) && matchCode(cp.code, ` ${cp.code.toLowerCase()}! `), `${slug}/${cp.id}: code no se valida a sí mismo`);
  }
}
// motor mc/tf: un intento, fallo = 0 pts y cuenta como respondida, 50/50 quita 2 incorrectas
{
  const mc = { id: 'x1', kind: 'mc', enabled: true, options: ['a', 'b', 'c', 'd'], correct: 2, label: { en: 'x' }, prompt: { en: 'x' }, funFact: { en: 'x' } };
  const tf = { id: 'x2', kind: 'tf', enabled: true, correct: false, label: { en: 'x' }, prompt: { en: 'x' }, funFact: { en: 'x' } };
  const pk = normalizePack({ id: 't', version: 1, scoring: { correct: 100, hintCost: 30, minPerCard: 40 }, checkpoints: [{ id: 'k', code: 'ABC', cards: [mc, tf] }] });
  const o = { codes: false, drafts: false };
  ok(pk.theme === 'diwali' && pk.level === 'A2' && pk.lang.includes('fr'), 'normalizePack defaults');
  const g = emptyProg();
  const rm = trySolve(pk, g, 'x1', '1', o, 10);
  ok(!rm.ok && rm.reason === 'miss' && g.solved.x1.pts === 0 && g.solved.x1.miss, 'mc fallo = 0 pts cerrada');
  ok(trySolve(pk, g, 'x1', '2', o, 20).reason === 'solved', 'mc: un solo intento');
  ok(trySolve(pk, g, 'x2', 'maybe', o, 30).reason === 'unknown' && !g.solved.x2, 'tf: valor inválido no cuenta');
  const rt = trySolve(pk, g, 'x2', 'false', o, 40);
  ok(rt.ok && rt.pts === 100, 'tf acierto = puntos normales');
  ok(cpDone(g, pk.checkpoints[0], o) && hitCount(g, pk, o) === 1 && missCount(g, pk, o) === 1, 'checkpoint completo con fallo; marcador 1/1');
  const ff = fiftyFifty(mc);
  ok(ff.length === 2 && !ff.includes(2) && new Set(ff).size === 2, '50/50 quita 2 incorrectas');
  const g2 = emptyProg(); g2.hints.push('x1');
  const r2 = trySolve(pk, g2, 'x1', '2', o, 5);
  ok(r2.ok && r2.pts === 70, 'mc con 50/50 acierta con coste de pista');
}
console.log(`\n${pass} correctas, ${fail} fallos`);
process.exit(fail ? 1 : 0);
