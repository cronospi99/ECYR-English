/* A player's turn: write, draw or describe. The background is still here on purpose: all the power of
   the phone goes to the stroke. */
import { useEffect, useRef, useState } from 'react';
import { Lightbulb } from 'lucide-react';
import { cn } from '@/lib/cn';
import { DrawingBoard } from '@/components/draw/DrawingBoard';
import { t } from '@/features/classwars/i18n';
import { IDEAS, MAX_DRAWING, TEXT_MAX, type DoodleClient } from '../game';
import { isPhone, useMedia, useWide } from '@/components/doodlelab/hooks';
import { buzz, sfx } from '../fx/sfx';
import { useSky } from '@/components/doodlelab/sky';
import { Btn } from '@/components/doodlelab/ui/kit';
import { DrawDesk } from '@/components/doodlelab/ui/DrawDesk';
import { KIND, KindIcon, StepRail } from '../ui/steps';
import { AtomTimer } from '../ui/Timer';
import { Mascot } from '@/components/doodlelab/Mascot';
import { Waiting } from './Waiting';

/** The sentence that arrived by tube. */
function Telegram({ text, slim }: { text: string; slim?: boolean }) {
  return (
    <div className={cn('dd-unroll dd-telegram', slim && 'slim')} data-testid="dd-prompt">
      <span className="dd-h block text-center" style={{ fontSize: slim ? (text.length > 70 ? 17 : 20) : text.length > 70 ? 'clamp(19px,1.900vw,30px)' : 'clamp(22px,2.300vw,38px)', lineHeight: 1.16 }}>“{text}”</span>
    </div>
  );
}

