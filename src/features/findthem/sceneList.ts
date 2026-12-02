/* Scenarios of "Find Them!" (pure list, so tests and the team mode can import it without React). */
export type SceneId = 'park' | 'station' | 'festival' | 'beach';
export const SCENES: { id: SceneId; label: string; emoji: string }[] = [
  { id: 'park', label: 'Park', emoji: '🌳' },
  { id: 'station', label: 'Station', emoji: '🚉' },
  { id: 'festival', label: 'Festival', emoji: '🎪' },
  { id: 'beach', label: 'Beach', emoji: '🏖️' },
];
