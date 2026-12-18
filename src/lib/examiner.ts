/**
 * Criteria examiner for the international exam simulators (Linguaskill, GEP,
 * TOEFL, iTEP), built like the IELTS Simulator's examiner: the AI scores each
 * official-style criterion 0–5 with calibration directives, explains it, marks
 * exact phrases of the answer (grammar, vocabulary, coherence, good use) and
 * writes a level-up version. Audio, when there is one, is sent so pronunciation
 * can be judged. Feedback is in Spanish; the answer is never corrected in the
 * transcript.
 */
import { generate } from './examAi';
import { audioMime } from './speakingAi';

export interface Criterion {
  key: string;
  /** Spanish label shown to the learner. */
  label: string;
  /** What the criterion measures, in English for the examiner. */
  desc: string;
  /** Needs audio (pronunciation): dropped when there is only a transcript. */
  audio?: boolean;
}

export type HighlightType = 'grammar' | 'vocab' | 'coherence' | 'good';

export interface Highlight {
  text: string;
  type: HighlightType;
  note: string;
  fix?: string;
}

export interface CriteriaMark {
  /** 0–5 per criterion, same order as given. */
  criteria: { key: string; label: string; band: number; note: string }[];
  /** Mean band 0–5 (one decimal). */
  band: number;
  /** Estimated CEFR of the answer. */
  level: string;
  summary: string;
  strengths: string[];
  highlights: Highlight[];
  corrections: { original: string; correction: string; why: string }[];
  /** The same answer rewritten one level up, kept close to the learner's ideas. */
  upgrade: string;
  transcript?: string;
}

// ------------------------------------------------------------ criteria sets --

export const WRITING_CAMBRIDGE: Criterion[] = [
  { key: 'content', label: 'Contenido', desc: 'Content: all the content points are covered and relevant, the reader is fully informed.' },
  { key: 'communicative', label: 'Logro comunicativo', desc: 'Communicative achievement: the conventions of the task (email/essay), register and tone fit the reader and purpose; ideas are communicated effectively.' },
  { key: 'organisation', label: 'Organización', desc: 'Organisation: the text is logically organised in paragraphs, with a range of cohesive devices and organisational patterns.' },
  { key: 'language', label: 'Lengua', desc: 'Language: range and accuracy of vocabulary and grammatical forms, including less common lexis and complex structures.' },
];

export const SPEAKING_LINGUASKILL: Criterion[] = [
  { key: 'resource', label: 'Recursos lingüísticos', desc: 'Language resource: range and accuracy of grammar and vocabulary to express ideas and opinions.' },
  { key: 'discourse', label: 'Coherencia y discurso', desc: 'Coherence and discourse management: extended, relevant, well-organised contributions with cohesive devices.' },
  { key: 'task', label: 'Cumplimiento de la tarea', desc: 'Task fulfilment: answers exactly what each part asks (presentation points, summary of the key points, recommendation with reasons, both sides and a conclusion).' },
  { key: 'fluency', label: 'Fluidez', desc: 'Fluency: speed, flow, hesitation that does not stop communication.' },
  { key: 'pron', label: 'Pronunciación', desc: 'Pronunciation: individual sounds, word and sentence stress, intonation, intelligibility.', audio: true },
];

export const WRITING_GEP: Criterion[] = [
  { key: 'task', label: 'Cumplimiento de la tarea', desc: 'Task achievement: covers every point of the prompt with the right genre, register and length.' },
  { key: 'coherence', label: 'Coherencia y cohesión', desc: 'Coherence and cohesion: clear organisation, paragraphs and linking words of the level.' },
  { key: 'range', label: 'Rango léxico y gramatical', desc: 'Range: variety of vocabulary and grammatical structures expected at the level.' },
  { key: 'accuracy', label: 'Precisión', desc: 'Accuracy: grammar, spelling, word choice and punctuation errors and how much they affect meaning.' },
];

