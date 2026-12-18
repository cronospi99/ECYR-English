import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, MonitorPlay, Plus, Printer, RefreshCw, Save, Sparkles, Trash2, Wand2, X } from 'lucide-react';
import { Page } from '@/components/ui/Page';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAsync } from '@/hooks/useAsync';
import { loadLevel } from '@/content/levels';
import type { CefrLevel } from '@/content/types';
import { ink } from '@/lib/color';
import { buildCentral, familyOf, lessonToText, seatText } from '@/lib/thread/central/engine';
import { improveSeat } from '@/lib/thread/central/ai';
import { THEMES } from '@/lib/thread/central/themes';
import { clearDraft, deleteSaved, listSaved, loadDraft, loadPrefs, saveDraft, saveLesson, savePrefs } from '@/lib/thread/central/storage';
import type { CentralLesson, Seat } from '@/lib/thread/central/types';
import { aiAvailable, gen } from '../aiClient';
import { anchorColor } from '../ui';
import { CentralView } from './CentralView';
import { CentralPresent } from './CentralPresent';

const LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const DURATIONS = [30, 45, 60, 75, 90, 120];
const MAX_SEATS = 8;
const uid = () => `s${Math.random().toString(36).slice(2, 9)}`;
const free = (who: string, level: CefrLevel, text: string): Seat => ({ id: uid(), who, level, topic: { kind: 'free', text } });

const EXAMPLES: { label: string; seats: () => Seat[] }[] = [
  {
    label: 'Ejemplo: 4 temas distintos',
    seats: () => [free('Laura', 'A1', 'Verbo to be'), free('Andrés', 'A1', 'Preposiciones in / on'), free('Camilo', 'A2', 'Invitaciones con would you like'), free('Sara', 'A1', 'WH questions')],
  },
  {
    label: 'Ejemplo: niveles mezclados',
    seats: () => [free('Valeria', 'A1', "Can and can't for ability"), free('Juan', 'A2', 'Past continuous vs simple past'), free('Daniela', 'B1', 'The passive to describe a process'), free('Felipe', 'B2', 'Wishes and regrets'), free('Mariana', 'C1', 'Phrasal verbs')],
  },
];

const fieldCls = 'bg-fill-2 h-10 rounded-[10px] px-3 text-[15px] outline-none focus:ring-2 focus:ring-[color-mix(in_srgb,var(--blue)_45%,transparent)]';

