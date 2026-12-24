/* Impostor (videogame mode): turns the course content of every unit into small packs the missions can use.
   It only READS src/content/generated/level-*.json and writes src/features/impostor/data/units-<level>.json.
   Run it again when the course content changes: node scripts/build-impostor-units.mjs */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'src/features/impostor/data');
export const LEVELS = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'];

const clean = (s) => String(s ?? '').replace(/<[^>]+>/g, '').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();
/* a sentence a student can rebuild or judge on a phone: one plain sentence, no notes, arrows or alternatives */
const plain = (s) => /^[A-Z0-9]/.test(s) && /[.?!]$/.test(s) && !/[…—–()/→"=:;[\]_*]|\.\.|[.?!] [A-Z]|\bnot '|'[a-z]+'(?!\w)/.test(s);
const words = (s) => s.split(' ');
const norm = (w) => w.toLowerCase().replace(/[.,!?]+$/, '');

/* mistakes that could be good English on their own: without the lesson in front, marking them wrong would be unfair */
const FAIR = new Set(`Do you like a coffee?|Would you mind if I open the window?|When I arrived, she cooked dinner.|After I had arrived, I had called her.|The screen is cracking.|At ten tomorrow I will work.|By June I will finish the course.|By 2030 I will finish the course.|By December I will complete the certification.|She could pass the exam even though she was ill.|If I had checked, this wouldn't happen.|We could have caught it if they told us.|The parts are being cleaned in three baths every morning.|What annoys me are the delays.|I had repaired my car last week.|The story broke already.|If I was you, I'd wait.|If I was you, I'd refuse.|The kind of person who they respect.|He said that he is busy.|She asked to wait outside.|They've investigated since March.|I've been reading three articles.|I've been reading three books this month.|By noon, he had been writing four articles.|She mustn't have seen the alert.|He mustn't have known about the meeting.|I would live in Cali as a child.|I like the music very much.|It's a good idea booking early.|Mario and her mother are here.|You are from Cali?|I study in the night.|She hasn't yet arrived home.|The room was too nice.|I decided to not go.|I plan to not work in August.|She asked me to not be late.|I wish I didn't say that.|How long do you work here?|Don't you think that is it too young?|I can't support my brother's bad mood.|Maybe it can be the router.|Maybe it can have been the sensor.`.split('|'));

/* where two sentences differ: [start, end of wrong, end of right], or null when it is not one short spot */
export function spot(wrong, right) {
  const a = words(wrong), b = words(right);
  let i = 0;
  while (i < a.length && i < b.length && norm(a[i]) === norm(b[i])) i++;
  let x = a.length, y = b.length;
  while (x > i && y > i && norm(a[x - 1]) === norm(b[y - 1])) { x--; y--; }
  if (i === x && i === y) return null;
  return [i, x, y];
}

function pack(lv) {
  const src = JSON.parse(fs.readFileSync(path.join(root, `src/content/generated/level-${lv}.json`), 'utf8'));
  return src.units.map((u) => {
    const seen = new Set();
    const s = [], f = [], d = [];
    u.grammar.forEach((g, gi) => {
      const lines = [...(g.examples || []), ...(g.more || []), ...(g.dialogue || []).map((x) => x.line), ...(g.fix || []).map((x) => x.right)];
      for (const raw of lines) {
        const t = clean(raw), n = words(t).length;
        if (!plain(t) || n < 4 || n > 11 || seen.has(t.toLowerCase())) continue;
        seen.add(t.toLowerCase());
        s.push([gi, t]);
      }
      for (const x of g.fix || []) {
        const w = clean(x.wrong), r = clean(x.right);
        if (FAIR.has(w) || !plain(w) || !plain(r) || words(w).length > 12 || words(r).length > 12) continue;
        const k = spot(w, r);
        if (!k || k[1] - k[0] > 3 || k[2] - k[0] > 3) continue;
        f.push([gi, w, r, clean(x.why)]);
      }
      const dl = (g.dialogue || []).map((x) => [clean(x.sp).slice(0, 12), clean(x.line)]);
      if (dl.length >= 4 && dl.every((x) => x[1].length <= 95)) d.push([gi, dl.slice(0, 5).map((x) => x.join('|'))]);
    });
    /* vocabulary: [term as you say it, definition, example with ___ or ""] */
    const v = u.vocab.map((x) => {
      const term = clean(x.term), bare = term.replace(/^(to|a|an|the) /i, '').replace(/^be /i, '');
      let gap = '';
      for (const e of (x.examples || []).map(clean)) {
        if (words(e).length > 14 || /___/.test(e)) continue;
        const re = new RegExp(`(^|[^A-Za-z'])(${bare.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![A-Za-z'])`, 'i');
        const m = re.exec(e);
        if (m && m.index + m[1].length > 0) { gap = e.slice(0, m.index + m[1].length) + '___' + e.slice(m.index + m[0].length); break; }
      }
      const def = clean(x.def).replace(/\.$/, '');
      return [bare, def.length > 110 ? def.slice(0, def.lastIndexOf(' ', 107)) + '…' : def, gap];
    }).filter((x) => x[0].length <= 26 && !/[/(…]/.test(x[0]) && x[1]).filter((x, i, a) => a.findIndex((y) => y[0].toLowerCase() === x[0].toLowerCase()) === i);
    const q = (u.test || []).map((x) => [clean(x.q), x.options.map(clean), x.answer, clean(x.explain)]).filter((x) => x[0].length <= 150 && x[1].length >= 3 && x[1].length <= 4 && x[1].every((o) => o.length <= 70) && x[2] >= 0 && x[2] < x[1].length);
    return { n: u.n, t: clean(u.title), th: clean(u.theme), g: u.grammar.map((g) => clean(g.name)), v, s, f, d, q };
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(out, { recursive: true });
  const index = {};
  for (const lv of LEVELS) {
    const p = pack(lv);
    fs.writeFileSync(path.join(out, `units-${lv}.json`), JSON.stringify(p) + '\n');
    index[lv.toUpperCase()] = p.map((u) => [u.n, u.t, u.th]);
    const c = (k) => p.map((u) => u[k].length);
    console.log(lv, p.length, 'units', Math.round(JSON.stringify(p).length / 1024) + ' KB', 'sentences', Math.min(...c('s')) + '–' + Math.max(...c('s')), 'fix', Math.min(...c('f')) + '–' + Math.max(...c('f')), 'dialogues', Math.min(...c('d')) + '–' + Math.max(...c('d')), 'vocab', Math.min(...c('v')), 'gaps', Math.min(...p.map((u) => u.v.filter((x) => x[2]).length)), 'exam', Math.min(...c('q')), 'spell', Math.min(...p.map((u) => u.v.filter((x) => /^[a-z]{4,10}$/.test(x[0])).length)));
  }
  fs.writeFileSync(path.join(out, 'units-index.json'), JSON.stringify(index) + '\n');
}
