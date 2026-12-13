import { Fragment, lazy, Suspense, useMemo, useState } from 'react';

import { Check, Clipboard, Dices, DoorClosed, DoorOpen, Lightbulb, Minus, Plus, School, Sparkles, Trophy, Users, Wand2, Zap } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Segmented';
import { PageLoader } from '@/components/ui/Misc';
import { useAsync } from '@/hooks/useAsync';
import { useClass } from '../useClass';
import { levelMeta, loadLevel } from '@/content/levels';
import { CEFR_LEVELS, type CefrLevel } from '@/content/types';
import { supabase } from '@/lib/supabase';
import { STYLES, buildLocal, buildWithAi, threadToText, type Activity, type Chapter, type Thread, type ThreadStyle } from '@/lib/lessonThread';
import { unitTitle } from '@/features/learn/LevelPage';
import { cn } from '@/lib/cn';
import { AUDIENCES, EMPTY_MIX, balanceTeams, isIntergenerational, mixTotal, suggestedTeams, type Mix } from '@/lib/engagement';


const TeamChallenge = lazy(() => import('../TeamChallenge').then((m) => ({ default: m.TeamChallenge })));
import { ink, tint } from '@/lib/color';
import { AppIcon, UiIcon } from '@/components/icons';

const MAX_TOPICS = 6;
/** One colour per selected topic: the same in the central text and in its card. */
const TOPIC_COLORS = ['var(--blue)', 'var(--orange)', 'var(--green)', 'var(--pink)', 'var(--purple)', 'var(--teal)'];

/**
 * Class thread (teachers only): one level and up to six grammar topics of its
 * units become ONE central piece (a reading, gossip, a news story…) and the
 * class unfolds from it: opener → the piece → one card per topic → closer.
 */
