/**
 * Border Hop — modo "Travel rules" (can, should, must). Antes era el módulo aparte "Earth Modals Explorer": ahora los
 * países más visitados se iluminan en el planeta de Border Hop; al tocar uno se abre su tarjeta con las reglas y los
 * consejos de viaje (can / should / must, EN + ES) y un mini-reto. Contenido en ./data/modals.ts.
 * Mismo estilo y mismas clases que las rutas (bx-play, bx-side, bx-card, bx-ch…).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, VolumeX, X, Music } from 'lucide-react';
import { FullscreenButton, useGameFullscreen } from '@/components/game/GameStage';
import { AppIcon } from '@/components/icons';
import { sfx, sfxEnabled } from '@/features/events/audio';
import { soundtrackHit } from '@/features/events/soundtracks';
import { Confetti } from '@/features/events/ui';
import { cn } from '@/lib/cn';
import { t } from '@/lib/gameLang';
import { speak, stopSpeaking } from '@/lib/speech';
import { useProgress } from '@/store/progress';
import type { Mark } from './game';
import { GlobeView } from './GlobeView';
import { Flag, loadInfo, useCountryInfo } from './Info';
import type { World } from './graph';
import { makeModalQuestion, MODAL_BY_CODE, MODAL_COUNTRIES, MODALS, type Modal, type ModalCountry } from './data/modals';

const SEEN_KEY = 'borderhop:travel-seen';
const ALL = MODAL_COUNTRIES.map((c) => c.code);
const ALL_SET: ReadonlySet<string> = new Set(ALL);

const LABEL: Record<Modal, { en: string; es: string; hint: [string, string]; color: string }> = {
  can: { en: 'Can', es: 'Can', hint: ['allowed or possible', 'permitido o posible'], color: '#22c55e' },
  should: { en: 'Should', es: 'Should', hint: ['good advice', 'buen consejo'], color: '#facc15' },
  must: { en: 'Must', es: 'Must', hint: ['a rule you have to follow', 'una regla que hay que cumplir'], color: '#f43f5e' },
};

function loadSeen(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((c): c is string => typeof c === 'string' && ALL_SET.has(c)) : [];
  } catch { return []; }
}

// ---------------------------------------------------------------------------------------- card

interface TravelCardProps { country: ModalCountry; seenBefore: boolean; onClose: () => void; onAnswer: (ok: boolean) => void }

function TravelCard({ country, seenBefore, onClose, onAnswer }: TravelCardProps) {
  const [tab, setTab] = useState<Modal>('can');
  const [q, setQ] = useState(() => makeModalQuestion(country));
  const [picked, setPicked] = useState<Modal | null>(null);
  const [wins, setWins] = useState(0);
  // same facts and flag as the cards of the route game (Singapore is only here: its flag, and the capital of modals.ts)
  const info = useCountryInfo(country.code);
  const iso = info?.iso ?? (country.code === '702' ? 'sg' : null);
  const close = useRef<HTMLButtonElement>(null);
  // the tap that opened the card ends with a "click" on whatever is under the finger: ignore the backdrop for a moment
  const born = useRef(performance.now());

  useEffect(() => { close.current?.focus({ preventScroll: true }); if (sfxEnabled()) sfx('whoosh'); return () => stopSpeaking(); }, []);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [onClose]);

  const choose = (m: Modal) => {
    if (picked) return;
    setPicked(m);
    const ok = m === q.modal;
    if (ok) setWins((n) => n + 1);
    onAnswer(ok);
    if (sfxEnabled() && !(ok && soundtrackHit('ok3'))) sfx(ok ? 'win' : 'reject');
  };
  const again = () => { setQ(makeModalQuestion(country, Math.random, q.sentence)); setPicked(null); };
  const rules = country.rules[tab];

  return (
    <div className="bx-ov" role="dialog" aria-modal="true" aria-labelledby="bx-cn" data-testid="bh-travel-card" data-code={country.code}>
      <div className="dim" onClick={() => { if (performance.now() - born.current > 450) onClose(); }} />
      <div className="in">
        <div className="bx-card travel">
          <div className="head">
            {iso && <Flag iso={iso} name={country.name} />}
            <div className="who">
              <div className="cn" id="bx-cn" data-testid="bh-travel-name">{country.name}</div>
              <div className="by">{t(`Capital: ${info?.capital ?? country.capital} · ${country.visitors} visitors a year`, `Capital: ${country.capitalEs} · ${country.visitors} visitantes al año`)}</div>
            </div>
            <span className={cn('bx-ribbon', seenBefore ? 'green' : 'yellow')}><span aria-hidden>{seenBefore ? '✓' : '★'}</span>{seenBefore ? t('Visited', 'Visitado') : t('New country!', '¡País nuevo!')}</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'calc(var(--k) * 1.4)', minWidth: 0 }}>
            <div className="bx-fact">
              <div className="lbl"><span aria-hidden><AppIcon name="suitcase" variant="toon" style={{ color: 'var(--yellow)' }} /></span>{t('Travel rules', 'Reglas de viaje')}</div>
              <p>{t(`Famous place: ${country.photo}.`, `Lugar famoso: ${country.photoEs}.`)}</p>
              <p style={{ fontSize: 'max(17px, calc(var(--k) * 1.25))', fontWeight: 500 }}>
                {t('Can = allowed or possible. Should = good advice. Must = a rule you have to follow.', 'Can = permitido o posible. Should = buen consejo. Must = una regla que hay que cumplir.')}
              </p>
            </div>

            <div className="bx-ch" data-testid="bh-travel-quiz" data-answer={picked ? q.modal : undefined}>
              <span className="tag">{t('Quick challenge', 'Mini reto')}</span>
              <div className="pr">{q.prompt.split('___').map((p, i, a) => <span key={i}>{p}{i < a.length - 1 && <span className="blank">&nbsp;{picked ? q.modal : '?'}&nbsp;</span>}</span>)}</div>
              <div className="bx-opts three">
                {MODALS.map((m) => {
                  const right = picked !== null && m === q.modal;
                  const wrong = picked === m && m !== q.modal;
                  return (
                    <button key={m} type="button" disabled={picked !== null} onClick={() => choose(m)} data-testid={`bh-travel-opt-${m}`}
                      className={cn('bx-opt', right && 'right', wrong && 'wrong', picked !== null && !right && !wrong && 'faded')}>{LABEL[m].en.toLowerCase()}</button>
                  );
                })}
              </div>
              {picked && (
                <>
                  <p className="bx-tip" data-testid="bh-travel-feedback">
                    {picked === q.modal
                      ? t(`Yes! "${q.modal}" is ${LABEL[q.modal].hint[0]}.`, `¡Sí! "${q.modal}" es ${LABEL[q.modal].hint[1]}.`)
                      : t(`Not this time. In ${country.name} this one is a "${q.modal}": ${LABEL[q.modal].hint[0]}.`, `Esta vez no. En ${country.nameEs} esta es un "${q.modal}": ${LABEL[q.modal].hint[1]}.`)}
                  </p>
                  <button type="button" className="ev-btn ghost" onClick={again} data-testid="bh-travel-again">{t('Another one', 'Otra pregunta')}</button>
                </>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'calc(var(--k) * 1.2)', minWidth: 0 }}>
            <div className="bx-seg" role="tablist" aria-label={t('Kind of rule', 'Tipo de regla')}>
              {MODALS.map((m) => (
                <button key={m} type="button" role="tab" aria-selected={tab === m} aria-pressed={tab === m} onClick={() => setTab(m)} data-testid={`bh-travel-tab-${m}`}>
                  <span aria-hidden style={{ display: 'inline-block', width: 12, height: 12, borderRadius: '50%', background: LABEL[m].color, border: '2px solid var(--ink)', marginRight: 8 }} />
                  {LABEL[m].en}
                </button>
              ))}
            </div>
            <ul className="bx-rules" data-testid="bh-travel-rules" data-modal={tab}>
              {rules.en.map((en, i) => (
                <li key={tab + i} className="bx-rule" style={{ '--mk': LABEL[tab].color } as React.CSSProperties}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="en">{en}</div>
                    <div className="es">{rules.es[i]}</div>
                  </div>
                  <button type="button" className="bx-say" style={{ borderColor: 'var(--ink)', color: 'var(--ink)' }} onClick={() => speak(en)} aria-label={t('Listen', 'Escuchar')}><Volume2 size={20} aria-hidden /></button>
                </li>
              ))}
            </ul>
          </div>

          <div className="bx-next" style={{ gridColumn: '1 / -1' }}>
            <button ref={close} type="button" className="ev-btn red" onClick={onClose} data-testid="bh-travel-close">{t('Back to the planet', 'Volver al planeta')}</button>
          </div>
        </div>
      </div>
      {wins > 0 && picked === q.modal && <Confetti count={35} seconds={1.6} burst />}
    </div>
  );
}

// ---------------------------------------------------------------------------------------- play

interface TravelProps { world: World; onMenu: () => void; music: boolean; toggleMusic: () => void; sound: boolean; toggleSound: () => void }

export function TravelPlay({ world, onMenu, music, toggleMusic, sound, toggleSound }: TravelProps) {
  useGameFullscreen();
  useEffect(() => { void loadInfo().catch(() => undefined); }, []);
  const [more, setMore] = useState(false);
  const [seen, setSeen] = useState<string[]>(loadSeen);
  const [open, setOpen] = useState<string | null>(null);
  const [wasSeen, setWasSeen] = useState(false);
  const stats = useRef({ opened: 0, asked: 0, right: 0 });

  const seenSet = useMemo(() => new Set(seen), [seen]);
  const marks = useMemo(() => new Map<string, Mark>(ALL.map((c) => [c, seenSet.has(c) ? 'green' : 'yellow'])), [seenSet]);
  const links = useMemo(() => [], []);
  const done = ALL.every((c) => seenSet.has(c));

  const openCountry = useCallback((code: string) => {
    if (!MODAL_BY_CODE.has(code)) return;
    setWasSeen(seenSet.has(code));
    setOpen(code);
    if (!seenSet.has(code)) {
      stats.current.opened++;
      const next = [...seen, code];
      setSeen(next);
      try { localStorage.setItem(SEEN_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    }
  }, [seen, seenSet]);

  // XP for this visit, once, when leaving (menu, back or closing the page)
  useEffect(() => () => {
    stopSpeaking();
    const s = stats.current;
    if (s.opened + s.asked < 3) return;
    const score = s.asked ? Math.round((s.right / s.asked) * 100) : undefined;
    useProgress.getState().award({ kind: 'game', title: 'Border Hop · Travel rules', skill: 'grammar', xp: Math.min(60, s.opened * 3 + s.right * 2), score, level: 'A2', ref: 'game:border-hop-travel' });
    stats.current = { opened: 0, asked: 0, right: 0 };
  }, []);

  const country = open ? MODAL_BY_CODE.get(open) ?? null : null;
  const pct = Math.round((seen.length / ALL.length) * 100);

  return (
    <div className="bx-play" data-testid="bh-play" data-mode="travel">
      <div className="bx-stage">
        <GlobeView world={world} marks={marks} newest={null} links={links} focus={ALL} pin={null} reveal={ALL_SET} onPick={openCountry} />
      </div>

      <div className="bx-ui">
        <div className="bx-hud">
          <div className="bx-top">
            <span className="bx-logo">BORDER HOP</span>
            <div className="bx-route" data-testid="bh-route">
              <span className="bx-place"><span aria-hidden className="bx-dot" style={{ background: '#facc15' }} />{t('Travel rules: can, should, must', 'Reglas de viaje: can, should, must')}</span>
            </div>
            <div className="bx-icons">
              <button type="button" className="bx-ib" aria-pressed={music} onClick={toggleMusic} aria-label={music ? t('Turn the music off', 'Apagar la música') : t('Turn the music on', 'Encender la música')}><Music size={22} aria-hidden /></button>
              <button type="button" className="bx-ib" aria-pressed={sound} onClick={toggleSound} aria-label={sound ? t('Turn the sounds off', 'Apagar los sonidos') : t('Turn the sounds on', 'Encender los sonidos')}>{sound ? <Volume2 size={22} aria-hidden /> : <VolumeX size={22} aria-hidden />}</button>
              <FullscreenButton bare className="bx-ib bx-fs" size={22} />
              <button type="button" className="bx-ib" onClick={onMenu} data-testid="bh-menu"><X size={22} aria-hidden /><span className="bx-ib-t">{t('Menu', 'Menú')}</span></button>
            </div>
          </div>
        </div>
        <div className="bx-legend-bar" aria-hidden>
          <span><span aria-hidden className="bx-dot" style={{ background: '#facc15' }} />{t('Tap to explore', 'Toca para explorar')}</span>
          <span><span aria-hidden className="bx-dot" style={{ background: '#22c55e' }} />{t('Visited', 'Visitado')}</span>
        </div>

        <aside className={cn('bx-side', more && 'more')} data-testid="bh-side">
          <div className="bx-panel bx-turn">
            <h3><span aria-hidden><AppIcon name="suitcase" variant="toon" style={{ color: 'var(--red)' }} /></span>{t('Countries visited', 'Países visitados')}</h3>
            <div className="bx-prog" role="progressbar" aria-valuemin={0} aria-valuemax={ALL.length} aria-valuenow={seen.length} data-testid="bh-travel-progress">
              <i style={{ width: `${pct}%` }} />
              <b>{seen.length} / {ALL.length}</b>
            </div>
            <p className="bx-small" style={{ margin: '8px 0 0' }}>
              {done
                ? t('You visited all of them! Tap any country to read it again.', '¡Visitaste todos! Toca un país para leerlo otra vez.')
                : t('Tap a glowing country on the planet to see what you can, should and must do there.', 'Toca un país iluminado del planeta para ver qué puedes, deberías y debes hacer allí.')}
            </p>
          </div>

          <button type="button" className="bx-more-btn" aria-expanded={more} onClick={() => setMore((m) => !m)} data-testid="bh-more">
            {t('All the countries', 'Todos los países')}
          </button>
          <div className="bx-panel bx-extra">
            <h3><span aria-hidden><AppIcon name="globe" variant="toon" style={{ color: 'var(--blue)' }} /></span>{t('All the countries', 'Todos los países')}</h3>
            <ol className="bx-list" data-testid="bh-travel-list">
              {MODAL_COUNTRIES.map((c) => (
                <li key={c.code} data-mark={seenSet.has(c.code) ? 'green' : 'yellow'}>
                  <button type="button" onClick={() => openCountry(c.code)} data-testid="bh-travel-chip" data-code={c.code}>
                    <span aria-hidden className="bx-dot" style={{ background: seenSet.has(c.code) ? '#22c55e' : '#facc15' }} />{c.name}
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>

      {country && (
        <TravelCard key={country.code} country={country} seenBefore={wasSeen} onClose={() => setOpen(null)}
          onAnswer={(ok) => { stats.current.asked++; if (ok) stats.current.right++; }} />
      )}
    </div>
  );
}
