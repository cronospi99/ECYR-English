/**
 * Motor de la clase mezclada: elige el tema central, reconoce la familia de cada tema,
 * arma la historia por escenas (en el orden de la trama), las rutas de cada estudiante,
 * la cadena de preguntas que los conecta, la misión conjunta y el flujo de la clase.
 * Determinista: con los mismos datos sale la misma clase (variant cambia el tema).
 */
import type { CefrLevel } from '../../../content/types';
import { FAMILIES, GENERIC, cap, matchFamily, type Family, type FamilyOut } from './families';
import { THEMES, themeById } from './themes';
import type { CentralLesson, ChainLink, FlowStep, Route, Scene, Seat, ThemeDef } from './types';

const LEVEL_ORDER: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const lvl = (l: CefrLevel) => LEVEL_ORDER.indexOf(l);

/** Temas que encajan mejor con ciertas familias (pequeño empujón al elegir). */
const AFFINITY: Record<string, string[]> = {
  invite: ['party', 'festival', 'moving'],
  prep_time: ['party', 'festival', 'final'],
  prep_place: ['lostdog', 'moving', 'party'],
  there: ['moving', 'party', 'festival'],
  wh: ['lostdog', 'museum'],
  deduction: ['museum', 'lostdog'],
  passive: ['museum', 'cooking'],
  reported: ['museum', 'final'],
  past_cont: ['museum', 'lostdog'],
  past_perfect: ['museum'],
  compare: ['final', 'cooking'],
  can: ['final', 'cooking'],
  rules: ['final', 'cooking', 'museum'],
  should: ['cooking', 'final'],
  present_simple: ['lostdog', 'farmtrip'],
  quant: ['cooking', 'party'],
  likes: ['festival', 'party'],
  future: ['final', 'farmtrip'],
  be: ['party', 'lostdog'],
};

export function seatText(seat: Seat): string {
  return seat.topic.kind === 'grammar' ? seat.topic.name : seat.topic.text;
}
export function seatLabel(seat: Seat): string {
  return seatText(seat).trim() || 'Tema sin nombre';
}
export function familyOf(seat: Seat): Family {
  return matchFamily(seatText(seat));
}

/** Orden de los temas para elegir: por puntaje (contexto del docente + afinidad), estable. */
export function rankThemes(seats: Seat[], userContext = ''): ThemeDef[] {
  const fams = seats.map(familyOf).map((f) => f.id);
  const scored = THEMES.map((t, i) => {
    let s = 0;
    if (userContext && t.keywords.test(userContext)) s += 10;
    for (const f of fams) if (AFFINITY[f]?.includes(t.id)) s += 1;
    return { t, s, i };
  });
  scored.sort((a, b) => b.s - a.s || a.i - b.i);
  return scored.map((x) => x.t);
}

export interface BuildInput {
  seats: Seat[];
  duration: number;
  userContext?: string;
  variant?: number;
  themeId?: string;
  name?: string;
  id?: string;
  createdAt?: number;
}

interface SeatBuild {
  seat: Seat;
  fam: Family;
  out: FamilyOut;
}

/** Reparte minutos que suman exactamente el total. */
function splitMinutes(total: number, weights: number[], mins: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w, i) => Math.max(mins[i], Math.round((total * w) / sum)));
  let diff = total - raw.reduce((a, b) => a + b, 0);
  // Ajusta sobre el bloque más grande (las escenas) para cuadrar.
  const order = raw.map((v, i) => [v, i] as const).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
  let k = 0;
  while (diff !== 0 && k < 200) {
    const i = order[k % order.length];
    if (diff > 0) {
      raw[i]++;
      diff--;
    } else if (raw[i] > mins[i]) {
      raw[i]--;
      diff++;
    }
    k++;
  }
  return raw;
}

