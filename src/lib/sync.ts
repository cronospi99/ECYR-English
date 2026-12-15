import { supabase } from './supabase';
import { useAuth } from '@/store/auth';
import { useProgress, snapshot, mergeProgress, type ProgressData } from '@/store/progress';
import { usePlan, planSnapshot, sanitizePlan } from '@/store/plan';
import { useAvatar } from '@/store/avatar';
import { useGames, mergeSessions, sanitizeSessions, sanitizeDefenders } from '@/store/games';
import { writeDefendersStore } from '@/lib/gameBridge';
import { startNotesSync } from '@/features/notes/sync';
import { useWords, wordsSnapshot, cleanWords, mergeWords } from '@/store/words';
import { useStudy, studySnapshot, cleanStudy, mergeStudy, initialStudy } from '@/store/study';
import { useNotes } from '@/store/notes';
import { useExamHistory, cleanHistory, mergeHistory } from '@/store/examHistory';

/**
 * Keeps the learner's progress in `public.learner_state` (see
 * supabase/migrations/05_ecyr_platform.sql). Local-first: the browser copy is
 * always authoritative for the UI; the cloud copy is merged in on sign-in and
 * updated (debounced) after every change.
 */
let timer: ReturnType<typeof setTimeout> | undefined;
let pulledFor: string | null = null;
let applying = false;

let retry: ReturnType<typeof setTimeout> | undefined;
/** A failed first pull (offline start, network blip) is retried; until it succeeds nothing is pushed, so the
   session's progress would otherwise never reach the cloud. */
function retryPull(userId: string) {
  clearTimeout(retry);
  retry = setTimeout(() => {
    if (pulledFor !== userId && useAuth.getState().session?.user.id === userId) void pull(userId);
  }, 15000);
}

async function pull(userId: string) {
  if (!supabase) return;
  let res;
  try {
    res = await supabase.from('learner_state').select('state').eq('user_id', userId).maybeSingle();
  } catch (e) {
    console.warn('[sync] pull failed:', e);
    return retryPull(userId);
  }
  const { data, error } = res;
  if (error) {
    console.warn('[sync] pull failed:', error.message);
    return retryPull(userId);
  }
  if (useAuth.getState().session?.user.id !== userId) return;
  const remote = (data?.state ?? null) as (ProgressData & { plan?: unknown; avatar?: { config?: unknown; updatedAt?: unknown }; gameSessions?: unknown; defenders?: unknown; words?: unknown; study?: unknown; examHistory?: unknown }) | null;
  if (remote) {
    applying = true;
    useProgress.getState().replace(mergeProgress(snapshot(), remote));
    // Study plan: the most recently edited copy wins.
    const plan = sanitizePlan(remote.plan);
    if (plan && plan.updatedAt > usePlan.getState().updatedAt) usePlan.getState().replace(plan);
    // Avatar: same rule; the config is re-validated by the store.
    const av = remote.avatar;
    if (av && typeof av.updatedAt === 'string' && av.updatedAt > useAvatar.getState().updatedAt) useAvatar.getState().replace(av.config, av.updatedAt);
    // Game sessions: union of both copies; Language Defenders stars: best per unit.
    const remoteSessions = sanitizeSessions(remote.gameSessions);
    if (remoteSessions.length) {
      const g = useGames.getState();
      g.replace({ sessions: mergeSessions(g.sessions, remoteSessions), defenders: g.defenders, updatedAt: new Date().toISOString() });
    }
    const ed = sanitizeDefenders(remote.defenders);
    if (ed) writeDefendersStore(ed);
    // My words (spaced repetition) and study-tool counters: merged card by card / counter by counter.
    const rw = cleanWords(remote.words);
    if (rw) useWords.getState().replace(mergeWords(wordsSnapshot(), rw));
    const rs = cleanStudy(remote.study);
    if (rs) useStudy.getState().replace(mergeStudy(studySnapshot(), rs));
    const rh = cleanHistory(remote.examHistory);
    if (rh?.length) useExamHistory.getState().replace(mergeHistory(useExamHistory.getState().entries, rh));
    applying = false;
  }
  pulledFor = userId;
  await push(userId);
}

async function push(userId: string): Promise<boolean> {
  if (!supabase) return false;
  try {
    const { error } = await supabase
      .from('learner_state')
      .upsert({ user_id: userId, state: { ...snapshot(), plan: planSnapshot(), avatar: { config: useAvatar.getState().config, updatedAt: useAvatar.getState().updatedAt }, gameSessions: useGames.getState().sessions.slice(0, 120), defenders: useGames.getState().defenders, words: wordsSnapshot(), study: studySnapshot(), examHistory: useExamHistory.getState().entries }, updated_at: new Date().toISOString() });
    if (error) console.warn('[sync] push failed:', error.message);
    return !error;
  } catch (e) {
    console.warn('[sync] push failed:', e);
    return false;
  }
}

/**
 * Before signing out: sends what is still pending. True when the cloud copy now
 * has everything this device has (so the device can be cleared safely).
 */
export async function flushForSignOut(): Promise<boolean> {
  const id = useAuth.getState().session?.user.id;
  if (!supabase || !id || pulledFor !== id) return false;
  clearTimeout(timer);
  return push(id);
}

/**
 * After signing out, on a shared computer or tablet: the learner's copy is safe
 * in the cloud, so the device starts clean for the next person (it comes back
 * on their next sign-in). Exam results and settings are device-only and stay.
 */
export function clearLearnerData(userId: string) {
  const epoch = new Date(0).toISOString();
  applying = true;
  try {
    useProgress.getState().reset();
    usePlan.getState().replace({ current: null, manual: {}, history: [], lastPrefs: null, updatedAt: epoch });
    // epoch, so the cloud avatar wins on the next sign-in
    useAvatar.getState().replace(undefined, epoch);
    useGames.setState({ sessions: [], live: {}, defenders: null, updatedAt: epoch });
    useWords.getState().reset();
    useStudy.getState().replace(initialStudy());
    useNotes.setState((s) => ({ notes: s.notes.filter((n) => n.owner !== userId || n.dirty) }));
    for (const k of ['ed:progress', 'ed:global']) localStorage.removeItem(k);
  } catch (e) {
    console.warn('[sync] clear failed:', e);
  } finally {
    applying = false;
  }
}

export function startSync() {
  if (!supabase) return;
  // "Mis notas" keep their own table and rules (private, per note).
  startNotesSync();
  useAuth.subscribe((s, prev) => {
    const id = s.session?.user.id ?? null;
    if (id && id !== (prev.session?.user.id ?? null)) void pull(id);
    if (!id) pulledFor = null;
  });
  const first = useAuth.getState().session?.user.id;
  if (first) void pull(first);

  const schedule = () => {
    const id = useAuth.getState().session?.user.id;
    if (!id || applying || pulledFor !== id) return;
    clearTimeout(timer);
    timer = setTimeout(() => void push(id), 1500);
  };
  useProgress.subscribe(schedule);
  usePlan.subscribe(schedule);
  useAvatar.subscribe(schedule);
  useWords.subscribe(schedule);
  useStudy.subscribe(schedule);
  useExamHistory.subscribe(schedule);
  useGames.subscribe((st, prev) => {
    if (st.sessions !== prev.sessions || st.defenders !== prev.defenders) schedule();
  });
  // Work done offline is saved on the device; send it (or finish the first download) on reconnect.
  window.addEventListener('online', () => {
    const id = useAuth.getState().session?.user.id;
    if (!id) return;
    if (pulledFor === id) schedule();
    else void pull(id);
  });
}
