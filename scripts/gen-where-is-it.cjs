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

const PL = new Set(['scissors']); // plural object words take "are"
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
  let c = 0;
  for (const d of s.describe) {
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

// ---------- LIVING ROOM
build({ p: 'lr', id: 'living-room', title: 'Living room', title_es: 'Sala', room: 'the room',
  anchors: [
    F('window','window','window',.14,.30,.22,0),
    F('picture','picture','picture',.45,.26,.17,0),
    F('bookshelf','bookshelf','bookshelf',.88,.50,.40,0,1),
    F('chest','chest of drawers','chest of drawers',.10,.58,.22,1,1,1),
    F('sofa','sofa','sofa',.46,.74,.25,1,1),
    F('armchair','armchair','chair',.10,.88,.28,1,1,1),
    F('table','table','table',.50,.93,.19,2,1),
    S('lamp','lamp','lamp',.69,.70,.05,.30,1),
    F('tv','TV','tv',.84,.78,.22,1,1),
    S('plant','plant','plant',.93,.96,.07,.14,2),
    F('box','box','box',.72,.96,.13,2,1,1)],
  objects: [O('cat','cat','cat'),O('dog','dog','dog'),O('ball','ball','ball'),O('cup','cup','cup'),O('key','key','key'),O('hat','hat','hat'),O('book','book',null,'📘'),O('teddy','teddy bear',null,'🧸')],
  follow: ['A1|cat|under|table','A1|ball|on|sofa','A1|key|in|box','A1|dog|next to|armchair','A1|teddy|behind|sofa','A1|hat|in front of|tv','A1|cup|on|table','A1|cat|between|armchair,sofa','A1|dog|in front of|table',
    'A2|book|near|lamp','A2|teddy|above|sofa','A2|ball|below|picture','A2|cup|inside|box','A2|key|outside|box','A2|cat|by|window',
    'B1|ball|among|sofa,table,armchair|the furniture','B1|dog|beside|armchair','B1|ball|beneath|picture','B1|book|on top of|bookshelf','B1|teddy|against|sofa','B1|ball|in the middle of|room','B1|hat|in the corner of|room',
    'B2|ball|over|table','B2|dog|underneath|table','B2|dog|alongside|sofa','B2|cup|adjacent to|tv','B2|dog|facing|tv','B2|key|within|chest','B2|cat|at the back of|room','B2|teddy|on either side of|armchair,sofa'],
  steps: ['A2|cat:under:table;cat:next to:box','B1|ball:on:sofa;dog:under:table'],
  describe: ['A1|ball|behind|sofa','A1|cat|under|table','A1|key|in|box','A1|dog|in front of|tv',
    'A2|teddy|above|sofa','A2|cup|inside|box','A2|hat|near|lamp','A2|book|below|picture',
    'B1|cat|beside|armchair','B1|ball|beneath|table','B1|book|on top of|bookshelf','B1|hat|in the corner of|room',
    'B2|ball|over|table','B2|dog|facing|tv','B2|dog|alongside|sofa','B2|cat|at the back of|room'] });

// ---------- KITCHEN
build({ p: 'k', id: 'kitchen', title: 'Kitchen', title_es: 'Cocina', room: 'the kitchen',
  anchors: [
    F('window','window','window',.10,.30,.22,0),
    S('cupboard','cupboard','cupboard',.40,.22,.30,.18,0,1,1),
    F('clock','clock','clock',.66,.20,.10,0),
    F('fridge','fridge','fridge',.88,.70,.56,1,1,1),
    S('counter','counter','counter',.16,.62,.22,.20,1,1),
    F('oven','oven','oven',.36,.62,.20,1,1),
    S('sink','sink','sink',.56,.62,.18,.20,1,0,1),
    F('table','table','table',.46,.96,.22,2,1),
    F('chair-l','left chair','chair',.24,.96,.26,2,1),
    F('chair-r','right chair','chair',.68,.96,.26,2,1),
    S('bin','bin','bin',.90,.96,.10,.17,2,0,1)],
  objects: [O('cup','cup','cup'),O('plate','plate','plate'),O('apple','apple','apple'),O('bread','bread','bread'),O('milk','milk','milk'),O('egg','egg','egg'),O('cheese','cheese','cheese'),O('cat','cat','cat')],
  follow: ['A1|milk|in|fridge','A1|cup|on|table','A1|cat|under|chair-l','A1|apple|on|counter','A1|cat|in front of|fridge','A1|egg|next to|oven','A1|bread|behind|table','A1|cheese|between|sink,fridge','A1|cheese|in|cupboard',
    'A2|apple|near|fridge','A2|cup|above|oven','A2|plate|below|cupboard','A2|bread|inside|cupboard','A2|egg|outside|fridge','A2|cat|at|table','A2|cat|by|window',
    'B1|cat|among|chair-l,table,chair-r|the furniture','B1|cat|beside|bin','B1|cat|beneath|sink','B1|cheese|on top of|fridge','B1|cat|against|fridge','B1|cat|in the middle of|room','B1|apple|in the corner of|room',
    'B2|cup|over|sink','B2|cat|underneath|table','B2|plate|alongside|counter','B2|milk|adjacent to|fridge','B2|cat|facing|fridge','B2|milk|within|fridge','B2|cat|at the back of|room','B2|plate|on either side of|chair-l,chair-r'],
  steps: ['A2|cat:under:table;cat:next to:chair-r','B1|cup:on:table;apple:in:sink'],
  describe: ['A1|milk|in|fridge','A1|cat|behind|table','A1|cup|on|table','A1|cat|in front of|fridge',
    'A2|cup|above|oven','A2|bread|inside|cupboard','A2|egg|outside|fridge','A2|cat|near|window',
    'B1|cat|beneath|sink','B1|cheese|on top of|fridge','B1|cat|among|chair-l,table,chair-r||the furniture','B1|cat|in the corner of|room',
    'B2|cup|over|sink','B2|cat|facing|fridge','B2|cat|underneath|table','B2|milk|within|fridge'] });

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
  objects: [O('pencil','pencil','pencil'),O('backpack','backpack','backpack'),O('book','book',null,'📘'),O('ruler','ruler',null,'📏'),O('scissors','scissors','scissors'),O('ball','ball','ball'),O('hat','hat','hat'),O('frog','class frog','frog')],
  follow: ['A1|pencil|on|ldesk','A1|backpack|under|rdesk','A1|ball|in|bin','A1|book|on|tdesk','A1|hat|next to|door','A1|hat|in front of|whiteboard','A1|ruler|behind|ldesk','A1|scissors|in|cupboard','A1|pencil|between|ldesk,rdesk',
    'A2|ball|near|door','A2|hat|above|cupboard','A2|book|below|window','A2|pencil|inside|cupboard','A2|backpack|outside|cupboard','A2|backpack|at|door','A2|ball|by|door',
    'B1|backpack|among|ldesk,rdesk,tdesk|the desks','B1|ruler|beside|tchair','B1|backpack|beneath|tdesk','B1|ball|on top of|cupboard','B1|backpack|against|bookshelf','B1|frog|in the middle of|room','B1|hat|in the corner of|room',
    'B2|hat|over|ldesk','B2|pencil|underneath|rdesk','B2|ruler|alongside|bookshelf','B2|backpack|adjacent to|door','B2|frog|facing|whiteboard','B2|pencil|within|cupboard','B2|frog|at the back of|room','B2|ball|on either side of|ldesk,rdesk'],
  steps: ['A2|backpack:under:ldesk;backpack:next to:rdesk','B1|book:on:tdesk;ball:in:bin'],
  describe: ['A1|pencil|on|ldesk','A1|backpack|under|rdesk','A1|ball|in|bin','A1|ruler|behind|ldesk',
    'A2|hat|above|cupboard','A2|scissors|inside|cupboard','A2|ball|near|door','A2|backpack|at|door|on/behind',
    'B1|backpack|beside|bookshelf','B1|ball|on top of|cupboard','B1|backpack|beneath|tdesk','B1|frog|in the middle of|room',
    'B2|frog|facing|whiteboard','B2|ruler|alongside|bookshelf','B2|pencil|underneath|rdesk','B2|frog|at the back of|room'] });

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
  objects: [O('bicycle','bike','bicycle'),O('car','car','car'),O('dog','dog','dog'),O('cat','cat','cat'),O('ball','ball','ball'),O('umbrella','umbrella','umbrella'),O('backpack','backpack','backpack'),O('hat','hat','hat')],
  follow: ['A1|dog|in front of|bank','A1|bicycle|next to|bakery','A1|ball|on|crosswalk','A1|umbrella|under|street-light','A1|cat|behind|bus-stop','A1|car|in front of|supermarket','A1|hat|next to|school','A1|backpack|between|street-light,traffic-light','A1|dog|behind|cafe',
    'A2|car|near|bus-stop','A2|car|opposite|bank,crosswalk|the road','A2|dog|opposite|bakery,crosswalk|the road','A2|cat|opposite|supermarket,crosswalk|the road','A2|umbrella|outside|school','A2|cat|inside|bakery','A2|dog|at|bus-stop','A2|bicycle|by|traffic-light','A2|hat|outside|bank',
    'B1|bicycle|beside|school','B1|umbrella|beneath|traffic-light','B1|cat|on top of|bakery','B1|bicycle|against|bank','B1|car|across from|supermarket,crosswalk|the road','B1|ball|in the middle of|room','B1|hat|in the corner of|cafe',
    'B2|bicycle|over|crosswalk','B2|umbrella|underneath|street-light','B2|bicycle|alongside|post-office','B2|car|adjacent to|bakery','B2|car|facing|school,crosswalk|the road','B2|car|beyond|crosswalk','B2|dog|within|library','B2|hat|at the back of|library','B2|backpack|on either side of|street-light,traffic-light'],
  steps: ['A2|dog:in front of:bank;dog:near:street-light','B1|cat:on:crosswalk;car:near:bus-stop'],
  describe: ['A1|dog|in front of|bank','A1|bicycle|next to|bakery','A1|cat|behind|bus-stop','A1|ball|on|crosswalk|next to/behind',
    'A2|car|opposite|bank,crosswalk||the road','A2|dog|at|bus-stop|behind/on','A2|cat|inside|bakery','A2|umbrella|outside|school',
    'B1|bicycle|beside|school','B1|car|across from|supermarket,crosswalk||the road','B1|bicycle|against|bank','B1|cat|on top of|bakery',
    'B2|car|beyond|crosswalk','B2|car|facing|school,crosswalk||the road','B2|bicycle|alongside|post-office','B2|car|adjacent to|bakery'] });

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
  objects: [O('ball','ball','ball'),O('dog','dog','dog'),O('cat','cat','cat'),O('kite','kite','kite'),O('bicycle','bike','bicycle'),O('hat','hat','hat'),O('backpack','backpack','backpack'),O('duck','duck','duck'),O('umbrella','umbrella','umbrella')],
  follow: ['A1|ball|under|big-tree','A1|hat|on|bench','A1|duck|in|pond','A1|dog|next to|bench','A1|cat|behind|small-tree','A1|bicycle|in front of|kiosk','A1|backpack|on|picnic-table','A1|kite|between|big-tree,kiosk','A1|dog|under|picnic-table',
    'A2|dog|near|pond','A2|kite|above|small-tree','A2|umbrella|below|kiosk','A2|ball|inside|bin','A2|hat|outside|flower-bed','A2|dog|by|pond','A2|cat|at|swings','A2|ball|opposite|bench,pond',
    'B1|dog|beside|pond','B1|cat|beneath|big-tree','B1|hat|on top of|slide','B1|bicycle|against|small-tree','B1|dog|across from|bench,pond','B1|ball|in the middle of|room','B1|hat|in the corner of|room',
    'B2|kite|over|pond','B2|cat|underneath|picnic-table','B2|bicycle|alongside|pond','B2|dog|adjacent to|swings','B2|dog|facing|kiosk','B2|ball|beyond|pond','B2|umbrella|within|flower-bed','B2|kite|at the back of|room','B2|dog|on either side of|bench,bin'],
  steps: ['A2|dog:under:big-tree;dog:next to:bench','B1|ball:on:slide;cat:under:picnic-table'],
  describe: ['A1|duck|in|pond|next to/behind','A1|ball|under|big-tree','A1|dog|next to|bench','A1|bicycle|in front of|kiosk',
    'A2|kite|above|small-tree','A2|ball|inside|bin','A2|dog|near|pond','A2|ball|opposite|bench,pond',
    'B1|dog|beside|pond','B1|cat|beneath|big-tree','B1|hat|on top of|slide','B1|dog|in the middle of|room',
    'B2|kite|over|pond','B2|ball|beyond|pond','B2|umbrella|within|flower-bed','B2|dog|facing|kiosk'] });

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
