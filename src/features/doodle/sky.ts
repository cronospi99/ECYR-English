import { createContext, useContext, useEffect } from 'react';
import type { SkyMode } from './fx/cosmos';

export const SkyCtx = createContext<(m: SkyMode) => void>(() => {});
/** Each screen says which sky it wants behind it. */
export function useSky(m: SkyMode) { const set = useContext(SkyCtx); useEffect(() => { set(m); }, [m, set]); }
