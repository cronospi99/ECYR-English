/* Hangs the score (audio/) and the buzz on the feedback bus. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createScore, type DoorPlan, type Impact, type RiverScore, type ScoreMap } from '../audio';
import { doorTimes } from '../audio/door';
import { buzz, feedback, type ScoreScene, type ScoreState } from '../feedback';
import { getSettings, useSettings } from './settings';

export function useScore(scene: ScoreScene, state: ScoreState | null, paused: boolean, map: ScoreMap = 'river') {
  const settings = useSettings();
  const [score, setScore] = useState<RiverScore | null>(null);
  const unlocked = useRef(false);
  /** Beats on which to light the lamps of the far bank; null while there is no sound. */
  const [lamps, setLamps] = useState<number[] | null>(null);

  const first = useRef(map);
  // the score is small (its synth is fetched at the first tap), so it is there before any tap
  useEffect(() => {
    const made = createScore({ map: first.current });
    const off = made.onLamps(setLamps);
    setScore(made);
    return () => { off(); made.stop(); made.dispose(); };
  }, []);

  useEffect(() => feedback.on(({ name, data }) => {
    if (name === 'wheel') setLamps(null);
    score?.cue(name, data);
    if (getSettings().vibration) buzz(name);
  }), [score]);

  useEffect(() => {
    if (!score) return;
    // browsers only allow sound after a first touch or key
    const wake = () => {
      unlocked.current = true;
      score.unlock();
      score.start();
    };
    if (unlocked.current || navigator.userActivation?.hasBeenActive) { wake(); return; }
    const off = () => { removeEventListener('pointerdown', go, true); removeEventListener('keydown', go, true); };
    const go = () => { off(); wake(); };
    addEventListener('pointerdown', go, true);
    addEventListener('keydown', go, true);
    return off;
  }, [score]);

  useEffect(() => {
    score?.setMusic(settings.musicOn ? settings.music / 100 : 0);
    score?.setSfx(settings.sfxOn ? settings.sfx / 100 : 0);
  }, [score, settings.music, settings.musicOn, settings.sfx, settings.sfxOn]);

  // one score for the whole game: each map has its own band
  useEffect(() => { score?.setMap(map); }, [score, map]);
  useEffect(() => { score?.scene(scene); }, [score, scene]);
  const key = state && JSON.stringify(state);
  useEffect(() => { if (key) score?.state(JSON.parse(key) as ScoreState); }, [score, key]);

  // the hidden tab is handled by the score itself
  useEffect(() => {
    if (!score || !paused) return;
    score.pause();
    return () => score.resume();
  }, [score, paused]);

  const impact = useCallback((hit: Impact) => score?.impact(hit), [score]);
  const latest = useRef<RiverScore | null>(null);
  useEffect(() => { latest.current = score; }, [score]);
  const doorPlan = useCallback((fast: boolean): DoorPlan => latest.current?.doorPlan({ fast }) ?? doorTimes(fast), []);

  const ride = useCallback((speed: number, options: { runaway: boolean }) => latest.current?.ride(speed, options), []);

  return { lamps, impact, ride, doorPlan };
}
