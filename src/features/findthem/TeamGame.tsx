/* "Find Them!" by teams (QR): big-screen host page + the phone view. Pure rules live in team.ts.
   Host and phones rebuild the same crowd from the round's seed (makePuzzle + layoutCrowd are deterministic). */
import { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Volume2 } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { relayConfigured } from '@/lib/relay';
import { speak, stopSpeaking } from '@/lib/speech';
import { TeacherGate, NoRelay, Seg, TeamHostShell, useLive, useTeamHost, type PhoneCtx } from '../teamplay/ui';
import type { Pub } from '../teamplay/live';
import { CrowdView } from './Crowd';
import { makePuzzle, mismatch, type Puzzle } from './describe';
import { PRESET_ID, makePuzzle9, mismatch9, type Puzzle9 } from './unit9';
import { layoutCrowd, type World } from './layout';
import { anchorsOf } from './anchors';
import { SCENES } from './Scenes';
import { DEFAULT_FT, FT_LEVELS, ftGame, ftSpec, puzzle9Opts, puzzleOpts, type FtAns, type FtQ, type FtSet } from './team';
import { clampStars, diffSpec, type Stars } from './difficulty';
import { DifficultySlider } from './DifficultySlider';
import { AppIcon } from '@/components/icons';

export const FT_SLUG = 'find-them';
const say = (s: string) => { try { speak(s, { rate: 0.9 }); } catch { /* no voice */ } };

const cache = new Map<string, { puzzle: Puzzle | Puzzle9; world: World }>();
/** Same crowd for everybody: pure function of the round (cached, the host redraws every 250 ms). */
function build(q: FtQ) {
  const key = `${q.unit ?? ''}|${q.round ?? ''}|${q.scene}|${q.seed}|${q.stars ?? ''}`;
  let r = cache.get(key);
  if (!r) {
    if (cache.size > 6) cache.clear();
    if (q.unit === PRESET_ID) {
      const puzzle = makePuzzle9(q.seed, puzzle9Opts(q.scene, q.round ?? 0, ftSpec(q.stars)));
      r = { puzzle, world: layoutCrowd(puzzle.crowd, q.seed, { scene: q.scene }) };
    } else {
      const puzzle = makePuzzle(q.seed, q.level, q.diff, puzzleOpts(ftSpec(q.stars)));
      r = { puzzle, world: layoutCrowd(puzzle.crowd, q.seed) };
    }
    cache.set(key, r);
  }
  return r;
}

/* ------------------------------------------------------------------ host */
export default function FindThemLive() {
  return <TeacherGate joinSlug={FT_SLUG}><Inner /></TeacherGate>;
}

function Inner() {
  const qs = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
  const stars0 = qs.get('stars') ? clampStars(qs.get('stars')) : DEFAULT_FT.stars;
  const host = useTeamHost(ftGame, qs.get('unit') === PRESET_ID ? { ...DEFAULT_FT, level: 'A1', unit: PRESET_ID, rounds: 10, stars: stars0 } : { ...DEFAULT_FT, stars: stars0 });
  useLive(host); // the settings below are read from host.set
  const q = host?.phase === 'round' ? (host.q as FtQ | null) : null;
  const seed = q?.seed;
  // read the description aloud when a round starts (like the single-player mode)
  useEffect(() => { if (q) say(q.text); return () => stopSpeaking(); }, [seed]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!relayConfigured()) return <Page title="Find Them!" subtitle="Jugar por equipos (QR)" wide><NoRelay back="/games/find-them" /></Page>;
  if (!host) return <Page title="Find Them!" wide><div /></Page>;
  const set = host.set;
  const upd = (c: Partial<FtSet>) => host.configure({ ...set, ...c });
  return (
    <TeamHostShell
      host={host} title="Find Them!" slug={FT_SLUG} back="/games/find-them"
      settings={(
        <div className="grid gap-4" data-testid="ft-settings">
          <Seg label="Escenario" testId="scene" value={set.scene} onChange={(v) => upd({ scene: v })} options={[{ v: 'random' as FtSet['scene'], t: 'Sorpresa' }, ...SCENES.map((s) => ({ v: s.id as FtSet['scene'], t: <><AppIcon name={s.icon} className="mr-1.5" />{s.label}</> }))]} />
          <Seg label="Nivel" testId="lvl" value={set.unit === PRESET_ID ? 'U9' : set.level} onChange={(v) => (v === 'U9' ? upd({ level: 'A1', unit: PRESET_ID, rounds: 10 }) : upd({ level: v as FtSet['level'], unit: undefined }))} options={[...FT_LEVELS.map((l) => ({ v: l as string, t: l as string })), { v: 'U9', t: 'A1 · Clases 37–38' }]} />
          <DifficultySlider value={clampStars(set.stars)} onChange={(s: Stars) => upd({ stars: s })} sizeOf={(s) => { const d = diffSpec(s, true); return set.unit === PRESET_ID ? d.size9 : d.size; }} testId="ft-host-diff" />
          <Seg label="Rondas" testId="rounds" value={set.rounds} onChange={(v) => upd({ rounds: v })} options={[3, 5, 8, 10].map((n) => ({ v: n, t: String(n) }))} />
          <p className="text-[13px] font-semibold opacity-70">Todos los móviles ven la misma multitud. Lees (o escuchas) la descripción y cada equipo toca a la persona y confirma. Un solo intento por ronda; más puntos cuanto más rápido (1000 → 100).</p>
        </div>
      )}
      question={(pub) => <HostCrowd pub={pub} reveal={false} />}
      reveal={(pub) => <HostCrowd pub={pub} reveal />}
      answer={(r, pub) => (r.ok ? 'Found them!' : wrongText(pub.q as FtQ, (r.ans as FtAns).id))}
    />
  );
}