function makeFlow(t: ThemeDef, builds: SeatBuild[], duration: number): FlowStep[] {
  const D = Math.max(20, Math.min(180, Math.round(duration)));
  const [hook, story, routes, chain, mission, close] = splitMinutes(D, [8, 30, 25, 14, 15, 8], [3, 6, 5, 3, 4, 2]);
  const newest = [...builds].sort((a, b) => lvl(a.seat.level) - lvl(b.seat.level))[0];
  return [
    {
      id: 'hook',
      title: 'Gancho: la frase y la pregunta central',
      minutes: hook,
      grouping: 'whole',
      how_es: `Escribe en el tablero «${t.phrase}» y la pregunta «${t.question}». Cuenta la premisa en 30 segundos y pide que cada estudiante responda la pregunta CON SU TEMA (abajo tienes la respuesta modelo de cada uno). Así, desde el minuto 1, todos sienten que están en la misma historia.`,
    },
    {
      id: 'story',
      title: 'La historia por escenas',
      minutes: story,
      grouping: 'whole',
      how_es: 'Lee o actúa las escenas en orden. En cada una, el dueño del tema la lee en voz alta y contesta primero; después lanzas la pregunta para todos (es fácil a propósito: la responde hasta el de nivel más bajo). Señala en el tablero la estructura en negrita de cada escena.',
    },
    {
      id: 'routes',
      title: 'Rutas en paralelo',
      minutes: routes,
      grouping: 'solo',
      how_es: `Cada estudiante trabaja la escalera de su tema (Reconoce → Responde → Produce → Pregunta) con frases de la misma historia. Pasa por los puestos; empieza por ${newest ? newest.seat.who || 'quien tenga el nivel más bajo' : 'quien tenga el nivel más bajo'}. El que termina antes prepara su pregunta para la cadena.`,
    },
    {
      id: 'chain',
      title: 'Cadena de preguntas',
      minutes: chain,
      grouping: 'whole',
      how_es: 'Ronda 1: cada estudiante dice su línea de la historia (con su tema) y le pasa el turno al siguiente, como un relevo. Ronda 2: cada uno le hace su pregunta a un compañero, que debe contestar aunque el tema no sea el suyo. Así todos escuchan y usan los temas de los demás.',
    },
    {
      id: 'mission',
      title: `Misión conjunta: ${t.mission.title}`,
      minutes: mission,
      grouping: 'whole',
      how_es: `${t.mission.task_es} Cada parte lleva la estructura de ese estudiante, y al final se lee el producto completo en voz alta.`,
    },
    {
      id: 'close',
      title: 'Cierre: volvemos a la pregunta central',
      minutes: close,
      grouping: 'whole',
      how_es: `Lee el final de la historia y vuelve a la pregunta «${t.question}». Cada estudiante dice su línea de cierre (con su tema) y una frase que aprendió de un compañero.`,
    },
  ];
}

function makeChain(builds: SeatBuild[]): ChainLink[] {
  if (!builds.length) return [];
  const ordered = [...builds].sort((a, b) => a.fam.chain - b.fam.chain || lvl(a.seat.level) - lvl(b.seat.level));
  const name = (b: SeatBuild, i: number) => b.seat.who.trim() || `Estudiante ${i + 1}`;
  const idx = (b: SeatBuild) => builds.indexOf(b);
  const relay: ChainLink[] = ordered.map((b, i) => ({
    fromId: b.seat.id,
    from: name(b, idx(b)),
    to: i < ordered.length - 1 ? name(ordered[i + 1], idx(ordered[i + 1])) : null,
    line: b.out.relay,
    kind: 'relay',
  }));
  const ask: ChainLink[] =
    builds.length < 2
      ? [{ fromId: builds[0].seat.id, from: name(builds[0], 0), to: null, line: builds[0].out.ask.q, answer: builds[0].out.ask.a, kind: 'ask' }]
      : ordered.map((b, i) => {
          const next = ordered[(i + 1) % ordered.length];
          return { fromId: b.seat.id, from: name(b, idx(b)), to: name(next, idx(next)), line: b.out.ask.q, answer: b.out.ask.a, kind: 'ask' };
        });
  return [...relay, ...ask];
}

