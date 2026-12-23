/* The animated tutorial of Two Truths & a Lie: Ana's phone and the class's big screen, from writing the
   sentences to the podium. Same look and same words as the real screens (Phone.tsx, Host.tsx), with the
   number of truths and lies the teacher has set. Every position comes from the tutorial's clock. */
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Check, MessagesSquare, Send, SkipForward, Smartphone, Tv } from 'lucide-react';
import { t } from '@/lib/gameLang';
import { Tutorial, type SceneProps, type TutorialTheme } from '@/features/tutorials/Tutorial';
import type { Clock } from '@/features/tutorials/timeline';
import { At, BigScreen, Hand, PhoneFrame, appear, bump, clamp01, easeInOut, easeOut, lerp, pop, ramp, typed } from '@/features/tutorials/kit';
import { LOSE, WIN, colorOf } from './live';
import { buildTiles, drawSphere, type SphereLook } from './miniSphere';
import { lieSpots, truthsSteps, type TruthsSet } from './tutorialScript';
import { Avatar, CSS, LIE, Logo, Ring, TRUTH, clock, opt } from './ui';
import { Mascot } from './Mascot';

const THEME: TutorialTheme = {
  bg: 'radial-gradient(90% 70% at 18% 0%,rgba(255,170,60,.18),transparent 60%),radial-gradient(80% 70% at 100% 100%,rgba(40,180,150,.18),transparent 60%),#0b0f0c',
  panel: '#1c1f19', line: '#575c4a', ink: '#f4ead0', dim: '#d9c79a', accent: '#ffb627', onAccent: '#1d160a', font: "'Bungee',Inter,sans-serif",
};

/* ------------------------------------------------------------------ the class */
const ANA = { name: 'Ana', color: colorOf(4) }, LUIS = { name: 'Luis', color: colorOf(3) }, SOFI = { name: 'Sofi', color: colorOf(1) }, JUAN = { name: 'Juan', color: colorOf(2) };
const CLASS = [ANA, LUIS, SOFI, JUAN];
const ANA_T = ['I have two dogs at home.', 'I was born in December.', 'I can play the guitar.', 'My favorite food is pizza.', 'I wake up at 5 a.m.', 'I like horror movies.'];
const ANA_L = ['I have a pet snake.', 'I can speak four languages.', 'I have met a famous singer.'];
const LUIS_T = ['I have three brothers.', 'I play soccer on Sundays.', 'I don’t like coffee.', 'I live near a river.', 'I can cook very well.', 'My birthday is in May.'];
const LUIS_L = ['I have been to Japan.', 'I can drive a truck.', 'My uncle is an actor.'];

function mix(truths: string[], lies: string[], set: TruthsSet) {
  const at = lieSpots(set.truths, set.lies), n = set.truths + set.lies;
  let a = 0, b = 0;
  return Array.from({ length: n }, (_, i) => { const lie = at.includes(i); return { s: lie ? lies[b++]! : truths[a++]!, lie }; });
}