export const SPEAKING_GEP: Criterion[] = [
  { key: 'fluency', label: 'Fluidez', desc: 'Fluency: keeps going with little hesitation, length appropriate to the level.' },
  { key: 'range', label: 'Rango', desc: 'Range: vocabulary and grammar of the level used to answer fully.' },
  { key: 'accuracy', label: 'Precisión', desc: 'Accuracy: control of grammar and word choice.' },
  { key: 'interaction', label: 'Interacción y tarea', desc: 'Interaction and task: answers what is asked, develops answers with reasons and examples.' },
  { key: 'pron', label: 'Pronunciación', desc: 'Pronunciation: sounds, stress and intonation; easy to understand.', audio: true },
];

export const WRITING_TOEFL: Criterion[] = [
  { key: 'task', label: 'Respuesta a la tarea', desc: 'Task response: relevant, fully answers the email/discussion prompt, contributes a clear, elaborated idea.' },
  { key: 'development', label: 'Desarrollo', desc: 'Development: explanations, examples and details that support the main idea.' },
  { key: 'organisation', label: 'Organización', desc: 'Organisation: clear progression and connection of ideas, appropriate format and register.' },
  { key: 'language', label: 'Uso del idioma', desc: 'Language use: range and precision of syntax and vocabulary, few errors.' },
];

export const SPEAKING_TOEFL: Criterion[] = [
  { key: 'delivery', label: 'Expresión oral', desc: 'Delivery: clear, fluid speech with natural pace; intelligibility.' },
  { key: 'language', label: 'Uso del idioma', desc: 'Language use: range and control of grammar and vocabulary.' },
  { key: 'topic', label: 'Desarrollo del tema', desc: 'Topic development: full, relevant, connected answers to each question.' },
  { key: 'pron', label: 'Pronunciación', desc: 'Pronunciation: sounds, word stress and intonation.', audio: true },
];

export const WRITING_ITEP: Criterion[] = [
  { key: 'task', label: 'Cumplimiento de la tarea', desc: 'Task: answers the prompt fully with the right length and register.' },
  { key: 'organisation', label: 'Organización', desc: 'Organisation: introduction, development and conclusion; logical paragraphs and linking.' },
  { key: 'grammar', label: 'Gramática', desc: 'Grammar: range and accuracy of structures.' },
  { key: 'vocab', label: 'Vocabulario', desc: 'Vocabulary: range, precision and collocation.' },
];

export const SPEAKING_ITEP: Criterion[] = [
  { key: 'fluency', label: 'Fluidez', desc: 'Fluency: flow and pace, hesitations.' },
  { key: 'grammar', label: 'Gramática', desc: 'Grammar: range and accuracy.' },
  { key: 'vocab', label: 'Vocabulario', desc: 'Vocabulary: range and precision.' },
  { key: 'content', label: 'Contenido', desc: 'Content: answers the question with reasons and examples, well connected.' },
  { key: 'pron', label: 'Pronunciación', desc: 'Pronunciation: intelligibility, sounds and stress.', audio: true },
];

export const WRITING_APTIS: Criterion[] = [
  { key: 'task', label: 'Cumplimiento y registro', desc: 'Task fulfilment and register (APTIS Writing): answers every question/point of each part with the right length, and uses an informal register with a friend and a formal one with the club or company.' },
  { key: 'grammar', label: 'Gramática', desc: 'Grammatical range and accuracy: variety of structures (tenses, modals, conditionals, complex sentences) and how errors affect meaning.' },
  { key: 'vocab', label: 'Vocabulario', desc: 'Vocabulary range and accuracy: precise, varied word choice and collocation for the topic and register.' },
  { key: 'cohesion', label: 'Puntuación y cohesión', desc: 'Punctuation, spelling and cohesion: correct punctuation and spelling, paragraphs and linking devices that make the text easy to follow.' },
];

export const SPEAKING_APTIS: Criterion[] = [
  { key: 'task', label: 'Cumplimiento de la tarea', desc: 'Task fulfilment (APTIS Speaking): answers each question fully and relevantly; describes, compares and gives opinions with reasons; in part 4 answers the three questions without just describing the picture.' },
  { key: 'grammar', label: 'Gramática', desc: 'Grammatical range and accuracy.' },
  { key: 'vocab', label: 'Vocabulario', desc: 'Vocabulary range and accuracy.' },
  { key: 'pron', label: 'Pronunciación', desc: 'Pronunciation: sounds, word and sentence stress, intonation; intelligibility.', audio: true },
  { key: 'fluency', label: 'Fluidez', desc: 'Fluency: speaks at length with natural pace and little hesitation for the time given.' },
  { key: 'cohesion', label: 'Cohesión', desc: 'Cohesion: links ideas with a range of connectors and organises longer turns clearly.' },
];

