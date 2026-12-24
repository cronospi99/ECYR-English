/* Border Hop — las piezas de la ficha de un país: bandera (solo existe dentro de una ficha abierta), datos, dato curioso,
   lugar famoso, comida y clima, vecinos y la frase para hablar. Las usan la tarjeta del turno y la de consulta. */
import { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { AppIcon } from '@/components/icons';
import type { GlyphName } from '@/components/icons';
import { cn } from '@/lib/cn';
import { t } from '@/lib/gameLang';
import { speak } from '@/lib/speech';
import type { CountryFacts } from './data/countryInfo';
import type { World } from './graph';
import { modelSentence, neighboursOf, withArticle } from './infoText';
import { CLIMATES, countryLang, type FoodKind } from './language';

type InfoTable = Readonly<Record<string, CountryFacts>>;
let table: InfoTable | null = null;
let loading: Promise<InfoTable> | null = null;
/** The facts are a separate chunk: the game asks for it when it starts, so it is there when a card opens. */
export function loadInfo(): Promise<InfoTable> {
  loading ??= import('./data/countryInfo').then((m) => (table = m.COUNTRY_INFO)).catch((e) => { loading = null; throw e; });
  return loading;
}
export function useCountryInfo(code: string): CountryFacts | null {
  const [, ready] = useState(0);
  useEffect(() => { if (!table) void loadInfo().then(() => ready(1)).catch(() => undefined); }, []);
  return table?.[code] ?? null;
}

export const flagUrl = (iso: string) => `/modules/borderhop/flags/${iso}.svg`;

export function Flag({ iso, name }: { iso: string; name: string }) {
  return (
    <span className="bx-flag" data-testid="bh-flag">
      <img src={flagUrl(iso)} width={640} height={480} alt={t(`Flag of ${withArticle(name)}`, `Bandera de ${name}`)} decoding="async" />
    </span>
  );
}

const Ic = ({ name, color = 'var(--yellow)' }: { name: GlyphName; color?: string }) => <span aria-hidden className="ic"><AppIcon name={name} variant="toon" style={{ color }} /></span>;

export function Say({ text, label, dark }: { text: string; label?: boolean; dark?: boolean }) {
  return (
    <button type="button" className={cn('bx-say', dark && 'dark', !label && 'round')} onClick={() => speak(text)} aria-label={label ? undefined : t('Listen', 'Escuchar')}>
      <Volume2 size={20} aria-hidden />{label && t('Listen', 'Escuchar')}
    </button>
  );
}

export function DataGrid({ info }: { info: CountryFacts }) {
  const rows: [string, GlyphName, string, string, string | undefined][] = [
    ['capital', 'pin', 'Capital', 'Capital', info.capital],
    ['language', 'chat', (info.languages?.length ?? 0) > 1 ? 'Languages' : 'Language', (info.languages?.length ?? 0) > 1 ? 'Idiomas' : 'Idioma', info.languages && info.languages.join(', ') + (info.moreLanguages ? ' and more' : '')],
    ['currency', 'bank', 'Money', 'Moneda', info.currency],
    ['people', 'team', 'People (2019)', 'Población (2019)', info.population],
    ['size', 'map', 'Size', 'Superficie', info.size && `${info.size}: ${info.area}`],
    ['nationality', 'flag', 'Nationality', 'Gentilicio', info.nationality],
  ];
  return (
    <dl className="bx-data" data-testid="bh-data">
      {rows.filter((r) => r[4]).map(([id, icon, en, es, value]) => (
        <div key={id} data-row={id} className={cn(value!.length > 34 && 'long')}>
          <dt><Ic name={icon} />{t(en, es)}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function FunFact({ facts }: { facts: readonly string[] }) {
  if (!facts.length) return null;
  return (
    <div className="bx-fact">
      <div className="lbl"><Ic name="bulb" />{facts.length > 1 ? t('Fun facts', 'Datos curiosos') : t('Fun fact', 'Dato curioso')}</div>
      {facts.map((f) => (
        <div key={f} className="row">
          <p data-testid="bh-fact">{f}</p>
          <Say text={f} />
        </div>
      ))}
    </div>
  );
}

export function Famous({ info }: { info: CountryFacts }) {
  if (!info.place) return null;
  const [place, line] = info.place;
  return (
    <div className="bx-box bx-famous" data-testid="bh-famous">
      <Ic name="camera" color="var(--red)" />
      <span><small>{t('Famous place', 'Lugar famoso')}</small><b>{place}</b> {line}</span>
      <Say text={`${place}. ${line}`} dark />
    </div>
  );
}

const WEATHER_ICON: Record<string, GlyphName> = { TR: 'rain', SV: 'sun', DS: 'sun', MD: 'sun', TM: 'rain', HS: 'sun', CN: 'snow', SB: 'snow', PL: 'snow', HL: 'mountain' };
const sweet: FoodKind[] = ['a dessert', 'a cake', 'a cookie'];

export function FoodWeather({ code }: { code: string }) {
  const L = countryLang(code);
  if (!L) return null;
  return (
    <div className="bx-two">
      <div className="bx-box"><Ic name={sweet.includes(L.kind) ? 'cup' : 'apple'} color="var(--red)" /><span><small>{t('Food', 'Comida')}</small><b>{L.dish}</b>, {L.kind}</span></div>
      <div className="bx-box"><Ic name={WEATHER_ICON[L.climate] ?? 'sun'} /><span><small>{t('Weather', 'Clima')}</small>{CLIMATES[L.climate].label}</span></div>
    </div>
  );
}

/** Neighbours of the game map. A country the class has not found yet stays secret: it only counts in "+N more". */
export function Neighbours({ world, code, known }: { world: World; code: string; known: ReadonlySet<string> | 'all' }) {
  const n = neighboursOf(world, code);
  const group = (list: string[], label: string, kind: string) => {
    const shown = known === 'all' ? list : list.filter((c) => known.has(c));
    const hidden = list.length - shown.length;
    return (
      <div className="bx-chips" data-kind={kind}>
        <small>{label}</small>
        {shown.map((c) => <span key={c} className="chip">{world.countries.get(c)?.name ?? c}</span>)}
        {hidden > 0 && <span className="chip more" data-testid="bh-more-neighbours">{shown.length ? t(`+${hidden} more`, `+${hidden} más`) : t(`${hidden} to discover`, `${hidden} por descubrir`)}</span>}
      </div>
    );
  };
  return (
    <div className="bx-box bx-neigh" data-testid="bh-neighbours">
      <Ic name="link" color="var(--blue)" />
      <span>
        {n.land.length > 0 && group(n.land, t('Neighbors', 'Vecinos'), 'land')}
        {n.sea.length > 0 && group(n.sea, t('By sea', 'Por mar'), 'sea')}
        {!n.land.length && !n.sea.length && <small>{t('No neighbors on this map', 'Sin vecinos en este mapa')}</small>}
      </span>
    </div>
  );
}

export function Sentence({ name, info }: { name: string; info: CountryFacts }) {
  const s = modelSentence(name, info);
  if (!s) return null;
  return (
    <div className="bx-box bx-sentence" data-testid="bh-sentence">
      <Ic name="mic" color="var(--red)" />
      <span><small>{t('Say it', 'Dilo en inglés')}</small><b>{s}</b></span>
      <Say text={s} dark />
    </div>
  );
}

export function CardHead({ name, info, id, sub, children }: { name: string; info: CountryFacts | null; id: string; sub?: string | null; children?: React.ReactNode }) {
  return (
    <div className="head">
      {info && <Flag iso={info.iso} name={name} />}
      <div className="who">
        <div className="cn" id={id}>{name}</div>
        <div className="by">
          {[info?.region, info?.capital && !/[(;]/.test(info.capital) && `${t('Capital', 'Capital')}: ${info.capital}`].filter(Boolean).join(' · ')}
          {sub && <span className="said">{sub}</span>}
        </div>
      </div>
      {children}
    </div>
  );
}
