import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Mic, Square, Volume2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { SpeakButton } from '@/components/learning/SpeakButton';
import { VocabPic } from '@/components/ui/VocabPic';
import { findWordIn, type WordItem } from '@/content/vocabBank';
import { getRecognition, speak } from '@/lib/speech';
import { useSettings } from '@/store/settings';
import { checkTyped } from '@/content/library';
import { cn } from '@/lib/cn';
import { shuffle } from './util';

export interface StageProps {
  words: WordItem[];
  /** Whole lesson (distractors, groups). */
  all: WordItem[];
  /** Called with the keys the learner missed. */
  onDone: (missed: string[]) => void;
}

export function WordPic({ w, size = 'lg', box = 'h-[140px] w-[140px]' }: { w: WordItem; size?: 'sm' | 'md' | 'lg'; box?: string }) {
  return (
    <div className={cn('bg-fill-2 flex shrink-0 items-center justify-center overflow-hidden rounded-[20px]', box)}>
      <VocabPic word={w.art} scope={w.scope} emoji={w.emoji} img={w.img} size={size} />
    </div>
  );
}

/** Spanish shown for a word; a place without translation shows its first clue. */
const esOf = (w: WordItem) => w.es || '';

function useSay() {
  const { accent, speechRate } = useSettings();
  return (t: string) => void speak(t, { accent, rate: speechRate });
}

// ------------------------------------------------------------------ cards --

export function CardsStage({ words, onDone }: StageProps) {
  const [i, setI] = useState(0);
  const w = words[i]!;
  return (
    <div className="flex flex-col items-center text-center" data-testid="stage-cards">
      <WordPic w={w} box="h-[180px] w-[180px]" />
      <div className="mt-4 flex items-center gap-2">
        <h2 className="text-[34px] leading-tight font-extrabold">{w.w}</h2>
        <SpeakButton text={w.w} size={24} />
      </div>
      {esOf(w) && <p className="text-label-2 text-[20px]">{esOf(w)}</p>}
      {w.twin && <p className="text-label-3 text-[13px]">This word has more than one meaning in this lesson.</p>}
      {w.forms && <p className="text-label-2 mt-1 text-[14px]">{w.w} · {w.forms.past} · {w.forms.part}</p>}
      {w.ex && (
        <div className="bg-fill-2 mt-5 flex max-w-xl items-start gap-2 rounded-[14px] p-3 text-left">
          <div className="min-w-0 flex-1">
            <p className="text-[16px]">{w.ex}</p>
            {w.exEs && <p className="text-label-2 mt-0.5 text-[14px]">{w.exEs}</p>}
          </div>
          <SpeakButton text={w.ex} />
        </div>
      )}
      <div className="mt-6 flex w-full max-w-xl gap-3">
        <Button variant="gray" className="flex-1" disabled={i === 0} onClick={() => setI(i - 1)}>Back</Button>
        <Button className="flex-1" onClick={() => (i + 1 >= words.length ? onDone([]) : setI(i + 1))}>
          {i + 1 >= words.length ? 'Continue' : `Next · ${i + 1}/${words.length}`}
        </Button>
      </div>
    </div>
  );
}

// -------------------------------------------------------------- microphone --

function useMic() {
  const Rec = getRecognition();
  const [listening, setListening] = useState(false);
  const [text, setText] = useState('');
  const rec = useRef<InstanceType<NonNullable<typeof Rec>> | null>(null);
  useEffect(() => () => rec.current?.abort?.(), []);
  const start = () => {
    if (!Rec) return;
    setText('');
    const r = new Rec();
    r.lang = 'en-US';
    r.interimResults = false;
    r.maxAlternatives = 3;
    r.onresult = (e) => {
      const parts: string[] = [];
      for (let k = 0; k < e.results.length; k++) for (let a = 0; a < e.results[k]!.length; a++) parts.push(e.results[k]![a]!.transcript);
      setText(parts.join(' | '));
    };
    r.onerror = () => setListening(false);
    r.onend = () => setListening(false);
    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };
  const stop = () => rec.current?.stop();
  return { supported: !!Rec, listening, text, start, stop, reset: () => setText('') };
}

const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, ' ').replace(/\s+/g, ' ').trim();

