#!/usr/bin/env node
/**
 * Genera los datos de las fichas de Border Hop y copia sus banderas (nada de esto es dependencia de la app):
 *   node scripts/build-country-info.mjs [carpetaConDescargas]
 * Escribe src/features/borderhop/data/countryInfo.ts y public/modules/borderhop/flags/<iso2>.svg.
 * Sin argumento descarga las fuentes en una carpeta temporal nueva.
 * Fuentes: Natural Earth (dominio público): población, subregión, superficie (calculada del polígono 1:50m) y contraste
 * de capitales · countries-list (MIT): capital, moneda, idiomas · i18n-nationality (MIT): gentilicios ·
 * flag-icons (MIT): banderas · ./border-hop-data/places.mjs: lugar famoso (texto propio).
 * Las correcciones a mano están abajo (CAPITAL, LANGUAGES, NATIONALITY, CURRENCY), a la vista.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { geoArea } from 'd3-geo';
import { PLACES } from './border-hop-data/places.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.argv[2] ?? fs.mkdtempSync(path.join(os.tmpdir(), 'bh-src-'));
const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/';
const PKGS = ['countries-list@3.4.1', 'i18n-nationality@1.4.0', 'flag-icons@7.9.0'];

for (const f of ['ne_50m_admin_0_countries', 'ne_10m_populated_places_simple']) {
  const to = path.join(SRC, `${f}.geojson`);
  if (!fs.existsSync(to)) execFileSync('curl', ['-fsSL', '-o', to, `${NE}${f}.geojson`]);
}
function pkg(spec) {
  const [name, version] = spec.split('@');
  const dir = path.join(SRC, `pkg-${name}`);
  if (!fs.existsSync(dir)) {
    const tgz = path.join(SRC, `${name}-${version}.tgz`);
    if (!fs.existsSync(tgz)) execFileSync('npm', ['pack', spec, '--pack-destination', SRC], { cwd: SRC, stdio: 'ignore' });
    fs.mkdirSync(dir);
    execFileSync('tar', ['xzf', tgz, '-C', dir]);
  }
  return path.join(dir, 'package');
}
const [CL, NAT, FLAGS] = PKGS.map(pkg);
const json = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const countries = json(path.join(CL, 'countries.min.json'));
const currencies = json(path.join(CL, 'currencies.min.json'));
const languages = json(path.join(CL, 'languages.min.json'));
const nationalities = json(path.join(NAT, 'langs/en.json')).nationalities;
const numeric = new Map(json(path.join(NAT, 'codes.json')).map((r) => [r[2], r[0]]));
const earth = json(path.join(SRC, 'ne_50m_admin_0_countries.geojson')).features;
const places = json(path.join(SRC, 'ne_10m_populated_places_simple.geojson')).features;

const list = [...fs.readFileSync(path.join(ROOT, 'src/features/borderhop/data/countries.ts'), 'utf8').matchAll(/code: "(\w+)", name: "([^"]+)"/g)].map(([, code, name]) => ({ code, name }));

/* ------------------------------------------------------------------ hand corrections (neutral and current wording) */
const CAPITAL = {
  BJ: 'Porto-Novo (the government works in Cotonou)',
  BO: 'Sucre (the government works in La Paz)',
  BI: 'Gitega (Bujumbura is the largest city)',
  CI: 'Yamoussoukro (Abidjan is the largest city)',
  GQ: 'Ciudad de la Paz (before 2026: Malabo)',
  IL: 'Jerusalem (not all countries recognise it)',
  MM: 'Naypyidaw',
  MN: 'Ulaanbaatar',
  NL: 'Amsterdam (the government works in The Hague)',
  PS: 'Ramallah is the government centre; East Jerusalem is claimed as capital',
  SZ: 'Mbabane (Lobamba is the royal and parliament city)',
  LK: 'Sri Jayawardenepura Kotte (Colombo is the business capital)',
  ZA: 'Pretoria, Cape Town and Bloemfontein',
  EH: 'Laayoune (the status of the territory is disputed)',
  MY: 'Kuala Lumpur (the government works in Putrajaya)',
  TZ: 'Dodoma (Dar es Salaam is the largest city)',
  US: 'Washington, D.C.',
  YE: "Sana'a (the recognised government works in Aden)",
};
// countries-list gives the languages spoken; these are the official (or working) ones that people learn about first.
const LANGUAGES = {
  AF: ['Pashto', 'Dari'], AM: ['Armenian'], AR: ['Spanish'], BF: ['Mooré', 'French'], BI: ['Kirundi', 'French', 'English'],
  BO: ['Spanish', 'Quechua', 'Aymara'], BW: ['English', 'Setswana'], BZ: ['English'], CD: ['French', 'Lingala', 'Swahili'],
  CG: ['French'], CN: ['Mandarin Chinese'], CY: ['Greek', 'Turkish'], DZ: ['Arabic', 'Tamazight'], ER: ['Tigrinya', 'Arabic', 'English'],
  ES: ['Spanish'], ET: ['Amharic', 'Oromo'], GN: ['French'], HT: ['Haitian Creole', 'French'], IE: ['English', 'Irish'],
  IL: ['Hebrew', 'Arabic'], IN: ['Hindi', 'English'], IR: ['Persian'], LS: ['Sesotho', 'English'], ML: ['Bambara', 'French'],
  MA: ['Arabic', 'Tamazight'], ME: ['Montenegrin'], NA: ['English'], NE: ['Hausa', 'French'], NO: ['Norwegian'], NZ: ['English', 'Māori'],
  PG: ['Tok Pisin', 'English', 'Hiri Motu'], PH: ['Filipino', 'English'], PE: ['Spanish', 'Quechua', 'Aymara'], PK: ['Urdu', 'English'],
  RW: ['Kinyarwanda', 'English', 'French', 'Swahili'], SO: ['Somali', 'Arabic'], SZ: ['English', 'siSwati'], TW: ['Mandarin Chinese'],
  TL: ['Portuguese', 'Tetum'], UG: ['English', 'Swahili'], EH: ['Arabic', 'Spanish'], ZA: ['isiZulu', 'isiXhosa', 'Afrikaans', 'English'],
  ZW: ['English', 'Shona', 'Ndebele'], CH: ['German', 'French', 'Italian', 'Romansh'], KE: ['Swahili', 'English'], MW: ['English', 'Chichewa'],
  MG: ['Malagasy', 'French'], LU: ['Luxembourgish', 'French', 'German'], BD: ['Bengali'], PA: ['Spanish'], UZ: ['Uzbek'], TM: ['Turkmen'],
  TJ: ['Tajik'], KH: ['Khmer'], LA: ['Lao'], LK: ['Sinhala', 'Tamil'], GQ: ['Spanish', 'French', 'Portuguese'], AO: ['Portuguese'], SR: ['Dutch'], MD: ['Romanian'], KZ: ['Kazakh', 'Russian'],
};
/** More official languages than the ones listed. */
const MORE_LANGUAGES = new Set(['ZA', 'ZW', 'BO', 'PE']);
const NATIONALITY = {
  AE: 'Emirati', AR: 'Argentinian', BA: 'Bosnian', BT: 'Bhutanese', BF: 'Burkinabe', BW: 'Botswanan', CD: 'Congolese', CG: 'Congolese',
  DJ: 'Djiboutian', DO: 'Dominican', EC: 'Ecuadorian', EH: 'Sahrawi', GL: 'Greenlandic', KZ: 'Kazakh', LS: 'Basotho', NP: 'Nepali',
  NZ: 'New Zealander', PG: 'Papua New Guinean', PR: 'Puerto Rican', PS: 'Palestinian', SK: 'Slovak', SR: 'Surinamese', SS: 'South Sudanese',
  TM: 'Turkmen', UZ: 'Uzbek', YE: 'Yemeni', XK: 'Kosovar', NE: 'Nigerien', MM: 'Burmese', SZ: 'Swazi',
};
/** Shown instead of the first currency code of countries-list, or with a friendlier name. */
const CURRENCY = {
  XOF: 'West African CFA Franc', XAF: 'Central African CFA Franc', BA: 'Bosnian Convertible Mark',
  BT: 'Bhutanese Ngultrum', PA: 'Panamanian Balboa and US Dollar', EH: 'Moroccan Dirham (most areas)', ZW: 'Zimbabwe Gold (ZiG) and US Dollar',
  SV: 'US Dollar', PS: 'Israeli New Shekel (also Jordanian Dinar)', LS: 'Lesotho Loti and South African Rand', NA: 'Namibian Dollar and South African Rand',
  CD: 'Congolese Franc', HT: 'Haitian Gourde', KH: 'Cambodian Riel',
};
const REGION = { 'Middle Africa': 'Central Africa', Caribbean: 'the Caribbean' };
/** The map draws the line of control, not an agreed border: no size for these two. */
const NO_AREA = new Set(['MA', 'EH']);
/** Map shapes that belong to the same playable country (as SHAPE_CODE in data/links.ts). */
const ALSO = { 196: ['N. Cyprus'], 706: ['Somaliland'] };

