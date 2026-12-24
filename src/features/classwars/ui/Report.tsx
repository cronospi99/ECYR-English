/* Class Wars — the teacher's report after a match: what to review, who needs a hand, and the
   whole thing as a spreadsheet. */
import { useEffect, useState } from 'react';
import { BarChart3, Check, Copy, Download, Trash2, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { getLang, t } from '../i18n';
import { GAME_NAMES } from '../game/constants';
import { deleteReport, listReports, type SavedReport } from '../game/reports';
import { reportCsv, type Report, type ReportQ } from '../game/learn';
import { Btn, Loading } from './kit';

const tone = (pct: number) => (pct >= 80 ? '#30d158' : pct >= 50 ? '#ffd23f' : '#ff6b6b');

export function ReportButton({ report, source }: { report: Report; source: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn big tone="yellow" onClick={() => setOpen(true)}><BarChart3 size={20} /> {t('Class report', 'Reporte de la clase')}</Btn>
      {open && <ReportPanel report={report} source={source} onClose={() => setOpen(false)} />}
    </>
  );
}

function Bar({ pct }: { pct: number }) {
  return <span className="block h-2 w-full overflow-hidden rounded-full bg-white/12"><span className="block h-full rounded-full" style={{ width: `${Math.max(3, pct)}%`, background: tone(pct) }} /></span>;
}

function Question({ q, i }: { q: ReportQ; i: number }) {
  return (
    <li className="rounded-2xl bg-white/6 p-3">
      <div className="flex items-start gap-3">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/12 text-[13px] font-black">{i + 1}</span>
        <div className="min-w-0 flex-1">
          <div className="text-[15.5px] leading-snug font-extrabold">{q.q}</div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[13.5px] font-bold">
            <span className="flex items-center gap-1 text-[#8df0a8]"><Check size={14} /> {q.right}</span>
            {q.trap && <span className="flex items-center gap-1 text-[#ff9c9c]"><X size={14} /> {q.trap}</span>}
          </div>
          {q.names.length > 0 && <div className="mt-1 text-[12.5px] font-semibold text-white/60">{t('Missed by', 'La fallaron')}: {q.names.join(', ')}</div>}
        </div>
        <div className="w-[74px] shrink-0 text-right"><div className="text-[17px] font-black tabular-nums" style={{ color: tone(q.pct) }}>{q.pct} %</div><Bar pct={q.pct} /><div className="mt-0.5 text-[11.5px] font-bold text-white/55">{t(`${q.tries - q.wrong} of ${q.tries}`, `${q.tries - q.wrong} de ${q.tries}`)}</div></div>
      </div>
    </li>
  );
}

function ReportPanel({ report, source, onClose }: { report: Report; source: string; onClose: () => void }) {
  const [all, setAll] = useState(false);
  const [copied, setCopied] = useState(false);
  const missed = report.questions.filter((q) => q.wrong > 0);
  const help = report.players.filter((p) => p.help);
  const shown = all ? missed : missed.slice(0, 5);
  const copy = async () => {
    const lines = [
      t(`Class Wars · ${source} · ${report.pct}% right (${report.answers} answers)`, `Class Wars · ${source} · ${report.pct} % de acierto (${report.answers} respuestas)`),
      ...(missed.length ? ['', t('To review:', 'Para repasar:'), ...missed.slice(0, 10).map((q, i) => `${i + 1}. ${q.q} → ${q.right} (${q.pct} %)`)] : []),
      ...(help.length ? ['', t('Could use a hand:', 'Les vendría bien un apoyo:'), ...help.map((p) => `- ${p.name}: ${p.correct}/${p.correct + p.wrong}`)] : []),
    ];
    try { await navigator.clipboard.writeText(lines.join('\n')); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* the browser said no: the file is still there */ }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([reportCsv(report, getLang() === 'es')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `class-wars-${new Date().toLocaleDateString('sv')}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#10163a]" role="dialog" aria-modal="true" aria-label={t('Class report', 'Reporte de la clase')}>
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-white/10 px-4 pt-[max(14px,env(safe-area-inset-top))] pb-3 sm:px-6">
        <div className="min-w-0 flex-1"><h2 className="cw-title text-[24px] leading-tight sm:text-[30px]">{t('Class report', 'Reporte de la clase')}</h2><p className="truncate text-[13.5px] font-semibold text-white/60">{source}</p></div>
        <button type="button" onClick={copy} className="flex h-10 items-center gap-2 rounded-xl bg-white/10 px-3 text-[14px] font-extrabold hover:bg-white/18">{copied ? <Check size={16} /> : <Copy size={16} />} {copied ? t('Copied', 'Copiado') : t('Copy summary', 'Copiar resumen')}</button>
        <button type="button" onClick={download} className="flex h-10 items-center gap-2 rounded-xl bg-white/10 px-3 text-[14px] font-extrabold hover:bg-white/18"><Download size={16} /> Excel</button>
        <button type="button" onClick={onClose} aria-label={t('Close', 'Cerrar')} className="grid h-10 w-10 place-items-center rounded-full bg-white/10 hover:bg-white/20"><X size={18} /></button>
      </div>
      <div className="cw-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        {report.answers === 0 ? <p className="py-20 text-center text-[17px] font-bold text-white/65">{t('Nobody answered in this match.', 'Nadie respondió en esta partida.')}</p> : (
          <div className="mx-auto grid max-w-[1200px] gap-5 lg:grid-cols-[1.35fr_1fr]">
            <section>
              <div className="mb-4 flex items-center gap-4 rounded-2xl bg-white/6 p-4">
                <div className="text-[44px] leading-none font-black tabular-nums" style={{ color: tone(report.pct) }}>{report.pct} %</div>
                <div className="flex-1"><div className="text-[15px] font-extrabold">{t('right answers in the group', 'de acierto del grupo')}</div><div className="mb-1.5 text-[13px] font-semibold text-white/60">{t(`${report.answers} answers from ${report.players.length} student${report.players.length === 1 ? '' : 's'}`, `${report.answers} respuestas de ${report.players.length} estudiantes`)}</div><Bar pct={report.pct} /></div>
              </div>
              <h3 className="mb-2 text-[17px] font-black">{t('What to review', 'Para repasar')}</h3>
              {missed.length === 0 ? <p className="rounded-2xl bg-white/6 p-4 text-[15px] font-bold text-white/75">{t('No question was missed. The group is ready for something harder!', 'No fallaron ninguna pregunta. ¡El grupo ya puede con algo más difícil!')}</p> : <ol className="flex flex-col gap-2">{shown.map((q, i) => <Question key={q.q} q={q} i={i} />)}</ol>}
              {missed.length > 5 && <button type="button" onClick={() => setAll(!all)} className="mt-3 rounded-xl bg-white/10 px-4 py-2 text-[14px] font-extrabold hover:bg-white/18">{all ? t('Show less', 'Ver menos') : t(`See all ${missed.length}`, `Ver las ${missed.length}`)}</button>}
            </section>
            <section>
              <h3 className="mb-2 text-[17px] font-black">{t('Students', 'Estudiantes')}</h3>
              <ul className="flex flex-col gap-1.5">
                {report.players.map((p, i) => {
                  const n = p.correct + p.wrong, pct = n ? Math.round((p.correct / n) * 100) : 0;
                  return (
                    <li key={i} className="grid grid-cols-[1fr_96px] items-center gap-3 rounded-2xl bg-white/6 px-3 py-2">
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-extrabold">{p.name}{p.unit && <span className="ml-2 text-[12px] font-bold text-white/50">{p.unit}</span>}</span>
                        {p.help && <span className={cn('block text-[12px] font-bold', p.help === 'low' ? 'text-[#ff9c9c]' : 'text-[#ffd98a]')}>{p.help === 'low' ? t('Misses more than half: could use a hand', 'Falla más de la mitad: le vendría bien un apoyo') : t('Answered very little', 'Respondió muy poco')}</span>}
                      </span>
                      <span className="text-right"><span className="text-[14px] font-black tabular-nums">{n ? `${pct} %` : '—'} <span className="font-bold text-white/55">{p.correct}/{n}</span></span><Bar pct={pct} /></span>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}

function modeName(m: string) {
  if (m === 'classic') return t('Classic', 'Clásico');
  if (m === 'race') return t('Race', 'Carrera');
  const n = GAME_NAMES[(m in GAME_NAMES ? m : 'paint') as keyof typeof GAME_NAMES];
  return t(n[0], n[1]);
}

/** The reports of past matches, from the setup screen. */
export function ReportHistory({ owner, onClose }: { owner: string; onClose: () => void }) {
  const [list, setList] = useState<SavedReport[] | null>(null);
  const [open, setOpen] = useState<SavedReport | null>(null);
  useEffect(() => { let on = true; listReports(owner).then((l) => { if (on) setList(l); }).catch(() => { if (on) setList([]); }); return () => { on = false; }; }, [owner]);
  if (open) return <ReportPanel report={open.report} source={`${modeName(open.mode)} · ${open.source} · ${new Date(open.at).toLocaleDateString(getLang() === 'es' ? 'es-CO' : 'en-US', { day: 'numeric', month: 'short' })}`} onClose={() => setOpen(null)} />;
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#10163a]" role="dialog" aria-modal="true" aria-label={t('Past reports', 'Reportes anteriores')}>
      <div className="flex shrink-0 items-center gap-3 border-b border-white/10 px-4 pt-[max(14px,env(safe-area-inset-top))] pb-3 sm:px-6">
        <h2 className="cw-title flex-1 text-[24px] sm:text-[30px]">{t('Past reports', 'Reportes anteriores')}</h2>
        <button type="button" onClick={onClose} aria-label={t('Close', 'Cerrar')} className="grid h-10 w-10 place-items-center rounded-full bg-white/10 hover:bg-white/20"><X size={18} /></button>
      </div>
      <div className="cw-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
        {list === null ? <Loading text={t('Loading your reports…', 'Cargando tus reportes…')} /> : list.length === 0 ? <p className="py-20 text-center text-[16px] font-bold text-white/65">{t('Here you will find the report of every match you play with your class.', 'Aquí verás el reporte de cada partida que juegues con tu clase.')}</p> : (
          <ul className="mx-auto flex max-w-[760px] flex-col gap-2">
            {list.map((r) => (
              <li key={r.id} className="flex items-center gap-2 rounded-2xl bg-white/6 pr-2">
                <button type="button" onClick={() => setOpen(r)} className="flex min-w-0 flex-1 items-center gap-4 rounded-2xl p-3 text-left hover:bg-white/8">
                  <span className="w-[58px] shrink-0 text-[21px] font-black tabular-nums" style={{ color: tone(r.pct) }}>{r.pct} %</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-[15.5px] font-extrabold">{modeName(r.mode)} · {r.source}</span><span className="block truncate text-[12.5px] font-semibold text-white/60">{new Date(r.at).toLocaleString(getLang() === 'es' ? 'es-CO' : 'en-US', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} · {t(`${r.players} students`, `${r.players} estudiantes`)}{r.local ? ` · ${t('only in this browser', 'solo en este navegador')}` : ''}</span></span>
                </button>
                <button type="button" aria-label={t('Delete report', 'Borrar reporte')} onClick={() => { if (confirm(t('Delete this report?', '¿Borrar este reporte?'))) { void deleteReport(owner, r.id); setList(list.filter((x) => x.id !== r.id)); } }} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white/60 hover:bg-[#ff4d5e] hover:text-white"><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
