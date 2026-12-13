import type { CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { GLYPHS, type GlyphName } from './glyphs';
import './icons.css';

/**
 * ECYR's interface icons: our own SVG drawings (glyphs.tsx), in three looks.
 *   duo   (default) stroke in currentColor + a soft tint fill: the app look.
 *   line  strokes only, like the lucide icons used elsewhere.
 *   toon  ink outline + solid fill in currentColor, for the 1930s rubber-hose
 *         menus (Bingo, Clue Hunt, Border Hop…).
 *
 * Interface only: emojis that carry meaning in the lesson content
 * (vocabulary, flashcards, picture questions) stay emojis.
 *
 * Sizes default to 1.15em so an icon drops into text where an emoji was.
 */
export type IconVariant = 'duo' | 'line' | 'toon';

export interface AppIconProps {
  name: GlyphName;
  size?: number | string;
  variant?: IconVariant;
  /** Stroke width in grid units (24 = the icon's size). */
  stroke?: number;
  className?: string;
  style?: CSSProperties;
  /** Accessible name. Without it the icon is decorative (aria-hidden). */
  title?: string;
}

export function AppIcon({ name, size = '1.15em', variant = 'duo', stroke, className, style, title }: AppIconProps) {
  const sw = stroke ?? (variant === 'toon' ? 2.3 : 1.9);
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('ecyr-icon', variant !== 'duo' && variant, className)}
      style={style}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title && <title>{title}</title>}
      {GLYPHS[name]}
    </svg>
  );
}

/**
 * Interface emoji → icon (+ an optional fixed colour, e.g. medals).
 * Keys are written without the U+FE0F variation selector.
 */
