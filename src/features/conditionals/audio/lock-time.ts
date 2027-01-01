/* The pulse of the Tidal Lock, shared by its music (arrange-lock.ts) and by the machine on the screen: one beat of the
   machine is half a bar. */
export const LOCK_BPM = 116;
export const LOCK_BEAT = (60 / LOCK_BPM) * 2;
