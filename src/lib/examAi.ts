/**
 * AI marking of an exam's production sections (writing text, spoken answers)
 * through the class's `gemini` Edge Function. Checkpoint/final exams: Gemini
 * returns 0–5 bands per rubric criterion and the code converts them to % (all
 * speaking parts in ONE call). Old exams: a 0–100 score per task. Feedback is in
 * Spanish; text only out — audio goes in only to be transcribed.
 */
import { supabase } from './supabase';
import { track } from './usage';
import { audioMime } from './speakingAi';
import { BAND_LABEL, SPEAKING_CRITERIA, WRITING_CRITERIA, clampBand, speakingPartScore, writingScore, type SpeakingPart, type WritingTask } from '@/content/exams';

export interface ExamMark {
  /** 0–100 for this task at the exam's level. */
  score: number;
  level: string;
  summary: string;
  corrections: { original: string; correction: string; why: string }[];
  /** Speaking only: what the learner said. */
  transcript?: string;
  /** 0–5 per rubric criterion (gv, pron, ic, ga / content, communicative, organisation, language). */
  bands?: Record<string, number>;
}

export async function generate(parts: unknown[]): Promise<string> {
  if (!supabase) throw new Error('AI grading needs a connection to the server.');
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) throw new Error('Sign in so the AI can grade this part.');
  track('ai-grading', 'ai_call', { via: 'exam' });
  const { data, error } = await supabase.functions.invoke('gemini', { body: { op: 'generate', contents: [{ parts }] } });
  if (error) {
    let message = 'Could not reach the class AI service.';
    try {
      const body = await (error as { context?: Response }).context?.json();
      if (body?.error?.message) message = body.error.message;
    } catch {
      /* not JSON */
    }
    throw new Error(message);
  }
  return ((data as { candidates?: { content?: { parts?: { text?: string }[] } }[] })?.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
}

function parse(text: string): ExamMark {
  const json = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1);
  try {
    const o = JSON.parse(json) as Partial<ExamMark>;
    const score = Math.max(0, Math.min(100, Math.round(Number(o.score) || 0)));
    return {
      score,
      level: String(o.level ?? ''),
      summary: String(o.summary ?? ''),
      corrections: Array.isArray(o.corrections)
        ? o.corrections.slice(0, 6).map((c) => ({ original: String(c.original ?? ''), correction: String(c.correction ?? ''), why: String(c.why ?? '') }))
        : [],
      transcript: o.transcript === undefined ? undefined : String(o.transcript),
    };
  } catch {
    throw new Error('The AI replied in an unexpected format.');
  }
}

const SHAPE = `{"score":0,"level":"A1|A2|B1|B2|C1|C2","summary":"3 sentences in Spanish: what went well, what lowered the score, the one thing to practise","corrections":[{"original":"exact words","correction":"corrected","why":"short reason in Spanish"}]}`;

const RUBRIC = (level: string) => `Score 0–100 against what a ${level} learner should achieve (not against a native speaker):
task achievement 30%, grammar range and accuracy 30%, vocabulary 25%, organisation/coherence 15%.
70–100 = clearly meets the level; 60–69 = meets it with noticeable errors; 40–59 = partly; below 40 = does not answer the task or far below the level. An empty, off-topic or Spanish answer scores under 20.`;

export async function markWriting(o: { text: string; prompt: string; level: string; criteria: string[]; minWords: number; maxWords: number }): Promise<ExamMark> {
  const text = await generate([
    {
      text: `You are marking the writing part of an English exam for a Spanish-speaking learner (exam level ${o.level}).
Task: "${o.prompt}"
Expected length: ${o.minWords}–${o.maxWords} words. Checklist the student was given: ${o.criteria.join(' | ')}.
${RUBRIC(o.level)} Deduct for being far outside the word range.
The student's text:
"""${o.text.slice(0, 6000)}"""
Respond ONLY with raw JSON, no markdown: ${SHAPE}
At most 6 corrections, the most important first.`,
    },
  ]);
  return parse(text);
}

