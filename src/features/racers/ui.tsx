/* English Racers — shared UI bits: the live-class kit (styles, buttons, segmented choices, colour dots) lives in
   @/components/ui/LiveKit and is re-exported here; the toon helpers are Racers-only. */
import { TOONS } from '@/features/toons3d/runtime';

export { CSS, PLACE_COL, Btn, Toggle, Seg, Stepper, Dot, useClient } from '@/components/ui/LiveKit';

export const initialToon = () => { try { const v = localStorage.getItem('racers:toon'); if (v && TOONS.some((x) => x.id === v)) return v; } catch { /* ignore */ } return TOONS[Math.floor(Math.random() * TOONS.length)].id; };
export const TIER = ['', '#4cc3ff', '#ff9a2e', '#d36bff'];