function MicButton({ mic }: { mic: ReturnType<typeof useMic> }) {
  return (
    <Button variant={mic.listening ? 'destructive' : 'tinted'} onClick={mic.listening ? mic.stop : mic.start} aria-label={mic.listening ? 'Stop' : 'Say it'}>
      {mic.listening ? <Square size={16} /> : <Mic size={18} />} {mic.listening ? 'Listening…' : 'Say it'}
    </Button>
  );
}

// ------------------------------------------------------- listen & repeat --

export function ListenStage({ words, onDone }: StageProps) {
  const [i, setI] = useState(0);
  const [said, setSaid] = useState(false);
  const mic = useMic();
  const say = useSay();
  const w = words[i]!;
  useEffect(() => {
    setSaid(false);
    mic.reset();
    const t = setTimeout(() => say(w.w), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i]);
  const heard = mic.text && plain(mic.text).includes(plain(w.w).replace(/^(an?|the|to) /, ''));
  return (
    <div className="flex flex-col items-center text-center" data-testid="stage-listen">
      <p className="text-label-2 mb-3 text-[14px]">Listen, then say it out loud.</p>
      <WordPic w={w} />
      <h2 className="mt-4 text-[32px] leading-tight font-extrabold">{w.w}</h2>
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        <Button variant="tinted" onClick={() => say(w.w)}><Volume2 size={18} /> Listen</Button>
        {mic.supported ? <MicButton mic={mic} /> : <Button variant="tinted" onClick={() => setSaid(true)}><Mic size={18} /> I said it</Button>}
      </div>
      {mic.text && (
        <p className={cn('mt-3 text-[15px] font-semibold', heard ? 'text-ink-green' : 'text-label-2')}>
          {heard ? '✓ ' : ''}I heard: {mic.text.split(' | ')[0]}
        </p>
      )}
      <Button className="mt-6 w-full max-w-xl" onClick={() => (i + 1 >= words.length ? onDone([]) : setI(i + 1))}>
        {i + 1 >= words.length ? 'Continue' : said || mic.text ? `Next · ${i + 1}/${words.length}` : `Skip · ${i + 1}/${words.length}`}
      </Button>
    </div>
  );
}

// ------------------------------------------------------------------ match --

export function MatchStage({ words, onDone }: StageProps) {
  const usable = useMemo(() => words.filter((w) => esOf(w)), [words]);
  const pages = useMemo(() => {
    // Pages of 5; words spelled the same (make up / make up#2) never share a page.
    const n = Math.ceil(usable.length / 5);
    const out: WordItem[][] = Array.from({ length: n }, () => []);
    for (const w of usable) {
      const page = out.find((pg) => pg.length < 5 && !pg.some((x) => x.w.toLowerCase() === w.w.toLowerCase())) ?? out.find((pg) => pg.length < 6 && !pg.some((x) => x.w.toLowerCase() === w.w.toLowerCase())) ?? out[out.length - 1]!;
      page.push(w);
    }
    return out.filter((pg) => pg.length);
  }, [usable]);
  const [page, setPage] = useState(0);
  const missed = useRef(new Set<string>());
  const [en, setEn] = useState<string | null>(null);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [bad, setBad] = useState<string | null>(null);
  const cur = pages[page] ?? [];
  const left = useMemo(() => shuffle(cur), [cur]);
  const right = useMemo(() => shuffle(cur), [cur]);
  useEffect(() => {
    if (!pages.length) onDone([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (cur.length && cur.every((w) => done.has(w.key))) {
      const t = setTimeout(() => {
        if (page + 1 >= pages.length) onDone([...missed.current]);
        else setPage(page + 1);
      }, 600);
      return () => clearTimeout(t);
    }
  }, [done, cur, page, pages.length, onDone]);

  const pickEs = (key: string) => {
    if (!en || done.has(key)) return;
    if (en === key) {
      setDone(new Set(done).add(key));
      setEn(null);
    } else {
      missed.current.add(en);
      setBad(key);
      setTimeout(() => setBad(null), 500);
    }
  };
  return (
    <div data-testid="stage-match">
      <p className="text-label-2 mb-3 text-center text-[14px]">Match the English word with its Spanish meaning.{pages.length > 1 ? ` (${page + 1}/${pages.length})` : ''}</p>
      <div className="mx-auto grid max-w-xl grid-cols-2 gap-3">
        <div className="space-y-2.5">
          {left.map((w) => (
            <button
              key={w.key}
              type="button"
              disabled={done.has(w.key)}
              onClick={() => { setEn(w.key); speak(w.w, { rate: 1 }); }}
              className={cn(
                'flex min-h-[52px] w-full items-center gap-2 rounded-[14px] border-[1.5px] px-3 py-2 text-left text-[16px] font-semibold transition-all',
                done.has(w.key) ? 'border-ios-green bg-[color-mix(in_srgb,var(--green)_12%,transparent)] opacity-60' : en === w.key ? 'border-ios-blue bg-[color-mix(in_srgb,var(--blue)_12%,transparent)]' : 'bg-card shadow-card border-transparent',
              )}
            >
              <span className="text-[22px]" aria-hidden>{w.emoji ?? ''}</span>
              <span className="min-w-0 flex-1 truncate">{w.w}</span>
            </button>
          ))}
        </div>
        <div className="space-y-2.5">
          {right.map((w) => (
            <button
              key={w.key}
              type="button"
              disabled={done.has(w.key)}
              onClick={() => pickEs(w.key)}
              className={cn(
                'flex min-h-[52px] w-full items-center rounded-[14px] border-[1.5px] px-3 py-2 text-left text-[15px] transition-all',
                done.has(w.key) ? 'border-ios-green bg-[color-mix(in_srgb,var(--green)_12%,transparent)] opacity-60' : bad === w.key ? 'border-ios-red bg-[color-mix(in_srgb,var(--red)_10%,transparent)]' : 'bg-card shadow-card border-transparent',
              )}
            >
              {esOf(w)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ----------------------------------------------------------------- choice --

export interface Choice {
  key: string;
  prompt: string;
  /** Extra line above the prompt (emoji, translation...). */
  context?: React.ReactNode;
  options: string[];
  answer: number;
  /** Shown after answering. */
  reveal?: string;
}

/** One question at a time with instant feedback; reports the keys answered wrongly. */
export function ChoiceStage({ questions, onDone, label }: { questions: Choice[]; onDone: (missed: string[]) => void; label: string }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const missed = useRef(new Set<string>());
  const q = questions[i];
  useEffect(() => {
    if (!questions.length) onDone([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!q) return null;
  const choose = (k: number) => {
    if (picked !== null) return;
    setPicked(k);
    if (k !== q.answer) missed.current.add(q.key);
  };
  const next = () => {
    if (i + 1 >= questions.length) onDone([...missed.current]);
    else {
      setI(i + 1);
      setPicked(null);
    }
  };
  return (
    <div data-testid={`stage-${label}`}>
      <p className="text-label-2 mb-2 text-[13px] font-semibold tracking-wide uppercase">{i + 1}/{questions.length}</p>
      {q.context && <div className="bg-fill-2 mb-3 flex justify-center rounded-[14px] p-4 text-center">{q.context}</div>}
      <h3 className="text-title-3 mb-4 text-pretty">{q.prompt}</h3>
      <div className="space-y-2.5">
        {q.options.map((o, k) => {
          const reveal = picked !== null;
          const isAnswer = k === q.answer;
          return (
            <button
              key={k}
              type="button"
              disabled={reveal}
              onClick={() => choose(k)}
              className={cn(
                'flex w-full items-center gap-3 rounded-[14px] border-[1.5px] px-4 py-3.5 text-left text-[16px] transition-all',
                !reveal && 'bg-card shadow-card border-transparent hover:border-[color-mix(in_srgb,var(--blue)_40%,transparent)]',
                reveal && isAnswer && 'border-ios-green bg-[color-mix(in_srgb,var(--green)_12%,transparent)]',
                reveal && k === picked && !isAnswer && 'border-ios-red bg-[color-mix(in_srgb,var(--red)_10%,transparent)]',
                reveal && !isAnswer && k !== picked && 'bg-card border-transparent opacity-50',
              )}
            >
              <span className="min-w-0 flex-1">{o}</span>
              {reveal && isAnswer && <Check size={18} className="text-ink-green" />}
              {reveal && k === picked && !isAnswer && <X size={18} className="text-ink-red" />}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <div className="mt-4">
          {q.reveal && <p className="text-label-2 mb-3 text-[15px]">{q.reveal}</p>}
          <Button className="w-full" onClick={next}>{i + 1 >= questions.length ? 'Continue' : 'Next'}</Button>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------- question builders (pure) --

/** Four options: the answer plus three other words (same part of speech first). */
export function distractors(w: WordItem, all: WordItem[], pick: (x: WordItem) => string, n = 3): string[] {
  const right = pick(w);
  const pool = all.filter((x) => x.key !== w.key && x.w.toLowerCase() !== w.w.toLowerCase() && pick(x) && pick(x) !== right);
  const same = shuffle(pool.filter((x) => x.pos === w.pos));
  const rest = shuffle(pool.filter((x) => x.pos !== w.pos));
  const seen = new Set<string>([right]);
  const out: string[] = [];
  for (const x of [...same, ...rest]) {
    const t = pick(x);
    if (seen.has(t)) continue;
    seen.add(t);
    out.push(t);
    if (out.length >= n) break;
  }
  return out;
}

function withAnswer(w: WordItem, all: WordItem[], pick: (x: WordItem) => string): { options: string[]; answer: number } {
  const options = shuffle([pick(w), ...distractors(w, all, pick)]);
  return { options, answer: options.indexOf(pick(w)) };
}

const BLANK = '_____';

/** A gap question for a word, or null when it has no usable sentence. Places use the passenger's need instead. */
export function gapQuestion(w: WordItem, all: WordItem[]): Choice | null {
  if (!w.ex) return null;
  const hit = findWordIn(w.ex, w);
  const pick = (x: WordItem) => x.w;
  if (hit) {
    const sentence = w.ex.replace(hit, BLANK);
    return { key: w.key, prompt: sentence, context: w.exEs ? <span className="text-label-2 text-[15px]">{w.exEs}</span> : undefined, ...withAnswer(w, all, pick), reveal: w.ex };
  }
  if (w.source === 'places') {
    return { key: w.key, prompt: `A passenger says: “${w.ex}” Where should the taxi go?`, context: <span className="text-[36px]">🚕</span>, ...withAnswer(w, all, pick), reveal: `${w.w}${esOf(w) ? ` · ${esOf(w)}` : ''}` };
  }
  return null;
}

export function sortQuestion(w: WordItem, all: WordItem[]): Choice | null {
  if (!w.group || !w.groupLabel) return null;
  const labels = [...new Set(all.map((x) => x.groupLabel).filter(Boolean) as string[])];
  if (labels.length < 2) return null;
  const options = shuffle([w.groupLabel, ...shuffle(labels.filter((l) => l !== w.groupLabel)).slice(0, 3)]);
  return { key: w.key, prompt: `Which group does “${w.w}” belong to?`, context: <WordPic w={w} box="h-[88px] w-[88px]" size="md" />, options, answer: options.indexOf(w.groupLabel) };
}

export function reviewQuestion(w: WordItem, all: WordItem[]): Choice {
  const hasEs = !!esOf(w) && all.filter((x) => esOf(x)).length >= 4;
  if (hasEs) {
    return { key: w.key, prompt: `What does “${w.w}” mean?`, context: <WordPic w={w} box="h-[88px] w-[88px]" size="md" />, ...withAnswer(w, all, esOf), reveal: `${w.w} = ${esOf(w)}` };
  }
  return { key: w.key, prompt: 'Which word is this?', context: <WordPic w={w} box="h-[88px] w-[88px]" size="md" />, ...withAnswer(w, all, (x) => x.w) };
}

// ------------------------------------------------------------------ forms --

const alts = (s: string) => s.split('/').map((x) => x.trim()).filter(Boolean);

export function FormsStage({ words, onDone }: StageProps) {
  const list = useMemo(() => words.filter((w) => w.forms), [words]);
  const [i, setI] = useState(0);
  const [past, setPast] = useState('');
  const [part, setPart] = useState('');
  const [shown, setShown] = useState<null | boolean>(null);
  const missed = useRef(new Set<string>());
  useEffect(() => {
    if (!list.length) onDone([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const w = list[i];
  if (!w?.forms) return null;
  const ok = (given: string, answer: string) => checkTyped(given, alts(answer)[0]!, alts(answer).slice(1)) === 'right';
  const check = () => {
    const good = ok(past, w.forms!.past) && ok(part, w.forms!.part);
    if (!good) missed.current.add(w.key);
    setShown(good);
  };
  const next = () => {
    if (i + 1 >= list.length) return onDone([...missed.current]);
    setI(i + 1);
    setPast('');
    setPart('');
    setShown(null);
  };
  return (
    <div className="mx-auto max-w-xl text-center" data-testid="stage-forms">
      <p className="text-label-2 mb-3 text-[14px]">Write the past simple and the past participle. ({i + 1}/{list.length})</p>
      <WordPic w={w} box="mx-auto h-[100px] w-[100px]" size="md" />
      <h3 className="mt-3 text-[28px] font-extrabold">{w.w}</h3>
      <p className="text-label-2 text-[15px]">{esOf(w)}</p>
      <div className="mt-4 grid grid-cols-2 gap-3 text-left">
        {[['Past simple', past, setPast, w.forms.past], ['Past participle', part, setPart, w.forms.part]].map(([label, val, set, right]) => (
          <label key={label as string} className="block">
            <span className="text-label-2 text-[13px] font-semibold">{label as string}</span>
            <input
              value={val as string}
              disabled={shown !== null}
              onChange={(e) => (set as (v: string) => void)(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && shown === null && check()}
              autoCapitalize="off" autoCorrect="off" spellCheck={false}
              className={cn('bg-fill-2 mt-1 h-11 w-full rounded-[12px] px-3 text-[16px] outline-none', shown !== null && (ok(val as string, right as string) ? 'ring-ios-green ring-2' : 'ring-ios-red ring-2'))}
            />
            {shown !== null && !ok(val as string, right as string) && <span className="text-ink-green text-[13px]">{right as string}</span>}
          </label>
        ))}
      </div>
      <Button className="mt-5 w-full" onClick={shown === null ? check : next} disabled={shown === null && (!past.trim() || !part.trim())}>
        {shown === null ? 'Check' : i + 1 >= list.length ? 'Continue' : 'Next'}
      </Button>
    </div>
  );
}

// ------------------------------------------------------------------ speak --

export function SpeakStage({ words, onDone }: StageProps) {
  const [i, setI] = useState(0);
  const mic = useMic();
  const w = words[i]!;
  useEffect(() => mic.reset(), [i]); // eslint-disable-line react-hooks/exhaustive-deps
  const used = mic.text && plain(mic.text).includes(plain(w.w).replace(/^(an?|the|to) /, '').split(' ')[0]!);
  return (
    <div className="mx-auto max-w-xl text-center" data-testid="stage-speak">
      <p className="text-label-2 mb-3 text-[14px]">Your turn: say one sentence with this word. ({i + 1}/{words.length})</p>
      <WordPic w={w} box="mx-auto h-[110px] w-[110px]" size="md" />
      <h3 className="mt-3 text-[30px] font-extrabold">{w.w}</h3>
      <p className="text-label-2 text-[15px]">{esOf(w)}</p>
      {w.ex && w.source !== 'places' && (
        <p className="bg-fill-2 mx-auto mt-3 flex max-w-md items-center justify-center gap-2 rounded-[14px] p-3 text-[15px]">
          <span>Example: {w.ex}</span>
          <SpeakButton text={w.ex} />
        </p>
      )}
      {mic.supported && (
        <div className="mt-4 flex justify-center"><MicButton mic={mic} /></div>
      )}
      {mic.text && (
        <p className={cn('mt-3 text-[15px] font-semibold', used ? 'text-ink-green' : 'text-label-2')}>{used ? '✓ ' : ''}I heard: {mic.text.split(' | ')[0]}</p>
      )}
      <Button className="mt-6 w-full" onClick={() => (i + 1 >= words.length ? onDone([]) : setI(i + 1))}>
        {i + 1 >= words.length ? 'Continue' : mic.supported && !mic.text ? 'Skip' : 'Next'}
      </Button>
    </div>
  );
}