/* ------------------------------------------------------------------ the sphere on a canvas */
function MiniSphere({ size, look, areas }: { size: number; look: SphereLook; areas: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const tiles = useMemo(() => buildTiles(areas), [areas]);
  const px = Math.round(size * 1.5);
  useLayoutEffect(() => { const g = ref.current?.getContext('2d'); if (g) drawSphere(g, px, tiles, look); });
  return <canvas ref={ref} width={px} height={px} style={{ width: size, height: size, display: 'block' }} />;
}

/* ------------------------------------------------------------------ Ana's phone (374×794 inside its frame) */
const PH = { w: 400, h: 820 };
const FIELD = 118, FORM_TOP = 176;
/** Where each thing of the form is, inside the phone's screen, before scrolling. */
const fieldY = (i: number) => FORM_TOP + i * FIELD;

function phoneState(c: Clock, set: TruthsSet) {
  const n = set.truths + set.lies;
  // which box is being written, and how much of it
  const done = c.p('truths', 0.26, 0.99) * set.truths + c.p('lies', 0.24, 0.95) * set.lies;
  const send = fieldY(n) + 8;
  // the page scrolls smoothly to the box in use (only when they don't all fit)
  const max = Math.max(0, send + 96 - 770);
  const soft = Math.min(n - 1, done), y = c.on('send') ? lerp(fieldY(n - 1), send, easeOut(c.p('send', 0, 0.12))) : fieldY(soft);
  const scroll = Math.min(max, Math.max(0, y - 380));
  return { n, done, send, scroll };
}

function PhoneBar() {
  return (
    <div className="absolute inset-x-0 top-0 z-10 flex items-center gap-2.5 px-5 pt-12 pb-2" style={{ background: 'linear-gradient(#0b0f0c 78%,transparent)' }}>
      <Avatar name={ANA.name} color={ANA.color} size={34} />
      <span className="text-[20px] font-black">{ANA.name}</span>
    </div>
  );
}

function PhoneForm({ c, set }: { c: Clock; set: TruthsSet }) {
  const { n, done, send, scroll } = phoneState(c, set);
  const press = c.p('send', 0.13, 0.24);
  return (
    <div className="absolute inset-0" style={{ transform: `translateY(${-scroll}px)` }}>
      <div className="absolute inset-x-5" style={{ top: 98 }}>
        <div className="tt-title text-[21px]">{t('About you, in English', 'Sobre ti, en inglés')}</div>
        <div className="mt-1.5 text-[15px] leading-tight font-bold text-[#f4ead0]/85">
          <b style={{ color: TRUTH }}>{set.truths} {t('truths', 'verdades')}</b> + <b style={{ color: LIE }}>{set.lies} {set.lies === 1 ? t('lie', 'mentira') : t('lies', 'mentiras')}</b>
        </div>
      </div>
      {Array.from({ length: n }, (_, i) => {
        const lie = i >= set.truths, k = lie ? i - set.truths : i, col = lie ? LIE : TRUTH;
        const text = lie ? ANA_L[k]! : ANA_T[k]!, w = clamp01((done - i) / 0.86), now = done > i && done < i + 1 && w > 0;
        const enter = c.p('truths', 0.02 + i * 0.02, 0.16 + i * 0.02);
        const glow = lie ? bump(c.b('lies', 0, 0.3, 0.9)) : bump(c.b('truths', 1, -0.1, 0.5));
        return (
          <div key={i} className="absolute inset-x-5" style={{ top: fieldY(i), ...appear(enter, { y: 30 }) }}>
            <div className="mb-1.5 flex items-center gap-2 text-[14px] font-black tracking-wider uppercase" style={{ color: col }}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: col, boxShadow: `0 0 10px ${col}` }} />
              {lie ? t('Lie', 'Mentira') : t('Truth', 'Verdad')} {(lie ? set.lies : set.truths) > 1 ? k + 1 : ''}
            </div>
            <div className={`tt-field ${lie ? 'tt-lie' : 'tt-truth'}`} style={{ height: 80, padding: '10px 14px', fontSize: 19, transition: 'none', boxShadow: now || glow > 0 ? `inset 0 0 18px rgba(0,0,0,.6), 0 0 0 ${now ? 5 : 5 * glow}px ${col}55, 0 0 ${34 * Math.max(glow, now ? 0.5 : 0)}px ${col}88` : undefined }}>
              {typed(text, w)}{now && <span style={{ display: 'inline-block', width: 3, height: 21, marginLeft: 2, verticalAlign: '-4px', background: col, opacity: Math.floor(c.t * 2.6) % 2 ? 0.2 : 1 }} />}
            </div>
          </div>
        );
      })}
      <div className="absolute inset-x-5" style={{ top: send, ...appear(c.p('truths', 0.1, 0.24), { y: 30 }) }}>
        <div className="tt-btn tt-btn-main h-[62px] w-full text-[17px]" style={{ transition: 'none', transform: `translateY(${4 * bump(press)}px)`, filter: `brightness(${1 + 0.25 * bump(press)})`, boxShadow: `inset 0 2px 0 rgba(255,255,255,.55), 0 5px 0 #8a5300, 0 0 ${44 * bump(c.p('send', 0, 0.3))}px #ffb627` }}>
          <Send size={19} /> {t('Send to the sphere', 'Enviar a la esfera')}
        </div>
      </div>
    </div>
  );
}

/** A line in the middle of the phone with something above. */
function PhoneNote({ k, title, text, children }: { k: number; title: string; text?: string; children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 px-6 text-center" style={{ opacity: clamp01(k * 2) }}>
      <div style={pop(k)}>{children}</div>
      <div style={appear(ramp(k, 0.3, 1), { y: 24 })}>
        <div className="tt-title tt-grad text-[29px]" style={{ lineHeight: 1.08 }}>{title}</div>
        {text && <div className="mt-3 text-[19px] leading-snug font-bold text-[#f4ead0]">{text}</div>}
      </div>
    </div>
  );
}

/** Where the list of sentences starts, and the height of each one. */
const VOTE_TOP = 162;
const voteRow = (n: number) => Math.min(118, (590 - (n - 1) * 10) / n);

