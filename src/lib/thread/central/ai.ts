/**
 * Mejora con IA de los temas que el motor local no conecta con una estructura propia
 * (rutas «generic»). Una llamada por estudiante; si la respuesta no tiene la forma esperada,
 * la clase queda como estaba (el borrador local sigue siendo válido).
 */
import { themeById } from './themes';
import { seatLabel } from './engine';
import type { CentralLesson, Ladder } from './types';

export type Gen = (parts: unknown[]) => Promise<string>;

interface AiSeat {
  role_es: string;
  connect_es: string;
  scene: string;
  easy: string;
  everyone: { q: string; a: string };
  model: string[];
  ladder: { q: string; a: string }[];
  relay: string;
  ask: { q: string; a: string };
  hook: string;
  close: string;
  mission_en: string;
  success_es: string;
  board: string[];
}

const SHAPE = `{"role_es":"rol del estudiante en la historia, 3-6 palabras en español","connect_es":"1 frase en español: cómo entra su tema en la historia","scene":"2-3 frases en inglés que continúan la historia y usan el tema; marca la estructura con **negrita**","easy":"versión de 1 frase más fácil, con **negrita**","everyone":{"q":"pregunta fácil en inglés para toda la clase sobre esa escena","a":"respuesta corta"},"model":["3 frases modelo en inglés con el tema, dentro de la historia"],"ladder":[{"q":"Reconoce: pregunta para reconocer la estructura","a":"respuesta"},{"q":"Responde: pregunta que se contesta con la estructura","a":"respuesta"},{"q":"Produce: consigna para crear una frase propia sobre la historia","a":"respuesta modelo"},{"q":"Pregunta: consigna para hacerle una pregunta a un compañero","a":"pregunta y respuesta modelo"}],"relay":"1 línea en inglés que el estudiante dice en la cadena, con su tema","ask":{"q":"pregunta en inglés que le hace a un compañero","a":"respuesta modelo"},"hook":"respuesta en inglés a la pregunta central usando su tema","close":"línea de cierre en inglés con su tema","mission_en":"consigna corta en inglés para su parte de la misión conjunta","success_es":"criterio de logro en español (estructura)","board":["2-3 apuntes cortos para el tablero"]}`;

const str = (x: unknown, max = 400) => (typeof x === 'string' ? x.trim().slice(0, max) : '');
const bad = (s: string) => !s || /undefined|null|\[object/i.test(s);

function parseSeat(text: string): AiSeat | null {
  const i = text.indexOf('{');
  const j = text.lastIndexOf('}');
  if (i < 0 || j <= i) return null;
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(text.slice(i, j + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
  const pair = (x: unknown) => {
    const r = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
    return { q: str(r.q), a: str(r.a) };
  };
  const list = (x: unknown, n: number) => (Array.isArray(x) ? x.map((v) => str(v, 200)).filter(Boolean).slice(0, n) : []);
  const ladder = Array.isArray(o.ladder) ? o.ladder.slice(0, 4).map(pair) : [];
  const out: AiSeat = {
    role_es: str(o.role_es, 80),
    connect_es: str(o.connect_es, 300),
    scene: str(o.scene, 600),
    easy: str(o.easy, 240),
    everyone: pair(o.everyone),
    model: list(o.model, 3),
    ladder,
    relay: str(o.relay, 200),
    ask: pair(o.ask),
    hook: str(o.hook, 200),
    close: str(o.close, 200),
    mission_en: str(o.mission_en, 240),
    success_es: str(o.success_es, 200),
    board: list(o.board, 3),
  };
  const must = [out.role_es, out.connect_es, out.scene, out.easy, out.everyone.q, out.everyone.a, out.relay, out.ask.q, out.ask.a, out.hook, out.close, out.mission_en, out.success_es];
  if (must.some(bad) || out.model.length < 2 || ladder.length !== 4 || ladder.some((l) => bad(l.q) || bad(l.a)) || !out.scene.includes('**')) return null;
  return out;
}

/** Pide a la IA la conexión de un estudiante con la historia y la aplica a la clase. */
export async function improveSeat(gen: Gen, lesson: CentralLesson, seatId: string): Promise<CentralLesson | null> {
  const seat = lesson.seats.find((s) => s.id === seatId);
  const t = themeById(lesson.themeId);
  if (!seat || !t) return null;
  const label = seatLabel(seat);
  const examples = seat.topic.kind === 'grammar' ? seat.topic.examples.slice(0, 4) : [];
  const others = lesson.routes.filter((r) => r.seatId !== seatId).map((r) => r.label);
  const prompt = `You are an expert EFL teacher in Colombia planning ONE mixed-level class where every student works on a different topic, but all of them live the same central story.

Central story: "${lesson.title}". Premise: ${lesson.premise_en}
Central phrase: "${lesson.phrase}". Central question: "${lesson.question}"
Characters: ${t.cast.map((c) => `${c.name} (${c.role}, ${c.pron})`).join('; ')}. The problem: ${t.missing.desc} (${t.missing.short}) is missing; it is finally found ${t.missing.found.prep} ${t.missing.found.place}.
Other students' topics in the same class: ${others.join('; ') || 'none'}.

Student: ${seat.who.trim() || 'a student'} · level ${seat.level} · topic: "${label}".${examples.length ? `\nBook examples for this topic: ${examples.join(' | ')}` : ''}

Write this student's part so their topic is woven naturally into THIS story (same characters, same problem), at ${seat.level} level. English for everything the students say; Spanish only in the *_es fields. Use only names from the story. Return ONLY JSON with exactly this shape:
${SHAPE}`;
  let text: string;
  try {
    text = await gen([{ text: prompt }]);
  } catch {
    return null;
  }
  const ai = parseSeat(text);
  if (!ai) return null;
  const steps: Ladder['step'][] = ['Reconoce', 'Responde', 'Produce', 'Pregunta'];
  const clean = (s: string) => s.replace(/^(Reconoce|Responde|Produce|Pregunta)\s*:\s*/i, '');
  return {
    ...lesson,
    updatedAt: Date.now(),
    source: 'ia',
    hookAnswers: { ...lesson.hookAnswers, [seatId]: ai.hook },
    closing: { ...lesson.closing, lines: { ...lesson.closing.lines, [seatId]: ai.close } },
    scenes: lesson.scenes.map((s) => (s.seatId === seatId ? { ...s, text: ai.scene, easy: ai.easy, everyone: ai.everyone } : s)),
    routes: lesson.routes.map((r) =>
      r.seatId === seatId
        ? {
            ...r,
            role_es: ai.role_es,
            connect_es: ai.connect_es,
            model: ai.model,
            ladder: ai.ladder.map((l, k) => ({ step: steps[k]!, q: clean(l.q), a: l.a })),
            mission_en: ai.mission_en,
            success_es: ai.success_es,
            board: ai.board.length ? ai.board : r.board,
            generic: undefined,
            ai: true,
          }
        : r,
    ),
    chain: lesson.chain.map((c) =>
      c.fromId === seatId ? (c.kind === 'relay' ? { ...c, line: ai.relay } : { ...c, line: ai.ask.q, answer: ai.ask.a }) : c,
    ),
  };
}
