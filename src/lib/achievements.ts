import type { LucideIcon } from 'lucide-react';
import { Award, BookOpenCheck, Brain, Crown, Flame, Gamepad2, Headphones, Library, MessagesSquare, Mic, Mountain, Target, Zap, Bookmark, Compass, Star } from 'lucide-react';
import type { ProgressData } from '@/store/progress';
import { levelCompletion } from '@/store/progress';
import type { WordsData } from '@/store/words';
import { isLearned } from '@/store/words';
import type { StudyData } from '@/store/study';
import { CEFR_LEVELS } from '@/content/types';
import { dayKey } from '@/lib/date';

/**
 * Badges derived from what the learner already did. Nothing is stored: a
 * badge is earned when its counter reaches a tier, so it works the same on
 * every device and for progress made before badges existed.
 */

export type Tier = 'bronze' | 'silver' | 'gold' | 'diamond';
export const TIER_LABEL: Record<Tier, string> = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', diamond: 'Diamond' };
export const TIER_COLOR: Record<Tier, string> = { bronze: '#c77d3a', silver: '#8e9aaf', gold: '#e6a700', diamond: '#3fb6ff' };

export interface Badge {
  id: string;
  title: string;
  /** What it rewards, in Spanish (support text). */
  how: string;
  icon: LucideIcon;
  color: string;
  value: number;
  /** Counter needed for each tier, lowest first. */
  goals: number[];
  unit?: string;
}

export interface BadgeState extends Badge {
  /** Highest tier reached (index into goals), -1 = none yet. */
  reached: number;
  tier: Tier | null;
  /** Next goal, or null when every tier is done. */
  next: number | null;
  /** 0–1 towards the next tier. */
  ratio: number;
}

const TIERS: Tier[] = ['bronze', 'silver', 'gold', 'diamond'];

export interface AchievementInput {
  progress: ProgressData;
  words: WordsData;
  study: StudyData;
  gamePlays: number;
}

export function badgeList({ progress: p, words: w, study: s, gamePlays }: AchievementInput): Badge[] {
  const cards = Object.values(w.cards);
  const perfect = [...Object.values(p.units), ...Object.values(p.topics), ...Object.values(p.readings)].filter((c) => c.score >= 100).length;
  const levelsDone = CEFR_LEVELS.filter((l) => levelCompletion(p.units, l).ratio >= 1).length;
  const goalDays = Object.values(p.dailyXp).filter((x) => x >= p.dailyGoal).length;
  return [
    { id: 'streak', title: 'On fire', how: 'Días seguidos estudiando (mejor racha).', icon: Flame, color: 'var(--orange)', value: p.streak.best, goals: [3, 7, 30, 100], unit: 'days' },
    { id: 'xp', title: 'XP hunter', how: 'Puntos de experiencia ganados en total.', icon: Zap, color: 'var(--yellow)', value: p.xp, goals: [500, 2000, 10000, 50000], unit: 'XP' },
    { id: 'goal', title: 'Goal getter', how: 'Días en que cumpliste tu meta diaria de XP.', icon: Target, color: 'var(--red)', value: goalDays, goals: [1, 10, 50, 200], unit: 'days' },
    { id: 'units', title: 'Climber', how: 'Unidades completadas en cualquier nivel.', icon: Mountain, color: 'var(--blue)', value: Object.keys(p.units).length, goals: [1, 10, 30, 60], unit: 'units' },
    { id: 'levels', title: 'Summit', how: 'Niveles MCER terminados al 100 %.', icon: Crown, color: 'var(--purple)', value: levelsDone, goals: [1, 2, 4, 6], unit: 'levels' },
    { id: 'perfect', title: 'Perfectionist', how: 'Unidades, temas o lecturas con 100 %.', icon: Star, color: 'var(--pink)', value: perfect, goals: [1, 5, 20, 60] },
    { id: 'reader', title: 'Bookworm', how: 'Lecturas terminadas.', icon: Library, color: 'var(--green)', value: Object.keys(p.readings).length, goals: [3, 15, 40, 100], unit: 'readings' },
    { id: 'saver', title: 'Collector', how: 'Palabras guardadas en Mis palabras.', icon: Bookmark, color: 'var(--orange)', value: cards.length, goals: [10, 50, 200, 500], unit: 'words' },
    { id: 'reviews', title: 'Memory master', how: 'Repasos espaciados hechos.', icon: Brain, color: 'var(--indigo)', value: w.totalReviews, goals: [25, 200, 1000, 5000], unit: 'reviews' },
    { id: 'learned', title: 'Word wizard', how: 'Palabras aprendidas (3 repasos seguidos bien).', icon: BookOpenCheck, color: 'var(--teal)', value: cards.filter(isLearned).length, goals: [10, 50, 200, 500], unit: 'words' },
    { id: 'pron', title: 'Clear voice', how: 'Frases con 90 % o más en Pronunciación.', icon: Mic, color: 'var(--skill-speaking)', value: s.pron.excellent, goals: [1, 20, 100, 400] },
    { id: 'listen', title: 'Sharp ears', how: 'Rondas de Escucha rápida completadas.', icon: Headphones, color: 'var(--skill-listening)', value: s.listen.sprints, goals: [1, 10, 40, 150], unit: 'rounds' },
    { id: 'convo', title: 'Chatterbox', how: 'Turnos de conversación con la IA.', icon: MessagesSquare, color: 'var(--mint)', value: s.convo.turns, goals: [5, 50, 250, 1000], unit: 'turns' },
    { id: 'games', title: 'Player one', how: 'Partidas jugadas en los juegos.', icon: Gamepad2, color: 'var(--cyan)', value: gamePlays, goals: [5, 25, 100, 400], unit: 'games' },
    { id: 'placement', title: 'Explorer', how: 'Hiciste el test de ubicación.', icon: Compass, color: 'var(--brand-from)', value: s.placement ? 1 : 0, goals: [1] },
    { id: 'certificates', title: 'Certified', how: 'Certificados de nivel descargados.', icon: Award, color: 'var(--yellow)', value: Object.keys(s.certificates).length, goals: [1, 3, 6] },
  ];
}

