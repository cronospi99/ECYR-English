/* The shell of both Impostor tutorials: the shared player (bar, pause, Ava, captions) with this game's look. */
import type { ComponentType } from 'react';
import { t } from '@/lib/gameLang';
import { Tutorial, type SceneProps } from '@/features/tutorials/Tutorial';
import type { Clock, Step } from '@/features/tutorials/timeline';
import { BLACK, C, K, THEME } from './art';

export interface PartProps extends SceneProps {
  /** Entrance of the scene, 0 → 1. */
  k: number;
}

/** One drawing per step: the one of the step that is sounding. */
export function sceneOf(steps: readonly Step[], parts: Record<string, ComponentType<PartProps>>) {
  return function ImpostorScene(p: SceneProps) {
    const c: Clock = p.c;
    let id = steps[0]!.id;
    for (const s of steps) if (c.on(s.id)) id = s.id;
    const Part = parts[id]!;
    return <div className="absolute inset-0" style={{ color: C.ink }}><Part key={id} {...p} k={c.p(id, 0, 0.07)} /></div>;
  };
}

export function ImpostorTutorial({ steps, Scene, mode, onClose }: { steps: readonly Step[]; Scene: ComponentType<SceneProps>; mode: 'classic' | 'video'; onClose: () => void }) {
  const name = mode === 'classic' ? t('Classic', 'Clásico') : t('Videogame', 'Videojuego');
  return (
    <Tutorial steps={steps} Scene={Scene} theme={THEME} onClose={onClose} label={`Tutorial: Impostor · ${name}`}
      title={
        <div className="flex min-w-0 items-center gap-3">
          <span style={{ display: 'grid', placeItems: 'center', flex: 'none', width: 40, height: 40, border: `3px solid ${K}`, borderRadius: 6, background: C.yellow, color: K, font: `400 22px ${BLACK}` }}>?</span>
          <span className="truncate" style={{ font: `400 clamp(18px,2.6vw,30px) ${BLACK}`, textTransform: 'uppercase', textShadow: `3px 3px 0 ${K}` }}>Impostor</span>
          <span className="hidden text-[15px] font-bold md:inline" style={{ color: THEME.dim }}>{t('How to play', 'Cómo se juega')} · {name}</span>
        </div>
      } />
  );
}
