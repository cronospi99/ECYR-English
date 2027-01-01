/* Two Truths & a Lie — the student's phone: write the truths (green) and lies (red), watch the big
   screen while the sphere spins, vote for the lie, see +100 / −50 and the final place. */
import { useEffect, useRef, useState } from 'react';
import { Check, Eye, Lock, Maximize, MessagesSquare, Minimize, Pencil, Send, Trophy, Wifi, WifiOff } from 'lucide-react';
import { cn } from '@/lib/cn';
import { t, useGameLang } from '@/lib/gameLang';
import { useClient } from '@/components/ui/LiveKit';
import { GameLangToggle } from '@/components/GameLangToggle';
import { useCountPlay } from '@/features/games/useCountPlay';
import { LOSE, SENT_MAX, WIN, colorOf, sentenceProblem, cleanSentence, type TruthsClient } from './live';
import { buzz, openSound, play, unlock } from './audio';
import { Avatar, Btn, Confetti, LIE, Shell, TRUTH, clock, opt, useTicker } from './ui';
import { enterFullscreen, exitFullscreen, fullscreenSupported, useFullscreenState } from '@/components/game/GameStage';
import { Mascot } from './Mascot';

export function PhoneScreen({ client }: { client: TruthsClient }) {
  useGameLang();
  useClient(client);
  useCountPlay('two-truths-colombia', 'Two Truths & a Lie');
  useEffect(() => {
    client.onPhase = (ph) => {
      if (ph === 'vote') { play('cards'); buzz(40); }
      if (ph === 'spin') buzz([30, 40, 30]);
      if (ph === 'reveal') {
        const d = client.me.delta;
        if (client.me.author) play('reveal');
        else if (d > 0) { play('win'); buzz([60, 40, 120]); }
        else if (d < 0) { play('lose'); buzz(220); }
      }
      if (ph === 'podium') play('podium');
    };
    return () => { client.onPhase = null; };
  }, [client]);
  useEffect(() => openSound(true), []);
  useEffect(() => { const go = () => unlock(); window.addEventListener('pointerdown', go, { once: true }); return () => window.removeEventListener('pointerdown', go); }, []);
  useEffect(() => { requestAnimationFrame(() => window.dispatchEvent(new Event('app:ready'))); }, []);

  const me = client.mine;
  const ph = client.phase;
  const c = colorOf(me?.color ?? 0);
  let body: React.ReactNode;
  if (!client.pub) body = <Waiting title={t('Connecting…', 'Conectando…')} text={t('Looking for the teacher’s screen.', 'Buscando la pantalla del profe.')} />;
  else if (ph === 'lobby') body = <Waiting title={t(`You're in, ${client.name}!`, `¡Ya estás, ${client.name}!`)} text={t('Look at the big screen. The game starts soon.', 'Mira la pantalla grande. El juego empieza pronto.')} color={c} />;
  else if (ph === 'podium') body = <Final client={client} />;
  // writing, or arriving late with nothing sent yet
  else if (ph === 'write' || !client.me.sent) body = <Write client={client} />;
  else if (ph === 'spin') body = <Spin client={client} />;
  else if (ph === 'vote') body = <Vote client={client} />;
  else body = <Reveal client={client} />;

  return (
    <Shell>
      <div className="relative flex h-full flex-col">
        <header className="flex items-center gap-2.5 px-4 pt-3 pb-2">
          <Avatar name={client.name} color={c} size={34} />
          <div className="min-w-0 flex-1 leading-tight">
            <div className="truncate text-[16px] font-black">{client.name}</div>
            <div className="text-[12px] font-bold text-[#f4ead0]/70">{t('Room', 'Sala')} {client.code}</div>
          </div>
          {me && ph !== 'lobby' && ph !== 'write' && <div className="tt-crt tt-mono px-2.5 text-[24px] leading-[1.25]">{me.score}</div>}
          {client.net === 'open' ? <Wifi size={17} style={{ color: TRUTH }} aria-label={t('Connected', 'Conectado')} /> : <WifiOff size={17} style={{ color: LIE }} aria-label={t('Reconnecting', 'Reconectando')} />}
          <PhoneFullscreen />
          <GameLangToggle className="h-10" />
        </header>
        <main className="tt-scroll relative min-h-0 flex-1 px-4 pb-5">{body}</main>
      </div>
    </Shell>
  );
}