/** Un estudiante: nombre, nivel y su tema (del libro de ese nivel o escrito a mano). */
function SeatRow({ seat, index, onChange, onRemove }: { seat: Seat; index: number; onChange: (s: Seat) => void; onRemove?: () => void }) {
  const { data: book } = useAsync(() => loadLevel(seat.level), [seat.level]);
  const points = useMemo(() => (book && book.level === seat.level ? book.units.flatMap((u) => (u.grammar ?? []).map((g, i) => ({ key: `${u.n}:${i}`, unit: u.n, point: i, g }))) : []), [book, seat.level]);
  const fam = seatText(seat).trim() ? familyOf(seat) : null;
  const color = anchorColor(index);
  const selected = seat.topic.kind === 'grammar' ? `${seat.topic.unit}:${seat.topic.point}` : '';
  const pick = (key: string) => {
    if (!key) {
      onChange({ ...seat, topic: { kind: 'free', text: seat.topic.kind === 'free' ? seat.topic.text : '' } });
      return;
    }
    const p = points.find((x) => x.key === key);
    if (!p) return;
    onChange({ ...seat, topic: { kind: 'grammar', level: seat.level, unit: p.unit, point: p.point, name: p.g.name, examples: [...(p.g.examples ?? []), ...(p.g.more ?? [])].slice(0, 4) } });
  };
  return (
    <li className="bg-card rounded-[14px] p-3 shadow-[inset_0_0_0_0.5px_var(--separator)]" style={{ boxShadow: `inset 3px 0 0 ${color}, inset 0 0 0 0.5px var(--separator)` }}>
      <div className="flex flex-wrap items-center gap-2">
        <input aria-label={`Nombre del estudiante ${index + 1}`} placeholder={`Estudiante ${index + 1}`} value={seat.who} onChange={(e) => onChange({ ...seat, who: e.target.value })} className={`${fieldCls} w-36 font-semibold`} />
        <div role="radiogroup" aria-label="Nivel" className="bg-fill-2 inline-flex rounded-[10px] p-[2px]">
          {LEVELS.map((L) => (
            <button
              key={L}
              type="button"
              role="radio"
              aria-checked={seat.level === L}
              onClick={() => onChange({ ...seat, level: L, topic: seat.topic.kind === 'grammar' ? { kind: 'free', text: '' } : seat.topic })}
              className={`h-9 rounded-[8px] px-2.5 text-[13px] font-bold transition-colors ${seat.level === L ? 'bg-card shadow-[0_2px_6px_rgb(0_0_0/0.12)]' : 'text-label-2'}`}
            >
              {L}
            </button>
          ))}
        </div>
        {onRemove && (
          <button type="button" onClick={onRemove} aria-label={`Quitar a ${seat.who || `estudiante ${index + 1}`}`} className="text-label-2 hover:bg-fill-2 ml-auto inline-flex h-9 w-9 items-center justify-center rounded-full">
            <X size={16} />
          </button>
        )}
      </div>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <select aria-label="Tema del libro" value={selected} onChange={(e) => pick(e.target.value)} className={`${fieldCls} min-w-0`}>
          <option value="">Escribir el tema a mano…</option>
          {book?.units.map((u) => (
            <optgroup key={u.n} label={`Unidad ${u.n} · ${u.title}`}>
              {(u.grammar ?? []).map((g, i) => (
                <option key={i} value={`${u.n}:${i}`}>{g.name}</option>
              ))}
            </optgroup>
          ))}
        </select>
        {seat.topic.kind === 'free' ? (
          <input aria-label="Tema escrito a mano" placeholder="p. ej. verbo to be, would you like, WH questions" value={seat.topic.text} onChange={(e) => onChange({ ...seat, topic: { kind: 'free', text: e.target.value } })} className={`${fieldCls} min-w-0`} />
        ) : (
          <div className="text-label-2 flex min-h-10 items-center px-1 text-[13px]">Del libro {seat.level}, unidad {seat.topic.unit}</div>
        )}
      </div>
      {fam && (
        <p className="mt-1.5 px-1 text-[12.5px]">
          <span className="text-label-2">Se conecta como: </span>
          <b style={{ color: fam.generic ? ink('var(--orange)') : ink(color) }}>{fam.generic ? 'tema propio (con ejemplos; la IA puede afinarlo)' : fam.name_es}</b>
        </p>
      )}
    </li>
  );
}

