/* Which challenge waits at each of a player's missions. Runs on the host; the phone builds the questions. */
import { pick, randInt, shuffle } from "../shared/random";
import type { GameMap, Station } from "./map";
import type { Settings } from "./types";
import { COURSE_LEVELS, UNIT_INDEX, refOf, unitInfo, type CourseLevel, type Format } from "./units";

/* the units in play: the ones the teacher ticked, or every unit of the level */
export function unitPool(st: Pick<Settings, "units" | "level">): string[] {
  const chosen = (st.units || []).filter((r) => unitInfo(r));
  if (chosen.length) return chosen;
  const levels: CourseLevel[] = st.level === "Mixed" ? COURSE_LEVELS.slice(0, 4) : [st.level as CourseLevel];
  return levels.flatMap((l) => (UNIT_INDEX[l] || []).map((u) => refOf(l, u[0])));
}

export function jobsFor(map: GameMap, stations: Station[], st: Settings, seat: number): Record<string, string> {
  const pool = unitPool(st), jobs: Record<string, string> = {};
  const used: string[] = [];
  /* units take turns, so a class with three units practises the three of them */
  const order = st.units?.length ? pool : shuffle(pool);
  let turn = seat + randInt(Math.max(1, order.length));
  /* half and half, never "all of one kind" by bad luck */
  const can = stations.filter((s) => s.fits.length && s.mission !== "errand");
  const nUnit = st.content === "general" || !order.length ? 0 : st.content === "unit" ? can.length : Math.min(can.length, Math.ceil(stations.length * 0.6));
  const unitAt = new Set(shuffle(can).slice(0, nUnit).map((s) => s.id));
  for (const s of stations) {
    if (s.mission === "errand") {
      const far = shuffle(map.rooms.filter((r) => r.id !== s.room && r.clue[0])).slice(0, 5).map((r) => ({ r, d: map.walkDist(s, map.dropPoint(r.id)) })).filter((x) => x.d < 1e8);
      /* a real walk, not next door and not the other end of the world */
      far.sort((a, b) => Math.abs(a.d - 1700) - Math.abs(b.d - 1700));
      jobs[s.id] = far.length ? `errand@${far[0].r.id}` : "";
    } else if (unitAt.has(s.id)) {
      const fresh = s.fits.filter((f) => !used.includes(f));
      const f = pick(fresh.length ? fresh : s.fits) as Format;
      used.push(f);
      jobs[s.id] = `${f}@${order[turn++ % order.length]}`;
    } else jobs[s.id] = "";
  }
  return jobs;
}
/* "fix@B1-3" → { kind: "fix", ref: "B1-3" } */
export function readJob(job: string | undefined) {
  if (!job) return null;
  const i = job.indexOf("@");
  return i < 0 ? null : { kind: job.slice(0, i), ref: job.slice(i + 1) };
}