/** Full screen on the phone (Android and others; iPhone's browser has none, so the button hides). */
function PhoneFullscreen() {
  const full = useFullscreenState();
  if (!fullscreenSupported()) return null;
  const label = full ? t('Exit full screen', 'Salir de pantalla completa') : t('Full screen', 'Pantalla completa');
  return (
    <button type="button" onClick={() => (full ? exitFullscreen() : enterFullscreen())} aria-pressed={full} title={label} aria-label={label}
      className={cn('grid h-10 w-10 place-items-center rounded-xl', full ? 'tt-glass text-[#f4ead0]/90' : 'bg-[#ffb627] text-[#1d160a]')}>
      {full ? <Minimize size={18} /> : <Maximize size={18} />}
    </button>
  );
}

function Waiting({ title, text, color }: { title: string; text: string; color?: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 text-center">
      <div className="relative grid place-items-center">
        <span className="absolute h-40 w-40 rounded-full" style={{ background: `radial-gradient(circle, ${color ?? '#ffb627'}55, transparent 68%)` }} />
        <Mascot mood="happy" size={130} />
      </div>
      <div className="tt-glass tt-in w-full max-w-[420px] px-5 py-4">
        <div className="tt-title tt-grad text-[28px]">{title}</div>
        <div className="mt-2 text-[16px] font-semibold text-[#f4ead0]">{text}</div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ write */
const EXAMPLES_T = ['I have two dogs at home.', 'My favorite food is pizza.', 'I was born in December.', 'I can play the guitar.', 'I have never been to the beach.', 'I wake up at 5 a.m. every day.'];
const EXAMPLES_L = ['I have met a famous singer.', 'I can speak four languages.', 'I have a pet snake.'];

function Write({ client }: { client: TruthsClient }) {
  const set = client.pub!.set;
  const me = client.me;
  const [truths, setTruths] = useState<string[]>(() => Array.from({ length: set.truths }, (_, i) => me.truths[i] ?? ''));
  const [lies, setLies] = useState<string[]>(() => Array.from({ length: set.lies }, (_, i) => me.lies[i] ?? ''));
  const [editing, setEditing] = useState(!me.sent);
  const [tried, setTried] = useState(false);
  // "Sending…" lasts exactly until the teacher's screen answers (the client retries and gives up by itself)
  const busy = client.sending;
  const saved = useRef(client.saved);
  // the teacher changed how many before anyone sent
  useEffect(() => { setTruths((a) => Array.from({ length: set.truths }, (_, i) => a[i] ?? '')); }, [set.truths]);
  useEffect(() => { setLies((a) => Array.from({ length: set.lies }, (_, i) => a[i] ?? '')); }, [set.lies]);
  // every time the sentences are taken (the first send and every edit): sound and back to "On the sphere!"
  useEffect(() => {
    if (client.saved === saved.current) return;
    saved.current = client.saved;
    play('sent'); buzz([30, 30, 60]); setEditing(false);
  }, [client.saved]);

  const all = [...truths, ...lies].map(cleanSentence);
  const probs = all.map((s) => sentenceProblem(s));
  const dup = all.map((s, i) => !!s && all.findIndex((x) => x.toLowerCase() === s.toLowerCase()) !== i);
  const ok = probs.every((p) => !p) && !dup.some(Boolean);
  const late = client.phase !== 'write';
  const submit = () => {
    setTried(true);
    if (!ok) { buzz(80); return; }
    if (busy) return;
    client.send(truths, lies);
  };

  if (me.sent && !editing) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-5 text-center">
        <div className="tt-pop relative grid h-36 w-36 place-items-center">
          <span className="absolute inset-0 rounded-full" style={{ background: `radial-gradient(circle, ${TRUTH}55, transparent 65%)`, animation: 'tt-burst 1.6s ease-out infinite' }} />
          <span className="grid h-24 w-24 place-items-center rounded-full" style={{ background: TRUTH, boxShadow: `0 0 40px ${TRUTH}` }}><Check size={56} strokeWidth={3.5} className="text-[#032217]" /></span>
        </div>
        <div className="tt-in">
          <div className="tt-title text-[30px]">{t('On the sphere!', '¡En la esfera!')}</div>
          <div className="mt-2 text-[16px] font-semibold text-[#f4ead0]/90">{late ? t('Your round comes at the end. Vote in the others!', 'Tu ronda va al final. ¡Vota en las demás!') : t('Look at the big screen while the others finish.', 'Mira la pantalla grande mientras los demás terminan.')}</div>
        </div>
        {!late && <Btn tone="ghost" onClick={() => setEditing(true)}><Pencil size={17} /> {t('Edit my sentences', 'Editar mis frases')}</Btn>}
      </div>
    );
  }
  const err = me.err === 'locked' ? t('The game already started, so your sentences are locked.', 'El juego ya empezó, tus frases quedaron fijas.')
    : me.err === 'repeat' ? t('Each sentence has to be different.', 'Cada frase tiene que ser distinta.')
    : me.err === 'invalid' ? t('Check your sentences and send again.', 'Revisa tus frases y envía otra vez.')
    : me.err === 'noanswer' ? t('The teacher’s screen didn’t answer. Check your connection and send again.', 'La pantalla del profe no respondió. Revisa tu conexión y envía otra vez.') : '';
  const field = (kind: 'truth' | 'lie', i: number) => {
    const val = kind === 'truth' ? truths[i]! : lies[i]!;
    const idx = kind === 'truth' ? i : set.truths + i;
    const prob = tried && (probs[idx] || dup[idx]);
    const color = kind === 'truth' ? TRUTH : LIE;
    const ph = kind === 'truth' ? EXAMPLES_T[(i + client.name.length) % EXAMPLES_T.length]! : EXAMPLES_L[(i + client.name.length) % EXAMPLES_L.length]!;
    const label = kind === 'truth' ? `${t('Truth', 'Verdad')} ${set.truths > 1 ? i + 1 : ''}` : `${t('Lie', 'Mentira')} ${set.lies > 1 ? i + 1 : ''}`;
    const id = `tt-${kind}-${i}`;
    return (
      <div key={id} className="tt-in" style={{ animationDelay: `${idx * 0.06}s` }}>
        <label htmlFor={id} className="mb-1.5 flex items-center gap-2 text-[13px] font-black tracking-wider uppercase" style={{ color }}>
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: color, boxShadow: `0 0 10px ${color}` }} />{label}
          <span className="ml-auto text-[11.5px] font-bold text-[#f4ead0]/70 normal-case tabular-nums">{val.length}/{SENT_MAX}</span>
        </label>
        <textarea id={id} rows={2} maxLength={SENT_MAX} value={val} placeholder={`${t('e.g.', 'ej.')} ${ph}`} enterKeyHint="next" autoCapitalize="sentences"
          onChange={(e) => { const v = e.target.value.replace(/\n/g, ' '); if (kind === 'truth') setTruths((a) => a.map((x, k) => (k === i ? v : x))); else setLies((a) => a.map((x, k) => (k === i ? v : x))); }}
          className={cn('tt-field', kind === 'truth' ? 'tt-truth' : 'tt-lie', prob && 'ring-2 ring-[#ffd166]')} aria-invalid={!!prob} />
        {prob && <div className="mt-1 text-[13px] font-bold text-[#ffd166]">{dup[idx] ? t('Same as another sentence.', 'Igual a otra frase.') : probs[idx] === 'english' ? t('Write it in English.', 'Escríbela en inglés.') : t('Write a full sentence (at least 3 words).', 'Escribe una frase completa (mínimo 3 palabras).')}</div>}
      </div>
    );
  };
  return (
    <div className="mx-auto flex max-w-[520px] flex-col gap-4 pt-1">
      <div className="tt-in">
        <div className="tt-title text-[27px]">{t('About you, in English', 'Sobre ti, en inglés')}</div>
        <div className="mt-1 text-[14.5px] font-semibold text-[#f4ead0]/82">
          {t('Write', 'Escribe')} <b style={{ color: TRUTH }}>{set.truths} {t(set.truths === 1 ? 'true sentence' : 'true sentences', set.truths === 1 ? 'frase verdadera' : 'frases verdaderas')}</b> {t('and', 'y')} <b style={{ color: LIE }}>{set.lies} {t(set.lies === 1 ? 'lie' : 'lies', set.lies === 1 ? 'mentira' : 'mentiras')}</b>. {t('Make the lie believable!', '¡Haz que la mentira sea creíble!')}
        </div>
        {late && <div className="mt-2 rounded-xl bg-[#ffd166]/15 px-3 py-2 text-[13.5px] font-bold text-[#ffd166]">{t('The game has started: send yours and your round joins at the end.', 'El juego ya empezó: envía las tuyas y tu ronda entra al final.')}</div>}
      </div>
      {truths.map((_, i) => field('truth', i))}
      {lies.map((_, i) => field('lie', i))}
      {err && <div className="rounded-xl border-2 border-[#ff5b3a] bg-[#ff5b3a]/15 px-3 py-2 text-[15px] font-bold text-[#ffb3a3]">{err}</div>}
      <Btn className="mt-1 h-14 text-[18px]" onClick={submit} disabled={busy}><Send size={19} /> {busy ? t('Sending…', 'Enviando…') : t('Send to the sphere', 'Enviar a la esfera')}</Btn>
      {me.sent && !late && !busy && (
        <Btn tone="ghost" onClick={() => { setTruths(Array.from({ length: set.truths }, (_, i) => me.truths[i] ?? '')); setLies(Array.from({ length: set.lies }, (_, i) => me.lies[i] ?? '')); setTried(false); setEditing(false); }}>
          <Check size={17} /> {t('Keep my sentences as they were', 'Dejar mis frases como estaban')}
        </Btn>
      )}
      <div className="text-center text-[12.5px] font-semibold text-[#f4ead0]/70">{t('Nobody sees which ones are lies until the reveal.', 'Nadie ve cuáles son mentiras hasta el final.')}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ spin */
function Spin({ client }: { client: TruthsClient }) {
  const r = client.pub!.round;
  const mine = client.me.author;
  return (
    <div className="flex h-full flex-col items-center justify-center gap-6 text-center">
      <Mascot mood={mine ? 'sly' : 'wow'} size={140} />
      <div className="tt-glass tt-in w-full max-w-[420px] px-5 py-4">
        {mine ? (
          <>
            <div className="tt-title text-[30px]">{t("It's your round!", '¡Es tu ronda!')}</div>
            <div className="mt-2 text-[16px] font-semibold text-[#f4ead0]/90">{t('Keep a poker face. Don’t give it away!', 'Pon cara de póker. ¡No lo reveles!')}</div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-center gap-2 text-[15px] font-extrabold text-[#f4ead0]/82"><Eye size={18} /> {t('Look at the big screen', 'Mira la pantalla grande')}</div>
            <div className="tt-title mt-2 text-[30px]">{r?.authorName ?? ''}</div>
            <div className="mt-1 text-[16px] font-semibold text-[#f4ead0]/90">{t('Get ready to find the lie…', 'Prepárate para encontrar la mentira…')}</div>
          </>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ vote */
function Vote({ client }: { client: TruthsClient }) {
  useTicker(250);
  const pub = client.pub!, r = pub.round, me = client.me;
  if (!r) return null;
  const left = client.left(), total = pub.set.voteS * 1000;
  const bar = (
    <div className="tt-crt h-3 p-[2px]">
      <div className="h-full rounded-full transition-[width] duration-200 ease-linear" style={{ width: `${(left / total) * 100}%`, background: left < 5500 ? LIE : TRUTH }} />
    </div>
  );
  if (me.author) {
    const lies = new Set(client.me.lies.map((s) => s.toLowerCase()));
    return (
      <div className="mx-auto flex max-w-[520px] flex-col gap-3 pt-1">
        {bar}
        <div className="tt-in text-center">
          <div className="tt-title text-[26px]">{t('Your sentences', 'Tus frases')}</div>
          <div className="mt-1 text-[14.5px] font-semibold text-[#f4ead0]/82">{t('The class is voting. Only you can see the lie.', 'La clase está votando. Solo tú ves la mentira.')}</div>
        </div>
        {r.sents.map((s, i) => {
          const lie = lies.has(s.toLowerCase());
          return (
            <div key={i} className="tt-in flex items-start gap-3 rounded-2xl p-4" style={{ background: `${lie ? LIE : TRUTH}1c`, boxShadow: `inset 0 0 0 2px ${lie ? LIE : TRUTH}77`, animationDelay: `${i * 0.08}s` }}>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-[18px] font-black text-[#0b0b22]" style={{ background: opt(i).c }}>{opt(i).letter}</span>
              <span className="flex-1 text-[17px] font-bold">{s}</span>
              <span className="text-[12px] font-black tracking-wider" style={{ color: lie ? LIE : TRUTH }}>{lie ? t('LIE', 'MENTIRA') : t('TRUE', 'VERDAD')}</span>
            </div>
          );
        })}
        <div className="text-center text-[14px] font-bold text-[#f4ead0]/82">{pub.voted}/{pub.voters} {t('voted', 'votaron')}</div>
      </div>
    );
  }
  const need = Math.max(1, r.need ?? 1), n = r.sents.length, many = n > 4;
  const marked = me.vote.length;
  return (
    <div className="mx-auto flex h-full max-w-[520px] flex-col gap-3 pt-1">
      {bar}
      <div className="tt-in flex items-baseline justify-between gap-3">
        <div className="tt-title text-[26px]">{need > 1 ? t(`Find the ${need} lies`, `Encuentra las ${need} mentiras`) : t('Which one is the lie?', '¿Cuál es la mentira?')}</div>
        <div className="text-[22px] font-black tabular-nums" style={{ color: left < 5500 ? LIE : '#fff' }}>{Math.ceil(left / 1000)}</div>
      </div>
      {need > 1 && (
        <div className="tt-in -mt-1 flex items-center gap-2 text-[14px] font-bold text-[#f4ead0]/90" aria-live="polite">
          {Array.from({ length: need }, (_, k) => <span key={k} className="h-3 w-3 rounded-full border-2 border-[#14120c]" style={{ background: k < marked ? '#ffb627' : 'rgba(255,255,255,.15)' }} />)}
          <span>{t(`${marked} of ${need} marked`, `${marked} de ${need} marcadas`)}</span>
        </div>
      )}
      <div className={cn('flex flex-1 flex-col pb-2', many ? 'gap-2' : 'gap-3')}>
        {r.sents.map((s, i) => {
          const o = opt(i), on = me.vote.includes(i);
          return (
            <button key={i} type="button" onClick={() => { client.toggle(i); play('tap'); buzz(25); }} aria-pressed={on}
              className={cn('tt-card-in relative flex flex-1 items-center gap-3 text-left transition-[transform,box-shadow,background] duration-200 active:scale-[.98]', many ? 'min-h-[62px] rounded-[18px] p-3' : 'min-h-[84px] rounded-[22px] p-4')}
              style={{ animationDelay: `${i * (many ? 0.06 : 0.1)}s`, background: on ? `linear-gradient(150deg, ${o.c}55, ${o.c}1f)` : 'rgba(255,255,255,.06)', boxShadow: on ? `0 0 0 3px ${o.c}, 0 0 34px ${o.glow}` : `inset 0 0 0 2px ${o.c}66` }}>
              <span className={cn('grid shrink-0 place-items-center rounded-2xl font-black text-[#0b0b22]', many ? 'h-10 w-10 text-[20px]' : 'h-12 w-12 text-[24px]')} style={{ background: o.c }}>{o.letter}</span>
              <span className={cn('flex-1 leading-snug font-bold', many ? 'text-[16px]' : 'text-[17.5px]')}>{s}</span>
              {on && <span className="tt-pop grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-[#14120c] bg-[#ffb627]"><Check size={20} strokeWidth={3.5} className="text-[#14120c]" /></span>}
            </button>
          );
        })}
      </div>
      <div className="text-center text-[13px] font-semibold text-[#f4ead0]/70">
        {marked >= need ? t('Vote saved. You can change it until time runs out.', 'Voto guardado. Puedes cambiarlo hasta que acabe el tiempo.')
          : need > 1 ? t(`Each lie found: +${WIN} · Each truth marked or no vote: ${LOSE}`, `Cada mentira encontrada: +${WIN} · Cada verdad marcada o sin voto: ${LOSE}`)
          : t(`Right: +${WIN} · Wrong or no vote: ${LOSE}`, `Acierto: +${WIN} · Fallo o sin voto: ${LOSE}`)}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ reveal */
function Reveal({ client }: { client: TruthsClient }) {
  const pub = client.pub!, r = pub.round, me = client.me, mine = client.mine;
  if (!r) return null;
  const lies = r.lies ?? [], need = Math.max(1, r.need ?? 1);
  const voters = Math.max(pub.voters, 0);
  // the author: how many classmates found each lie
  const found = lies.length ? Math.max(...lies.map((i) => r.votes[i] ?? 0)) : 0;
  const hits = me.vote.filter((i) => lies.includes(i)).length;
  const d = me.delta;
  const good = d > 0, bad = d < 0;
  const col = me.author ? '#ffb627' : good ? TRUTH : bad ? LIE : '#9aa0c8';
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 text-center">
      {good && <Confetti n={40} />}
      <div className="tt-pop relative grid h-44 w-44 place-items-center">
        <span className="absolute inset-0 rounded-full" style={{ background: `radial-gradient(circle, ${col}66, transparent 65%)`, animation: 'tt-burst 1.8s ease-out infinite' }} />
        <span className="tt-title text-[60px]" style={{ color: col, textShadow: '4px 4px 0 #14120c' }}>{me.author ? '★' : d > 0 ? `+${d}` : d < 0 ? `${d}` : '0'}</span>
      </div>
      <div className="tt-in">
        <div className="tt-title tt-grad text-[28px]">
          {me.author
            ? need > 1 ? t(`Up to ${found} of ${voters} found one of your lies`, `Hasta ${found} de ${voters} encontraron una de tus mentiras`) : t(`${found} of ${voters} found your lie`, `${found} de ${voters} encontraron tu mentira`)
            : me.vote.length === 0 ? t('No vote this time', 'No votaste esta vez')
            : need > 1 ? t(`You found ${hits} of ${need} lies`, `Encontraste ${hits} de ${need} mentiras`)
            : good ? t('You found the lie!', '¡Encontraste la mentira!') : t('That one was true!', '¡Esa era verdad!')}
        </div>
      </div>
      {lies.length > 0 && (
        <div className="tt-in w-full max-w-[480px] tt-glass p-4 text-left" style={{ borderColor: LIE, animationDelay: '.2s' }}>
          <div className="tt-mono mb-1 text-[20px] tracking-[0.12em]" style={{ color: LIE }}>{lies.length > 1 ? t('THE LIES', 'LAS MENTIRAS') : t('THE LIE', 'LA MENTIRA')}</div>
          <ul className="grid gap-1.5">
            {lies.map((i) => <li key={i} className="text-[17px] font-bold text-[#f7eed6]"><b style={{ color: opt(i).c }}>{opt(i).letter}.</b> {r.sents[i]}</li>)}
          </ul>
        </div>
      )}
      {pub.discuss && <DiscussBanner client={client} />}
      {mine && <div className="text-[16px] font-bold text-[#f4ead0]/90"><Trophy size={17} className="mr-1 inline text-[#ffd166]" />{t('Score', 'Puntos')} <b className="tabular-nums text-[#f4ead0]">{mine.score}</b> · #{client.rank()}</div>}
    </div>
  );
}

/** While the teacher holds Discussion Time: the phone says so and keeps the results on screen. */
function DiscussBanner({ client }: { client: TruthsClient }) {
  useTicker(500);
  return (
    <div className="tt-pop w-full max-w-[480px] tt-glass flex items-center gap-3 p-3.5 text-left" style={{ borderColor: '#3fd6cf', boxShadow: '0 0 0 2px #3fd6cf55, 4px 4px 0 #14120c' }} role="status">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-[#14120c] bg-[#3fd6cf] text-[#04201f]"><MessagesSquare size={22} /></span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2"><span className="tt-onair text-[14px]" aria-hidden /><span className="tt-title text-[20px] text-[#a8fff8]">Discussion Time</span></div>
        <div className="mt-0.5 text-[14px] font-semibold text-[#f4ead0]/90">{t('Talk with your class: why did you choose those answers?', 'Habla con tu clase: ¿por qué elegiste esas respuestas?')}</div>
      </div>
      <span className="tt-mono text-[22px] tabular-nums text-[#b6ffc8]">{clock(client.discussMs())}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ podium */
function Final({ client }: { client: TruthsClient }) {
  const rank = client.rank(), mine = client.mine;
  const medal = ['#ffd166', '#e3e8f0', '#e59a5c'][rank - 1];
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
      {rank > 0 && rank <= 3 && <Confetti />}
      <Mascot mood={rank > 0 && rank <= 3 ? 'party' : 'happy'} size={110} />
      <div className="tt-label">{t('Final place', 'Puesto final')}</div>
      <div className="tt-pop tt-title text-[104px]" style={{ color: medal ?? '#f4ead0', textShadow: '6px 6px 0 #14120c, 0 0 40px rgba(255,182,39,.35)' }}>#{rank || '–'}</div>
      <div className="tt-crt tt-mono px-4 text-[32px] leading-[1.2]">{mine?.score ?? 0} {t('points', 'puntos')}</div>
      <div className="flex items-center gap-2 text-[14px] font-semibold text-[#f4ead0]/70"><Lock size={15} /> {t('Wait for the teacher to start again.', 'Espera a que el profe empiece otra vez.')}</div>
    </div>
  );
}