/* ------------------------------------------------------------------ build */
const R = 6371.0088;
function km2(geometry) {
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  return polys.reduce((sum, coordinates) => { const a = geoArea({ type: 'Polygon', coordinates }); return sum + Math.min(a, 4 * Math.PI - a) * R * R; }, 0);
}
const two = (n) => Number(n.toPrecision(2));
function about(n, unit = '') {
  if (n >= 1e9) return `about ${two(n / 1e9)} billion${unit}`;
  if (n >= 1e6) return `about ${two(n / 1e6)} million${unit}`;
  return `about ${two(n).toLocaleString('en-US')}${unit}`;
}
const size = (a) => (a >= 1.5e6 ? 'Very big' : a >= 4e5 ? 'Big' : a >= 1e5 ? 'Medium' : 'Small');
const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '');

const out = {}, check = [];
const flagDir = path.join(ROOT, 'public/modules/borderhop/flags');
fs.rmSync(flagDir, { recursive: true, force: true });
fs.mkdirSync(flagDir, { recursive: true });
fs.copyFileSync(path.join(FLAGS, 'LICENSE'), path.join(flagDir, 'LICENSE'));
for (const { code, name } of list) {
  const iso = code === 'XKX' ? 'XK' : numeric.get(code);
  if (!iso) throw new Error(`no ISO alpha-2 for ${name}`);
  const c = countries[iso];
  const shapes = earth.filter((f) => f.properties.ISO_N3_EH === code || f.properties.ISO_A2_EH === iso);
  const main = shapes.sort((a, b) => b.properties.POP_EST - a.properties.POP_EST)[0];
  const extra = earth.filter((f) => ALSO[Number(code)]?.includes(f.properties.NAME));
  const parts = main ? [main, ...extra] : [];
  const pop = parts.reduce((s, f) => s + f.properties.POP_EST, 0);
  const area = NO_AREA.has(iso) ? 0 : parts.reduce((s, f) => s + km2(f.geometry), 0);
  const cur = c?.currency?.[0];
  const langs = LANGUAGES[iso] ?? c?.languages.map((l) => languages[l]?.name).filter(Boolean);
  const e = {
    iso: iso.toLowerCase(),
    capital: CAPITAL[iso] ?? c?.capital,
    region: main ? REGION[main.properties.SUBREGION] ?? main.properties.SUBREGION : undefined,
    languages: langs?.length ? langs : undefined,
    moreLanguages: MORE_LANGUAGES.has(iso) || undefined,
    currency: CURRENCY[iso] ?? CURRENCY[cur] ?? currencies[cur]?.name,
    population: pop > 0 ? about(pop) : undefined,
    size: area > 0 ? size(area) : undefined,
    area: area > 0 ? about(area, ' km²') : undefined,
    nationality: NATIONALITY[iso] ?? nationalities[iso],
    place: PLACES[code],
  };
  out[code] = e;
  const cap = places.filter((p) => p.properties.adm0cap === 1 && p.properties.iso_a2 === iso).map((p) => p.properties.name);
  if (!CAPITAL[iso] && cap.length && !cap.some((n) => plain(n) === plain(e.capital ?? ''))) check.push(`${name}: countries-list "${e.capital}" / Natural Earth "${cap.join(', ')}"`);
  fs.copyFileSync(path.join(FLAGS, 'flags/4x3', `${e.iso}.svg`), path.join(flagDir, `${e.iso}.svg`));
}
fs.copyFileSync(path.join(FLAGS, 'flags/4x3/sg.svg'), path.join(flagDir, 'sg.svg')); // "Travel rules" only