export default function ClassicThread() {
  const { isTeacher } = useClass();
  const [level, setLevel] = useState<CefrLevel>('A1');
  /** Chosen grammar topics: unit number → indexes into its grammar list. */
  const [points, setPoints] = useState<Record<number, number[]>>({ 1: [0] });
  const [topic, setTopic] = useState('');
  const [style, setStyle] = useState<ThreadStyle>('story');
  const [mix, setMix] = useState<Mix>({ ...EMPTY_MIX, teens: 12 });
  const total = mixTotal(mix);
  const [seed, setSeed] = useState(0);
  const [thread, setThread] = useState<Thread | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [game, setGame] = useState(false);
  const { data: book, loading } = useAsync(() => loadLevel(level), [level]);
  const units = useMemo(() => (book?.units ?? []).filter((u) => points[u.n]?.length).sort((a, b) => a.n - b.n), [book, points]);
  const count = Object.values(points).reduce((n, a) => n + a.length, 0);
  const color = levelMeta(level)?.color ?? 'var(--purple)';

  if (!isTeacher)
    return (
      <Page title="Class thread">
        <Card className="mx-auto max-w-md p-6 text-center">
          <School size={40} className="text-ink-orange mx-auto" />
          <h2 className="text-title-3 mt-3">Teachers only</h2>
          <ButtonLink to="/profile" className="mt-4">
            Go to my profile
          </ButtonLink>
        </Card>
      </Page>
    );

  const toggle = (n: number, i: number) =>
    setPoints((p) => {
      const cur = p[n] ?? [];
      if (cur.includes(i)) return count > 1 ? { ...p, [n]: cur.filter((x) => x !== i) } : p;
      return count >= MAX_TOPICS ? p : { ...p, [n]: [...cur, i].sort((a, b) => a - b) };
    });
  const input = (s: number) => ({ level, units, points, topic: topic.trim(), style, mix, seed: s });
  const local = (s = seed) => {
    setError(null);
    setThread(buildLocal(input(s)));
  };
  const withAi = async () => {
    setBusy(true);
    setError(null);
    try {
      setThread(await buildWithAi(input(seed)));
    } catch (e) {
      setError((e as Error).message);
      setThread(buildLocal(input(seed)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Page back={{ to: '/teacher/thread', label: 'Hilo de la clase' }} eyebrow="Modo clásico" title="Class thread" subtitle="You pick the topics; a central text (reading, gossip, news…) comes out and each topic is broken down from it." wide>
      <Card className="mb-6 space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="no-scrollbar overflow-x-auto">
            <Segmented<CefrLevel>
              value={level}
              onChange={(l) => {
                setLevel(l);
                setPoints({ 1: [0] });
                setThread(null);
              }}
              options={CEFR_LEVELS.map((l) => ({ value: l, label: l }))}
            />
          </div>
          <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Thread type">
            {STYLES.map((s) => (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={style === s.id}
                onClick={() => setStyle(s.id)}
                title={s.label}
                className={cn('flex h-9 items-center gap-1.5 rounded-full px-3 text-[14px] font-medium transition-colors', style === s.id ? 'text-white' : 'bg-fill-2 hover:bg-fill')}
                style={style === s.id ? { background: ink(color) } : undefined}
              >
                <UiIcon e={s.emoji} size={16} /> {s.label}
              </button>
            ))}
          </div>
        </div>

        <MixPicker mix={mix} onChange={setMix} color={color} />

        {loading || !book ? (
          <PageLoader />
        ) : (
          <div>
            <div className="text-label-2 mb-2 text-[12px] font-semibold tracking-wide uppercase">
              Temas · {count}/{MAX_TOPICS}
            </div>
            <div className="max-h-[320px] space-y-1 overflow-y-auto pr-1">
              {book.units.map((u) => {
                const on = points[u.n] ?? [];
                return (
                  <div key={u.n} className="flex items-start gap-2">
                    <span
                      title={u.theme}
                      className="mt-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold"
                      style={on.length ? { background: ink(color), color: '#fff' } : { background: 'var(--fill-2)' }}
                    >
                      {u.n}
                    </span>
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                      <span className="text-label-2 w-full truncate text-[12px] sm:w-36">{unitTitle(u.title)}</span>
                      {u.grammar.map((g, i) => {
                        const sel = on.includes(i);
                        return (
                          <button
                            key={g.name}
                            type="button"
                            aria-pressed={sel}
                            disabled={!sel && count >= MAX_TOPICS}
                            onClick={() => toggle(u.n, i)}
                            className={cn('min-h-8 rounded-full px-3 py-1 text-left text-[13px] transition-colors disabled:opacity-40', sel ? 'font-semibold' : 'bg-fill-2/60 hover:bg-fill-2')}
                            style={sel ? { background: tint(color, 16), boxShadow: `inset 0 0 0 1.5px ${color}` } : undefined}
                          >
                            {g.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            maxLength={120}
            aria-label="Topic or idea (optional)"
            placeholder="Topic or idea (optional): a surprise party, a trip…"
            className="bg-fill-2 placeholder:text-label-3 h-10 min-w-0 flex-1 basis-60 rounded-[12px] px-3.5 text-[15px] outline-none focus:ring-2"
          />
          <Button onClick={() => local()} disabled={!units.length || !total}>
            <Wand2 size={17} /> Generate
          </Button>
          <Button variant="tinted" onClick={() => void withAi()} disabled={!units.length || !total || busy || !supabase} title="Gemini writes the full central text at the right level">
            <Sparkles size={17} /> {busy ? 'Writing…' : 'With AI'}
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-ink-red text-[14px]">
            {error}
          </p>
        )}
      </Card>

      {thread && (
        <Plan
          t={thread}
          color={color}
          onAnother={() => {
            setSeed(seed + 1);
            local(seed + 1);
          }}
          onChallenge={() => setGame(true)}
        />
      )}
      {thread && game && (
        <Suspense fallback={null}>
          <TeamChallenge
            audience={thread.audience}
            mix={thread.mix}
            level={thread.level}
            vocab={thread.chapters.flatMap((c) => c.vocab)}
            grammar={thread.chapters.map((c) => c.topic)}
            onClose={() => setGame(false)}
          />
        </Suspense>
      )}
    </Page>
  );
}

// ------------------------------------------------------------------ result --

function Plan({ t, color, onAnother, onChallenge }: { t: Thread; color: string; onAnother: () => void; onChallenge: () => void }) {
  const [copied, setCopied] = useState(false);
  const st = STYLES.find((s) => s.id === t.style)!;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(threadToText(t));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked */
    }
  };
  return (
    <div className="mx-auto max-w-3xl">
      <div className="relative overflow-hidden rounded-[22px] p-5 text-white" style={{ background: `linear-gradient(135deg, ${ink(color)}, color-mix(in srgb, ${ink(color)} 55%, #000))` }}>
        <span aria-hidden className="pointer-events-none absolute -top-3 -right-2 text-[96px] leading-none opacity-20">
          <UiIcon e={st.emoji} size="1em" />
        </span>
        <div className="text-[12px] font-semibold tracking-wide uppercase opacity-80">
          {t.level} · {st.label} {t.source === 'ia' && '· IA'}
        </div>
        <h2 className="mt-1 text-[26px] leading-tight font-bold">{t.title}</h2>
        <p className="mt-1.5 max-w-xl text-[15px] opacity-90">{t.premise}</p>
        <div className="mt-3 flex max-w-xl items-start gap-2 rounded-[14px] bg-white/15 px-3 py-2 text-[14.5px]">
          <AppIcon name="target" size={18} className="mt-0.5 shrink-0" />
          <span>
            <b>Gancho (30 s):</b> {t.hook}
          </span>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {t.characters.map((c) => (
            <span key={c.name} title={c.role} className="inline-flex items-center gap-1.5 rounded-full bg-white/15 py-1 pr-3 pl-1 text-[13px]">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-[12px] font-bold" style={{ color: ink(color) }}>
                {c.name[0]}
              </span>
              {c.name}
            </span>
          ))}
          <span className="ml-auto flex gap-1.5">
            <button type="button" onClick={onAnother} title="Another idea" aria-label="Another idea" className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">
              <Dices size={17} />
            </button>
            <button type="button" onClick={() => void copy()} title="Copy plan" aria-label="Copy plan" className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">
              {copied ? <Check size={17} /> : <Clipboard size={17} />}
            </button>
          </span>
        </div>
      </div>

      <Card className="mt-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-headline inline-flex items-center gap-1.5">
            <UiIcon e={st.emoji} style={{ color: ink(color) }} /> Texto central
          </h3>
          {t.source === 'local' && <span className="bg-fill-2 text-label-2 rounded-full px-2 py-0.5 text-[12px]">Borrador con frases modelo · «Con IA» lo redacta completo</span>}
        </div>
        <div className="mt-3 space-y-2.5 text-[16px] leading-relaxed">
          {t.story.split(/\n+/).map((p, i) => (
            <p key={i}>{marked(p, t.chapters)}</p>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {t.chapters.map((c, i) => (
            <span key={i} className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12.5px] font-medium" style={{ background: tint(topicColor(i), 16), color: ink(topicColor(i)) }}>
              <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: topicColor(i) }} /> {c.topic}
            </span>
          ))}
        </div>
      </Card>

      {/* The thread: a line with the opener, one node per unit, the closer. */}
      <ol className="relative mt-6 space-y-4 pl-9">
        <span aria-hidden className="absolute top-3 bottom-3 left-[15px] w-[3px] rounded-full" style={{ background: tint(color, 35) }} />
        <Node icon={<DoorOpen size={16} />} color={color}>
          <Moment label="Opening" a={t.opener} color={color} />
        </Node>
        {t.chapters.map((c, i) => (
          <Fragment key={i}>
            <Node icon={<span className="text-[13px] font-bold">{i + 1}</span>} color={topicColor(i)} soft>
              <Branch c={c} color={topicColor(i)} />
            </Node>
            {i === Math.max(0, Math.ceil(t.chapters.length / 2) - 1) && (
              <Node icon={<Zap size={16} />} color="var(--orange)">
                <div className="flex items-start gap-3 rounded-[18px] p-4" style={{ background: tint('var(--orange)', 14) }}>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-bold tracking-wide uppercase" style={{ color: ink('var(--orange)') }}>
                      Energizante · {t.energizer.minutes} min
                    </div>
                    <div className="text-headline mt-0.5">{t.energizer.title}</div>
                    <p className="mt-1 text-[14.5px]">{t.energizer.how}</p>
                  </div>
                </div>
              </Node>
            )}
          </Fragment>
        ))}
        <Node icon={<Trophy size={16} />} color="var(--pink)">
          <button
            type="button"
            onClick={onChallenge}
            className="group flex w-full items-center gap-4 rounded-[18px] p-4 text-left text-white transition-transform active:scale-[0.99]"
            style={{ background: 'linear-gradient(120deg, #5e2bff, #ff2d8a)' }}
          >
            <span className="leading-none transition-transform group-hover:scale-110" aria-hidden>
              <AppIcon name="trophy" size={40} className="text-[#ffd60a]" />
            </span>
            <span className="min-w-0">
              <span className="block text-[18px] font-bold">Team challenge</span>
              <span className="block text-[14px] opacity-85">Mime, taboo, drawing, duels… with today’s vocabulary. Project it.</span>
            </span>
          </button>
          <TeamsPreview mix={t.mix} />
        </Node>
        <Node icon={<DoorClosed size={16} />} color={color}>
          <Moment label="Closing" a={t.closer} color={color} />
        </Node>
      </ol>

      <ul className="mt-5 flex flex-col gap-1.5 text-[14px]">
        {t.tips.map((x) => (
          <li key={x} className="text-label-2 flex items-start gap-2">
            <Lightbulb size={15} className="text-ink-yellow mt-0.5 shrink-0" /> {x}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Node({ icon, color, soft, children }: { icon: React.ReactNode; color: string; soft?: boolean; children: React.ReactNode }) {
  return (
    <li className="relative">
      <span
        className="absolute top-3 -left-9 inline-flex h-[33px] w-[33px] items-center justify-center rounded-full ring-4 ring-[var(--bg)]"
        style={soft ? { background: tint(color, 20), color: ink(color) } : { background: ink(color), color: '#fff' }}
      >
        {icon}
      </span>
      {children}
    </li>
  );
}

/** Opener or closer: a minute bar and short steps. */
function Moment({ label, a, color }: { label: string; a: Activity; color: string }) {
  const total = a.steps.reduce((n, s) => n + s.min, 0) || 1;
  return (
    <Card className="p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-headline">
          <span className="text-label-2 mr-1.5 text-[12px] font-semibold tracking-wide uppercase">{label}</span>
          {a.title}
        </h3>
        <span className="shrink-0 text-[13px] font-semibold" style={{ color: ink(color) }}>
          <AppIcon name="timer" size={14} className="mr-0.5 inline-block align-[-2px]" /> {a.minutes} min
        </span>
      </div>
      <div className="mt-3 flex h-2 gap-1 overflow-hidden rounded-full" aria-hidden>
        {a.steps.map((s, i) => (
          <span key={i} className="rounded-full" style={{ flex: s.min || 0.5, background: tint(color, 30 + i * 22) }} />
        ))}
      </div>
      <ol className="mt-2.5 space-y-1.5">
        {a.steps.map((s, i) => (
          <li key={i} className="flex gap-2.5 text-[14.5px]">
            <span className="text-label-2 w-9 shrink-0 text-[12px] leading-[22px] font-semibold tabular-nums">{s.min}′</span>
            <span className="min-w-0">{s.text}</span>
          </li>
        ))}
      </ol>
      {a.questions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {a.questions.map((q) => (
            <span key={q} className="bg-fill-2 rounded-[10px] px-2.5 py-1 text-[13.5px]">
              {q}
            </span>
          ))}
        </div>
      )}
      <span className="sr-only">{total} minutes</span>
    </Card>
  );
}

const topicColor = (i: number) => TOPIC_COLORS[i % TOPIC_COLORS.length]!;

/** A paragraph of the central piece with each topic's sentences marked in its colour. */
function marked(p: string, chapters: Chapter[]): React.ReactNode[] {
  const hits = chapters
    .flatMap((c, i) => c.examples.map((x) => ({ at: p.indexOf(x), len: x.length, i })))
    .filter((h) => h.at >= 0 && h.len > 0)
    .sort((a, b) => a.at - b.at);
  const out: React.ReactNode[] = [];
  let pos = 0;
  for (const h of hits) {
    if (h.at < pos) continue;
    if (h.at > pos) out.push(p.slice(pos, h.at));
    out.push(
      <mark key={h.at} className="rounded-[5px] px-0.5 text-inherit" style={{ background: tint(topicColor(h.i), 22), boxShadow: `inset 0 -2px 0 ${topicColor(h.i)}` }}>
        {p.slice(h.at, h.at + h.len)}
      </mark>,
    );
    pos = h.at + h.len;
  }
  if (pos < p.length) out.push(p.slice(pos));
  return out;
}

/** One selected topic, unfolded from the central piece. */
function Branch({ c, color }: { c: Chapter; color: string }) {
  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <h3 className="text-headline" style={{ color: ink(color) }}>
          {c.topic}
        </h3>
        <span className="text-label-2 text-[12.5px]">
          U{c.unit} · {c.unitTitle}
        </span>
      </div>
      {c.examples.length > 0 && (
        <ul className="mt-2 space-y-1 border-l-[3px] pl-3" style={{ borderColor: color }}>
          {c.examples.map((x) => (
            <li key={x} className="text-[15.5px] leading-snug">
              {x}
            </li>
          ))}
        </ul>
      )}
      <dl className="mt-3 grid gap-x-3 gap-y-1.5 text-[14.5px] sm:grid-cols-[auto_1fr]">
        <dt className="text-label-2 text-[12px] font-semibold tracking-wide uppercase sm:pt-0.5">Notice</dt>
        <dd>{c.notice}</dd>
        <dt className="text-label-2 text-[12px] font-semibold tracking-wide uppercase sm:pt-0.5">Practise</dt>
        <dd>{c.practice}</dd>
        <dt className="text-label-2 text-[12px] font-semibold tracking-wide uppercase sm:pt-0.5">Ask</dt>
        <dd>{c.questions.join(' · ')}</dd>
      </dl>
      {c.vocab.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {c.vocab.map((v) => (
            <span key={v} className="bg-fill-2 rounded-full px-2.5 py-0.5 text-[13px]">
              {v}
            </span>
          ))}
        </div>
      )}
    </Card>
  );
}

function MixPicker({ mix, onChange, color }: { mix: Mix; onChange: (m: Mix) => void; color: string }) {
  const total = mixTotal(mix);
  const set = (id: keyof Mix, n: number) => onChange({ ...mix, [id]: Math.max(0, Math.min(60, n)) });
  return (
    <div>
      <div className="text-label-2 mb-2 flex items-center gap-1.5 text-[12px] font-semibold tracking-wide uppercase">
        <Users size={14} /> Students · {total}
        {isIntergenerational(mix) && <span className="bg-fill-2 text-label rounded-full px-2 py-0.5 text-[11px] normal-case">Mixed-age group</span>}
      </div>
      <div className="grid grid-cols-2 gap-1.5 md:grid-cols-4">
        {AUDIENCES.map((a) => {
          const n = mix[a.id] || 0;
          const on = n > 0;
          return (
            <div
              key={a.id}
              className={cn('flex flex-col gap-1.5 rounded-[14px] p-2 transition-colors', !on && 'bg-fill-2/60')}
              style={on ? { background: tint(color, 14), boxShadow: `inset 0 0 0 1.5px ${color}` } : undefined}
            >
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <span className="text-[22px]" aria-hidden style={{ color: on ? ink(color) : undefined }}>
                  <UiIcon e={a.emoji} size={22} />
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block text-[13.5px] font-semibold">{a.label}</span>
                  <span className="text-label-2 block text-[11.5px]">{a.ages} years</span>
                </span>
              </span>
              <span className="flex items-center justify-center gap-1">
                <button
                  type="button"
                  onClick={() => set(a.id, n - 1)}
                  disabled={!n}
                  aria-label={`Menos ${a.label.toLowerCase()}`}
                  className="bg-card inline-flex h-7 w-7 items-center justify-center rounded-full disabled:opacity-40"
                >
                  <Minus size={14} />
                </button>
                <input
                  value={n}
                  onChange={(e) => set(a.id, Number(e.target.value.replace(/\D/g, '')) || 0)}
                  inputMode="numeric"
                  aria-label={`Number of ${a.label.toLowerCase()}`}
                  className="w-8 bg-transparent text-center text-[15px] font-bold tabular-nums outline-none"
                  style={on ? { color: ink(color) } : undefined}
                />
                <button type="button" onClick={() => set(a.id, n + 1)} aria-label={`More ${a.label.toLowerCase()}`} className="bg-card inline-flex h-7 w-7 items-center justify-center rounded-full">
                  <Plus size={14} />
                </button>
              </span>
            </div>
          );
        })}
      </div>
      {total > 0 && <MixBar mix={mix} />}
    </div>
  );
}

const MIX_COLORS: Record<keyof Mix, string> = { kids: '#ffb340', teens: '#bf5af2', young: '#0a84ff', adults: '#30b0a0' };

/** The class as a proportional bar. */
function MixBar({ mix }: { mix: Mix }) {
  const total = mixTotal(mix);
  return (
    <div className="mt-2 flex h-2 overflow-hidden rounded-full" aria-hidden>
      {AUDIENCES.filter((a) => mix[a.id]).map((a) => (
        <span key={a.id} style={{ flex: mix[a.id], background: MIX_COLORS[a.id] }} title={`${a.label}: ${Math.round((mix[a.id] / total) * 100)}%`} />
      ))}
    </div>
  );
}

/** Suggested balanced teams for the challenge. */
function TeamsPreview({ mix }: { mix: Mix }) {
  const total = mixTotal(mix);
  const n = suggestedTeams(total);
  const teams = balanceTeams(mix, n);
  return (
    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[13px]">
      <span className="text-label-2 font-semibold">
        {n} teams for {total}:
      </span>
      {teams.map((t, k) => (
        <span key={k} className="bg-card shadow-card inline-flex items-center gap-1 rounded-full px-2.5 py-1">
          <b className="mr-0.5">{['🦁', '🦊', '🐼', '🐸'][k]}</b>
          {AUDIENCES.filter((a) => t[a.id]).map((a) => (
            <span key={a.id} className="inline-flex items-center gap-0.5" title={a.label}>
              {t[a.id]}
              <UiIcon e={a.emoji} size={13} />
            </span>

          ))}
        </span>
      ))}
    </div>
  );
}