// ------------------------------------------------------------ examiner --

const SCALES = {
  /** One target level (GEP, checkpoint-like). */
  level: (level: string) =>
    `Bands 0–5 judged against what a ${level} candidate must show (not against a native speaker): 5 = clearly above the ${level} pass mark, errors rare; 4 = solid ${level}; 3 = meets ${level} with noticeable errors that do not stop understanding (pass line); 2 = partly ${level}, frequent errors; 1 = well below ${level}, understood with effort; 0 = no answer, off topic, in Spanish or unintelligible.`,
  /** Multi-level tests (Linguaskill, TOEFL, iTEP): the band IS the level shown. */
  cefr: () =>
    `Bands 0–5 map to the CEFR level the answer shows on that criterion: 5 = C1 or above, 4 = B2, 3 = B1, 2 = A2, 1 = A1, 0 = below A1 / no answer / off topic / in Spanish. Judge what is actually shown, not potential.`,
};

const CALIBRATE = `Calibration: do not inflate. A short answer cannot show a high level (well under the expected length caps content/task at 2). A memorised or copied prompt earns no credit. One repeated error counts once. A text with a few slips but wide range and control is still high. Base every band on evidence quoted from the answer.`;

const clamp = (n: unknown) => Math.max(0, Math.min(5, Math.round(Number(n) || 0)));

function parseJson(text: string): Record<string, unknown> {
  try {
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as Record<string, unknown>;
  } catch {
    throw new Error('La IA respondió en un formato inesperado. Intenta de nuevo.');
  }
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onloadend = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

export interface ExamineInput {
  exam: string;
  skill: 'writing' | 'speaking';
  /** The task as the candidate saw it (all parts for a speaking test). */
  task: string;
  criteria: Criterion[];
  scale: 'cefr' | { level: string };
  /** Writing: the text. Speaking without audio: the browser transcript. */
  text?: string;
  /** Speaking: one recording per part/answer, labelled. */
  audio?: { label: string; blob: Blob }[];
  expected?: string;
}

export async function examine(o: ExamineInput): Promise<CriteriaMark> {
  const hasAudio = !!o.audio?.length;
  const criteria = o.criteria.filter((c) => hasAudio || !c.audio);
  const scale = o.scale === 'cefr' ? SCALES.cefr() : SCALES.level(o.scale.level);
  const what = o.skill === 'writing' ? 'written answer' : hasAudio ? 'spoken answer (audio follows)' : "spoken answer (only the browser's live transcript: it may miss words; do not judge pronunciation)";
  const parts: unknown[] = [
    {
      text: `You are a certified examiner marking the ${o.skill} section of a ${o.exam} practice test for a Spanish-speaking learner.
TASK SHOWN TO THE CANDIDATE:
"""${o.task.slice(0, 5000)}"""
${o.expected ? `Expected: ${o.expected}.` : ''}
CRITERIA (score each with a band 0–5):
${criteria.map((c) => `- ${c.key}: ${c.desc}`).join('\n')}
${scale}
${CALIBRATE}
You will receive the ${what}.`,
    },
  ];
  if (hasAudio) {
    for (const a of o.audio!) {
      parts.push({ text: `--- Recording: ${a.label}` });
      parts.push({ inline_data: { mime_type: audioMime(a.blob), data: await blobToBase64(a.blob) } });
    }
    parts.push({ text: 'First transcribe exactly what was said in English, part by part ("Part label: …"), keeping mistakes and fillers. Never correct the transcript.' });
  } else {
    parts.push({ text: `THE CANDIDATE'S ANSWER:\n"""${(o.text ?? '').slice(0, 8000)}"""` });
  }
  parts.push({
    text: `Respond ONLY with raw JSON, no markdown:
{${hasAudio ? '"transcript":"",' : ''}"criteria":[{"key":"${criteria[0]?.key ?? 'k'}","band":0,"note":"1–2 sentences in Spanish with evidence from the answer"}],"level":"A1|A2|B1|B2|C1|C2","summary":"3 sentences in Spanish: overall impression, what limited the score, the single most useful thing to practise","strengths":["up to 3 short points in Spanish"],"highlights":[{"text":"EXACT words copied from the answer","type":"grammar|vocab|coherence|good","note":"short reason in Spanish","fix":"better version (omit for good)"}],"corrections":[{"original":"exact words","correction":"corrected","why":"short reason in Spanish"}],"upgrade":"the candidate's answer rewritten one CEFR level higher, same ideas, in English"}
Return one criteria entry per criterion (${criteria.map((c) => c.key).join(', ')}), 4–10 highlights (at least one "good") whose text appears verbatim in the ${hasAudio ? 'transcript' : 'answer'}, at most 6 corrections. If there is no real answer, every band is 0 and highlights is empty.`,
  });

  const j = parseJson(await generate(parts));
  const got = (Array.isArray(j.criteria) ? j.criteria : []) as Record<string, unknown>[];
  const rows = criteria.map((c) => {
    const r = got.find((g) => g.key === c.key);
    return { key: c.key, label: c.label, band: clamp(r?.band), note: String(r?.note ?? '') };
  });
  const band = rows.length ? Math.round((rows.reduce((a, r) => a + r.band, 0) / rows.length) * 10) / 10 : 0;
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const arr = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);
  const types: HighlightType[] = ['grammar', 'vocab', 'coherence', 'good'];
  return {
    criteria: rows,
    band,
    level: str(j.level),
    summary: str(j.summary),
    strengths: (Array.isArray(j.strengths) ? j.strengths : []).map(String).slice(0, 4),
    highlights: arr(j.highlights)
      .map((h) => ({ text: str(h.text), type: (types.includes(h.type as HighlightType) ? h.type : 'grammar') as HighlightType, note: str(h.note), fix: h.fix ? str(h.fix) : undefined }))
      .filter((h) => h.text.trim().length > 1)
      .slice(0, 12),
    corrections: arr(j.corrections)
      .slice(0, 6)
      .map((c) => ({ original: str(c.original), correction: str(c.correction), why: str(c.why) })),
    upgrade: str(j.upgrade),
    transcript: hasAudio ? str(j.transcript) : o.skill === 'speaking' ? o.text : undefined,
  };
}