export function badgeState(b: Badge): BadgeState {
  let reached = -1;
  b.goals.forEach((g, i) => {
    if (b.value >= g) reached = i;
  });
  const next = b.goals[reached + 1] ?? null;
  const prev = reached >= 0 ? b.goals[reached]! : 0;
  // Badges with fewer tiers jump to the top colours (a single-tier badge is gold).
  const tierIndex = reached < 0 ? -1 : Math.min(3, reached + (4 - b.goals.length));
  return {
    ...b,
    reached,
    tier: tierIndex >= 0 ? TIERS[tierIndex]! : null,
    next,
    ratio: next === null ? 1 : Math.max(0, Math.min(1, (b.value - prev) / (next - prev))),
  };
}

export const achievements = (input: AchievementInput) => badgeList(input).map(badgeState);

/** Rank names for the XP levels of `xpLevel()` (every 5 ranks a new league). */
const LEAGUES = ['Starter', 'Explorer', 'Climber', 'Trailblazer', 'Navigator', 'Pathfinder', 'Mountaineer', 'Summiteer', 'Legend'];
export const leagueFor = (rank: number) => LEAGUES[Math.min(LEAGUES.length - 1, Math.floor((rank - 1) / 5))]!;

/** Days with any study (XP or reviews) in the last `weeks` weeks, oldest first, aligned to Monday. */
export function studyCalendar(p: ProgressData, w: WordsData, weeks = 15): { day: string; xp: number; reviews: number; future: boolean }[] {
  const today = new Date();
  const start = new Date(today);
  const dow = (today.getDay() + 6) % 7; // Monday = 0
  start.setDate(today.getDate() - dow - (weeks - 1) * 7);
  const out: { day: string; xp: number; reviews: number; future: boolean }[] = [];
  const todayKey = dayKey(today);
  for (let i = 0; i < weeks * 7; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const k = dayKey(d);
    out.push({ day: k, xp: p.dailyXp[k] ?? 0, reviews: w.reviewsByDay[k] ?? 0, future: k > todayKey });
  }
  return out;
}

/** Whether the streak is still alive today (studied today or yesterday). */
export function streakAlive(p: ProgressData): { alive: boolean; studiedToday: boolean } {
  const today = dayKey();
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return { alive: p.streak.lastDay === today || p.streak.lastDay === dayKey(y), studiedToday: p.streak.lastDay === today };
}