export async function markSpeaking(o: { audio?: Blob; transcript?: string; prompt: string; level: string; seconds: number }): Promise<ExamMark> {
  const base = `You are marking the speaking part of an English exam for a Spanish-speaking learner (exam level ${o.level}).
Question: "${o.prompt}" (expected answer: about ${o.seconds} seconds).
${RUBRIC(o.level)} For speaking, "organisation" means fluency and how well the ideas connect; also consider pronunciation if you hear audio.`;
  if (o.audio) {
    const data = await blobToBase64(o.audio);
    const text = await generate([
      {
        text: `${base}
1. Transcribe exactly what they said in English, keeping mistakes and fillers — never correct the transcript.
2. Mark it. Respond ONLY with raw JSON, no markdown: ${SHAPE.replace('{"score"', '{"transcript":"","score"')}
If there is no intelligible speech, set transcript to "" and score to 0.`,
      },
      { inline_data: { mime_type: audioMime(o.audio), data } },
    ]);
    return parse(text);
  }
  const text = await generate([
    {
      text: `${base}
There is no audio: this is the browser's live transcript of the answer (it may miss words; do not judge pronunciation).
"""${(o.transcript ?? '').slice(0, 4000)}"""
Respond ONLY with raw JSON, no markdown: ${SHAPE}`,
    },
  ]);
  return { ...parse(text), transcript: o.transcript };
}

// ------------------------------------------------------------ bands (v2 exams) --

const BAND_SCALE = `Bands 0–5 judged against the exam level, not a native speaker: 5 = meets the level clearly, errors rare, understood without effort; 3 = meets the level with noticeable errors that do not stop understanding; 1 = understood only with effort, task partly done; 4 and 2 sit between; 0 = no answer, off topic, in Spanish or unintelligible. A repeated error counts once.`;

const feedbackOf = (o: Record<string, unknown>) => ({
  level: String(o.level ?? ''),
  summary: String(o.summary ?? ''),
  corrections: (Array.isArray(o.corrections) ? (o.corrections as Record<string, unknown>[]) : []).slice(0, 6).map((c) => ({ original: String(c.original ?? ''), correction: String(c.correction ?? ''), why: String(c.why ?? '') })),
});

function json(text: string): Record<string, unknown> {
  try {
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) as Record<string, unknown>;
  } catch {
    throw new Error('The AI replied in an unexpected format.');
  }
}

/** One writing task: the AI gives bands, the code the %. */
export async function markWritingBands(o: { text: string; task: WritingTask; level: string }): Promise<ExamMark> {
  const t = o.task;
  const text = await generate([
    {
      text: `You are marking a writing task of an English exam for a Spanish-speaking learner (exam level ${o.level}).
Task: "${t.prompt}"
Content points that must be covered: ${t.contentPoints.length ? t.contentPoints.join(' | ') : '(see the task)'}.${t.images?.length ? ` The task shows ${t.images.length} pictures (${t.images.join(', ')}) to tell a story about.` : ''} Expected length: ${t.minWords}–${t.maxWords} words. Checklist given to the student: ${t.criteria.join(' | ')}.
Criteria, each a band 0–5: content (covers the points asked), communicative (tone and format: greeting, closing, register), organisation (order and linking words of the level), language (grammar and vocabulary of the units covered).
${BAND_SCALE}
The student's text:
"""${o.text.slice(0, 6000)}"""
Respond ONLY with raw JSON, no markdown: {"bands":{"content":0,"communicative":0,"organisation":0,"language":0},"level":"A1|A2|B1|B2|C1|C2","summary":"3 sentences in Spanish: what went well, what lowered the bands, the one thing to practise","corrections":[{"original":"exact words","correction":"corrected","why":"short reason in Spanish"}]}
At most 6 corrections, the most important first.`,
    },
  ]);
  const j = json(text);
  const raw = (j.bands ?? {}) as Record<string, unknown>;
  const { score, bands } = writingScore(Object.fromEntries(WRITING_CRITERIA.map((k) => [k, clampBand(raw[k])])), o.text.trim().split(/\s+/).filter(Boolean).length, t.minWords);
  return { score, bands, ...feedbackOf(j) };
}