/** Clase mezclada: un tema central (historia + pregunta) que conecta el tema de cada estudiante. */
export default function CentralApp() {
  const prefs = useMemo(loadPrefs, []);
  const [seats, setSeats] = useState<Seat[]>(() => (prefs?.seats.length ? prefs.seats : [free('', 'A1', ''), free('', 'A1', '')]));
  const [duration, setDuration] = useState(prefs?.duration ?? 60);
  const [userContext, setUserContext] = useState(prefs?.userContext ?? '');
  const [lesson, setLesson] = useState<CentralLesson | null>(null);
  const [draft, setDraft] = useState<CentralLesson | null>(() => loadDraft());
  const [saved, setSaved] = useState<CentralLesson[]>(() => listSaved());
  const [busy, setBusy] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState('');
  const [present, setPresent] = useState(false);

  useEffect(() => savePrefs({ duration, seats, userContext }), [duration, seats, userContext]);
  useEffect(() => {
    if (!lesson) return;
    const h = setTimeout(() => saveDraft(lesson), 500);
    return () => clearTimeout(h);
  }, [lesson]);

  const ready = seats.filter((s) => seatText(s).trim()).length;
  const generic = lesson?.routes.filter((r) => r.generic) ?? [];

  const create = (opts: { variant?: number; themeId?: string } = {}) => {
    if (!ready) {
      setNotice('Escribe o elige el tema de al menos un estudiante.');
      return;
    }
    const l = buildCentral({ seats, duration, userContext: userContext.trim() || undefined, variant: opts.variant ?? 0, themeId: opts.themeId, id: lesson?.id, createdAt: lesson?.createdAt });
    setLesson(l);
    setDraft(null);
    const g = l.routes.filter((r) => r.generic).length;
    setNotice(g ? `Clase lista. ${g === 1 ? 'Un tema entra' : `${g} temas entran`} con los ejemplos del libro: puedes afinar${g === 1 ? 'lo' : 'los'} con «Mejorar con IA».` : 'Clase lista: todos los temas quedaron tejidos en la misma historia.');
    requestAnimationFrame(() => document.getElementById('central-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const improve = useCallback(
    async (ids: string[]) => {
      let cur = lesson;
      if (!cur) return;
      let ok = 0;
      for (const id of ids) {
        setBusy((b) => new Set(b).add(id));
        const next = await improveSeat(gen, cur, id);
        setBusy((b) => {
          const n = new Set(b);
          n.delete(id);
          return n;
        });
        if (next) {
          cur = next;
          ok++;
          setLesson(next);
        }
      }
      setNotice(ok === ids.length ? `La IA tejió ${ok === 1 ? 'el tema' : `los ${ok} temas`} en la historia.` : `La IA respondió bien en ${ok} de ${ids.length}. Lo demás queda con el borrador local; puedes intentarlo otra vez.`);
    },
    [lesson],
  );

  const copy = async () => {
    if (!lesson) return;
    try {
      await navigator.clipboard.writeText(lessonToText(lesson));
      setNotice('Copié la clase completa como texto.');
    } catch {
      setNotice('No pude copiar: tu navegador no dio permiso.');
    }
  };

  const open = (l: CentralLesson) => {
    setLesson(l);
    setSeats(l.seats);
    setDuration(l.duration);
    setUserContext(l.userContext ?? '');
    setDraft(null);
  };

  return (
    <Page
      back={{ to: '/teacher?tab=material', label: 'Sala de profesores' }}
      eyebrow="Solo docentes"
      title="Hilo de la clase"
      subtitle="Clase mezclada: cada estudiante trae su tema y su nivel; el hilo crea un tema central (una historia, una frase y una pregunta) que conecta todos los temas, con escenas, preguntas por estudiante y una cadena que los une."
      wide
      actions={
        <span className="flex flex-wrap gap-x-4 gap-y-1 text-[14px] font-semibold">
          <Link to="?modo=ppp" className="text-ink-blue underline">Plan por etapas (un nivel)</Link>
          <Link to="?v=1" className="text-ink-blue underline">Modo clásico</Link>
        </span>
      }
    >
      <div role="status" aria-live="polite" className="no-print">
        {notice && (
          <p className="bg-fill-2 mb-3 flex items-start justify-between gap-3 rounded-[12px] px-3.5 py-2 text-[14px]">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice('')} className="text-label-2 shrink-0 text-[12.5px] font-semibold">Cerrar</button>
          </p>
        )}
      </div>

      {draft && !lesson && (
        <div className="bg-fill-2 no-print mb-4 flex flex-wrap items-center gap-3 rounded-[14px] px-4 py-3 text-[14.5px]">
          <span className="min-w-0 flex-1">Tienes una clase sin guardar: <b>{draft.name}</b> · {new Date(draft.updatedAt).toLocaleString()}</span>
          <Button size="sm" onClick={() => open(draft)}>Recuperar</Button>
          <Button size="sm" variant="gray" onClick={() => { clearDraft(); setDraft(null); }}>Descartar</Button>
        </div>
      )}

      <Card className="no-print p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[18px] font-bold">Estudiantes y sus temas</h2>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((e) => (
              <button key={e.label} type="button" onClick={() => setSeats(e.seats())} className="bg-fill-2 h-8 rounded-full px-3 text-[13px] font-semibold">{e.label}</button>
            ))}
          </div>
        </div>
        <ol className="mt-3 space-y-2">
          {seats.map((s, i) => (
            <SeatRow key={s.id} seat={s} index={i} onChange={(n) => setSeats((x) => x.map((y) => (y.id === s.id ? n : y)))} onRemove={seats.length > 1 ? () => setSeats((x) => x.filter((y) => y.id !== s.id)) : undefined} />
          ))}
        </ol>
        {seats.length < MAX_SEATS && (
          <button type="button" onClick={() => setSeats((x) => [...x, free('', x[x.length - 1]?.level ?? 'A1', '')])} className="text-ink-blue mt-2 inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-[14px] font-semibold">
            <Plus size={16} aria-hidden /> Añadir estudiante
          </button>
        )}
        <div className="mt-4 grid gap-3 sm:grid-cols-[auto_1fr]">
          <label className="flex flex-col gap-1 text-[13px] font-semibold">
            Duración
            <select value={duration} onChange={(e) => setDuration(Number(e.target.value))} className={fieldCls}>
              {DURATIONS.map((d) => <option key={d} value={d}>{d} min</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-[13px] font-semibold">
            Gustos del grupo (opcional)
            <input value={userContext} onChange={(e) => setUserContext(e.target.value)} placeholder="p. ej. fútbol, cocina, mascotas, música, museos…" className={fieldCls} />
          </label>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button onClick={() => create(lesson ? { themeId: lesson.themeId } : {})} disabled={!ready}>
            <Wand2 size={18} aria-hidden /> {lesson ? 'Rehacer con estos estudiantes' : 'Crear la clase con un tema central'}
          </Button>
          {lesson && <span className="text-label-2 text-[13px]">Conserva la historia actual; para otra historia usa «Otro tema central».</span>}
        </div>
      </Card>

      {lesson && (
        <div id="central-result" className="mt-6 scroll-mt-20">
          <div className="no-print mb-3 flex flex-wrap items-center gap-2">
            <Button size="sm" variant="tinted" onClick={() => create({ variant: lesson.variant + 1 })}><RefreshCw size={15} aria-hidden /> Otro tema central</Button>
            <select aria-label="Elegir la historia" value={lesson.themeId} onChange={(e) => create({ themeId: e.target.value, variant: lesson.variant })} className="bg-fill-2 h-8 rounded-full px-3 text-[14px] font-semibold outline-none">
              {THEMES.map((t) => <option key={t.id} value={t.id}>{t.emoji} {t.title_es}</option>)}
            </select>
            {aiAvailable && generic.length > 0 && (
              <Button size="sm" variant="tinted" disabled={busy.size > 0} onClick={() => void improve(generic.map((r) => r.seatId))}>
                <Sparkles size={15} aria-hidden /> {busy.size ? 'La IA está escribiendo…' : `Mejorar con IA (${generic.length})`}
              </Button>
            )}
            <span className="flex-1" />
            <Button size="sm" variant="gray" onClick={() => void copy()}><Copy size={15} aria-hidden /> Copiar</Button>
            <Button size="sm" variant="gray" onClick={() => window.print()}><Printer size={15} aria-hidden /> Imprimir</Button>
            <Button size="sm" variant="gray" onClick={() => { setSaved(saveLesson(lesson)); setNotice('Clase guardada en este dispositivo.'); }}><Save size={15} aria-hidden /> Guardar</Button>
            <Button size="sm" onClick={() => setPresent(true)}><MonitorPlay size={15} aria-hidden /> Proyectar</Button>
          </div>
          <CentralView lesson={lesson} aiOk={aiAvailable} busy={busy} onImprove={(id) => void improve([id])} />
          <pre id="central-print" className="hidden">{lessonToText(lesson)}</pre>
        </div>
      )}

      {saved.length > 0 && (
        <Card className="no-print mt-6 p-4">
          <h2 className="mb-2 text-[15px] font-bold">Clases guardadas</h2>
          <ul className="divide-separator divide-y">
            {saved.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2">
                <button type="button" onClick={() => open(s)} className="min-w-0 flex-1 text-left">
                  <b className="block truncate text-[14.5px]">{s.name}</b>
                  <span className="text-label-2 text-[12.5px]">{s.seats.map((x) => x.who || 'Estudiante').join(', ')} · {new Date(s.updatedAt).toLocaleDateString()}</span>
                </button>
                <button type="button" onClick={() => setSaved(deleteSaved(s.id))} aria-label={`Borrar ${s.name}`} className="text-label-2 hover:bg-fill-2 inline-flex h-9 w-9 items-center justify-center rounded-full"><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {present && lesson && <CentralPresent lesson={lesson} onClose={() => setPresent(false)} />}
      <style>{PRINT_CSS}</style>
    </Page>
  );
}

const PRINT_CSS = `
@media print{
  body *{visibility:hidden}
  #central-print,#central-print *{visibility:visible}
  #central-print{display:block!important;position:absolute;left:0;top:0;width:100%;color:#000;background:#fff;font:11pt/1.45 ui-sans-serif,system-ui,sans-serif;white-space:pre-wrap}
}`;
