/**
 * Border Hop — descarga el mapa detallado (world-atlas 50m) y lo convierte en búferes del planeta fuera
 * del hilo principal, para que el juego no se trabe mientras tanto.
 */
import type { Topology } from 'topojson-specification';
import { buildPlanet, transferables } from './globeData';

// typed by hand: the app's tsconfig uses the DOM lib, not the webworker one
const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<{ url: string; merge: Record<string, string> }>) => void) | null;
  postMessage(msg: unknown, transfer?: Transferable[]): void;
};

ctx.onmessage = async (e: MessageEvent<{ url: string; merge: Record<string, string> }>) => {
  try {
    const r = await fetch(e.data.url);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const topo = (await r.json()) as Topology;
    const data = buildPlanet(topo, e.data.merge);
    ctx.postMessage({ ok: true, data }, transferables(data));
  } catch (err) {
    ctx.postMessage({ ok: false, error: String(err) });
  }
};