export function TaskScreen({ client, isHost }: { client: DoodleClient; isHost?: boolean }) {
  useSky('lab');
  const task = client.task!, info = KIND[task.kind];
  const wide = useWide();
  const [text, setText] = useState('');
  /** What was just handed in, to roll it into the capsule. `n` restarts the animation after an edit. */
  const [sent, setSent] = useState<{ v: string | null; n: number } | null>(null);
  const exportRef = useRef<(() => string | null) | null>(null);
  const hasInk = useRef(false);
  const textRef = useRef(text);
  textRef.current = text;
  const send = (v: string | null) => {
    if (!client.task || client.task.done) return;
    setSent((s) => ({ v, n: (s?.n ?? 0) + 1 }));
    client.submit(v);
    sfx.tube(); buzz([12, 60, 26]);
  };
  const sendRef = useRef(send); sendRef.current = send;
  useEffect(() => {
    client.flush = () => sendRef.current(task.kind === 'draw' ? (hasInk.current ? exportRef.current?.() ?? null : null) : textRef.current.trim() || null);
    return () => { client.flush = null; };
  }, [client, task.kind]);
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const idea = () => { const pool = [...IDEAS.easy, ...IDEAS.mid, ...IDEAS.hard]; setText(pool[Math.floor(Math.random() * pool.length)]!); };
  const draw = task.kind === 'draw';
  // on a phone: the sheet as big as it fits, standing up or lying down; once there is ink, turning the phone keeps it
  const [desk] = useState(() => draw && isPhone()), flat = useMedia('(orientation: landscape)');
  const [inked, setInked] = useState(false), sheet = useRef(1);
  if (!inked) sheet.current = flat ? 16 / 9 : 3 / 4;
  if (desk) {
    const clock = <AtomTimer endsAt={task.endsAt} kind={task.kind} size={flat ? 46 : 52} />;
    const line = <Telegram slim text={task.prompt ?? t('(no sentence — draw anything!)', '(sin frase: ¡dibuja lo que quieras!)')} />;
    const done = <Btn className="!min-h-[46px] shrink-0 !px-[1.1rem]" onClick={() => send(exportRef.current?.() ?? null)}>{t('Done!', '¡Listo!')}</Btn>;
    return (
      <div className="relative h-full">
        <div className="dd-page dd-desk" inert={task.done}>
          {flat ? <header>{clock}<div className="min-w-0 flex-1">{line}</div>{done}</header> : (
            <>
              <header>{clock}<div className="min-w-0 flex-1"><div className="mb-1"><StepRail step={task.s} steps={task.steps} compact /></div><h1 className="dd-h m-0 truncate text-[19px]">{t(...info.title)}</h1></div>{done}</header>
              {line}
            </>
          )}
          <DrawingBoard compact shapes hideDownload aspect={sheet.current} exportMax={MAX_DRAWING} exportRef={exportRef} onChange={(ink) => { hasInk.current = ink; setInked(ink); }}
            desk={(kit, surface) => <DrawDesk kit={kit} ratio={sheet.current} hint={t(...info.hint)}>{surface}</DrawDesk>} />
        </div>
        {task.done && <Waiting key={sent?.n ?? 0} client={client} sent={sent} icon={<KindIcon kind={task.kind} size={26} />} />}
      </div>
    );
  }
  return (
    <div className="relative h-full">
      <div className="dd-page flex flex-col !px-3 min-[900px]:!px-[2.200vw]" inert={task.done}>
        <header className="mx-auto flex w-full max-w-[1240px] items-center gap-3">
          {wide && task.kind !== 'write' && <Mascot pose={info.pose} size={76} className="-my-1 shrink-0" />}
          <div className="min-w-0 flex-1">
            {!wide && <div className="mb-1.5"><StepRail step={task.s} steps={task.steps} compact /></div>}
            <h1 className="dd-h m-0 text-[clamp(25px,2.500vw,40px)]">{t(...info.title)}</h1>
            <p className="m-0 mt-0.5 text-[clamp(15.500px,1.200vw,19px)] leading-snug font-medium text-[#e9dfca]">{t(...info.hint)}</p>
          </div>
          {wide && <StepRail step={task.s} steps={task.steps} />}
          <AtomTimer endsAt={task.endsAt} kind={task.kind} size={wide ? 104 : 84} />
        </header>
        <div className="mx-auto mt-3 flex w-full max-w-[1240px] flex-1 flex-col gap-3">
          {draw ? (
            <>
              <Telegram text={task.prompt ?? t('(no sentence — draw anything!)', '(sin frase: ¡dibuja lo que quieras!)')} />
              <div className="dd-panel dd-board mx-auto w-full p-2.5 min-[900px]:p-4" style={{ maxWidth: wide ? 'calc(var(--dd-board-h)*1.3334 + 384px)' : undefined, ['--dd-board-h' as string]: wide ? `calc(100dvh - ${task.prompt && task.prompt.length > 60 ? 270 : 236}px - var(--dd-bar))` : isHost ? '42dvh' : '52dvh' }}>
                <DrawingBoard compact shapes hideDownload aspect={4 / 3} maxHeight="var(--dd-board-h)" exportMax={MAX_DRAWING} exportRef={exportRef} onChange={(ink) => { hasInk.current = ink; }} onDone={(img) => send(img)} doneLabel={t('Done!', '¡Listo!')} />
              </div>
            </>
          ) : (
            <div className={cn('grid w-full flex-1 content-start gap-4 min-[900px]:landscape:content-center', task.kind === 'describe' ? 'mx-auto min-[900px]:landscape:grid-cols-[minmax(0,1.150fr)_minmax(0,1fr)] min-[900px]:landscape:items-center' : 'mx-auto min-[900px]:landscape:max-w-[1120px] min-[900px]:landscape:grid-cols-[230px_minmax(0,1fr)] min-[900px]:landscape:items-center')}>
              {wide && task.kind === 'write' && <Mascot pose="think" size={230} />}
              {task.kind === 'describe' && (
                <div className="dd-panel dd-unroll mx-auto w-full max-w-[720px] p-2.5">
                  {task.prompt
                    ? <img src={task.prompt} alt={t('Drawing to describe', 'Dibujo para describir')} className="mx-auto block max-h-[40dvh] w-full rounded-[20px] bg-white object-contain min-[900px]:landscape:max-h-[60dvh]" />
                    : <div className="grid aspect-[4/3] max-h-[40dvh] w-full place-items-center rounded-[20px] bg-white p-6 text-center text-[20px] font-bold text-[#36525f]"><span><Mascot pose="think" size={110} className="mx-auto mb-2" />{t('(empty drawing — imagine something!)', '(dibujo vacío: ¡imagina algo!)')}</span></div>}
                </div>
              )}
              <div className="dd-panel p-3.5 min-[900px]:p-5">
                <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, TEXT_MAX))} rows={wide ? 3 : 2} autoFocus placeholder={task.kind === 'write' ? 'A cat is driving a bus…' : 'I think it is…'} aria-label={t(...info.title)}
                  className="dd-field dd-sheet resize-none !text-[clamp(22px,2vw,31px)]" onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && words >= 3) { e.preventDefault(); send(text.trim()); } }} />
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
                  {task.kind === 'write' && <button type="button" onClick={idea} className="flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full border-0 bg-[#0b2a3f]/[.08] px-4 text-[16px] font-bold text-[#0b2a3f] shadow-[inset_0_0_0_2px_rgba(11,42,63,.25)]"><Lightbulb size={18} /> {t('Give me an idea', 'Dame una idea')}</button>}
                  <span className="flex items-center gap-1.5 text-[16px] font-semibold text-[#29465a]"><span className={cn('dd-lamp', words >= 3 && 'on')} />{words} {t('words (min. 3)', 'palabras (mín. 3)')}</span>
                  <Btn className="ml-auto min-w-[132px] max-[520px]:w-full max-[520px]:!min-h-[58px] max-[520px]:!text-[20px]" disabled={words < 3} onClick={() => send(text.trim())}>{t('Done!', '¡Listo!')}</Btn>
                </div>
              </div>
              {/* phones and tablets standing up: company below, where the keyboard will come */}
              {!wide && !isHost && <div className="grid place-items-center pt-[3vh]" aria-hidden><Mascot pose={task.kind === 'write' ? 'think' : 'idle'} size={task.kind === 'write' ? 210 : 120} /></div>}
            </div>
          )}
        </div>
      </div>
      {/* the board stays mounted underneath, so "Edit" brings back the drawing with its undo history */}
      {task.done && <Waiting key={sent?.n ?? 0} client={client} sent={sent} icon={<KindIcon kind={task.kind} size={26} />} />}
    </div>
  );
}
