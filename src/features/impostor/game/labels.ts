/* How a mission is written in lists, cards and banners. */
import type { GameMap, Station } from "./map";
import { readJob } from "./jobs";
import { FORMATS, unitInfo, type Format } from "./units";

export function missionLabel(map: GameMap, st: Station, job: string | undefined, es: boolean) {
  const j = readJob(job), room = map.place(st.room);
  const place = es ? room.es : room.en;
  if (!j || j.kind === "errand") return { place, accent: room.accent, text: st.label, unit: "" };
  const u = unitInfo(j.ref), f = FORMATS[j.kind as Format];
  return { place, accent: room.accent, text: f ? (es ? f.es : f.en) : st.label, unit: u ? `${u.level} · U${u.n}` : "" };
}
export const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
