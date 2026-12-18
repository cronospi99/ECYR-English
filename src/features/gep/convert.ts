/**
 * GEP practice test sections as shared exam blocks, and the speaking and
 * writing specs for the examiner.
 */
import type { Block } from '@/features/examkit/blocks';
import type { GepSpeakingPart, GepTest, GepWriting } from '@/content/gep';

export function listeningBlocks(t: GepTest): Block[] {
  return t.listening.flatMap((p) =>
    p.items.map((it, i) => ({
      kind: 'mcq' as const,
      id: it.id,
      title: i === 0 ? `${p.title} · ${p.instructions}` : undefined,
      audio: { context: it.context, lines: it.lines },
      questions: it.questions,
    })),
  );
}

export function readingBlocks(t: GepTest): Block[] {
  return t.reading.flatMap((p, pi) =>
    p.texts.map((tx, i) => {
      const paragraphs = tx.text.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
      const short = pi === 0;
      return {
        kind: 'mcq' as const,
        id: tx.id,
        title: i === 0 ? `${p.title} · ${p.instructions}` : undefined,
        ...(short ? { notice: { kind: tx.genre, text: tx.text } } : { passage: { title: tx.title, genre: tx.genre, paragraphs } }),
        questions: tx.questions,
      };
    }),
  );
}

export function languageBlocks(t: GepTest): Block[] {
  return t.languageUse.flatMap((p): Block[] =>
    p.kind === 'cloze'
      ? (p.texts ?? []).map((c, i) => ({ kind: 'cloze', id: c.id, title: i === 0 ? `${p.title} · ${c.title}` : c.title, text: c.text, gaps: c.gaps }))
      : [{ kind: 'mcq', id: p.id, title: `${p.title} · ${p.instructions}`, questions: p.items ?? [] }],
  );
}

export const sectionBlocks = (t: GepTest, s: 'listening' | 'reading' | 'language') => (s === 'listening' ? listeningBlocks(t) : s === 'reading' ? readingBlocks(t) : languageBlocks(t));

export function writingTaskText(w: GepWriting) {
  return `${w.title} (${w.genre}).\n${w.prompt}\nInclude:\n- ${w.points.join('\n- ')}\nWrite ${w.minWords}–${w.maxWords} words.`;
}

/** Speaking parts as examiner steps: one step per interview or discussion question. */
export function speakingSteps(parts: GepSpeakingPart[]) {
  return parts.flatMap((p) => {
    if (p.kind === 'longTurn')
      return [
        {
          id: p.id,
          label: `Part ${p.part} · ${p.title}`,
          say: `${p.topic ?? ''} You have ${p.prep} seconds to prepare and ${p.talk} seconds to speak.`,
          topic: p.topic ?? '',
          bullets: p.bullets ?? [],
          showText: `${p.topic}\nTalk about: ${(p.bullets ?? []).join('; ')}`,
          prep: p.prep,
          talk: p.talk,
        },
      ];
    return (p.questions ?? []).map((q, i) => ({ id: `${p.id}-${i}`, label: `Part ${p.part} · ${p.title} ${i + 1}`, say: q, topic: q, bullets: [] as string[], showText: q, prep: p.prep, talk: p.talk }));
  });
}