const EMOJI: Record<string, { name: GlyphName; color?: string }> = {
  '🏆': { name: 'trophy' },
  '🥇': { name: 'medal', color: '#d9a400' },
  '🥈': { name: 'medal', color: '#8e9399' },
  '🥉': { name: 'medal', color: '#b8733a' },
  '🏅': { name: 'medal' },
  '🎖': { name: 'medal' },
  '⭐': { name: 'star' },
  '🌟': { name: 'star' },
  '★': { name: 'star' },
  '🔥': { name: 'flame' },
  '👑': { name: 'crown' },
  '🎯': { name: 'target' },
  '💡': { name: 'bulb' },
  '🎉': { name: 'party' },
  '🎊': { name: 'party' },
  '🥳': { name: 'party' },
  '✨': { name: 'sparkles' },
  '⚡': { name: 'bolt' },
  '🧩': { name: 'puzzle' },
  '🌍': { name: 'globe' },
  '🌎': { name: 'globe' },
  '🌏': { name: 'globe' },
  '🌐': { name: 'globe' },
  '📍': { name: 'pin' },
  '📌': { name: 'pin' },
  '🔎': { name: 'search' },
  '🔍': { name: 'search' },
  '🃏': { name: 'cards' },
  '🎴': { name: 'cards' },
  '🎡': { name: 'wheel' },
  '🧭': { name: 'compass' },
  '🗺': { name: 'map' },
  '🧳': { name: 'suitcase' },
  '💼': { name: 'suitcase' },
  '🎲': { name: 'dice' },
  '🧠': { name: 'brain' },
  '🤯': { name: 'mindblown' },
  '🧟': { name: 'zombie' },
  '🐝': { name: 'bee' },
  '🌻': { name: 'flower' },
  '🚕': { name: 'taxi' },
  '🏙': { name: 'city' },
  '🏢': { name: 'city' },
  '⚔': { name: 'swords' },
  '🌧': { name: 'rain' },
  '💥': { name: 'burst' },
  '🏝': { name: 'island' },
  '🛰': { name: 'satellite' },
  '🌌': { name: 'galaxy' },
  '🛠': { name: 'toolbox' },
  '🧰': { name: 'toolbox' },
  '🔧': { name: 'wrench' },
  '🎓': { name: 'gradcap' },
  '📚': { name: 'books' },
  '📖': { name: 'book' },
  '📘': { name: 'book' },
  '📕': { name: 'book' },
  '📗': { name: 'book' },
  '📙': { name: 'book' },
  '📓': { name: 'book' },
  '💬': { name: 'chat' },
  '🗨': { name: 'chat' },
  '🗣': { name: 'chat' },
  '🎙': { name: 'mic' },
  '🎤': { name: 'mic' },
  '🎧': { name: 'headphones' },
  '🧑‍🏫': { name: 'teacher' },
  '👩‍🏫': { name: 'teacher' },
  '👨‍🏫': { name: 'teacher' },
  '⚠': { name: 'warning' },
  '🚨': { name: 'siren' },
  '🔒': { name: 'lock' },
  '🔐': { name: 'lock' },
  '⏱': { name: 'timer' },
  '⏰': { name: 'timer' },
  '🕒': { name: 'timer' },
  '⌛': { name: 'hourglass' },
  '⏳': { name: 'hourglass' },
  '✅': { name: 'check' },
  '☑': { name: 'check' },
  '✔': { name: 'check' },
  '❌': { name: 'cross' },
  '❎': { name: 'cross' },
  '❓': { name: 'question' },
  '❔': { name: 'question' },
  '❤': { name: 'heart' },
  '💖': { name: 'heart' },
  '🎵': { name: 'music' },
  '🎶': { name: 'music' },
  '♪': { name: 'music' },
  '♫': { name: 'music' },
  '🎨': { name: 'palette' },
  '📢': { name: 'megaphone' },
  '📣': { name: 'megaphone' },
  '🗒': { name: 'note' },
  '📝': { name: 'note' },
  '📋': { name: 'note' },
  '🧱': { name: 'bricks' },
  '👥': { name: 'team' },
  '📱': { name: 'phone' },
  '📲': { name: 'phone' },
  '🔊': { name: 'speaker' },
  '🔉': { name: 'speaker' },
  '🔈': { name: 'speaker' },
  '🔇': { name: 'mute' },
  '🔕': { name: 'mute' },
  '🤖': { name: 'robot' },
  '🔑': { name: 'key' },
  '🚀': { name: 'rocket' },
  '✍': { name: 'pencil' },
  '✏': { name: 'pencil' },
  '🖋': { name: 'pencil' },
  '🖊': { name: 'pencil' },
  '📸': { name: 'camera' },
  '📷': { name: 'camera' },
  '🎥': { name: 'camera' },
  '🏠': { name: 'home' },
  '🏡': { name: 'home' },
  '🎮': { name: 'gamepad' },
  '🕹': { name: 'gamepad' },
  '📈': { name: 'chart' },
  '📊': { name: 'chart' },
  '📅': { name: 'calendar' },
  '🗓': { name: 'calendar' },
  '🏁': { name: 'flag' },
  '🚩': { name: 'flag' },
  '👁': { name: 'eye' },
  '👀': { name: 'eye' },
  '✋': { name: 'hand' },
  '🙋': { name: 'hand' },
  '🖐': { name: 'hand' },
  '👋': { name: 'hand' },
  '😀': { name: 'smile' },
  '😃': { name: 'smile' },
  '😊': { name: 'smile' },
  '🙂': { name: 'smile' },
  '😐': { name: 'meh' },
  '😕': { name: 'sad' },
  '😟': { name: 'sad' },
  '🙁': { name: 'sad' },
  '🔔': { name: 'bell' },
  '🔗': { name: 'link' },
  '🔀': { name: 'shuffle' },
  '🔁': { name: 'repeat' },
  '🔄': { name: 'repeat' },
  '⚙': { name: 'gear' },
  '⚖': { name: 'scale' },
  '🌳': { name: 'tree' },
  '☕': { name: 'cup' },
  '⏸': { name: 'pause' },
  '▶': { name: 'play' },
  '🚫': { name: 'ban' },
  '⛔': { name: 'ban' },
  '📺': { name: 'tv' },
  '👍': { name: 'thumbsUp' },
  '👎': { name: 'thumbsDown' },
  '👤': { name: 'user' },
  '🏫': { name: 'school' },
  '🏦': { name: 'bank' },
  '🏛': { name: 'bank' },
  '🖼': { name: 'image' },
  '🔤': { name: 'letters' },
  '🔡': { name: 'letters' },
  '🔠': { name: 'letters' },
  '👟': { name: 'shoe' },
  '📽': { name: 'projector' },
  '📜': { name: 'scroll' },
  '🤔': { name: 'thinking' },
  '💭': { name: 'thinking' },
  '📦': { name: 'package' },
  '🖥': { name: 'monitor' },
  '💻': { name: 'monitor' },
  '📡': { name: 'broadcast' },
  '🎭': { name: 'mask' },
  '🕵': { name: 'detective' },
  '✈': { name: 'plane' },
  '🚗': { name: 'car' },
  '📰': { name: 'newspaper' },
  '🎹': { name: 'piano' },
  '🔬': { name: 'microscope' },
  '☀': { name: 'sun' },
  '❄': { name: 'snow' },
  '🌱': { name: 'plant' },
  '🪴': { name: 'plant' },
  '🍎': { name: 'apple' },
  '👏': { name: 'clap' },
  '🙌': { name: 'clap' },
  '💪': { name: 'muscle' },
  '🏔': { name: 'mountain' },
  '⛰': { name: 'mountain' },
  '🚪': { name: 'door' },
  '💀': { name: 'skull' },
  '☠': { name: 'skull' },
  '🌀': { name: 'spiral' },
  '🎣': { name: 'fish' },
};

const key = (e: string) => e.replace(/️/g, '').trim();

/** The interface icon drawn for an emoji, if there is one. */
export const iconForEmoji = (e: string | null | undefined) => (e ? EMOJI[key(e)] : undefined);
/** True when an interface emoji has an icon (so callers can choose between icon and text). */
export const hasEmojiIcon = (e: string | null | undefined) => !!iconForEmoji(e);

/**
 * Draws an interface emoji as its SVG icon; an emoji without one (a flag, a
 * food, a content picture) is shown as is, so data-driven UIs never lose it.
 */
export function UiIcon({ e, ...rest }: Omit<AppIconProps, 'name'> & { e: string | null | undefined }) {
  const hit = iconForEmoji(e);
  if (!hit) return e ? <span aria-hidden={rest.title ? undefined : true} className={rest.className} style={rest.style}>{e}</span> : null;
  return <AppIcon name={hit.name} {...rest} style={hit.color ? { color: hit.color, ...rest.style } : rest.style} />;
}
