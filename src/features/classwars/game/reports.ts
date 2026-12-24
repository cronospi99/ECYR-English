/* Class Wars — the teacher's past reports: in their account (table class_wars_reports, migration
   30) and, while that table is not there or there is no connection, the last ones in this browser. */
import { supabase } from '@/lib/supabase';
import type { Report } from './learn';

export interface SavedReport { id: string; at: string; mode: string; source: string; players: number; answers: number; pct: number; report: Report; local?: boolean }

const KEY = 'cw:reports', KEEP = 12;
const mine = (owner: string): SavedReport[] => {
  try {
    const v = JSON.parse(localStorage.getItem(`${KEY}:${owner}`) || '[]') as SavedReport[];
    return Array.isArray(v) ? v.filter((r) => r?.id && Array.isArray(r.report?.questions) && Array.isArray(r.report?.players)) : [];
  } catch { return []; }
};
const keep = (owner: string, list: SavedReport[]) => { try { localStorage.setItem(`${KEY}:${owner}`, JSON.stringify(list.slice(0, KEEP))); } catch { /* storage full */ } };

/** The account copy keeps what fits: the questions nobody missed go first when it is too long. */
function fit(r: Report): Report {
  const out = { ...r, questions: [...r.questions] };
  while (out.questions.length > 20 && new Blob([JSON.stringify(out)]).size > 180000) out.questions.splice(-20);
  return out;
}

async function send(r: SavedReport): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.rpc('save_class_wars_report', { p_id: r.id, p_mode: r.mode, p_source: r.source, p_players: r.players, p_answers: r.answers, p_pct: r.pct, p_report: fit(r.report) });
  return !error;
}

export async function saveReport(owner: string, r: Omit<SavedReport, 'local'>): Promise<void> {
  // first here, then in the account; what the account took leaves this browser
  keep(owner, [r, ...mine(owner).filter((x) => x.id !== r.id)]);
  if (await send(r).catch(() => false)) keep(owner, mine(owner).filter((x) => x.id !== r.id));
}

export async function listReports(owner: string): Promise<SavedReport[]> {
  // reports kept here from before go up as soon as the account can take them
  for (const r of mine(owner)) {
    if (!(await send(r).catch(() => false))) break;
    keep(owner, mine(owner).filter((x) => x.id !== r.id));
  }
  const here = mine(owner).map((r) => ({ ...r, local: true }));
  let there: SavedReport[] = [];
  if (supabase) {
    const { data, error } = await supabase.from('class_wars_reports').select('id,created_at,mode,source,players,answers,pct,report').order('created_at', { ascending: false }).limit(60);
    if (!error) there = (data ?? []).map((d) => ({ id: d.id as string, at: d.created_at as string, mode: d.mode as string, source: d.source as string, players: d.players as number, answers: d.answers as number, pct: d.pct as number, report: d.report as Report }));
  }
  return [...here.filter((h) => !there.some((x) => x.id === h.id)), ...there].sort((a, b) => b.at.localeCompare(a.at));
}

export async function deleteReport(owner: string, id: string): Promise<void> {
  keep(owner, mine(owner).filter((x) => x.id !== id));
  if (supabase) await supabase.rpc('delete_class_wars_report', { p_id: id });
}
