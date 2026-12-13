import { useState } from 'react';
import { Award, Download, Lock } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/Progress';
import { Spinner } from '@/components/ui/Misc';
import { CEFR_LEVELS, type CefrLevel } from '@/content/types';
import { useProgress, levelCompletion } from '@/store/progress';
import { useStudy } from '@/store/study';
import { useAuth } from '@/store/auth';
import { certificateCode, downloadCertificate, LEVEL_NAME } from '@/lib/certificate';
import { dayKey } from '@/lib/date';

const COLORS: Record<CefrLevel, string> = { A1: 'var(--green)', A2: 'var(--teal)', B1: 'var(--blue)', B2: 'var(--indigo)', C1: 'var(--purple)', C2: 'var(--pink)' };

/** One card per CEFR level: locked with progress, or ready to download as a PDF certificate. */
export function Certificates() {
  const units = useProgress((s) => s.units);
  const issued = useStudy((s) => s.certificates);
  const mark = useStudy((s) => s.markCertificate);
  const profile = useAuth((s) => s.profile);
  const uid = useAuth((s) => s.session?.user.id);
  const [name, setName] = useState(() => profile?.full_name?.trim() || localStorage.getItem('ecyr:cert-name') || '');
  const [busy, setBusy] = useState<CefrLevel | null>(null);
  const [error, setError] = useState<string | null>(null);

  const get = async (level: CefrLevel) => {
    const who = name.trim();
    if (!who) {
      setError('Escribe tu nombre como quieres que aparezca en el certificado.');
      return;
    }
    setError(null);
    setBusy(level);
    try {
      localStorage.setItem('ecyr:cert-name', who);
      const done = Object.entries(units).filter(([k]) => k.startsWith(level + '-'));
      const avg = done.length ? Math.round(done.reduce((n, [, c]) => n + c.score, 0) / done.length) : 0;
      const first = issued[level] ? new Date(issued[level]!) : new Date();
      await downloadCertificate({
        name: who,
        level,
        units: levelCompletion(units, level).total,
        avgScore: avg,
        issued: first,
        code: certificateCode(uid ?? who, level, dayKey(first)),
      });
      mark(level);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear el PDF.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <section>
      <div className="mb-3">
        <h2 className="text-title-3">Level certificates</h2>
        <p className="text-subhead text-label-2">Termina todas las unidades de un nivel para descargar tu certificado en PDF.</p>
      </div>
      <Card className="mb-3 flex flex-wrap items-center gap-3 p-4">
        <label htmlFor="cert-name" className="text-[15px] font-semibold">
          Name on the certificate
        </label>
        <input
          id="cert-name"
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your full name"
          className="bg-fill min-w-[220px] flex-1 rounded-[10px] px-3 py-2 text-[16px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--blue)]"
        />
      </Card>
      {error && (
        <p role="alert" className="text-ink-red mb-3 text-[14px]">
          {error}
        </p>
      )}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CEFR_LEVELS.map((level) => {
          const c = levelCompletion(units, level);
          const ready = c.total > 0 && c.ratio >= 1;
          const color = COLORS[level];
          return (
            <li key={level} className="bg-card shadow-card relative overflow-hidden rounded-[22px] p-4">
              <div className="absolute -top-10 -right-10 h-28 w-28 rounded-full opacity-15" style={{ background: color }} aria-hidden />
              <div className="flex items-center gap-3">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] text-[17px] font-extrabold text-white"
                  style={{ background: ready ? color : 'var(--fill)', color: ready ? '#fff' : 'var(--label-3)' }}
                >
                  {ready ? <Award size={24} aria-hidden /> : level}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[16px] font-bold">
                    {level} · {LEVEL_NAME[level]}
                  </div>
                  <div className="text-label-2 text-[13px] tabular-nums">
                    {c.done} / {c.total} units{issued[level] ? ' · downloaded' : ''}
                  </div>
                </div>
              </div>
              <div className="mt-3">
                {ready ? (
                  <Button size="sm" variant="tinted" onClick={() => void get(level)} disabled={busy !== null} className="w-full">
                    {busy === level ? <Spinner className="h-4 w-4" /> : <Download size={15} aria-hidden />}
                    Download PDF
                  </Button>
                ) : (
                  <>
                    <ProgressBar value={c.ratio} color={color} height={6} />
                    <div className="text-label-2 mt-1.5 flex items-center gap-1 text-[12px]">
                      <Lock size={11} aria-hidden /> {c.total - c.done} units to go
                    </div>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
