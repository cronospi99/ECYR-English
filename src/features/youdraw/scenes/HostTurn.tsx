/* The projector during a turn: the word on top, the TV in the middle (wheel, choosing, the live drawing
   or the result), scores on the left and guesses on the right. */
import { useSky } from '@/components/doodlelab/sky';
import { useViewport } from '@/components/doodlelab/hooks';
import { PetFace } from '@/features/games/PetAvatar';
import { t } from '@/features/classwars/i18n';
import { AtomTimer } from '@/components/doodlelab/ui/AtomTimer';
import { cn } from '@/lib/cn';
import { SHEETS, type YdHost } from '../game';
import { InkCanvas } from '../draw/InkCanvas';
import { FeedList, Hits, Lamps, Scoreboard } from '../ui/Board';
import { Live } from '../ui/Live';
import { FlapWord } from '../ui/Word';
import { Choosing } from './Choose';
import { Result } from './Result';
import { Spin } from './Spin';

export function HostTurn({ host }: { host: YdHost }) {
  useSky('studio');
  const { w, h } = useViewport();
  const ph = host.phase, players = host.list, online = players.filter((p) => p.online), drawer = host.drawer ? host.players.get(host.drawer) : undefined;
  const wide = w >= 1000 && w > h * 1.2, clock = ph === 'draw' || ph === 'choose';
  const guessers = players.filter((p) => p.peer !== host.drawer && (p.online || p.guessed)), got = guessers.filter((p) => p.guessed).length;
  const long = host.mask.length > 17; // two rows, so a whole saying is still read from the back of the room
  const wordH = wide ? Math.max(62, h * (long ? 0.138 : 0.098)) : 64;
  const size = wide ? Math.min(w * 0.082, h * 0.165) : 74;

  const who = (
    <div className={cn('flex items-center', wide ? 'flex-col gap-[1.200vh] pt-[.6vh]' : 'gap-3')} data-testid="yd-drawer">
      <div className={cn('flex items-center', wide ? 'gap-[.9vw]' : 'gap-3')}>
        {drawer && ph !== 'spin' && (
          <div className={cn('flex min-w-0 flex-col', wide ? 'items-center' : 'order-2')}>
            {wide && <span className="dd-glass mb-[1vh] [&>svg]:h-[84%] [&>svg]:w-[84%]" style={{ ['--ps' as string]: `${size * 0.86}px` }}><PetFace av={drawer.av} size={size * 0.72} /></span>}
          </div>
        )}
        {clock ? <AtomTimer endsAt={host.endsAt} total={host.total} size={size} hotAt={ph === 'choose' ? 5 : 10} /> : ph === 'spin' && wide ? <span style={{ height: size }} /> : null}
      </div>
      {drawer && ph !== 'spin' && (
        <div className={cn('flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1', wide ? 'max-w-full justify-center' : '')}>
          <Live on={ph === 'draw'} className="text-[clamp(16px,1.050vw,21px)]" />
          <span className="min-w-0"><span className="block text-[clamp(15px,1vw,19px)] leading-none font-semibold text-[#cfe0e4]">{ph === 'draw' ? t('Drawing', 'Dibuja') : t('Turn of', 'Turno de')}</span><span className="dd-h block truncate text-[clamp(21px,1.500vw,31px)] !leading-[1.15]">{drawer.name}</span></span>
        </div>
      )}
    </div>
  );
  const scores = <section className="yd-rack min-h-0 flex-1"><h2>{t('Scores', 'Puntos')}</h2><Scoreboard players={players} drawer={ph === 'spin' ? null : host.drawer} onKick={(p) => host.kick(p)} /></section>;
  const guesses = <section className="yd-rack min-h-0 flex-1"><h2>{t('Guesses', 'Intentos')}{ph === 'draw' && guessers.length > 0 && <span className="dd-num ml-auto rounded-full bg-[#f4e9d3] px-3 text-[.86em] text-[#0b2a3f]">{got}/{guessers.length}</span>}</h2><div className="min-h-0 flex-1"><FeedList feed={host.feed} /></div></section>;
  const word = !wide && ph !== 'draw' ? null : <div className="grid w-full shrink-0 place-items-center" style={{ height: wordH }}>{ph === 'draw' && <FlapWord mask={host.mask} max={wide ? Math.max(43, h * 0.069) : 40} height={wordH} />}</div>;
  // the set takes the biggest 4:3 screen that fits
  const tv = (
    <div className="min-h-0 w-full flex-1 [container-type:size]" style={{ ['--bz' as string]: 'clamp(12px,1vw,20px)', ['--lp' as string]: 'clamp(24px,3.200vh,38px)' }}>
      <div className="flex h-full items-start justify-center">
        <div className="yd-set" style={{ width: 'min(100cqw,calc((100cqh - var(--bz) - var(--lp))*4/3 + 2*var(--bz)))' }} data-testid="yd-tv">
          <div className="yd-screen">
            <InkCanvas ink={host.ink} sheet={SHEETS[host.sheet]} tv>
              {ph === 'spin' && <Spin cands={online.length ? online : players} drawer={host.drawer} round={host.round} endsAt={host.endsAt} />}
              {ph === 'choose' && drawer && <Choosing who={drawer} title={t(`${drawer.name} is choosing a word…`, `${drawer.name} está eligiendo una palabra…`)} />}
              {ph === 'draw' && <span key={host.round} className="yd-shut" aria-hidden />}
              {ph === 'result' && <Result ink={host.ink} sheet={host.sheet} players={players} drawer={host.drawer} drawerGain={host.drawerGain} word={host.word} endsAt={host.auto ? host.endsAt : 0} />}
            </InkCanvas>
          </div>
          {ph === 'draw' && <Hits feed={host.feed} />}
          {ph === 'draw' ? <Lamps on={got} of={guessers.length} /> : <div className="yd-lamps" />}
        </div>
      </div>
    </div>
  );
  if (!wide) {
    return (
      <div className="dd-page flex flex-col gap-3">
        <div className="flex min-h-[76px] items-center justify-between gap-3">{who}</div>
        {word}
        <div className="flex shrink-0" style={{ height: `min(calc((100vw - 32px)*.75 + 44px),56dvh)` }}>{tv}</div>
        <div className="grid min-h-[300px] flex-1 gap-3 min-[560px]:grid-cols-2">{[scores, guesses].map((x, i) => <div key={i} className="flex min-h-[240px] flex-col min-[560px]:max-h-[60dvh]">{x}</div>)}</div>
      </div>
    );
  }
  return (
    <div className="relative grid h-full gap-[1.100vw] px-[1.200vw] pt-[1.300vh]" style={{ gridTemplateColumns: 'minmax(220px,17.500vw) minmax(0,1fr) minmax(230px,18.500vw)', paddingBottom: 'calc(var(--dd-bar) + 14px)' }}>
      <div className="flex min-h-0 flex-col gap-[1.400vh]">{who}{scores}</div>
      <div className="flex min-h-0 flex-col items-center gap-[1vh]">{word}{tv}</div>
      <div className="flex min-h-0 flex-col">{guesses}</div>
    </div>
  );
}
