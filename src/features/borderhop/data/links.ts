/**
 * Border Hop — reglas del mapa de conexiones.
 *
 * Base: dos países están conectados si comparten frontera terrestre en /vendor/countries-110m.json
 * (topojson.neighbors). Eso ya trae los saltos por territorios de otro continente que vienen en el mapa:
 * Francia ↔ Brasil y Surinam (Guayana Francesa) o Egipto ↔ Israel y Palestina (Sinaí).
 *
 * Encima van estas reglas (decisiones de diseño, revisables):
 * - Entre continentes solo se salta por un territorio de ese país en el otro continente.
 * - Las islas grandes se conectan por mar con sus vecinos más cercanos del mismo continente.
 * - Las islas pequeñas y los territorios sin país no se juegan (se ven en el globo, pero no cuentan).
 * - La ruta óptima va siempre por tierra (vía continental). Los cruces por mar (islas, Groenlandia, Puerto Rico)
 *   se pueden usar, pero solo entran en la ruta óptima cuando no hay otro camino, y entonces los menos posibles.
 *   Cuentan como tierra las fronteras del mapa (también Guayana Francesa) y las de LAND_EXTRA.
 */

/** Conexiones que el mapa no trae como frontera terrestre: [código, código, por qué]. */
export const EXTRA_LINKS: readonly (readonly [string, string, string])[] = [
  // --- territorios en otro continente
  ['724', '504', 'Spain – Morocco: Ceuta and Melilla are Spanish cities in North Africa'],
  ['208', '304', 'Denmark – Greenland: Greenland is part of the Kingdom of Denmark'],
  ['840', '630', 'United States – Puerto Rico: Puerto Rico is a US territory'],
  // --- puentes y túneles
  ['826', '250', 'United Kingdom – France: Channel Tunnel'],
  ['208', '752', 'Denmark – Sweden: Øresund Bridge'],
  // --- islas grandes, por mar, dentro del mismo continente
  ['304', '124', 'Greenland – Canada: Nares Strait'],
  ['352', '826', 'Iceland – United Kingdom: North Atlantic'],
  ['352', '578', 'Iceland – Norway: North Atlantic'],
  ['192', '840', 'Cuba – United States: Florida Straits'],
  ['192', '484', 'Cuba – Mexico: Yucatán Channel'],
  ['192', '332', 'Cuba – Haiti: Windward Passage'],
  ['192', '388', 'Cuba – Jamaica: Caribbean Sea'],
  ['388', '332', 'Jamaica – Haiti: Jamaica Channel'],
  ['214', '630', 'Dominican Republic – Puerto Rico: Mona Passage'],
  ['196', '792', 'Cyprus – Turkey: Mediterranean Sea'],
  ['196', '300', 'Cyprus – Greece: Mediterranean Sea'],
  ['450', '508', 'Madagascar – Mozambique: Mozambique Channel'],
  ['144', '356', 'Sri Lanka – India: Palk Strait'],
  ['392', '410', 'Japan – South Korea: Korea Strait'],
  ['392', '643', 'Japan – Russia: La Pérouse Strait (Sakhalin)'],
  ['158', '156', 'Taiwan – China: Taiwan Strait'],
  ['158', '608', 'Taiwan – Philippines: Luzon Strait'],
  ['608', '458', 'Philippines – Malaysia: Sulu Sea (Sabah)'],
  ['608', '360', 'Philippines – Indonesia: Celebes Sea'],
  ['036', '598', 'Australia – Papua New Guinea: Torres Strait'],
  ['036', '360', 'Australia – Indonesia: Timor and Arafura Seas'],
  ['036', '554', 'Australia – New Zealand: Tasman Sea'],
];

/**
 * Conexiones de EXTRA_LINKS que se cruzan por tierra (frontera real, puente o túnel). Todas las demás son por mar.
 * Clave: los dos códigos ordenados y unidos con "-" (ver linkKey).
 */
export const LAND_EXTRA: ReadonlySet<string> = new Set([
  linkKey('724', '504'), // Spain – Morocco: Ceuta and Melilla have a land border with Morocco
  linkKey('826', '250'), // United Kingdom – France: Channel Tunnel (train and cars)
  linkKey('208', '752'), // Denmark – Sweden: Øresund Bridge (road and train)
]);

/** Clave de un par de países, igual en los dos sentidos. */
export function linkKey(a: string, b: string) { return a < b ? `${a}-${b}` : `${b}-${a}`; }

/** Formas del mapa que se ven pero no se juegan (islas pequeñas, territorios sin país, Antártida). */
export const NOT_PLAYABLE = new Set([
  '242', // Fiji
  '044', // Bahamas
  '238', // Falkland Islands
  '260', // French Southern and Antarctic Lands
  '010', // Antarctica
  '548', // Vanuatu
  '540', // New Caledonia
  '090', // Solomon Islands
  '780', // Trinidad and Tobago
]);

/** Formas del mapa sin código o que se unen a otro país jugable (por nombre de la forma). */
export const SHAPE_CODE: Record<string, string> = {
  Kosovo: 'XKX',
  'N. Cyprus': '196',
  Somaliland: '706',
};

/**
 * Países que solo aparecen en el modo "Travel rules" (no se juegan en las rutas): código ISO numérico → [lon, lat]
 * del marcador. Singapur no está en el mapa 110m del grafo, pero sí en el 50m del planeta.
 */
export const MODAL_ONLY: Record<string, [number, number]> = {
  '702': [103.82, 1.35], // Singapore
};