/** Percent of the maximum (5 per criterion). */
export const markPct = (m: CriteriaMark) => Math.round((m.band / 5) * 100);

/** Cambridge English Scale from a CEFR-mapped band (0 → 82, 3 → 142 B1, 5 → 182). */
export const bandToCambridge = (band: number) => Math.round(82 + band * 20);

/** Finds each highlight in the text (first unused occurrence, case-insensitive). */
export function locateHighlights(text: string, hs: Highlight[]) {
  const lower = text.toLowerCase();
  const taken: [number, number][] = [];
  const found: { start: number; end: number; h: Highlight; n: number }[] = [];
  hs.forEach((h, n) => {
    const needle = h.text.toLowerCase().trim();
    if (!needle) return;
    let from = 0;
    while (from < lower.length) {
      const i = lower.indexOf(needle, from);
      if (i < 0) return;
      const end = i + needle.length;
      if (!taken.some(([a, b]) => i < b && end > a)) {
        taken.push([i, end]);
        found.push({ start: i, end, h, n });
        return;
      }
      from = i + 1;
    }
  });
  return found.sort((a, b) => a.start - b.start);
}

/** Markdown summary of a criteria mark, for the teacher's view of student work. */
export function criteriaMarkdown(m: CriteriaMark, score?: string): string {
  const out = [`**Examinador IA:** banda ${m.band.toFixed(1)} de 5${score ? ` · ${score}` : ''}${m.level ? ` · nivel estimado ${m.level}` : ''}`];
  out.push(m.criteria.map((c) => `- ${c.label}: ${c.band}/5${c.note ? ` — ${c.note}` : ''}`).join('\n'));
  if (m.summary) out.push(m.summary);
  if (m.corrections.length) {
    out.push('### Correcciones');
    for (const c of m.corrections) out.push(`- *${c.original}* → **${c.correction}**${c.why ? ` — ${c.why}` : ''}`);
  }
  return out.join('\n');
}
