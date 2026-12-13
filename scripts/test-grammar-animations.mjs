#!/usr/bin/env node
/**
 * Grammar in motion: every grammar point of the six level books has a visual
 * explainer the animation can play, with valid roles, timelines and texts.
 * Formulas whose blocks do not spell their example (punctuation aside) are
 * warnings. npm run test:animations
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const gen = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, 'src/content/generated', f), 'utf8'));
const ROLES = new Set(['subject', 'aux', 'be', 'modal', 'verb', 'neg', 'object', 'complement', 'time', 'place', 'question', 'connector', 'particle', 'adjective', 'noun', 'end']);
const TIMES = new Set(['habit', 'now', 'past-point', 'past-span', 'past-before-past', 'past-to-now', 'future-plan', 'future-point', 'future-before', 'unreal-present', 'unreal-past', 'none']);
const PUNCT = /^[.,!?;:…]+$/;
const join = (parts) => parts.reduce((s, p) => (s === '' ? p.en : PUNCT.test(p.en) ? s + p.en : `${s} ${p.en}`), '');
const norm = (s) => s.replace(/[’']/g, "'").replace(/[.,!?;:…]/g, '').replace(/\s+/g, ' ').trim();

let errors = 0;
let warnings = 0;
const err = (m) => (errors++, console.log(`ERROR ${m}`));
const warn = (m) => (warnings++, console.log(`aviso ${m}`));
const text = (v) => typeof v === 'string' && v.trim().length > 0;

for (const lvl of ['a1', 'a2', 'b1', 'b2', 'c1', 'c2']) {
  const book = gen(`level-${lvl}.json`);
  const ex = gen(`explainers-${lvl}.json`);
  let points = 0;
  for (const u of book.units)
    (u.grammar ?? []).forEach((g, i) => {
      points++;
      const key = `${lvl.toUpperCase()}-${u.n}-${i}`;
      const e = ex[key];
      if (!e) return err(`${key} (${g.name}): sin explicación visual, no tendrá animación`);
      for (const f of ['icon', 'purpose_es', 'idea_es']) if (!text(e[f])) err(`${key}: falta ${f}`);
      if (!text(e.example?.en) || !text(e.example?.es)) err(`${key}: falta el ejemplo`);
      const formulas = [['formula', e.formula, e.example]];
      if (e.formula2) {
        if (!text(e.formula2.title_es)) err(`${key}: formula2 sin título`);
        formulas.push(['formula2', e.formula2.parts, e.formula2.example]);
      }
      for (const [name, parts, example] of formulas) {
        if (!Array.isArray(parts) || parts.filter((p) => p.role !== 'end').length < 2) err(`${key}: ${name} necesita al menos 2 bloques`);
        for (const p of parts ?? []) {
          if (!ROLES.has(p.role)) err(`${key}: ${name} con rol desconocido «${p.role}»`);
          if (!text(p.en) || typeof p.label_es !== 'string') err(`${key}: ${name} con un bloque vacío`);
        }
        if (parts && example?.en && norm(join(parts)) !== norm(example.en)) warn(`${key}: ${name} «${join(parts)}» ≠ «${example.en}»`);
      }
      if (e.timeline && !TIMES.has(e.timeline.type)) err(`${key}: línea del tiempo desconocida «${e.timeline.type}»`);
      if (e.compare && !(text(e.compare.es) && text(e.compare.en))) err(`${key}: compare incompleto`);
      if (e.mistake && !(text(e.mistake.wrong) && text(e.mistake.right) && text(e.mistake.why_es))) err(`${key}: mistake incompleto`);
      if (e.mistake && norm(e.mistake.wrong) === norm(e.mistake.right)) err(`${key}: el error y la corrección son iguales`);
    });
  const extra = Object.keys(ex).filter((k) => {
    const [, n, i] = k.split('-').map(Number);
    return !book.units.find((u) => u.n === n)?.grammar?.[i];
  });
  for (const k of extra) warn(`${k}: explicación sin tema en el libro`);
  console.log(`ok   ${lvl.toUpperCase()}: ${points} temas, ${Object.keys(ex).length} explicaciones`);
}
console.log(`\n${errors} error(es), ${warnings} aviso(s)`);
process.exit(errors ? 1 : 0);
