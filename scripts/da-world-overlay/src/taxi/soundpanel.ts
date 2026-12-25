/**
 * Taxi Rush — the sound card (ECYR, Dec 2026): voices, effects and music, each with its volume, and
 * everything off at once. Buttons, not sliders: a thumb, a mouse, the arrow keys and a gamepad
 * all work the same. What is chosen is kept (audio.ts), apart for a class.
 */
import type { Bus, TaxiAudio } from './audio';

const ROWS: readonly [Bus, string, string][] = [['voices', '🗣️', 'Voices'], ['effects', '💥', 'Effects'], ['music', '🎵', 'Music']];
const STEPS = 5;

/** What the button on the road shows. */
export const soundIcon = (a: TaxiAudio): string => (a.muted ? '🔇' : a.mix.voices <= 0 && a.mix.effects <= 0 && a.mix.music <= 0 ? '🔇' : '🔊');

export function openSoundPanel(host: HTMLElement, audio: TaxiAudio, done: () => void): HTMLElement {
  const m = document.createElement('div');
  m.className = 'tx-modal sound';
  const draw = (): void => {
    const at = (document.activeElement as HTMLElement | null)?.dataset?.k;
    m.innerHTML = `<div class="tx-q"><div class="k go">🔊 SOUND</div>${audio.inClass ? '<div class="tx-hint">In class the voices start off. Headphones on? Turn them up!</div>' : ''}
      ${ROWS.map(([bus, icon, name]) => { const n = Math.round(audio.mix[bus] * STEPS); return `<div class="tx-vol${audio.mix.mute || !n ? ' off' : ''}"><span>${icon} ${name}</span><button data-k="${bus}-" data-b="${bus}" data-d="-1" aria-label="${name} down"${n ? '' : ' aria-disabled="true"'}>−</button><i role="img" aria-label="${name}: ${n} of ${STEPS}">${Array.from({ length: STEPS }, (_, i) => `<u class="${i < n ? 'on' : ''}"></u>`).join('')}</i><button data-k="${bus}+" data-b="${bus}" data-d="1" aria-label="${name} up"${n < STEPS ? '' : ' aria-disabled="true"'}>+</button></div>`; }).join('')}
      <div class="tx-volrow"><button data-k="mute" data-mute="1">${audio.mix.mute ? '🔊 Sound on' : '🔇 Mute all'}</button><button data-k="ok" data-ok="1" class="ok">✓ Done</button></div></div>`;
    if (at) (m.querySelector(`[data-k="${at}"]`) as HTMLElement | null)?.focus();
  };
  draw();
  m.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
    if (!b && e.target !== m) return;
    audio.unlock();
    if (!b || b.dataset.ok) { m.remove(); done(); return; }
    if (b.dataset.mute) { audio.setMute(!audio.mix.mute); draw(); return; }
    const bus = b.dataset.b as Bus, v = (Math.round(audio.mix[bus] * STEPS) + Number(b.dataset.d)) / STEPS;
    if (v < 0 || v > 1.001) return;
    audio.setVolume(bus, v);
    if (bus === 'effects') audio.play('coin');
    draw();
  });
  host.appendChild(m);
  return m;
}