function PhoneVote({ c, set }: { c: Clock; set: TruthsSet }) {
  const list = mix(LUIS_T, LUIS_L, set), n = list.length, spots = lieSpots(set.truths, set.lies);
  const h = voteRow(n), many = n > 4;
  return (
    <div className="absolute inset-0 px-5" style={{ paddingTop: 100 }}>
      <div className="tt-crt h-3 p-[2px]"><div className="h-full rounded-full" style={{ width: `${(1 - voteTime(c) * 0.45) * 100}%`, background: TRUTH }} /></div>
      <div className="tt-title mt-3.5 whitespace-nowrap" style={{ fontSize: 19 }}>{set.lies > 1 ? t(`Find the ${set.lies} lies`, `Encuentra las ${set.lies} mentiras`) : t('Which one is the lie?', '¿Cuál es la mentira?')}</div>
      <div className="absolute inset-x-5 grid gap-[10px]" style={{ top: VOTE_TOP }}>
        {list.map((x, i) => {
          const o = opt(i), order = spots.indexOf(i), on = order >= 0 && c.b('vote', 1, ...tapAt(order, set.lies)) >= 0.5;
          return (
            <div key={i} className="relative flex items-center gap-3 rounded-[20px] px-3.5" style={{ height: h, background: on ? `linear-gradient(150deg, ${o.c}66, ${o.c}26)` : 'rgba(255,255,255,.07)', boxShadow: on ? `0 0 0 4px ${o.c}, 0 0 34px ${o.glow}` : `inset 0 0 0 2px ${o.c}77`, ...appear(c.p('cards', 0.25 + i * 0.04, 0.5 + i * 0.04), { y: 40 }) }}>
              <span className={`grid shrink-0 place-items-center rounded-2xl font-black text-[#0b0b22] ${many ? 'h-10 w-10 text-[20px]' : 'h-13 w-13 text-[26px]'}`} style={{ background: o.c }}>{o.letter}</span>
              <span className="flex-1 leading-tight font-bold" style={{ fontSize: many ? 17 : 20 }}>{x.s}</span>
              {on && <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-[#14120c] bg-[#ffb627]"><Check size={20} strokeWidth={3.5} className="text-[#14120c]" /></span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
/** When Ana marks each lie, as a stretch of "Tap the lie on your phone!". */
function tapAt(order: number, lies: number): [number, number] { const a = 0.1 + order * (0.75 / lies); return [a, a + 0.22]; }
const voteTime = (c: Clock) => (c.p('cards', 0.5, 1) + c.p('vote') + c.p('mine')) / 3;

function Phone({ c, set }: { c: Clock; set: TruthsSet }) {
  const sent = c.p('send', 0.26, 0.5), look = c.b('spin', 1, 0, 0.35), vote = c.p('cards', 0.18, 0.3), mine = c.p('mine', 0, 0.22) * (1 - c.p('mine', 0.9, 1));
  const res = c.p('points', 0.08, 0.24), talk = c.p('talk', 0.02, 0.18) * (1 - c.p('next', 0, 0.05)), next = c.p('next', 0.18, 0.42), win = c.p('win', 0.06, 0.24);
  let screen: React.ReactNode;
  if (win > 0) screen = <PhoneNote k={win} title={t('You won!', '¡Ganaste!')} text={t('First place', 'Primer puesto')}><div className="tt-title text-[104px]" style={{ color: '#ffd166', textShadow: '6px 6px 0 #14120c' }}>#1</div></PhoneNote>;
  else if (next > 0) screen = <PhoneNote k={next} title="Sofi" text={t('Get ready to find the lie…', 'Prepárate para encontrar la mentira…')}><Mascot mood="wow" size={150} /></PhoneNote>;
  else if (talk > 0) screen = (
    <PhoneNote k={talk} title="Discussion Time" text={t('Talk with your class: why did you choose those answers?', 'Habla con tu clase: ¿por qué elegiste esas respuestas?')}>
      <span className="grid h-32 w-32 place-items-center rounded-[30px] border-[4px] border-[#14120c] bg-[#3fd6cf] text-[#04201f]" style={{ boxShadow: '0 0 60px rgba(63,214,207,.5)' }}><MessagesSquare size={70} strokeWidth={2.4} /></span>
    </PhoneNote>
  );
  else if (res > 0) screen = (
    <PhoneNote k={res} title={set.lies > 1 ? t(`You found ${set.lies} of ${set.lies} lies`, `Encontraste ${set.lies} de ${set.lies} mentiras`) : t('You found the lie!', '¡Encontraste la mentira!')}>
      <div className="grid h-56 w-56 place-items-center rounded-full" style={{ background: `radial-gradient(circle, ${TRUTH}66, transparent 68%)` }}><span className="tt-title text-[74px]" style={{ color: TRUTH, textShadow: '4px 4px 0 #14120c' }}>+{WIN * set.lies}</span></div>
    </PhoneNote>
  );
  else if (vote > 0) screen = <PhoneVote c={c} set={set} />;
  else if (look > 0) screen = <PhoneNote k={look} title="Luis" text={t('Look at the big screen!', '¡Mira la pantalla grande!')}><Mascot mood="wow" size={150} /></PhoneNote>;
  else if (sent > 0) screen = (
    <PhoneNote k={sent} title={t('On the sphere!', '¡En la esfera!')} text={t('Look at the big screen while the others finish.', 'Mira la pantalla grande mientras los demás terminan.')}>
      <span className="grid h-32 w-32 place-items-center rounded-full" style={{ background: TRUTH, boxShadow: `0 0 60px ${TRUTH}` }}><Check size={78} strokeWidth={3.5} className="text-[#032217]" /></span>
    </PhoneNote>
  );
  else screen = <PhoneForm c={c} set={set} />;
  return (
    <PhoneFrame w={PH.w} h={PH.h}>
      <div className="tt-space absolute inset-0" />
      {screen}
      {mine > 0 && (
        <div className="absolute inset-0" style={{ background: `rgba(8,10,8,${0.94 * mine})` }}>
          <PhoneNote k={mine} title={t('It’s your round!', '¡Es tu ronda!')} text={t('You don’t vote. Don’t give it away!', 'Tú no votas. ¡No lo reveles!')}><Mascot mood="sly" size={170} /></PhoneNote>
        </div>
      )}
      <PhoneBar />
    </PhoneFrame>
  );
}

/* ------------------------------------------------------------------ the big screen */
function Screen({ c, set, w, h }: { c: Clock; set: TruthsSet; w: number; h: number }) {
  const n = set.truths + set.lies, all = n * CLASS.length, tall = w < 800;
  const iw = w - 28, ih = h - 28;
  // the sphere: fills, lights up, breaks; in the next round it is whole again
  const mineIn = easeInOut(c.p('send', 0.48, 0.96)) * n, rest = easeInOut(c.b('spin', 0, -0.1, 1.15)) * (all - n);
  const charge = c.b('spin', 1, 0, 1), burst = c.b('spin', 2, 0.1, 1), again = c.p('next', 0.22, 0.5);
  const angle = c.t * 0.35 + charge * charge * 11 + burst * 3 + again * 8;
  const colors = useMemo(() => CLASS.flatMap((p) => Array.from({ length: n }, () => p.color)), [n]);
  const ball = Math.min(iw, ih) * (tall ? 1.02 : 1.1);
  const cards = c.p('cards', 0, 0.4);
  const showBall = burst < 1 || again > 0, filled = again > 0 ? all : mineIn + rest;
  const podium = c.p('win', 0, 0.3);
  const round = again > 0 ? 2 : 1, who = round === 2 ? SOFI : LUIS;
  const roundK = again > 0 ? again : c.b('spin', 1, 0, 0.25);
  const cardsOut = again > 0 ? c.p('next', 0.12, 0.26) : 0;

  return (
    <BigScreen w={w} h={h}>
      <div className="tt-space absolute inset-0" />
      {showBall && podium < 1 && (
        <div className="absolute left-1/2" style={{ top: '50%', width: ball, height: ball, marginLeft: -ball / 2, marginTop: -ball / 2 + (tall ? 0 : 6), opacity: 1 - podium, transform: `scale(${1 + 0.06 * charge + 0.5 * burst * (again > 0 ? 0 : 1)})` }}>
          <MiniSphere size={ball} areas={all} look={{ filled, colors, angle, glow: again > 0 ? 0.55 : easeInOut(charge), burst: again > 0 ? 1 - easeOut(again) : burst }} />
        </div>
      )}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(110% 85% at 50% 45%,transparent 45%,rgba(6,8,6,.8) 100%)' }} />

      {/* writing: who has sent, and how many sentences are in */}
      <div className="absolute inset-0 p-5" style={{ opacity: 1 - c.b('spin', 1, -0.08, 0.1) }}>
        <Logo size={tall ? 22 : 26} />
        <div className="absolute top-24 left-5 grid gap-2.5">
          {CLASS.map((p, i) => {
            const k = i === 0 ? c.p('send', 0.88, 1) : c.b('spin', 0, i * 0.28, 0.22 + i * 0.28);
            return (
              <div key={p.name} className="tt-glass flex items-center gap-2.5 py-1.5 pr-3 pl-2" style={{ borderColor: k > 0 ? TRUTH : undefined }}>
                <Avatar name={p.name} color={p.color} size={30} /><span className="w-[52px] text-[19px] font-black">{p.name}</span>
                {k > 0 ? <span className="grid h-6 w-6 place-items-center rounded-full" style={{ background: TRUTH, ...pop(k) }}><Check size={16} strokeWidth={4} className="text-[#032217]" /></span> : <span className="grid h-6 w-6 place-items-center"><i className="h-2 w-2 rounded-full bg-white/40" /></span>}
              </div>
            );
          })}
        </div>
        <div className="absolute right-5 bottom-5">
          <div className="tt-glass px-5 py-3 text-right">
            <div className="tt-label">{t('Sentences', 'Frases')}</div>
            <div className="tt-mono text-[50px] leading-none text-[#b6ffc8]">{Math.round(filled)}<span className="text-[#f4ead0]/60">/{all}</span></div>
          </div>
        </div>
      </div>

      {/* whose round it is */}
      {roundK > 0 && (again > 0 || cards < 0.4) && podium === 0 && (
        <div className="absolute inset-x-0 top-5 flex justify-center" style={{ opacity: again > 0 ? 1 : 1 - ramp(cards, 0, 0.4) }}>
          <div className="flex flex-col items-center gap-2.5" style={pop(roundK)}>
            <div className="tt-crt tt-mono px-4 text-[28px] leading-[1.15] tracking-[.12em] uppercase">{t('Round', 'Ronda')} {round} / {CLASS.length}</div>
            <div className="tt-glass flex items-center gap-3 py-2 pr-6 pl-3" style={{ borderColor: who.color }}><Avatar name={who.name} color={who.color} size={46} /><span className="tt-title text-[34px]">{who.name}</span></div>
          </div>
        </div>
      )}

      {cards > 0 && cardsOut < 1 && podium === 0 && <div className="absolute inset-0" style={{ opacity: 1 - cardsOut, transform: `translateY(${-60 * easeInOut(cardsOut)}px)` }}><Round c={c} set={set} w={iw} h={ih} /></div>}
      {podium > 0 && <Podium c={c} k={podium} h={ih} tall={tall} />}
    </BigScreen>
  );
}

/** Luis's round: the cards, the vote, the result, the choice and the discussion. */
function Round({ c, set, w, h }: { c: Clock; set: TruthsSet; w: number; h: number }) {
  const list = mix(LUIS_T, LUIS_L, set), n = list.length, tall = w < 800;
  const cols = tall ? (n <= 4 ? 1 : 2) : n <= 4 ? n : n <= 6 ? 3 : n <= 8 ? 4 : 5, rows = Math.ceil(n / cols), gap = tall ? 12 : 18;
  const top = 96, bottom = 104, cw = (w - 40 - (cols - 1) * gap) / cols, room = h - top - bottom, ch = Math.min(tall ? 96 : 390, (room - (rows - 1) * gap) / rows);
  const y0 = top + (room - rows * ch - (rows - 1) * gap) / 2;
  const open = c.p('points', 0, 0.12) > 0.5, stamp = c.p('points', 0.06, 0.18), bars = easeOut(c.p('points', 0.14, 0.34));
  const talk = c.p('talk', 0, 0.14) * (1 - c.p('next', 0, 0.05)), choice = c.p('choice', 0.04, 0.2);
  const spots = lieSpots(set.truths, set.lies);
  const voted = c.b('vote', 2, 0.9, 1) >= 1 ? 3 : c.b('vote', 2, 0.1, 0.3) >= 1 ? 2 : c.b('vote', 1, 0.9, 1) >= 1 ? 1 : 0;
  const line = tall, small = !tall && rows > 1; // tall screen: letter and sentence side by side
  const font = tall ? (cols === 1 ? 25 : 19) : rows > 1 ? (cols > 3 ? 23 : 28) : n >= 4 ? 30 : 38;
  return (
    <>
      <div className="absolute inset-x-5 top-4 flex h-[72px] items-center gap-3">
        <div className="tt-glass flex items-center gap-2.5 py-1.5 pr-4 pl-2" style={{ borderColor: LUIS.color, ...pop(c.p('cards', 0.04, 0.24)) }}><Avatar name="Luis" color={LUIS.color} size={40} /><span className="text-[23px] font-black">Luis</span></div>
        <div className="relative flex-1 text-center">
          {talk > 0
            ? <div className="tt-glass mx-auto flex w-fit items-center gap-3 py-2 pr-3 pl-4" style={{ borderColor: '#3fd6cf', boxShadow: '0 0 50px rgba(63,214,207,.35)', ...pop(talk) }}>
                <span className="tt-onair text-[20px]" /><span className="tt-title text-[#a8fff8]" style={{ fontSize: tall ? 22 : 32 }}>Discussion Time</span>
                <span className="tt-crt tt-mono px-2.5 text-[32px] leading-[1.15]">{clock(easeInOut(c.p('talk', 0.1, 1)) * 154_000)}</span>
              </div>
            : <div className="tt-title tt-grad" style={{ fontSize: tall ? 25 : 38, lineHeight: 1.05, ...appear(open ? c.p('points', 0.05, 0.16) : c.p('cards', 0.1, 0.32), { y: 20 }) }}>
                {open ? <span style={{ color: LIE }}>{set.lies > 1 ? t('These were the lies!', '¡Estas eran las mentiras!') : t('This was the lie!', '¡Esta era la mentira!')}</span>
                  : set.lies > 1 ? t(`Find the ${set.lies} lies!`, `¡Encuentra las ${set.lies} mentiras!`) : t('Which one is the lie?', '¿Cuál es la mentira?')}
              </div>}
        </div>
        {!open && <div style={pop(c.p('cards', 0.3, 0.5))}><Ring ms={Math.max(6, set.voteS - voteTime(c) * set.voteS * 0.45) * 1000} total={set.voteS * 1000} size={72} /></div>}
      </div>

      {list.map((x, i) => {
        const o = opt(i), col = open ? (x.lie ? LIE : TRUTH) : o.c, enter = c.p('cards', 0.08 + i * (0.34 / n), 0.3 + i * (0.34 / n));
        const e = easeOut(enter), votes = x.lie ? (spots[0] === i ? 2 : 3) : i === 0 ? 1 : 0; // Juan falls for A
        const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols), x0 = (w - inRow * cw - (inRow - 1) * gap) / 2;
        const tx = x0 + (i % cols) * (cw + gap), ty = y0 + row * (ch + gap);
        const cx = w / 2 - cw / 2, cy = h / 2 - ch / 2; // they come out of the sphere
        const big = open ? (x.lie ? lerp(1, 1.05, stamp) : lerp(1, 0.96, stamp)) : 1;
        return (
          <div key={i} className="absolute overflow-hidden rounded-[18px]" style={{
            width: cw, height: ch, left: 0, top: 0, opacity: clamp01(enter * 3) * (open && !x.lie ? lerp(1, 0.8, stamp) : 1), zIndex: x.lie ? 2 : 1,
            transform: `translate(${lerp(cx, tx, e)}px, ${lerp(cy, ty, e)}px) rotate(${(1 - e) * (i % 2 ? 24 : -24)}deg) scale(${lerp(0.3, 1, e) * big})`,
            background: `linear-gradient(180deg, ${col}3d 0, ${col}14 80px, #1d2019 80px, #151813 100%)`, border: '3px solid #14120c',
            boxShadow: `inset 0 0 0 3px ${col}${open && !x.lie ? '88' : 'ee'}, 6px 6px 0 #14120c, 0 0 ${open && x.lie ? 60 * stamp : 0}px ${col}aa`,
          }}>
            <div className={line ? 'flex h-full items-center gap-3 px-4' : `flex h-full flex-col ${small ? 'p-3.5' : 'p-5'}`}>
              <div className="flex items-center justify-between">
                <span className="tt-title grid shrink-0 place-items-center rounded-xl border-[3px] border-[#14120c] text-[#14120c]" style={{ background: o.c, width: line || small ? 46 : 60, height: line || small ? 46 : 60, fontSize: line || small ? 24 : 32, boxShadow: '3px 3px 0 #14120c' }}>{o.letter}</span>
                {open && !line && <Stamp lie={x.lie} k={stamp} col={col} small={small} />}
              </div>
              <p className="flex-1 font-extrabold text-balance text-[#f7eed6]" style={{ fontSize: font, lineHeight: 1.16, paddingTop: line ? 0 : small ? 9 : 18 }}>{x.s}</p>
              {open && line && <Stamp lie={x.lie} k={stamp} col={col} small />}
              {open && !line && !small && (
                <div style={{ opacity: bars }}>
                  <div className="mb-1.5 text-[19px] font-black" style={{ color: col }}>{votes} {votes === 1 ? t('vote', 'voto') : t('votes', 'votos')}</div>
                  <div className="tt-crt h-4 p-[3px]"><div className="h-full rounded-full" style={{ width: `${(votes / 3) * bars * 100}%`, background: col }} /></div>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* below: votes in → points → the choice */}
      <div className="absolute inset-x-5 flex h-[76px] items-center justify-center gap-4" style={{ bottom: 14 }}>
        {!open ? (
          <div className="tt-glass flex items-center gap-3 px-4 py-1.5" style={pop(c.p('cards', 0.45, 0.65))}><span className="tt-crt tt-mono px-3 text-[40px] leading-[1.05]">{voted}<span className="opacity-60">/3</span></span><span className="tt-label">{t('voted', 'votaron')}</span></div>
        ) : choice === 0 ? (
          <>
            <Points name="Ana" color={ANA.color} v={WIN * set.lies} k={c.p('points', 0.2, 0.32)} />
            <Points name="Sofi" color={SOFI.color} v={WIN * set.lies} k={c.p('points', 0.26, 0.38)} />
            <Points name="Juan" color={JUAN.color} v={LOSE * 1 + WIN * (set.lies - 1)} k={c.b('points', 1, 0.45, 0.7)} />
          </>
        ) : null}
      </div>
      {choice > 0 && <Choice c={c} k={choice} tall={tall} />}
      {talk > 0 && <Bubbles c={c} w={w} h={h} tall={tall} letter={opt(spots[0]!).letter} />}
    </>
  );
}

function Stamp({ lie, k, col, small }: { lie: boolean; k: number; col: string; small?: boolean }) {
  if (k <= 0) return null;
  return <span className="tt-title shrink-0 rounded-lg border-[4px] bg-black/50" style={{ color: col, borderColor: col, fontSize: small ? 16 : 25, padding: small ? '3px 8px' : '5px 12px', opacity: clamp01(k * 3), transform: `scale(${lerp(2.4, 1, easeOut(k))}) rotate(-8deg)` }}>{lie ? t('LIE', 'MENTIRA') : t('TRUE', 'VERDAD')}</span>;
}
function Points({ name, color, v, k }: { name: string; color: string; v: number; k: number }) {
  return (
    <div className="tt-glass flex items-center gap-2.5 py-1.5 pr-4 pl-2" style={{ borderColor: v > 0 ? TRUTH : LIE, ...pop(k) }}>
      <Avatar name={name} color={color} size={38} /><span className="text-[20px] font-black">{name}</span>
      <span className="tt-title text-[26px]" style={{ color: v > 0 ? TRUTH : LIE }}>{v > 0 ? '+' : ''}{v}</span>
    </div>
  );
}

/** The two buttons of the results: the hand rests on each one, then takes one path and later the other. */
function Choice({ c, k, tall }: { c: Clock; k: number; tall: boolean }) {
  const a = Math.max(bump(c.b('choice', 1, -0.05, 0.5)), c.p('talk', 0, 0.08) * (1 - c.p('talk', 0.9, 1)));
  const b = Math.max(bump(c.b('choice', 1, 0.5, 1.15)), c.p('next', 0, 0.1));
  const btn = (tone: string, on: number, glow: string, children: React.ReactNode) => (
    <div className={`tt-btn ${tone}`} style={{ height: 66, padding: tall ? '0 18px' : '0 28px', fontSize: tall ? 18 : 23, transition: 'none', transform: `scale(${1 + 0.1 * on})`, filter: `brightness(${1 + 0.12 * on})`, outline: `${5 * on}px solid ${glow}`, outlineOffset: 5 }}>{children}</div>
  );
  return (
    <div className="absolute inset-x-5 flex h-[76px] items-center justify-center" style={{ bottom: 14, gap: tall ? 22 : 44, ...appear(k, { y: 50 }) }}>
      {btn('tt-btn-talk', a, '#a8fff8', <><MessagesSquare size={26} /> Discussion Time</>)}
      {btn('tt-btn-main', b, '#ffd36b', <><SkipForward size={26} /> {t('Next', 'Siguiente')}</>)}
    </div>
  );
}

/** The class talks about the result. */
function Bubbles({ c, w, h, tall, letter }: { c: Clock; w: number; h: number; tall: boolean; letter: string }) {
  const out = 1 - c.p('talk', 0.94, 1);
  const says = [
    { p: ANA, s: `I chose ${letter} because Luis never travels.`, x: tall ? 14 : 34, y: 0.24, a: 0.16 },
    { p: JUAN, s: 'Really? I thought A was the lie!', x: tall ? w - 354 : w - 440, y: 0.41, a: 0.4 },
    { p: LUIS, s: 'I want to go one day!', x: tall ? 60 : 200, y: 0.6, a: 0.64 },
  ];
  return (
    <div className="absolute inset-0" style={{ opacity: out, zIndex: 5 }}>
      <div className="absolute inset-0" style={{ top: 92, bottom: 92, background: `rgba(6,10,8,${0.55 * c.p('talk', 0.08, 0.2)})` }} />
      {says.map(({ p, s, x, y, a }) => (
        <div key={p.name} className="absolute flex items-end gap-3" style={{ left: x, top: h * y, ...pop(c.p('talk', a, a + 0.12), 0.4), transformOrigin: '0 100%' }}>
          <Avatar name={p.name} color={p.color} size={tall ? 52 : 66} />
          <div className="tt-bubble mb-3 px-4 py-2.5" style={{ fontSize: tall ? 20 : 25, maxWidth: tall ? 270 : 340 }}>{s}</div>
        </div>
      ))}
    </div>
  );
}

function Podium({ c, k, h, tall }: { c: Clock; k: number; h: number; tall: boolean }) {
  const top = [{ p: SOFI, v: 250, place: 2, col: '#e3e8f0', at: 0.16 }, { p: ANA, v: 300, place: 1, col: '#ffd166', at: 0.28 }, { p: JUAN, v: 100, place: 3, col: '#e59a5c', at: 0.06 }];
  const bw = tall ? 180 : 230;
  return (
    <div className="absolute inset-0 flex flex-col items-center" style={{ opacity: clamp01(k * 2) }}>
      <div className="tt-title tt-grad mt-6" style={{ fontSize: tall ? 44 : 58, ...pop(k) }}>{t('Champions', 'Campeones')}</div>
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-center gap-4">
        {top.map(({ p, v, place, col, at }) => {
          const g = easeOut(c.p('win', at, at + 0.22));
          return (
            <div key={p.name} className="flex flex-col items-center" style={{ width: bw }}>
              <div className="flex flex-col items-center" style={pop(c.p('win', at + 0.12, at + 0.28))}><Avatar name={p.name} color={p.color} size={place === 1 ? 84 : 66} /><div className="mt-3 text-[26px] leading-none font-black">{p.name}</div><div className="tt-mono text-[36px] leading-none" style={{ color: col }}>{v}</div></div>
              <div className="tt-title mt-2 grid w-full place-items-start justify-center overflow-hidden rounded-t-[14px] border-[3px] border-b-0 border-[#14120c] pt-3 text-[58px] text-[#14120c]" style={{ height: h * [0.42, 0.28, 0.19][place - 1]! * g, background: `linear-gradient(180deg, ${col}, ${col}aa 45%, #2d3128)` }}>{place}</div>
            </div>
          );
        })}
      </div>
      {!tall && <div className="absolute bottom-5 left-5"><Mascot mood="party" size={104} /></div>}
      <Confetti t={c.p('win', 0.3, 1)} />
    </div>
  );
}
/** Confetti worked out from the time (the game's own falls by itself and cannot go back). */
function Confetti({ t: k }: { t: number }) {
  if (k <= 0) return null;
  return <>{Array.from({ length: 44 }, (_, i) => {
    const r = (m: number) => { const v = Math.sin(i * 78.233 + m * 37.7) * 43758.5453; return v - Math.floor(v); };
    const y = (r(1) * 60 + k * (110 + r(2) * 90)) % 125 - 12;
    return <span key={i} className="absolute rounded-[2px]" style={{ left: `${r(3) * 100}%`, top: `${y}%`, width: 9 + r(4) * 8, height: 12 + r(5) * 10, background: ['#ff5b3a', '#ffb627', '#f7e9c3', '#4ef28b', '#3fd6cf', '#a9b8ff', '#ff8fb1'][i % 7], transform: `rotate(${r(6) * 360 + k * 900 * (r(7) - 0.5)}deg)`, opacity: clamp01(k * 8) }} />;
  })}</>;
}

/* ------------------------------------------------------------------ the whole scene */
/** Who the picture looks at: −1 the phone, 1 the big screen, 0 both. */
function focus(c: Clock): number {
  const go: [string, number, number, number][] = [['send', 0.3, 0.5, 0.35], ['spin', 0, 0.12, 1], ['cards', 0.6, 0.8, 0.2], ['vote', 0, 0.12, -1], ['points', 0, 0.1, 0.35], ['choice', 0, 0.14, 1]];
  let f = -1;
  for (const [id, a, b, to] of go) f = lerp(f, to, easeInOut(c.p(id, a, b)));
  return f;
}

function makeScene(set: TruthsSet) {
  return function TruthsScene({ c, wide }: SceneProps) {
    const f = focus(c), toScreen = clamp01(f), toPhone = clamp01(-f), n = set.truths + set.lies;
    // where the two devices are
    const sw = wide ? 1090 : 696, sh = wide ? 760 : 640;
    const up = clamp01((f + 1) / 1.2); // upright phone: one device at a time, the other one small or away
    const phone = wide
      ? { x: lerp(38, 14, toScreen) + 82 * toPhone, y: 40, s: 1 + 0.06 * toPhone - 0.1 * toScreen, o: 1 - 0.3 * toScreen }
      : { x: 160, y: lerp(90, 418, up), s: lerp(1.16, 0.42, up), o: 1 };
    const screen = wide
      ? { x: lerp(490, 470, toScreen), y: 34, s: 0.96 - 0.1 * toPhone + 0.04 * toScreen, o: 1 - 0.45 * toPhone }
      : { x: 12, y: lerp(-660, 12, up), s: 1, o: 1 };
    // a point of the phone's screen → the scene
    const inPhone = (x: number, y: number) => ({ x: phone.x + PH.w / 2 + (x + 13 - PH.w / 2) * phone.s, y: phone.y + PH.h / 2 + (y + 13 - PH.h / 2) * phone.s });
    const ps = phoneState(c, set);
    const sendAt = inPhone(187, ps.send - ps.scroll + 38);
    const core = { x: screen.x + sw / 2, y: screen.y + sh / 2 };
    // the hand: presses Send, then marks each lie
    const rowH = voteRow(n), spots = lieSpots(set.truths, set.lies);
    let hand: { x: number; y: number; o: number; press: number } | null = null;
    if (c.on('send') && c.p('send', 0, 0.36) < 1) hand = { x: sendAt.x + lerp(150, 0, easeOut(c.p('send', 0, 0.12))), y: sendAt.y + lerp(190, 0, easeOut(c.p('send', 0, 0.12))), o: Math.min(c.p('send', 0, 0.05), 1 - c.p('send', 0.28, 0.36)), press: c.p('send', 0.13, 0.26) };
    else if (c.on('vote') && c.b('vote', 1, 1.05, 1.3) < 1) {
      const at = spots.map((i) => inPhone(250, VOTE_TOP + i * (rowH + 10) + rowH * 0.55));
      let x = at[0]!.x + 120, y = at[0]!.y + 260, press = 0;
      at.forEach((p, i) => { const [a, b] = tapAt(i, set.lies), m = easeInOut(c.b('vote', i ? 1 : 0, i ? a - 0.2 : 0.2, i ? a : 1.15)); x = lerp(x, p.x, m); y = lerp(y, p.y, m); const k = c.b('vote', 1, a, b + 0.08); if (k > 0 && k < 1) press = k; });
      hand = { x, y, press, o: Math.min(c.p('vote', 0, 0.05), 1 - c.b('vote', 1, 1.05, 1.3)) };
    }
    const mine = [...ANA_T.slice(0, set.truths).map((s) => ({ s, col: TRUTH })), ...ANA_L.slice(0, set.lies).map((s) => ({ s, col: LIE }))];
    return (
      <div className="tt absolute inset-0" style={{ background: 'transparent' }}>
        <At x={screen.x} y={screen.y} w={sw} h={sh} s={screen.s} o={screen.o} z={1}><Screen c={c} set={set} w={sw} h={sh} /></At>
        {wide && <Tag x={screen.x + sw / 2} y={screen.y + sh / 2 + (sh / 2) * screen.s + 18} o={screen.o} icon={<Tv size={24} />} text={t('Big screen', 'Pantalla grande')} />}
        <At x={phone.x} y={phone.y + lerp(60, 0, easeOut(c.p('truths', 0, 0.12)))} w={PH.w} h={PH.h} s={phone.s} o={phone.o * clamp01(c.p('truths', 0, 0.08) * 2)} z={2}><Phone c={c} set={set} /></At>
        {wide && <Tag x={phone.x + PH.w + 104} y={26} o={toPhone * 0.9} icon={<Smartphone size={24} />} text={t('Your phone', 'Tu celular')} />}
        {/* the sentences fly from the phone to the sphere, turning into tiles of Ana's colour */}
        {mine.map(({ s, col }, i) => {
          const a = 0.26 + (i / n) * 0.3, k = c.p('send', a, a + 0.34);
          if (k <= 0 || k >= 1) return null;
          const e = easeInOut(k), from = inPhone(187, 200 + (i % 5) * 105), x = lerp(from.x, core.x, e), y = lerp(from.y, core.y, e) - Math.sin(Math.PI * e) * (wide ? 170 : 40), small = ramp(k, 0.5, 1);
          return (
            <div key={i} className="absolute top-0 left-0" style={{ transform: `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${lerp(1, 0.25, small)}) rotate(${e * 200 * (i % 2 ? 1 : -1) * small}deg)`, zIndex: 60, opacity: Math.min(1, k * 8, (1 - k) * 7) }}>
              <div className="grid place-items-center text-center font-extrabold" style={{ width: lerp(330, 110, small), height: lerp(74, 124, small), padding: '0 14px', fontSize: 21, lineHeight: 1.1, color: small > 0.3 ? 'transparent' : '#f7eed6', overflow: 'hidden', borderRadius: 16, background: small > 0 ? ANA.color : '#12180f', boxShadow: `inset 0 0 0 4px ${small > 0 ? ANA.color : col}, 0 0 46px ${small > 0 ? ANA.color : col}`, clipPath: small > 0 ? `polygon(50% 0, 100% ${25 * small}%, 100% ${100 - 25 * small}%, 50% 100%, 0 ${100 - 25 * small}%, 0 ${25 * small}%)` : undefined }}>{s}</div>
            </div>
          );
        })}
        {hand && <Hand {...hand} color="#ffd36b" />}
      </div>
    );
  };
}
function Tag({ x, y, o, icon, text }: { x: number; y: number; o: number; icon: React.ReactNode; text: string }) {
  return <div className="absolute top-0 left-0" style={{ transform: `translate(${x}px, ${y}px) translateX(-50%)`, opacity: o, zIndex: 3 }}><div className="tt-label flex items-center gap-2 whitespace-nowrap" style={{ fontSize: 28 }}>{icon} {text}</div></div>;
}

export function TruthsTutorial({ truths, lies, voteS, onClose }: TruthsSet & { onClose: () => void }) {
  const { steps, Scene } = useMemo(() => ({ steps: truthsSteps({ truths, lies, voteS }), Scene: makeScene({ truths, lies, voteS }) }), [truths, lies, voteS]);
  return (
    <>
      <style>{CSS}</style>
      <Tutorial steps={steps} Scene={Scene} theme={THEME} onClose={onClose} label={t('Tutorial: how to play Two Truths and a Lie', 'Tutorial: cómo jugar Two Truths and a Lie')}
        title={<div className="tt flex items-center gap-4" style={{ background: 'transparent' }}><div className="tt-title tt-grad text-[19px] whitespace-nowrap md:text-[30px]">Two Truths <span style={{ color: '#ffb627' }}>&amp;</span> a <span style={{ color: LIE }}>Lie</span></div><span className="tt-label hidden md:inline">{t('How to play', 'Cómo se juega')}</span></div>} />
    </>
  );
}
