import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { mergeSaved } from './safe';
import type { CefrLevel } from '@/content/types';
import { CEFR_LEVELS } from '@/content/types';
import { useSettings } from '@/store/settings';

/**
 * Small counters for the newer study tools (placement test, pronunciation,
 * quick listening, AI conversation, certificates). They feed the badges in
 * src/lib/achievements.ts and travel with the learner in
 * `learner_state.state.study` (src/lib/sync.ts).
 */

export interface PlacementResult {
  level: CefrLevel;
  /** Correct answers / questions asked. */
  correct: number;
  total: number;
  at: string;
}

export interface StudyData {
  placement: PlacementResult | null;
  pron: { attempts: number; best: number; excellent: number };
  listen: { sprints: number; best: number; perfect: number };
  convo: { sessions: number; turns: number };
  /** Level → ISO date the certificate was first downloaded. */
  certificates: Partial<Record<CefrLevel, string>>;
  updatedAt: string;
}

interface StudyActions {
  setPlacement: (r: PlacementResult) => void;
  logPron: (score: number) => void;
  logListen: (score: number) => void;
  logConvo: (turns: number, newSession: boolean) => void;
  markCertificate: (level: CefrLevel) => void;
  replace: (d: StudyData) => void;
}

export const initialStudy = (): StudyData => ({
  placement: null,
  pron: { attempts: 0, best: 0, excellent: 0 },
  listen: { sprints: 0, best: 0, perfect: 0 },
  convo: { sessions: 0, turns: 0 },
  certificates: {},
  updatedAt: new Date(0).toISOString(),
});

const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);

export function cleanStudy(d: unknown): StudyData | null {
  if (!d || typeof d !== 'object') return null;
  const s = d as Partial<StudyData>;
  const p = s.placement as Partial<PlacementResult> | null | undefined;
  const placement =
    p && CEFR_LEVELS.includes(p.level as CefrLevel) && typeof p.at === 'string'
      ? { level: p.level as CefrLevel, correct: n(p.correct), total: n(p.total), at: p.at }
      : null;
  const certificates: StudyData['certificates'] = {};
  if (s.certificates && typeof s.certificates === 'object')
    for (const [k, v] of Object.entries(s.certificates)) if (CEFR_LEVELS.includes(k as CefrLevel) && typeof v === 'string') certificates[k as CefrLevel] = v;
  return {
    placement,
    pron: { attempts: n(s.pron?.attempts), best: Math.min(100, n(s.pron?.best)), excellent: n(s.pron?.excellent) },
    listen: { sprints: n(s.listen?.sprints), best: Math.min(100, n(s.listen?.best)), perfect: n(s.listen?.perfect) },
    convo: { sessions: n(s.convo?.sessions), turns: n(s.convo?.turns) },
    certificates,
    updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : new Date(0).toISOString(),
  };
}

/** Counters keep the larger value; the newest placement wins; the first certificate date stays. */
export function mergeStudy(a: StudyData, b: StudyData): StudyData {
  const max = <T extends Record<string, number>>(x: T, y: T) => Object.fromEntries(Object.keys(x).map((k) => [k, Math.max(x[k] ?? 0, y[k] ?? 0)])) as T;
  const certificates = { ...b.certificates, ...a.certificates };
  for (const [k, v] of Object.entries(b.certificates)) {
    const cur = certificates[k as CefrLevel];
    if (v && (!cur || v < cur)) certificates[k as CefrLevel] = v;
  }
  const placement = !a.placement ? b.placement : !b.placement ? a.placement : a.placement.at >= b.placement.at ? a.placement : b.placement;
  return {
    placement,
    pron: max(a.pron, b.pron),
    listen: max(a.listen, b.listen),
    convo: max(a.convo, b.convo),
    certificates,
    updatedAt: a.updatedAt > b.updatedAt ? a.updatedAt : b.updatedAt,
  };
}

const off = () => useSettings.getState().practiceSandbox;
const now = () => new Date().toISOString();

export const useStudy = create<StudyData & StudyActions>()(
  persist(
    (set) => ({
      ...initialStudy(),
      setPlacement: (placement) => !off() && set({ placement, updatedAt: now() }),
      logPron: (score) =>
        !off() &&
        set((s) => ({ pron: { attempts: s.pron.attempts + 1, best: Math.max(s.pron.best, score), excellent: s.pron.excellent + (score >= 90 ? 1 : 0) }, updatedAt: now() })),
      logListen: (score) =>
        !off() &&
        set((s) => ({ listen: { sprints: s.listen.sprints + 1, best: Math.max(s.listen.best, score), perfect: s.listen.perfect + (score === 100 ? 1 : 0) }, updatedAt: now() })),
      logConvo: (turns, newSession) =>
        !off() && set((s) => ({ convo: { sessions: s.convo.sessions + (newSession ? 1 : 0), turns: s.convo.turns + turns }, updatedAt: now() })),
      markCertificate: (level) =>
        set((s) => (s.certificates[level] ? {} : { certificates: { ...s.certificates, [level]: now() }, updatedAt: now() })),
      replace: (d) => set(cleanStudy(d) ?? initialStudy()),
    }),
    { name: 'ecyr:study', version: 1, merge: mergeSaved },
  ),
);

export function studySnapshot(): StudyData {
  const s = useStudy.getState();
  return { placement: s.placement, pron: s.pron, listen: s.listen, convo: s.convo, certificates: s.certificates, updatedAt: s.updatedAt };
}
