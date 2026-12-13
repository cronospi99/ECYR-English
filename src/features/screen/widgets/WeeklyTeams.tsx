import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, History, Minus, Plus, Trash2, Trophy, Undo2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { MAX_TEAMS, history, leaders, shiftWeek, weekKey, weekLabel, weekTotals } from '@/lib/weeklyTeams';
import { useWeeklyTeams } from '@/store/weeklyTeams';
import type { WidgetProps } from '../util';
import { Act } from './ui';

interface D { board: string }

/** Weekly team points: a board per class group; points add up all week and a new week starts every Monday. */
export default function WeeklyTeams({ data, set, editing }: WidgetProps<D>) {
  const s = useWeeklyTeams();
  const board = s.boards.find((b) => b.id === data.board) ?? s.boards[0];
  const thisWeek = weekKey(new Date());
  const [week, setWeek] = useState(thisWeek);
  const [showHist, setShowHist] = useState(false);
  const totals = useMemo(() => (board ? weekTotals(board, week) : {}), [board, week]);
  const past = useMemo(() => (board ? history(board, thisWeek) : []), [board, thisWeek]);

  if (!board) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center">
        <Trophy size={40} className="text-[#eab308]" />
        <p className="text-[16px] font-semibold">Points that add up all week, team by team.</p>
        <Act solid color="var(--blue)" onClick={() => set({ board: s.addBoard('My class') })}><Plus size={18} /> Create board</Act>
      </div>
    );
  }

  const live = week === thisWeek;
  const lead = new Set(leaders(totals));
  const max = Math.max(1, ...Object.values(totals));
  const name = (id: string) => board.teams.find((t) => t.id === id)?.name ?? '—';
  const lastMine = board.log.length > 0 && weekKey(board.log[board.log.length - 1]!.at) === thisWeek;

  return (
    <div className="flex h-full flex-col [container-type:inline-size]">
      <div className="flex items-center gap-2 px-3 pt-2">
        {editing ? (
          <input value={board.name} onChange={(e) => s.renameBoard(board.id, e.target.value)} aria-label="Class name" className="bg-fill-2 h-9 min-w-0 flex-1 rounded-full px-3 text-[15px] font-semibold outline-none" />
        ) : s.boards.length > 1 ? (
          <select value={board.id} onChange={(e) => set({ board: e.target.value })} aria-label="Class" className="bg-fill-2 h-9 min-w-0 flex-1 rounded-full px-3 text-[15px] font-semibold">
            {s.boards.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        ) : (
          <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{board.name}</span>
        )}
        <div className="bg-fill-2 flex h-9 items-center rounded-full">
          <button type="button" aria-label="Previous week" onClick={() => setWeek(shiftWeek(week, -1))} className="grid h-9 w-9 place-items-center"><ChevronLeft size={18} /></button>
          <span className="min-w-[7.5rem] text-center text-[13px] font-semibold tabular-nums" aria-live="polite">{live ? 'This week' : weekLabel(week)}</span>
          <button type="button" aria-label="Next week" disabled={live} onClick={() => setWeek(shiftWeek(week, 1))} className="grid h-9 w-9 place-items-center disabled:opacity-30"><ChevronRight size={18} /></button>
        </div>
      </div>

      {showHist ? (
        <ol className="min-h-0 flex-1 space-y-1.5 overflow-auto p-3" aria-label="Past weeks">
          {past.length === 0 && <li className="text-label-2 p-4 text-center text-[15px]">No past weeks yet. Each Monday the scores start again and last week moves here.</li>}
          {past.map((h) => (
            <li key={h.key} className="bg-fill-2 flex items-center gap-3 rounded-[14px] px-3 py-2">
              <span className="w-28 shrink-0 text-[13px] font-semibold tabular-nums">{weekLabel(h.key)}</span>
              <Trophy size={16} className="shrink-0 text-[#eab308]" fill="currentColor" aria-hidden />
              <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{h.winners.length ? h.winners.map(name).join(' & ') : 'No points'}</span>
              <span className="text-label-2 text-[13px] tabular-nums">{h.winners.length ? `${h.totals[h.winners[0]!]} pts` : ''}</span>
            </li>
          ))}
        </ol>
      ) : (
        <ul className="grid min-h-0 flex-1 gap-2 overflow-auto p-3" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 170px), 1fr))', gridAutoRows: 'minmax(132px, 1fr)' }}>
          {board.teams.map((t) => {
            const pts = totals[t.id] ?? 0;
            return (
              <li key={t.id} className="relative flex min-h-0 flex-col justify-between overflow-hidden rounded-[18px] p-2.5 [container-type:size]" style={{ background: `color-mix(in srgb, ${t.color} 14%, var(--card))`, boxShadow: `inset 0 0 0 2px color-mix(in srgb, ${t.color} 40%, transparent)` }}>
                <div className="flex items-center gap-1.5">
                  {editing
                    ? <input value={t.name} onChange={(e) => s.renameTeam(board.id, t.id, e.target.value)} aria-label="Team name" className="min-w-0 flex-1 bg-transparent text-[16px] font-bold outline-none" style={{ color: `color-mix(in srgb, ${t.color} 70%, var(--label))` }} />
                    : <span className="min-w-0 flex-1 truncate text-[16px] font-bold" style={{ color: `color-mix(in srgb, ${t.color} 70%, var(--label))` }}>{t.name}</span>}
                  {lead.has(t.id) && <span className="inline-flex items-center gap-1 rounded-full bg-[#eab308] px-2 py-0.5 text-[11px] font-black text-[#3a2a00]"><Trophy size={12} fill="currentColor" aria-hidden />1st</span>}
                  {editing && board.teams.length > 2 && (
                    <button type="button" aria-label={`Remove ${t.name}`} onClick={() => s.removeTeam(board.id, t.id)} className="text-ink-red"><Trash2 size={17} /></button>
                  )}
                </div>
                <div className="flex items-end gap-2">
                  <span className="font-rounded leading-none font-black tabular-nums" style={{ fontSize: 'min(38cqh, 30cqw)' }}>{pts}</span>
                  <span className="text-label-2 mb-1 text-[12px] font-semibold">pts</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-black/10" aria-hidden>
                  <div className="h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${Math.max(0, (pts / max) * 100)}%`, background: t.color }} />
                </div>
                {live && (
                  <div className="flex gap-1.5">
                    <button type="button" aria-label={`Take 1 point from ${t.name}`} onClick={() => s.award(board.id, t.id, -1)} className="bg-card grid h-10 w-10 shrink-0 place-items-center rounded-full shadow-card active:scale-95"><Minus size={18} /></button>
                    {[1, 3, 5].map((n) => (
                      <button key={n} type="button" aria-label={`Give ${n} points to ${t.name}`} onClick={() => s.award(board.id, t.id, n)} className="h-10 flex-1 rounded-full text-[15px] font-black text-white active:scale-95" style={{ background: t.color }}>+{n}</button>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap justify-center gap-2 px-3 pb-3">
        {editing && board.teams.length < MAX_TEAMS && <Act color="var(--blue)" onClick={() => s.addTeam(board.id)}><Plus size={18} /> Team</Act>}
        {editing && <Act color="var(--blue)" onClick={() => set({ board: s.addBoard(`Class ${s.boards.length + 1}`) })}><Plus size={18} /> Class</Act>}
        {!editing && <Act color="var(--label)" disabled={!lastMine} onClick={() => s.undo(board.id)}><Undo2 size={18} /> Undo</Act>}
        <Act color="var(--purple)" className={cn(showHist && 'ring-2 ring-[var(--purple)]')} onClick={() => setShowHist((v) => !v)}><History size={18} /> {showHist ? 'Scores' : 'Past weeks'}</Act>
      </div>
    </div>
  );
}
