/* Scenarios of "Find Them!" (pure list, so tests and the team mode can import it without React). */
import type { GlyphName } from '@/components/icons/glyphs';

export type SceneId = 'park' | 'station' | 'festival' | 'beach';

/** `icon` is the interface glyph drawn on the scene buttons; `emoji` stays as a plain-text label. */
export const SCENES: { id: SceneId; label: string; emoji: string; icon: GlyphName }[] = [
  { id: 'park', label: 'Park', emoji: '🌳', icon: 'tree' },
  { id: 'station', label: 'Station', emoji: '🚉', icon: 'city' },
  { id: 'festival', label: 'Festival', emoji: '🎪', icon: 'party' },
  { id: 'beach', label: 'Beach', emoji: '🏖️', icon: 'island' },
];
