// Generates and validates src/content/generated/where-is-it.json ("Where Is It?" game content).
// Usage: node scripts/gen-where-is-it.cjs   (prints OK + counts, or the list of errors)
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'src/content/generated/where-is-it.json');
const artSrc = fs.readFileSync(path.join(ROOT, 'public/visuals/vocab/art-map.js'), 'utf8');
const ART = new Set([...artSrc.matchAll(/^ "([^"]+)":/gm)].map(m => m[1]));

const RELS = ['in','on','under','next to','behind','in front of','between','near','opposite','above','below','inside','outside','at','by','among','beside','beneath','on top of','against','across from','in the middle of','in the corner of','over','underneath','alongside','adjacent to','facing','beyond','within','at the back of','on either side of'];
const LEVEL = {};
const lv = { A1:['in','on','under','next to','behind','in front of','between'], A2:['near','opposite','above','below','inside','outside','at','by'], B1:['among','beside','beneath','on top of','against','across from','in the middle of','in the corner of'], B2:['over','underneath','alongside','adjacent to','facing','beyond','within','at the back of','on either side of'] };
for (const k in lv) lv[k].forEach(r => LEVEL[r] = k);

// Distractor relations (always false for the correct placement)
const D = {
  'in':['on','behind'],'on':['under','behind'],'under':['on','in front of'],'next to':['on','in front of'],'behind':['in front of','on'],'in front of':['behind','on'],
  'near':['far from','on'],'opposite':['next to','behind'],'above':['below','on'],'below':['above','on top of'],'inside':['outside','on'],'outside':['inside','on'],'at':['in','under'],'by':['in','under'],
  'beside':['on','behind'],'beneath':['above','on top of'],'on top of':['under','in front of'],'against':['far from','on top of'],'across from':['next to','behind'],'in the middle of':['in the corner of','outside'],'in the corner of':['in the middle of','outside'],
  'over':['under','next to'],'underneath':['on top of','beside'],'alongside':['across from','on top of'],'adjacent to':['far from','on top of'],'facing':['behind','under'],'beyond':['in front of','next to'],'within':['outside','behind'],'at the back of':['at the front of','in the corner of']
};

// Art is square with transparent padding: DIMS holds each drawing's opaque bounding box (fractions) so a box can match its picture exactly.
const DIMS = JSON.parse(fs.readFileSync(path.join(__dirname, 'where-is-it-art-dims.json'), 'utf8'));
const r3 = v => Math.round(v * 1000) / 1000;
const aspect = art => { const b = DIMS[art]; return (b[2] - b[0]) / (b[3] - b[1]); };
// scene is 16:10, so a box of h (fraction of height) and picture aspect ar is w = h * 10 * ar / 16 wide
// F: picture anchor by centre-x, bottom and height (width follows the drawing).  S: simple SVG prop drawn in Scene.tsx by name.
const F = (id, word, art, cx, bottom, h, z, surface, container) => { const w = r3(h * 10 * aspect(art) / 16); return { id, word, art, crop: DIMS[art], x: r3(cx - w / 2), y: r3(bottom - h), w, h, z, surface: !!surface, container: !!container }; };
const S = (id, word, prop, cx, bottom, w, h, z, surface, container) => ({ id, word, art: null, prop, x: r3(cx - w / 2), y: r3(bottom - h), w, h, z, surface: !!surface, container: !!container });
const O = (id, word, art, emoji) => {
  if (!art) return { id, word, art: null, emoji, w: 0.07, h: 0.11 };
  const w = Math.min(0.09, r3(0.115 * 10 * aspect(art) / 16));
  return { id, word, art, crop: DIMS[art], w, h: r3(w * 16 / (10 * aspect(art))) };
};

const PL = new Set(['scissors', 'glasses']); // plural object words take "are"
const scenes = [];
const itemsAll = [];

function build(s) {
  const wordOf = Object.fromEntries(s.anchors.map(a => [a.id, a.word]));
  const objWord = Object.fromEntries(s.objects.map(o => [o.id, o.word]));
  const phr = a => a === 'room' ? s.room : 'the ' + wordOf[a];
  let n = 0; const id = () => `${s.p}-${String(++n).padStart(2, '0')}`;
  scenes.push({ id: s.id, title: s.title, title_es: s.title_es, levels: ['A1','A2','B1','B2'], anchors: s.anchors, objects: s.objects });
  const be = o => PL.has(objWord[o]) ? 'are' : 'is';
  const GAPR = ['opposite', 'across from', 'facing'];
  const gapText = (r, g) => r === 'across from' ? `on the other side of ${g}` : `across ${g}`;
  for (const f of s.follow) {
    const [L, o, r, a, extra] = f.split('|'); const an = a.split(',');
    let t;
    if (r === 'between') t = `Put the ${objWord[o]} between ${phr(an[0])} and ${phr(an[1])}.`;
    else if (r === 'among') t = `Put the ${objWord[o]} among ${extra}.`;
    else if (r === 'on either side of') t = `Put the ${objWord[o]} with ${phr(an[0])} and ${phr(an[1])} on either side of it.`;
    else if (r === 'within') t = `Put the ${objWord[o]} somewhere within ${phr(an[0])}.`;
    else if (r === 'facing' && an.length > 1) t = `Put the ${objWord[o]} across ${extra || phr(an[1])}, facing ${phr(an[0])}.`;
    else if (GAPR.includes(r) && an.length > 1) t = `Put the ${objWord[o]} ${r} ${phr(an[0])}, ${gapText(r, extra || phr(an[1]))}.`;
    else t = `Put the ${objWord[o]} ${r} ${phr(an[0])}.`;
    itemsAll.push({ id: id(), scene: s.id, level: L, mode: 'follow', text: t, object: o, relation: r, anchors: an });
  }
  for (const st of s.steps) {
    const [L, parts] = st.split('|');
    const steps = parts.split(';').map(p => { const [o, r, a] = p.split(':'); return { object: o, relation: r, anchors: a.split('+') }; });
    let t;
    if (steps[0].object === steps[1].object)
      t = `Put the ${objWord[steps[0].object]} ${steps[0].relation} ${phr(steps[0].anchors[0])}, ${steps[1].relation} ${phr(steps[1].anchors[0])}.`;
    else t = `Put the ${objWord[steps[0].object]} ${steps[0].relation} ${phr(steps[0].anchors[0])} and the ${objWord[steps[1].object]} ${steps[1].relation} ${phr(steps[1].anchors[0])}.`;
    itemsAll.push({ id: id(), scene: s.id, level: L, mode: 'follow', text: t, steps });
  }
  // Describe also uses every single-object Follow placement (same sentence, two wrong options), so a Describe round
  // can show the 10 different objects of the room too. Hand-written describe lines win; `noDescribe` drops a few.
  const seenD = new Set(s.describe.map(d => d.split('|').slice(0, 4).join('|')));
  const derived = s.follow.filter(f => {
    const [, , r] = f.split('|');
    return D[r] && !seenD.has(f.split('|').slice(0, 4).join('|')) && !(s.noDescribe || []).includes(f);
  }).map(f => { const [L, o, r, a, extra] = f.split('|'); return [L, o, r, a, '', extra || ''].join('|'); });
  let c = 0;
  for (const d of [...s.describe, ...derived]) {
    const [L, o, r, a, over, extra] = d.split('|'); const an = a.split(',');
    const S = (rel, anchors) => {
      const b = be(o);
      if (rel === 'between') return `The ${objWord[o]} ${b} between ${phr(anchors[0])} and ${phr(anchors[1])}.`;
      if (rel === 'among') return `The ${objWord[o]} ${b} among ${extra}.`;
      if (rel === 'facing' && anchors.length > 1) return `The ${objWord[o]} ${b} across ${extra || phr(anchors[1])}, facing ${phr(anchors[0])}.`;
      if (GAPR.includes(rel) && anchors.length > 1) return `The ${objWord[o]} ${b} ${rel} ${phr(anchors[0])}, ${gapText(rel, extra || phr(anchors[1]))}.`;
      return `The ${objWord[o]} ${b} ${rel} ${phr(anchors[0])}.`;
    };
    const correct = S(r, an);
    let dis;
    if (r === 'between') dis = [S('behind', [an[0]]), S('under', [an[1]])];
    else if (r === 'among') dis = [S('on', [an[0]]), S('under', [an[1]])];
    else { const rels = over ? over.split('/') : D[r]; dis = rels.map(x => S(x, [an[0]])); }
    const ans = (c * 2 + 1) % 3; c++;
    const options = [...dis]; options.splice(ans, 0, correct);
    itemsAll.push({ id: id(), scene: s.id, level: L, mode: 'describe', object: o, relation: r, anchors: an, options, answer: ans });
  }
}

// Rounds go park -> kitchen -> living room -> classroom -> street (the order of `scenes`). Each room has 10 objects that
// belong there, and every placement is one a person would really make (no cups on the floor, no hats floating on walls).

// ---------- PARK
build({ p: 'pk', id: 'park', title: 'Park', title_es: 'Parque', room: 'the park',
  anchors: [
    S('big-tree','big tree','tree',.10,.60,.17,.46,1),
    S('small-tree','small tree','tree',.90,.60,.12,.34,1),
    S('kiosk','kiosk','kiosk',.50,.45,.16,.25,0,0,1),
    S('bench','bench','bench',.30,.62,.17,.12,1,1),
    S('bin','bin','bin',.52,.62,.09,.13,1,0,1),
    S('flower-bed','flower bed','flower-bed',.68,.62,.16,.10,1,0,1),
    S('swings','swings','swings',.12,.94,.19,.30,2),
    S('pond','pond','pond',.40,.84,.26,.13,0,0,1),
    F('picnic-table','picnic table','table',.66,.96,.20,2,1),
    S('slide','slide','slide',.89,.94,.20,.26,2,1)],
  objects: [O('ball','ball','ball'),O('dog','dog','dog'),O('cat','cat','cat'),O('kite','kite','kite'),O('bicycle','bike','bicycle'),O('hat','hat','hat'),O('backpack','backpack','backpack'),O('duck','duck','duck'),O('umbrella','umbrella','umbrella'),O('basket','picnic basket','basket')],
  follow: ['A1|ball|under|big-tree','A1|hat|on|bench','A1|duck|in|pond','A1|dog|next to|bench','A1|cat|behind|small-tree','A1|bicycle|in front of|kiosk','A1|basket|on|picnic-table','A1|backpack|under|picnic-table','A1|umbrella|next to|picnic-table','A1|kite|between|swings,pond',
    'A1|cat|on|bench','A1|backpack|on|bench','A1|ball|between|bench,bin',
    'A2|dog|near|pond','A2|kite|above|small-tree','A2|duck|by|pond','A2|cat|near|flower-bed','A2|bicycle|near|kiosk','A2|umbrella|by|bench','A2|hat|outside|kiosk','A2|backpack|at|picnic-table','A2|basket|near|big-tree','A2|ball|opposite|bench,pond',
    'B1|dog|beside|pond','B1|cat|beneath|big-tree','B1|hat|on top of|slide','B1|bicycle|against|small-tree','B1|basket|across from|bench,pond','B1|ball|in the middle of|room','B1|duck|in the middle of|pond','B1|backpack|beside|bench','B1|umbrella|against|bench','B1|kite|in the corner of|room',
    'B2|kite|over|pond','B2|cat|underneath|picnic-table','B2|bicycle|alongside|pond','B2|backpack|adjacent to|swings','B2|dog|facing|kiosk','B2|ball|beyond|pond','B2|duck|within|pond','B2|basket|on either side of|bench,bin','B2|hat|underneath|big-tree','B2|umbrella|adjacent to|bench'],
  noDescribe: ['A2|backpack|at|picnic-table'],
  steps: ['B1|ball:on:slide;cat:under:picnic-table'],
  describe: ['A1|duck|in|pond|next to/behind','A1|ball|under|big-tree','A1|dog|next to|bench','A1|bicycle|in front of|kiosk',
    'A2|kite|above|small-tree','A2|dog|near|pond','A2|ball|opposite|bench,pond','A2|umbrella|outside|kiosk',
    'B1|dog|beside|pond','B1|cat|beneath|big-tree','B1|hat|on top of|slide','B1|duck|in the middle of|pond',
    'B2|kite|over|pond','B2|ball|beyond|pond','B2|duck|within|pond','B2|dog|facing|kiosk'] });

// ---------- KITCHEN (only food and kitchen things; the fridge, cupboard and bin open in 3D)
build({ p: 'k', id: 'kitchen', title: 'Kitchen', title_es: 'Cocina', room: 'the kitchen',
  anchors: [
    S('cupboard','cupboard','cupboard',.17,.27,.26,.18,0,1,1),
    F('window','window','window',.56,.30,.20,0),
    F('clock','clock','clock',.72,.22,.10,0),
    S('counter','counter','counter',.16,.62,.22,.20,1,1),
    F('cooker','cooker','cooker',.37,.62,.20,1,1),
    S('sink','sink','sink',.55,.62,.18,.20,1,0,1),
    F('fridge','fridge','fridge',.88,.70,.56,1,1,1),
    F('table','table','table',.46,.96,.22,2,1),
    F('chair-l','left chair','chair',.24,.96,.26,2,1),
    F('chair-r','right chair','chair',.68,.96,.26,2,1),
    S('bin','bin','bin',.90,.96,.10,.17,2,0,1)],
  objects: [O('cup','cup','cup'),O('plate','plate','plate'),O('apple','apple','apple'),O('bread','bread','bread'),O('milk','milk','milk'),O('egg','egg','egg'),O('cheese','cheese','cheese'),O('banana','banana','banana'),O('kettle','kettle','kettle'),O('spoon','spoon',null,'🥄')],
  follow: ['A1|milk|in|fridge','A1|egg|in|fridge','A1|cheese|in|fridge','A1|cup|in|cupboard','A1|plate|on|table','A1|bread|on|counter','A1|kettle|on|cooker','A1|spoon|in|sink','A1|apple|on|table','A1|banana|on|counter',
    'A1|apple|in|fridge','A1|plate|in|cupboard','A1|cup|on|table','A1|bread|in|cupboard','A1|plate|in|sink','A1|spoon|on|table',
    'A2|milk|inside|fridge','A2|egg|inside|fridge','A2|cheese|inside|fridge','A2|apple|inside|fridge','A2|plate|inside|cupboard','A2|bread|inside|cupboard','A2|spoon|inside|sink','A2|cup|below|cupboard','A2|banana|below|cupboard','A2|kettle|below|cupboard',
    'B1|kettle|on top of|cooker','B1|plate|on top of|table','B1|bread|on top of|counter','B1|apple|on top of|table','B1|milk|in the middle of|fridge','B1|egg|in the corner of|fridge','B1|cheese|in the corner of|fridge','B1|cup|in the corner of|cupboard','B1|spoon|in the middle of|sink','B1|banana|on top of|counter',
    'B2|milk|within|fridge','B2|egg|within|fridge','B2|cheese|at the back of|fridge','B2|apple|within|fridge','B2|plate|within|cupboard','B2|cup|within|cupboard','B2|bread|within|cupboard','B2|spoon|within|sink','B2|kettle|within|cupboard','B2|banana|within|cupboard'],
  steps: ['A1|milk:in:fridge;bread:on:counter'],
  describe: ['A1|milk|in|fridge','A1|plate|on|table','A1|kettle|on|cooker','A1|spoon|in|sink',
    'A2|egg|inside|fridge','A2|bread|inside|cupboard','A2|cup|below|cupboard','A2|cheese|inside|fridge',
    'B1|kettle|on top of|cooker','B1|milk|in the middle of|fridge','B1|cup|in the corner of|cupboard','B1|apple|on top of|table',
    'B2|cheese|at the back of|fridge','B2|plate|within|cupboard','B2|spoon|within|sink','B2|egg|within|fridge'] });

// ---------- LIVING ROOM
build({ p: 'lr', id: 'living-room', title: 'Living room', title_es: 'Sala', room: 'the room',
  anchors: [
    F('window','window','window',.14,.30,.22,0),
    F('picture','picture','picture',.45,.26,.17,0),
    F('bookshelf','bookshelf','bookshelf',.88,.50,.40,0,1,1),
    F('chest','chest of drawers','chest of drawers',.10,.58,.22,1,1,1),
    F('sofa','sofa','sofa',.46,.74,.25,1,1),
    F('armchair','armchair','chair',.10,.88,.28,1,1,1),
    F('table','table','table',.50,.93,.19,2,1),
    S('lamp','lamp','lamp',.69,.70,.05,.30,1),
    F('tv','TV','tv',.84,.78,.22,1,1),
    S('plant','plant','plant',.93,.96,.07,.14,2),
    F('box','toy box','box',.72,.96,.13,2,1,1)],
  objects: [O('cat','cat','cat'),O('dog','dog','dog'),O('ball','ball','ball'),O('cup','cup','cup'),O('key','key','key'),O('book','book',null,'📘'),O('teddy','teddy bear',null,'🧸'),O('glasses','glasses','glasses'),O('phone','phone','phone'),O('hat','hat','hat')],
  follow: ['A1|cat|under|table','A1|dog|in front of|tv','A1|ball|in|box','A1|cup|on|table','A1|key|in|chest','A1|book|in|bookshelf','A1|teddy|on|sofa','A1|phone|on|table','A1|glasses|on|chest','A1|hat|on|armchair',
    'A1|cat|on|sofa','A1|dog|next to|armchair','A1|cat|between|armchair,sofa','A1|dog|behind|sofa','A1|teddy|in|armchair','A1|ball|under|table','A1|phone|on|sofa','A1|cup|on|chest',
    'A2|key|inside|chest','A2|book|inside|bookshelf','A2|ball|inside|box','A2|teddy|inside|box','A2|dog|near|sofa','A2|cat|by|armchair','A2|hat|below|picture','A2|glasses|inside|chest',
    'B1|book|on top of|bookshelf','B1|cat|beside|armchair','B1|dog|against|sofa','B1|ball|in the middle of|room','B1|teddy|in the corner of|room','B1|cup|on top of|table','B1|glasses|on top of|chest','B1|key|in the corner of|box','B1|ball|beneath|table',
    'B2|dog|underneath|table','B2|dog|alongside|sofa','B2|dog|facing|tv','B2|key|within|chest','B2|cat|at the back of|room','B2|ball|within|box','B2|book|within|bookshelf','B2|glasses|within|chest','B2|teddy|on either side of|armchair,sofa'],
  noDescribe: ['A1|cup|on|table','A1|phone|on|table','A1|hat|on|armchair','B1|cup|on top of|table','B1|key|in the corner of|box'],
  steps: ['A1|cup:on:table;teddy:on:sofa'],
  describe: ['A1|cat|under|table','A1|ball|in|box','A1|dog|in front of|tv','A1|teddy|on|sofa',
    'A2|key|inside|chest','A2|book|inside|bookshelf','A2|dog|near|sofa','A2|hat|below|picture',
    'B1|cat|beside|armchair','B1|book|on top of|bookshelf','B1|ball|in the middle of|room','B1|glasses|on top of|chest',
    'B2|dog|underneath|table','B2|dog|facing|tv','B2|dog|alongside|sofa','B2|cat|at the back of|room'] });

// ---------- CLASSROOM
build({ p: 'cl', id: 'classroom', title: 'Classroom', title_es: 'Aula', room: 'the classroom',
  anchors: [
    S('whiteboard','whiteboard','whiteboard',.46,.30,.36,.24,0),
    F('clock','clock','clock',.74,.18,.10,0),
    F('window','window','window',.90,.30,.22,0),
    F('door','door','door',.09,.58,.46,0),
    F('tdesk',"teacher's desk",'desk',.45,.56,.20,1,1),
    F('tchair',"teacher's chair",'chair',.60,.56,.20,1,1),
    S('cupboard','cupboard','cupboard',.74,.60,.12,.26,1,1,1),
    F('bookshelf','bookshelf','bookshelf',.92,.66,.32,1,1,1),
    F('ldesk','left desk','desk',.36,.90,.24,2,1),
    F('rdesk','right desk','desk',.56,.90,.24,2,1),
    S('bin','bin','bin',.94,.96,.09,.15,2,0,1)],
  objects: [O('pencil','pencil','pencil'),O('backpack','backpack','backpack'),O('book','book',null,'📘'),O('ruler','ruler',null,'📏'),O('scissors','scissors','scissors'),O('ball','ball','ball'),O('apple','apple','apple'),O('glasses','glasses','glasses'),O('cap','cap','cap'),O('umbrella','umbrella','umbrella')],
  follow: ['A1|pencil|on|ldesk','A1|ruler|on|rdesk','A1|apple|on|tdesk','A1|glasses|on|tdesk','A1|book|in|bookshelf','A1|backpack|under|rdesk','A1|ball|under|ldesk','A1|scissors|in|cupboard','A1|cap|on|tchair','A1|umbrella|next to|door',
    'A1|book|on|tdesk','A1|pencil|on|rdesk','A1|backpack|next to|ldesk','A1|ball|in|cupboard','A1|ruler|in|cupboard',
    'A2|pencil|inside|cupboard','A2|book|below|whiteboard','A2|backpack|outside|cupboard','A2|ball|near|door','A2|umbrella|by|door','A2|scissors|inside|cupboard','A2|cap|below|clock','A2|ruler|inside|cupboard','A2|backpack|at|door',
    'B1|backpack|against|bookshelf','B1|ball|on top of|cupboard','B1|book|on top of|bookshelf','B1|scissors|in the corner of|cupboard','B1|umbrella|in the corner of|room','B1|apple|on top of|tdesk','B1|glasses|on top of|rdesk','B1|backpack|beneath|tdesk','B1|cap|on top of|cupboard',
    'B2|backpack|underneath|ldesk','B2|ruler|within|cupboard','B2|umbrella|adjacent to|door','B2|ball|on either side of|ldesk,rdesk','B2|pencil|within|cupboard','B2|book|within|bookshelf','B2|scissors|at the back of|cupboard'],
  noDescribe: ['B1|book|on top of|bookshelf','B1|scissors|in the corner of|cupboard','B2|scissors|at the back of|cupboard'],
  steps: ['A1|book:on:tdesk;backpack:under:ldesk'],
  describe: ['A1|pencil|on|ldesk','A1|backpack|under|rdesk','A1|apple|on|tdesk','A1|umbrella|next to|door',
    'A2|scissors|inside|cupboard','A2|ball|near|door','A2|book|below|whiteboard','A2|backpack|at|door|on/behind',
    'B1|backpack|against|bookshelf','B1|ball|on top of|cupboard','B1|backpack|beneath|tdesk','B1|umbrella|in the corner of|room',
    'B2|ruler|within|cupboard','B2|backpack|underneath|ldesk','B2|umbrella|adjacent to|door','B2|book|within|bookshelf'] });

// ---------- STREET
build({ p: 'st', id: 'street', title: 'Street', title_es: 'Calle', room: 'the street',
  anchors: [
    F('bank','bank','bank',.11,.40,.30,0,0,1),
    F('bakery','bakery','bakery',.33,.40,.26,0,0,1),
    F('supermarket','supermarket','supermarket',.55,.40,.30,0,0,1),
    F('post-office','post office','post office',.77,.40,.26,0,0,1),
    F('bus-stop','bus stop','bus stop',.94,.50,.20,1),
    S('street-light','street light','streetlight',.27,.58,.06,.17,1),
    F('traffic-light','traffic light','traffic-light',.62,.56,.16,1),
    S('crosswalk','zebra crossing','crosswalk',.45,.68,.26,.10,0,1),
    F('hotel','hotel','hotel',.11,.98,.24,2,0,1),
    F('library','library','library',.33,.98,.24,2,0,1),
    F('cafe','café','coffee shop',.55,.98,.24,2,0,1),
    F('school','school','school',.80,.98,.24,2,0,1)],
  objects: [O('car','car','car'),O('bicycle','bike','bicycle'),O('dog','dog','dog'),O('umbrella','umbrella','umbrella'),O('backpack','backpack','backpack'),O('book','book',null,'📘'),O('suitcase','suitcase','suitcase'),O('letter','letter',null,'✉️'),O('bread','bread','bread'),O('coffee','coffee','coffee')],
  follow: ['A1|dog|in front of|bank','A1|bicycle|next to|bakery','A1|car|in front of|supermarket','A1|umbrella|under|street-light','A1|backpack|between|street-light,traffic-light','A1|suitcase|next to|hotel','A1|book|in|library','A1|letter|in|post-office','A1|bread|in|bakery','A1|coffee|in|cafe',
    'A1|backpack|next to|school','A1|dog|next to|bus-stop',
    'A2|car|near|bus-stop','A2|car|opposite|bank,crosswalk|the road','A2|dog|at|bus-stop','A2|bicycle|by|traffic-light','A2|umbrella|outside|cafe','A2|letter|inside|post-office','A2|book|inside|library','A2|bread|inside|bakery','A2|coffee|inside|cafe','A2|suitcase|outside|hotel','A2|backpack|outside|school',
    'B1|bicycle|beside|school','B1|bicycle|against|bank','B1|car|across from|supermarket,crosswalk|the road','B1|dog|beside|bus-stop','B1|suitcase|beside|hotel','B1|coffee|in the corner of|cafe','B1|book|in the middle of|library','B1|letter|in the middle of|post-office','B1|bread|in the corner of|bakery','B1|backpack|against|bus-stop','B1|umbrella|beneath|traffic-light',
    'B2|car|beyond|crosswalk','B2|car|facing|school,crosswalk|the road','B2|bicycle|alongside|post-office','B2|car|adjacent to|bakery','B2|book|within|library','B2|letter|within|post-office','B2|bread|within|bakery','B2|coffee|at the back of|cafe','B2|suitcase|at the back of|hotel','B2|backpack|on either side of|street-light,traffic-light','B2|umbrella|underneath|street-light','B2|dog|adjacent to|bus-stop'],
  noDescribe: ['B1|coffee|in the corner of|cafe','B1|bread|in the corner of|bakery'],
  steps: ['A2|dog:at:bus-stop;car:near:bus-stop'],
  describe: ['A1|dog|in front of|bank','A1|bicycle|next to|bakery','A1|suitcase|next to|hotel','A1|coffee|in|cafe',
    'A2|car|opposite|bank,crosswalk||the road','A2|dog|at|bus-stop|behind/on','A2|letter|inside|post-office','A2|umbrella|outside|school',
    'B1|bicycle|beside|school','B1|car|across from|supermarket,crosswalk||the road','B1|bicycle|against|bank','B1|book|in the middle of|library',
    'B2|car|beyond|crosswalk','B2|car|facing|school,crosswalk||the road','B2|bicycle|alongside|post-office','B2|car|adjacent to|bakery'] });

const tips_es = {
  'in front of vs opposite': '"In front of" es delante de la parte delantera de algo (puede haber espacio). "Opposite" o "across from" es al otro lado de algo que queda en medio, como una calle o una mesa: The bank is opposite the hotel. Ojo: «enfrente de» suele ser opposite; «delante de» es in front of.',
  'above vs over': '"Above" es más alto que algo, no necesariamente justo encima (the clouds above the city). "Over" suele ser justo encima, a veces cubriendo o cruzando (a blanket over the bed, a bridge over the river). Si algo está justo encima sin tocar, valen los dos: a lamp above/over the table.',
  'below vs under / beneath': '"Below" es más bajo que algo, pero no necesariamente justo debajo. "Under", "beneath" y "underneath" indican que algo queda cubierto o tapado por lo de arriba; "beneath" es más formal o literario; "underneath" es neutro y subraya que algo queda tapado.',
  'between vs among': '"Between" se usa con cosas concretas que nombras una a una, sean dos o más (between the sofa and the lamp). "Among" se usa con un grupo de cosas parecidas sin nombrarlas (among the trees, among the desks).',
  'near vs next to': '"Next to" significa pegado, justo al lado. "Near" significa cerca, pero no tiene por qué tocar: puede haber algo de espacio.',
  'in vs at': '"In" es dentro de un espacio o contenedor (in the box, in the fridge). "At" es un punto o lugar de actividad (at the desk, at the bus stop, at the window).'
};

// ---------- validation
const anchorSet = {}; scenes.forEach(s => anchorSet[s.id] = new Set(s.anchors.map(a => a.id)));
const objSet = {}; scenes.forEach(s => objSet[s.id] = new Set(s.objects.map(a => a.id)));
const ids = new Set(); const errs = [];
const chk = (c, m) => { if (!c) errs.push(m); };
for (const s of scenes) {
  for (const x of [...s.anchors, ...s.objects]) { if (x.art) chk(ART.has(x.art), `${s.id}:${x.id} art ${x.art} missing`); else chk(x.emoji || x.prop, `${s.id}:${x.id} no emoji/prop`); }
  const seen = new Set(); s.anchors.forEach(a => { chk(!seen.has(a.id), 'dup anchor ' + a.id); seen.add(a.id); });
  chk(s.anchors.length >= 8 && s.anchors.length <= 14, s.id + ' anchors count');
  chk(s.objects.length >= 6 && s.objects.length <= 10, s.id + ' objects count');
  for (let i = 0; i < s.anchors.length; i++) for (let j = i + 1; j < s.anchors.length; j++) {
    const a = s.anchors[i], b = s.anchors[j];
    if (a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) errs.push(`overlap ${s.id}: ${a.id} / ${b.id}`);
  }
}
const arity = r => r === 'between' || r === 'on either side of' ? 2 : r === 'among' ? 3 : 1;
const counts = {};
for (const it of itemsAll) {
  chk(!ids.has(it.id), 'dup id ' + it.id); ids.add(it.id);
  const rels = it.steps ? it.steps : [it];
  for (const r of rels) {
    chk(RELS.includes(r.relation), it.id + ' bad rel ' + r.relation);
    chk(objSet[it.scene].has(r.object), it.id + ' bad obj ' + r.object);
    r.anchors.forEach(a => chk(a === 'room' || anchorSet[it.scene].has(a), it.id + ' bad anchor ' + a));
    chk(r.anchors.length >= arity(r.relation), it.id + ' arity');
    if (!it.steps) chk(it.level === LEVEL[r.relation], it.id + ` level ${it.level} vs ${LEVEL[r.relation]} for ${r.relation}`);
  }
  chk(it.mode === 'describe' || it.text, it.id + ' text');
  if (it.mode === 'describe') { chk(it.options.length === 3 && new Set(it.options).size === 3 && it.options.every(Boolean), it.id + ' options'); chk(it.answer >= 0 && it.answer < 3, it.id + ' ans'); }
  const k = `${it.scene}|${it.mode}`; counts[k] = (counts[k] || 0) + 1;
  counts[it.level] = (counts[it.level] || 0) + 1;
}
for (const s of scenes) { chk(counts[s.id + '|follow'] >= 24, s.id + ' follow'); chk(counts[s.id + '|describe'] >= 16, s.id + ' describe'); }
if (errs.length) { console.log(errs.join('\n')); process.exit(1); }
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ version: 1, scenes, items: itemsAll, tips_es }, null, 1));
console.log('OK', JSON.stringify(counts));