const describePart = (p: SpeakingPart) => {
  switch (p.type) {
    case 'interview':
      return `Interview. The examiner asked: ${(p.questions ?? []).map((q, i) => `${i + 1}) ${q.text}`).join(' ')}`;
    case 'readAloud':
      return `Read aloud. Text given to the student: "${p.text ?? ''}". Judge only pronunciation and reading fluency; the text was given.`;
    case 'picture':
      return `Describe the pictures (${(p.images ?? []).join(', ')}). Guide questions: ${(p.prompts ?? []).join(' | ')}.`;
    case 'longTurn':
      return `Long turn on "${p.topic ?? p.instructions}". Points to cover: ${(p.bullets ?? []).join(' | ') || p.instructions}.${p.choices?.length ? ` The student chose ONE of these topics: ${p.choices.map((c) => `${c.topic} (${c.bullets.join(' | ')})`).join(' // ')}.` : ''}`;
    case 'roleplay':
      return `Role play. ${p.situation ?? ''} Turns: ${(p.turns ?? []).map((t, i) => `${i + 1}) ${t.kind === 'ask' ? `the student must ASK (cue: ${t.cue}; expected like: "${t.expect}")` : `examiner: "${t.say}"`}`).join(' ')}`;
  }
};

/**
 * All the spoken parts in ONE call. Parts with audio send it (and get a
 * transcript); parts with only the browser's transcript are marked without
 * pronunciation. Returns one mark per input part (same order).
 */
export async function markSpeakingParts(o: { level: string; items: { part: SpeakingPart; audio?: Blob; transcript?: string }[] }): Promise<ExamMark[]> {
  const parts: unknown[] = [
    {
      text: `You are marking the speaking section of an English exam for a Spanish-speaking learner (exam level ${o.level}). There are ${o.items.length} parts, each recorded separately; they follow.
${BAND_SCALE}
Criteria: gv = grammar & vocabulary range and accuracy; pron = pronunciation (sounds, word stress, intonation, intelligibility); ic = interactive communication (answers what is asked, keeps the turn, asks and gives information); ga = global achievement (does the task, is understood, connects ideas, fluency). For each part return ONLY the criteria listed for it.`,
    },
  ];
  for (const { part, audio, transcript } of o.items) {
    const keys = Object.keys(SPEAKING_CRITERIA[part.type]).filter((k) => audio || k !== 'pron');
    parts.push({ text: `--- PART id="${part.id}": ${describePart(part)} Return bands for: ${keys.join(', ')}. ${audio ? 'Audio follows; transcribe exactly what was said, keeping mistakes — never correct the transcript.' : `No audio: this is the browser's live transcript (it may miss words; do not judge pronunciation): """${(transcript ?? '').slice(0, 3000)}"""`}` });
    if (audio) parts.push({ inline_data: { mime_type: audioMime(audio), data: await blobToBase64(audio) } });
  }
  parts.push({
    text: `Respond ONLY with raw JSON, no markdown: {"parts":[{"id":"s1","transcript":"","bands":{"gv":0},"level":"A1|A2|B1|B2|C1|C2","summary":"2 sentences in Spanish: what went well and the one thing to practise","corrections":[{"original":"exact words","correction":"corrected","why":"short reason in Spanish"}]}]} with one entry per part, same ids. At most 4 corrections per part. If a part has no intelligible speech: transcript "" and every band 0.`,
  });
  const j = json(await generate(parts));
  const got = (Array.isArray(j.parts) ? (j.parts as Record<string, unknown>[]) : []) as Record<string, unknown>[];
  return o.items.map(({ part, audio, transcript }) => {
    const r = got.find((g) => g.id === part.id);
    if (!r) throw new Error(`The AI did not return part ${part.id}.`);
    const raw = (r.bands ?? {}) as Record<string, unknown>;
    const bands = Object.fromEntries(Object.keys(SPEAKING_CRITERIA[part.type]).filter((k) => audio || k !== 'pron').map((k) => [k, clampBand(raw[k])]));
    return { score: speakingPartScore(part.type, bands, !!audio), bands, transcript: audio ? String(r.transcript ?? '') : transcript, ...feedbackOf(r) };
  });
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onloadend = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

export const bandsLine = (b?: Record<string, number>) =>
  b
    ? Object.entries(b)
        .map(([k, v]) => `${BAND_LABEL[k] ?? k} ${v}/5`)
        .join(' · ')
    : '';

export function markMarkdown(m: ExamMark): string {
  const out = [`**Puntaje IA:** ${m.score}/100${m.level ? ` · nivel estimado ${m.level}` : ''}`];
  if (m.bands) out.push(bandsLine(m.bands));
  if (m.summary) out.push(m.summary);
  if (m.corrections.length) {
    out.push('### Correcciones');
    for (const c of m.corrections) out.push(`- *${c.original}* → **${c.correction}**${c.why ? ` — ${c.why}` : ''}`);
  }
  return out.join('\n');
}
