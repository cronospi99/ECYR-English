/** Los lugares de Find Them! realista, sin three.js: los usan los menús; los escenarios se arman en world/maps.ts. */
export type MapId = 'park' | 'fair' | 'amusement' | 'hospital' | 'school' | 'livingRoom';
export const MAP_ORDER: MapId[] = ['park', 'fair', 'amusement', 'hospital', 'school', 'livingRoom'];
/** Qué preguntan las pistas: qué hace y dónde está, o cómo es (apariencia, con las palabras de Wear Them!). */
export type ClueMode = 'do' | 'look';
/** Preguntas en cada lugar. */
export const PER_MAP = 4;

/** `name` es el rótulo corto; `words`, lo que se oye en las pistas de ese lugar. */
export const MAP_INFO: Record<MapId, { en: string; es: string; name: [string, string]; color: string; words: string }> = {
  park: { en: 'The park', es: 'El parque', name: ['Park', 'Parque'], color: '#1f7a3d', words: 'fountain · bench · flowers · ice cream' },
  fair: { en: 'The fair', es: 'La feria', name: ['Fair', 'Feria'], color: '#c62f3a', words: 'stand · balloons · tent · picnic table' },
  amusement: { en: 'The amusement park', es: 'El parque de diversiones', name: ['Amusement park', 'Parque de diversiones'], color: '#8a4bb5', words: 'Ferris wheel · carousel · line · tickets' },
  hospital: { en: 'The hospital', es: 'El hospital', name: ['Hospital', 'Hospital'], color: '#2b55b0', words: 'entrance · ambulance · bus stop · garden' },
  school: { en: 'The school', es: 'El colegio', name: ['School', 'Colegio'], color: '#e0703a', words: 'slide · swings · court · school bus' },
  livingRoom: { en: 'The birthday party', es: 'La fiesta de cumpleaños', name: ['Birthday party', 'Fiesta de cumpleaños'], color: '#c8438a', words: 'sofa · armchair · cake · TV · window' },
};
/** Palabras de "What do they look like?" (las de Wear Them!). */
export const LOOK_WORDS = 'tall · short · slim · heavy · hair · beard · glasses · cap · top · jeans';