function wrongText(q: FtQ, id: number): string {
  const { puzzle, world } = build(q);
  const tr = world.items.find((i) => i.id === id)?.traits;
  if (!tr) return 'No.';
  if ('preset' in puzzle) { const m = mismatch9(puzzle, tr); return `${m.en} / ${m.es}`; }
  return mismatch(puzzle, tr);
}

function HostCrowd({ pub, reveal }: { pub: Pub; reveal: boolean }) {
  const q = pub.q as FtQ;
  const { world } = build(q);
  const marks = useMemo(() => ({}), []);
  return (
    <div className="space-y-3" data-testid={reveal ? 'ft-host-reveal' : 'ft-host-round'}>
      <div className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-card">
        <button type="button" aria-label="Escuchar" data-testid="ft-listen" onClick={() => say(q.text)} className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#2f7df0] text-white"><Volume2 size={26} /></button>
        <p className="text-[clamp(20px,2.6vw,34px)] leading-snug font-extrabold text-[#10204a]" data-testid="ft-host-desc">{q.text}</p>
      </div>
      <CrowdView world={world} scene={q.scene} seed={q.seed} marks={marks} highlightId={reveal ? 0 : (build(q).puzzle as Partial<Puzzle9>).parentIdx ?? null} disabled onPick={() => {}} anchors={q.unit === PRESET_ID ? anchorsOf(q.scene) : undefined} walkShare={ftSpec(q.stars)?.walk} />
      {reveal && <p className="text-[16px] font-bold text-[#10204a]/80" data-testid="ft-host-found">La persona correcta está resaltada.</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ phone */
export function FtPhone({ client, pub }: PhoneCtx<FtAns>) {
  const q = pub.q as FtQ;
  const { world } = useMemo(() => build(q), [q.seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const [pick, setPick] = useState<number | null>(null);
  const [showText, setShowText] = useState(false);
  const running = pub.phase === 'round';
  const sent = client.answered;
  const mine = pub.res.find((r) => r.peer === client.peer);
  const chosen = (client.sentRound === pub.round ? client.sentAns?.id : undefined) ?? (mine?.ans as FtAns | null)?.id ?? pick;
  const marks: Record<number, 'wrong' | 'right'> = {};
  if (chosen != null) marks[chosen] = running ? 'right' : chosen === 0 ? 'right' : 'wrong';
  return (
    <div className="grid gap-2.5" data-testid="ft-phone">
      <div className="flex items-center gap-2 rounded-2xl bg-white p-2.5 shadow-card">
        <p className="min-w-0 flex-1 text-[15px] font-bold" data-testid="ft-phone-hint">{showText || !running ? q.text : <><AppIcon name="speaker" className="mr-1.5 text-[#2f7df0]" />Listen to the teacher and find the person.</>}</p>
        {running && <button type="button" aria-label={showText ? 'Hide text' : 'Show text'} data-testid="ft-toggle-text" onClick={() => setShowText((v) => !v)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-black/8">{showText ? <EyeOff size={18} /> : <Eye size={18} />}</button>}
      </div>
      <CrowdView world={world} scene={q.scene} seed={q.seed} marks={marks} highlightId={running ? ((build(q).puzzle as Partial<Puzzle9>).parentIdx ?? null) : chosen === 0 ? null : 0} disabled={!running || sent} onPick={(id) => setPick(id)} anchors={q.unit === PRESET_ID ? anchorsOf(q.scene) : undefined} celebrate={!running} walkShare={ftSpec(q.stars)?.walk} />
      {running && !sent && (
        <button type="button" data-testid="ft-confirm" disabled={pick == null} onClick={() => pick != null && client.submit({ id: pick })} className="h-14 rounded-2xl bg-[#2fd27a] text-[19px] font-black text-[#062a15] shadow-[0_4px_0_#16924d] disabled:opacity-40">
          {pick == null ? 'Tap a person' : 'That is them! Send'}
        </button>
      )}
      {running && sent && <p data-testid="ft-sent" className="rounded-2xl bg-white p-3 text-center text-[17px] font-black shadow-card">Sent! Waiting for the other teams…</p>}
    </div>
  );
}