export function buildCentral(input: BuildInput): CentralLesson {
  const seats = input.seats.filter((s) => seatText(s).trim());
  const ranked = rankThemes(seats, input.userContext);
  const variant = Math.max(0, input.variant ?? 0);
  const theme = (input.themeId && themeById(input.themeId)) || ranked[variant % ranked.length];
  const builds: SeatBuild[] = seats.map((seat) => {
    const fam = familyOf(seat);
    const examples = seat.topic.kind === 'grammar' ? seat.topic.examples : [];
    const out = fam.build({ t: theme, who: seat.who, label: seatLabel(seat), examples, text: seatText(seat) });
    return { seat, fam, out };
  });

  const nameOf = (s: Seat) => s.who.trim() || `Estudiante ${seats.indexOf(s) + 1}`;
  const scenes: Scene[] = [];
  const beatTitles = ['Apertura', 'El problema', 'La búsqueda', 'Llega la ayuda', 'El final'];
  scenes.push({
    id: 'beat-0',
    seatId: null,
    title: `${beatTitles[0]} · todos`,
    text: `${theme.beats[0]} **${theme.phrase}**`,
    easy: theme.beats[0],
    everyone: { q: theme.question, a: 'Cada uno responde con su tema (ver respuestas modelo).' },
  });
  const byPhase = (p: number) =>
    builds.filter((b) => b.fam.phase === p).sort((a, b) => lvl(a.seat.level) - lvl(b.seat.level) || seats.indexOf(a.seat) - seats.indexOf(b.seat));
  const seatScene = (b: SeatBuild): Scene => ({
    id: `scene-${b.seat.id}`,
    seatId: b.seat.id,
    title: `${nameOf(b.seat)} · ${seatLabel(b.seat)}`,
    text: b.out.scene,
    easy: b.out.easy,
    everyone: b.out.everyone,
  });
  for (const b of byPhase(0)) scenes.push(seatScene(b));
  for (const p of [1, 2, 3] as const) {
    scenes.push({ id: `beat-${p}`, seatId: null, title: `${beatTitles[p]} · todos`, text: theme.beats[p], easy: theme.beats[p] });
    for (const b of byPhase(p)) scenes.push(seatScene(b));
  }
  scenes.push({
    id: 'beat-4',
    seatId: null,
    title: `${beatTitles[4]} · todos`,
    text: theme.beats[4],
    easy: theme.beats[4],
    everyone: { q: `Where was ${theme.missing.short}?`, a: `${cap(theme.missing.found.prep)} ${theme.missing.found.place}.` },
  });
  for (const b of byPhase(4)) scenes.push({ ...seatScene(b), title: `${nameOf(b.seat)} · ${seatLabel(b.seat)} (después)` });

  const routes: Route[] = builds.map((b) => ({
    seatId: b.seat.id,
    family: b.fam.id,
    label: seatLabel(b.seat),
    role_es: b.out.role_es,
    connect_es: b.out.connect_es,
    model: b.out.model,
    ladder: b.out.ladder,
    mission_en: b.out.mission_en,
    success_es: b.out.success_es,
    board: b.out.board,
    generic: b.fam.generic || undefined,
  }));

  const now = Date.now();
  return {
    version: 3,
    id: input.id ?? `c${now.toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name: input.name?.trim() || `${theme.emoji} ${theme.title_es}`,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
    duration: input.duration,
    seats,
    themeId: theme.id,
    title: theme.title_en,
    premise_en: theme.premise_en,
    premise_es: theme.premise_es,
    phrase: theme.phrase,
    question: theme.question,
    question_es: theme.question_es,
    hookAnswers: Object.fromEntries(builds.map((b) => [b.seat.id, b.out.hook])),
    scenes,
    routes,
    chain: makeChain(builds),
    mission: theme.mission,
    flow: makeFlow(theme, builds, input.duration),
    closing: {
      es: `Vuelve a la pregunta central («${theme.question}»): cada estudiante la responde otra vez con su tema, ahora con el final de la historia, y dice una frase que aprendió de un compañero.`,
      lines: Object.fromEntries(builds.map((b) => [b.seat.id, b.out.close])),
    },
    source: 'local',
    variant,
    userContext: input.userContext || undefined,
  };
}

/** Texto plano para copiar / imprimir / WhatsApp. */
export function lessonToText(l: CentralLesson): string {
  const strip = (s: string) => s.replace(/\*\*/g, '');
  const who = (id: string | null) => {
    const s = l.seats.find((x) => x.id === id);
    return s ? s.who.trim() || 'Estudiante' : 'Todos';
  };
  const out: string[] = [];
  out.push(`${l.name}`, `Tema central: ${l.title}`, `Frase: ${l.phrase}`, `Pregunta central: ${l.question} (${l.question_es})`, '', l.premise_es, '');
  out.push('ESTUDIANTES');
  for (const r of l.routes) out.push(`- ${who(r.seatId)} (${l.seats.find((s) => s.id === r.seatId)?.level.toUpperCase()}): ${r.label} → ${r.role_es}`);
  out.push('', 'GANCHO · respuestas a la pregunta central');
  for (const s of l.seats) out.push(`- ${who(s.id)}: ${l.hookAnswers[s.id] ?? ''}`);
  out.push('', 'HISTORIA');
  for (const sc of l.scenes) {
    out.push(`[${sc.title}] ${strip(sc.text)}`);
    if (sc.everyone) out.push(`   Para todos: ${sc.everyone.q} → ${sc.everyone.a}`);
  }
  out.push('', 'RUTAS');
  for (const r of l.routes) {
    out.push(`${who(r.seatId)} · ${r.label}`, `  ${r.connect_es}`);
    for (const st of r.ladder) out.push(`  ${st.step}: ${st.q} → ${st.a}`);
    out.push(`  Misión: ${r.mission_en}`);
  }
  out.push('', 'CADENA DE PREGUNTAS');
  for (const c of l.chain) out.push(`- ${c.from}${c.to ? ` → ${c.to}` : ''}: ${c.line}${c.answer ? ` (${c.answer})` : ''}`);
  out.push('', `MISIÓN CONJUNTA: ${l.mission.title}`, l.mission.task_es, '', 'FLUJO DE LA CLASE');
  for (const f of l.flow) out.push(`- ${f.minutes} min · ${f.title}: ${f.how_es}`);
  out.push('', 'CIERRE', l.closing.es);
  for (const s of l.seats) out.push(`- ${who(s.id)}: ${l.closing.lines[s.id] ?? ''}`);
  return out.join('\n');
}

export { FAMILIES, GENERIC, THEMES };
