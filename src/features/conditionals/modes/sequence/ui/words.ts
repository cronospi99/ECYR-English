/* Words of the Sequence screens that are not in story.ts: where each job is done, what the machine says while it
   works, and the short meanings of the hard words. */
import { L, type Line } from '../../../sentences';
import { signalClause } from '../text';
import { isTold, type Plant, type SignalId, type StepId } from '../machine';
import type { Cue } from '../reel';
import { stepLabel } from '../story';

/** The piece of the scene (../../../scene-lock) where a job is done. */
export const PIECE: Record<StepId, string> = {
  'open-inner': 'inner', 'close-inner': 'inner', 'open-outer': 'outer', 'close-outer': 'outer', 'open-vent': 'vent', 'close-vent': 'vent',
  release: 'load', hook: 'hook', 'set-net': 'net', fill: 'fill', drain: 'pump', charge: 'craft', heat: 'load',
};
export const SIGNAL_PIECE: Record<SignalId, string> = { bell: 'bell', needle: 'gauge', light: 'signal', tide: 'sea', valve: 'vent' };

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const SPOKE: Record<SignalId, string> = {
  bell: 'Suena la campana', needle: 'La aguja llega a la línea verde', light: 'La lámpara se pone verde', tide: 'Cambia la marea', valve: 'Se cierra la válvula de aire',
};
/** What is happening, in a few words, while the machine works. */
export function caption(caseId: string, plant: Plant, c: Cue): Line {
  if (c.k === 'signal') return L(capital(signalClause(c.signal)), SPOKE[c.signal]);
  if (c.k === 'fault') return L('Stop!', '¡Alto!');
  if (c.k === 'home') return plant.way === 'out' ? L('Out to sea!', '¡Al mar!') : L('Safe in the city!', '¡A salvo en la ciudad!');
  const job = stepLabel(caseId, c.step);
  if (c.k === 'start') return job;
  return isTold(c.step, plant) ? L('Stop the water', 'Cortar el agua') : L(`${job.en}: done`, `${job.es}: listo`);
}

/** The words that may be new at A2-B1, as they are used here. */
export const GLOSSARY: Record<string, { en: string; es: string }> = {
  chamber: { en: 'the closed room in the middle, which can be filled with water', es: 'cámara' },
  gate: { en: 'a big, heavy door that keeps water out', es: 'compuerta' },
  pump: { en: 'a machine that moves water', es: 'bomba; sacar con bomba' },
  valve: { en: 'a small part that opens and closes a pipe', es: 'válvula' },
  pipe: { en: 'a long tube for air or water', es: 'tubo' },
  hose: { en: 'a soft tube that can bend', es: 'manguera' },
  tank: { en: 'a large container for air or water', es: 'tanque' },
  needle: { en: 'the thin hand of an instrument, which points at a number', es: 'aguja' },
  tide: { en: 'the sea going up and down, twice a day', es: 'marea' },
  current: { en: 'water that moves strongly in one direction', es: 'corriente' },
  release: { en: 'to let something go free', es: 'soltar' },
  hook: { en: 'to hold something with a curved piece of metal', es: 'enganchar' },
  spread: { en: 'to open something wide', es: 'extender' },
  net: { en: 'ropes tied together to catch things', es: 'red' },
  crate: { en: 'a big wooden box', es: 'caja de madera' },
  leak: { en: 'a small hole where water gets through', es: 'fuga' },
  snap: { en: 'to break suddenly', es: 'romperse de golpe' },
  tie: { en: 'to hold something with a rope', es: 'atar' },
  sink: { en: 'to go down under the water', es: 'hundirse' },
  float: { en: 'to stay on top of the water', es: 'flotar' },
  creak: { en: 'to make the noise of something about to break', es: 'crujir' },
  shiver: { en: 'to shake because you are cold', es: 'tiritar' },
  lever: { en: 'a long handle that starts a machine', es: 'palanca' },
  beat: { en: 'one tick of the machine’s clock', es: 'pulso' },
  diver: { en: 'a person who works under water', es: 'buzo' },
  heater: { en: 'a machine that makes a room warm', es: 'estufa' },
  chain: { en: 'metal rings joined together', es: 'cadena' },
  'by the time': { en: 'at that moment or before it', es: 'para cuando' },
  'as soon as': { en: 'at that very moment, with no wait', es: 'en cuanto' },
};
const FORMS: Record<string, string> = {
  gates: 'gate', pumps: 'pump', pumped: 'pump', pumping: 'pump', valves: 'valve', tanks: 'tank', tides: 'tide', released: 'release', releasing: 'release',
  hooked: 'hook', hooking: 'hook', spreading: 'spread', crates: 'crate', leaks: 'leak', snaps: 'snap', snapped: 'snap', tied: 'tie', sinks: 'sink', sank: 'sink',
  floats: 'float', creaked: 'creak', shivering: 'shiver', beats: 'beat', divers: 'diver', chains: 'chain',
};
export const rootOf = (w: string) => { const k = w.toLowerCase(); return FORMS[k] ?? k; };
export const HARD = new RegExp(`\\b(${[...Object.keys(GLOSSARY), ...Object.keys(FORMS)].sort((a, b) => b.length - a.length).join('|')})\\b`, 'i');