const body = Object.entries(out).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`).join('\n');
fs.writeFileSync(path.join(ROOT, 'src/features/borderhop/data/countryInfo.ts'), `/* GENERATED by scripts/build-country-info.mjs — do not edit by hand.
   Population, region and area: Natural Earth (public domain; population estimates around 2019).
   Capital, currency, languages: countries-list (MIT) with the corrections listed in the script.
   Nationality: i18n-nationality (MIT), corrected there too. Famous places: scripts/border-hop-data/places.mjs.
   A missing field means there is no data: the card leaves that row out. */
export interface CountryFacts {
  /** ISO 3166 alpha-2 (lower case): the flag is /modules/borderhop/flags/<iso>.svg */
  iso: string;
  capital?: string;
  region?: string;
  languages?: string[];
  moreLanguages?: boolean;
  currency?: string;
  population?: string;
  size?: 'Very big' | 'Big' | 'Medium' | 'Small';
  area?: string;
  nationality?: string;
  place?: [string, string];
}

export const COUNTRY_INFO: Readonly<Record<string, CountryFacts>> = {
${body}
};
`);
console.log(`${list.length} countries, ${fs.readdirSync(flagDir).filter((f) => f.endsWith('.svg')).length} flags`);
const missing = (k) => list.filter((c) => !out[c.code][k]).map((c) => c.name);
for (const k of ['capital', 'region', 'languages', 'currency', 'population', 'area', 'nationality', 'place']) if (missing(k).length) console.log(`no ${k}: ${missing(k).join(', ')}`);
console.log(`capitals that differ from Natural Earth (review):\n  ${check.join('\n  ') || 'none'}`);
