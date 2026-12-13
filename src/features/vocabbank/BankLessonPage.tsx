import { useCallback, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { PageLoader, EmptyState } from '@/components/ui/Misc';
import { ProgressBar } from '@/components/ui/Progress';
import { ButtonLink } from '@/components/ui/Button';
import { Quiz, type QuizItem } from '@/components/learning/Quiz';
import { useAsync } from '@/hooks/useAsync';
import { findBankLesson, loadBankLessons, resolveBankLesson, type Activity, type BankLesson, type WordItem } from '@/content/vocabBank';
import { useProgress } from '@/store/progress';
import { bankPath, BANK_PASS, lessonPath, shuffle } from './util';
import {
  CardsStage, ChoiceStage, FormsStage, ListenStage, MatchStage, SpeakStage,
  gapQuestion, reviewQuestion, sortQuestion, distractors, type Choice, type StageProps,
} from './stages';
import { findWordIn } from '@/content/vocabBank';
import type { CefrLevel } from '@/content/types';
import { AppIcon } from '@/components/icons';

type Kind = Exclude<Activity, 'quiz'> | 'review' | 'quiz';
interface Stage { kind: Kind; words: WordItem[]; round: number }

/** Order of the loop: see, listen & repeat, match, sort, forms, gap, speak, then the quiz. */
const ORDER: Kind[] = ['cards', 'listen', 'match', 'sort', 'forms', 'gap', 'speak'];
const TITLES: Record<Kind, string> = {
  cards: 'Look', listen: 'Listen and repeat', match: 'Match', sort: 'Sort', forms: 'Word forms', gap: 'Complete the sentence',
  speak: 'Speak', review: 'Missed words: try again', quiz: 'Mini quiz',
};
const QUIZ_SIZE = 8;

/** Rounds of 10 (roundSize) when the lesson has more than 20 words. */
export function planStages(lesson: BankLesson, words: WordItem[]): Stage[] {
  const per = words.length > 20 ? (lesson.roundSize ?? 10) : words.length;
  const rounds: WordItem[][] = [];
  for (let k = 0; k < words.length; k += per) rounds.push(words.slice(k, k + per));
  if (rounds.length > 1 && rounds[rounds.length - 1]!.length < 4) rounds[rounds.length - 2] = rounds[rounds.length - 2]!.concat(rounds.pop()!);
  const wanted = ORDER.filter((k) => lesson.activities.includes(k as Activity));
  const stages: Stage[] = [];
  rounds.forEach((ws, r) => {
    for (const kind of wanted) {
      if (kind === 'gap' && !ws.some((w) => gapQuestion(w, words))) continue;
      if (kind === 'sort' && !ws.some((w) => sortQuestion(w, words))) continue;
      if (kind === 'forms' && !ws.some((w) => w.forms)) continue;
      if (kind === 'match' && ws.filter((w) => w.es).length < 3) continue;
      stages.push({ kind, words: kind === 'speak' ? shuffle(ws).slice(0, 3) : ws, round: r });
    }
  });
  if (lesson.activities.includes('quiz')) stages.push({ kind: 'quiz', words, round: rounds.length - 1 });
  return stages;
}

export default function BankLessonPage() {
  const { id = '' } = useParams();
  const { data, loading } = useAsync(async () => {
    const lesson = await findBankLesson(id);
    if (!lesson) return null;
    const { words } = await resolveBankLesson(lesson);
    const siblings = await loadBankLessons(lesson.cefr);
    return { lesson, words, next: siblings[siblings.findIndex((l) => l.id === lesson.id) + 1] };
  }, [id]);

  if (loading) return <PageLoader />;
  if (!data) return (
    <Page back={{ to: '/practice/vocabulary', label: 'Vocabulary' }} title="Vocabulary Bank">
      <EmptyState icon={<AppIcon name="bank" size={40} />} title="Lesson not found" body="This lesson is not in the Vocabulary Bank (yet)." />
    </Page>
  );
  return <Player key={data.lesson.id} {...data} />;
}

function Player({ lesson, words, next }: { lesson: BankLesson; words: WordItem[]; next?: BankLesson }) {
  const [stages, setStages] = useState(() => planStages(lesson, words));
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState<number | null>(null);
  const missedRound = useRef(new Set<string>());
  const missedAll = useRef(new Set<string>());
  const reviews = useRef(0);
  const completeBank = useProgress((s) => s.completeBank);
  const stage = stages[idx];
  const rounds = new Set(stages.map((s) => s.round)).size;

  const advance = useCallback(
    (missed: string[]) => {
      missed.forEach((k) => {
        missedRound.current.add(k);
        missedAll.current.add(k);
      });
      const cur = stages[idx]!;
      const nxt = stages[idx + 1];
      const roundEnds = !nxt || nxt.round !== cur.round || nxt.kind === 'quiz';
      if (cur.kind === 'review') missedRound.current = new Set(missed);
      if (roundEnds && missedRound.current.size && reviews.current < 2 && (cur.kind !== 'review' || missed.length)) {
        // Missed words come back at the end of the round.
        const back = words.filter((w) => missedRound.current.has(w.key));
        reviews.current += cur.kind === 'review' ? 1 : 0;
        missedRound.current = new Set();
        const copy = [...stages];
        copy.splice(idx + 1, 0, { kind: 'review', words: back, round: cur.round });
        setStages(copy);
      } else if (roundEnds) missedRound.current = new Set();
      if (cur.kind === 'review' && !missed.length) reviews.current = 0;
      setIdx(idx + 1);
    },
    [idx, stages, words],
  );

  const quizItems = useMemo(() => buildQuiz(words, missedAll.current), [words, idx]); // eslint-disable-line react-hooks/exhaustive-deps
  const finish = (s: number) => {
    setScore(s);
    completeBank(lesson.id, s, `Vocabulary Bank: ${lesson.title.en}`, (lesson.cefr === 'Pre-A1' ? 'A1' : lesson.cefr) as CefrLevel);
  };

  const body = (() => {
    if (!stage) return <p className="text-label-2 py-10 text-center">Nothing to practise in this lesson.</p>;
    const props: StageProps = { words: stage.words, all: words, onDone: advance };
    const k = `${idx}-${stage.kind}`;
    switch (stage.kind) {
      case 'cards': return <CardsStage key={k} {...props} />;
      case 'listen': return <ListenStage key={k} {...props} />;
      case 'match': return <MatchStage key={k} {...props} />;
      case 'forms': return <FormsStage key={k} {...props} />;
      case 'speak': return <SpeakStage key={k} {...props} />;
      case 'sort':
        return <ChoiceStage key={k} label="sort" questions={stage.words.map((w) => sortQuestion(w, words)).filter((q): q is Choice => !!q)} onDone={advance} />;
      case 'gap':
        return <ChoiceStage key={k} label="gap" questions={stage.words.map((w) => gapQuestion(w, words)).filter((q): q is Choice => !!q)} onDone={advance} />;
      case 'review':
        return <ChoiceStage key={k} label="review" questions={stage.words.map((w) => reviewQuestion(w, words))} onDone={advance} />;
      case 'quiz':
        return (
          <div data-testid="stage-quiz">
            <Quiz key={k} items={quizItems} shuffle={false} passMark={BANK_PASS} onFinish={finish} />
            {score !== null && <QuizResult lesson={lesson} score={score} next={next} />}
          </div>
        );
    }
  })();

  return (
    <Page
      back={{ to: bankPath(lesson.cefr), label: 'Vocabulary Bank' }}
      eyebrow={`${lesson.cefr} · Unit ${lesson.unit.n} · ${words.length} words`}
      title={lesson.title.en}
      subtitle={lesson.title.es}
    >
      {lesson.tip_es && idx === 0 && <p className="bg-fill-2 mb-4 rounded-[14px] p-3 text-[14px]">{lesson.tip_es}</p>}
      <div className="mx-auto max-w-2xl">
        <div className="mb-5 flex items-center gap-3">
          <ProgressBar value={stages.length ? idx / stages.length : 0} className="flex-1" color="var(--green)" />
          <span className="text-label-2 text-[13px] font-semibold">
            {stage ? TITLES[stage.kind] : ''}{rounds > 1 && stage && stage.kind !== 'quiz' ? ` · round ${stage.round + 1}/${rounds}` : ''}
          </span>
        </div>
        {body}
      </div>
    </Page>
  );
}

function QuizResult({ lesson, score, next }: { lesson: BankLesson; score: number; next?: BankLesson }) {
  const passed = score >= BANK_PASS;
  return (
    <div className="mx-auto mt-2 max-w-md text-center" data-testid="bank-result">
      <p className={passed ? 'text-ink-green font-semibold' : 'text-label-2'}>
        {passed ? <><Trophy size={16} className="mr-1 inline" /> Lesson completed · {score}%</> : `You need ${BANK_PASS}% to complete the lesson.`}
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <ButtonLink to={bankPath(lesson.cefr)} variant="gray">All lessons</ButtonLink>
        {passed && next && <ButtonLink to={lessonPath(next)}>Next lesson</ButtonLink>}
      </div>
    </div>
  );
}

/** Eight questions over the whole lesson, missed words first: meaning, word-for-meaning and gap. */
function buildQuiz(words: WordItem[], missed: Set<string>): QuizItem[] {
  const withEs = words.filter((w) => w.es);
  const order = [...shuffle(words.filter((w) => missed.has(w.key))), ...shuffle(words.filter((w) => !missed.has(w.key)))];
  const items: QuizItem[] = [];
  let t = 0;
  for (const w of order) {
    if (items.length >= Math.min(QUIZ_SIZE, words.length)) break;
    const kind = t++ % 3;
    const ctx = w.emoji && !w.img ? w.emoji : undefined;
    const gap = kind === 2 && w.ex && findWordIn(w.ex, w) ? w : null;
    if (gap) {
      const opts = shuffle([gap.w, ...distractors(gap, words, (x) => x.w)]);
      items.push({ q: gap.ex!.replace(findWordIn(gap.ex!, gap)!, '_____'), options: opts, answer: opts.indexOf(gap.w), explain: gap.ex });
    } else if (kind === 1 && w.es && withEs.length >= 4) {
      const opts = shuffle([w.w, ...distractors(w, words, (x) => x.w)]);
      items.push({ q: `How do you say “${w.es}” in English?`, options: opts, answer: opts.indexOf(w.w), context: ctx });
    } else if (w.es && withEs.length >= 4) {
      const opts = shuffle([w.es, ...distractors(w, words, (x) => x.es)]);
      items.push({ q: `What does “${w.w}” mean?`, options: opts, answer: opts.indexOf(w.es), context: ctx });
    } else {
      const opts = shuffle([w.w, ...distractors(w, words, (x) => x.w)]);
      items.push({ q: w.ex && w.source === 'places' ? `A passenger says: “${w.ex}” Where should the taxi go?` : 'Which word is this?', options: opts, answer: opts.indexOf(w.w), context: ctx ?? '🚕' });
    }
  }
  return items;
}

