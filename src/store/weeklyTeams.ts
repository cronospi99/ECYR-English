import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { MAX_TEAMS, prune, type WeeklyBoard, type WeeklyTeam } from '@/lib/weeklyTeams';

/**
 * Weekly team points for the class screen. Local to this browser (like the rest of the class screen):
 * one board per class group, each with its teams and a log of points. Helpers in src/lib/weeklyTeams.ts.
 */
const COLORS = ['#3b82f6', '#f97316', '#22c55e', '#ec4899', '#a855f7', '#14b8a6', '#eab308', '#ef4444'];
const uid = () => Math.random().toString(36).slice(2, 10);
const newTeam = (i: number): WeeklyTeam => ({ id: uid(), name: `Team ${i + 1}`, color: COLORS[i % COLORS.length]! });
const newBoard = (name: string): WeeklyBoard => ({ id: uid(), name, teams: [0, 1, 2, 3].map(newTeam), log: [] });

interface S {
  boards: WeeklyBoard[];
  addBoard: (name: string) => string;
  renameBoard: (id: string, name: string) => void;
  removeBoard: (id: string) => void;
  addTeam: (board: string) => void;
  renameTeam: (board: string, team: string, name: string) => void;
  removeTeam: (board: string, team: string) => void;
  award: (board: string, team: string, pts: number) => void;
  undo: (board: string) => void;
}

const edit = (boards: WeeklyBoard[], id: string, f: (b: WeeklyBoard) => WeeklyBoard) => boards.map((b) => (b.id === id ? f(b) : b));

export const useWeeklyTeams = create<S>()(
  persist(
    (set) => ({
      boards: [],
      addBoard: (name) => { const b = newBoard(name.trim() || 'My class'); set((s) => ({ boards: [...s.boards, b] })); return b.id; },
      renameBoard: (id, name) => set((s) => ({ boards: edit(s.boards, id, (b) => ({ ...b, name: name.slice(0, 40) })) })),
      removeBoard: (id) => set((s) => ({ boards: s.boards.filter((b) => b.id !== id) })),
      addTeam: (id) => set((s) => ({ boards: edit(s.boards, id, (b) => (b.teams.length >= MAX_TEAMS ? b : { ...b, teams: [...b.teams, newTeam(b.teams.length)] })) })),
      renameTeam: (id, team, name) => set((s) => ({ boards: edit(s.boards, id, (b) => ({ ...b, teams: b.teams.map((t) => (t.id === team ? { ...t, name: name.slice(0, 30) } : t)) })) })),
      removeTeam: (id, team) => set((s) => ({ boards: edit(s.boards, id, (b) => (b.teams.length <= 2 ? b : prune({ ...b, teams: b.teams.filter((t) => t.id !== team) }))) })),
      award: (id, team, pts) => set((s) => ({ boards: edit(s.boards, id, (b) => prune({ ...b, log: [...b.log, { team, pts, at: new Date().toISOString() }] })) })),
      undo: (id) => set((s) => ({ boards: edit(s.boards, id, (b) => ({ ...b, log: b.log.slice(0, -1) })) })),
    }),
    {
      name: 'ecyr-weekly-teams',
      version: 1,
      merge: (persisted, current) => {
        const p = persisted as Partial<S> | undefined;
        const boards = Array.isArray(p?.boards) ? p.boards.filter((b) => b && typeof b.id === 'string' && Array.isArray(b.teams) && Array.isArray(b.log)) : [];
        return { ...current, boards };
      },
    },
  ),
);
