/* Host-authoritative rules. Every function mutates the given state and returns
   messages that the host should deliver to specific players. */
import { getGameLang } from "@/lib/gameLang";
import { pickImpostors, shuffle, randInt } from "../shared/random";
import { TEACHERS } from "@/features/cards/teachers";
import { RANGE, dist } from "./map";
import { mapOf } from "./maps";
import { jobsFor, unitPool } from "./jobs";
import {
  PROTOCOL, defaultSettings, type FromHost, type HostState, type Look, type PlayerState, type Pos, type PublicState, type Role, type SabotageKind, type Secret, type Settings
} from "./types";

export type Out = { to: string; msg: FromHost };
export type Positions = Record<string, Pos>;

export const REVEAL_MS = 7000;
export const RESULT_MS = 4500;
export const EJECT_MS = 6500;
export const START_COOLDOWN_MS = 12000;
export const EMERGENCY_GRACE_MS = 15000;
export const ALARM_MS = 45000;
export const SABOTAGE_COOLDOWN_MS = 30000;
export const FIRST_SABOTAGE_MS = 20000;
export const DOORS_MS = 9000;
export const DOORS_COOLDOWN_MS = 25000;
/* a class of students arrives in drips: whoever joins this early still gets a full part in the game */
export const LATE_JOIN_MS = 90000;
/* a phone that locks its screen gets this long to come back before the game goes on without it */
export const GONE_MS = 40000;
const READY_AFTER_MS = 8000;

export function createState(code: string): HostState {
  return {
    code, phase: "lobby", settings: { ...defaultSettings, lang: getGameLang() }, players: [], bodies: [],
    meeting: null, eject: null, winner: null, winReason: "", phaseEndsAt: 0, round: 0,
    prevImpostors: [], log: [], sabotage: null, sabotageReadyAt: 0, doors: null, doorsReadyAt: 0, startedAt: 0, lastKill: null, bathLocked: false
  };
}
/* pause between eliminations. "Automatic" (0) looks at how many students there are for each phone addict, so small
   groups and games with two or three addicts stay as fair as a full class */
export function killPause(s: HostState): number {
  const st = s.settings;
  if (st.killCooldown > 0) return st.killCooldown * 1000;
  const imps = s.players.filter((p) => p.role === "impostor").length || addictCount(st, s.players.length);
  const perAddict = (s.players.length - imps) / Math.max(1, imps);
  /* in the airport everybody is one hall away: two addicts together would clear it too fast */
  const near = st.map === "airport" && imps > 1 ? 1.35 : 1;
  return Math.round(30 * near * Math.max(0.85, Math.min(1.8, 8 / Math.max(1, perAddict)))) * 1000;
}
const mapFor = (s: HostState) => mapOf(s.settings.map);
/* doors that are shut right now, for the map's walls */
export function closedDoors(settings: Settings, bathLocked: boolean, doorsRoom?: string) {
  const m = mapOf(settings.map);
  return [...(bathLocked && m.spec.bathDoor ? [m.spec.bathDoor] : []), ...(doorsRoom ? m.roomDoors(doorsRoom) : [])];
}

const P = (s: HostState, id: string) => s.players.find((p) => p.id === id);
const sanitizeName = (n: string) => String(n || "").replace(/\s+/g, " ").trim().slice(0, 14) || "Student";
const sanitizeLook = (l: Look): Look => ({ color: Math.max(0, Math.min(15, Number(l?.color) || 0)), hat: String(l?.hat || "none").slice(0, 20), face: String(l?.face || "none").slice(0, 20), extra: String(l?.extra || "none").slice(0, 20) });

/* ECYR account id (uuid) and character card a player trains; anything else is dropped */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export type Meta = { uid?: string; card?: string };
const isCardId = (c: string) => TEACHERS.some((t) => t.id === c);
function setMeta(p: PlayerState, meta: Meta, cardToo: boolean) {
  if (typeof meta.uid === "string" && UUID.test(meta.uid)) p.uid = meta.uid.toLowerCase();
  if (cardToo && typeof meta.card === "string" && isCardId(meta.card)) p.card = meta.card;
}

export function hello(s: HostState, id: string, name: string, look: Look, teacher = false, meta: Meta = {}, now = Date.now()): Out[] {
  const p = P(s, id);
  if (p) {
    p.connected = true;
    p.goneAt = 0;
    if (s.phase === "lobby") { p.name = sanitizeName(name); p.look = sanitizeLook(look); p.teacher = !!teacher; }
    setMeta(p, meta, s.phase === "lobby" || !p.card);
    return [];
  }
  if (s.phase !== "lobby") {
    if (s.players.length >= 20) return [{ to: id, msg: { k: "toast", text: "full" } }];
    const early = (s.phase === "reveal" || s.phase === "play") && now - s.startedAt < LATE_JOIN_MS;
    const np = newPlayer(id, name, look, early, teacher);
    setMeta(np, meta, true);
    s.players.push(np);
    if (early) {
      giveMissions(s, np);
      np.emergencyLeft = s.settings.emergencies;
      return [{ to: id, msg: { k: "teleport", ...mapFor(s).spawn(s.players.length - 1, s.players.length) } }, { to: id, msg: { k: "secret", s: secretFor(s, id, now) } }, { to: id, msg: { k: "toast", text: "justInTime" } }];
    }
    /* later on they watch as ghosts until the next game */
    return [{ to: id, msg: { k: "toast", text: "late" } }];
  }
  if (s.players.length >= 20) return [{ to: id, msg: { k: "toast", text: "full" } }];
  const np = newPlayer(id, name, look, true, teacher);
  setMeta(np, meta, true);
  s.players.push(np);
  return [];
}

function newPlayer(id: string, name: string, look: Look, alive: boolean, teacher: boolean): PlayerState {
  return { id, name: sanitizeName(name), look: sanitizeLook(look), connected: true, alive, role: "crew", tasks: [], done: [], jobs: {}, answers: {}, goneAt: 0, emergencyLeft: 0, killReadyAt: 0, score: 0, teacher: !!teacher, earned: {} };
}

/* every point goes to the session scoreboard and to this game's ledger */
export const POINTS = { mission: 1, vote: 1, report: 1, fix: 1, elimination: 1, survive: 1, crewWin: 2, impostorWin: 3 };
function award(p: PlayerState, reason: string, n: number) {
  p.score += n;
  p.earned = p.earned || {};
  p.earned[reason] = (p.earned[reason] || 0) + n;
}
export const earnedTotal = (p: PlayerState) => Object.values(p.earned || {}).reduce((a, b) => a + b, 0);

/* called once when a game reaches the end screen: survival bonus + reward messages */
export function endRewards(s: HostState): Out[] {
  s.players.forEach((p) => { if (p.alive && p.tasks.length) award(p, "survive", POINTS.survive); });
  return s.players.map((p) => ({
    to: p.id,
    msg: { k: "reward", id: s.matchId || `${s.code}-${s.round}`, points: earnedTotal(p), items: { ...(p.earned || {}) } } as FromHost
  }));
}

export function setLook(s: HostState, id: string, name: string, look: Look, card?: string) {
  const p = P(s, id);
  if (p && s.phase === "lobby") { p.name = sanitizeName(name); p.look = sanitizeLook(look); setMeta(p, { card }, true); }
  return [];
}

export function disconnect(s: HostState, id: string, now = Date.now()) {
  const p = P(s, id);
  if (!p) return;
  p.connected = false;
  p.goneAt = now;
  if (s.phase === "lobby") s.players = s.players.filter((x) => x.id !== id);
}

export function kick(s: HostState, id: string) {
  s.players = s.players.filter((x) => x.id !== id);
}

export function canStart(s: HostState) {
  return s.phase === "lobby" && s.players.filter((p) => p.connected).length >= 3;
}

/* how many phone addicts a game with n players gets */
export const addictCount = (st: HostState["settings"], n: number) => Math.max(1, Math.min(st.impostors, Math.floor((n - 1) / 2)));

/* missions a player can get on this map with these settings */
function pickable(s: HostState) {
  const m = mapFor(s), { content } = s.settings;
  const shut = s.bathLocked && m.spec.bathDoor ? m.rooms.filter((r) => m.roomDoors(r.id).includes(m.spec.bathDoor!)).map((r) => r.id) : [];
  return m.stations.filter((x) => !shut.includes(x.room) && (content !== "unit" || x.fits.length > 0 || x.mission === "errand"));
}
/* missions are spread over the map: each new one is taken far from the ones already chosen, so everybody has a reason to cross it */
function giveMissions(s: HostState, p: PlayerState) {
  const m = mapFor(s), pool = pickable(s), n = Math.max(1, Math.min(pool.length, s.settings.tasksPerPlayer));
  const chosen: typeof pool = [];
  while (chosen.length < n) {
    const left = shuffle(pool.filter((x) => !chosen.includes(x))).slice(0, 4);
    const far = (x: typeof pool[number]) => Math.min(...chosen.map((c) => dist(c, x)), 9e9) - (chosen.some((c) => c.room === x.room) ? 1e4 : 0);
    chosen.push(left.sort((a, b) => far(b) - far(a))[0]);
  }
  p.tasks = chosen.map((x) => x.id);
  p.done = [];
  p.jobs = jobsFor(m, chosen, s.settings, s.players.indexOf(p));
  p.answers = {};
}

/* mission numbers shown before the match starts */
export function missionPreview(s: HostState) {
  const n = s.players.filter((p) => p.connected).length;
  const stations = pickable({ ...s, bathLocked: false });
  const perStudent = Math.max(1, Math.min(stations.length, s.settings.tasksPerPlayer));
  const good = n >= 3 ? n - addictCount(s.settings, n) : 0;
  return { onMap: stations.length, rooms: new Set(stations.map((x) => x.room)).size, perStudent, good, classGoal: good * perStudent, units: s.settings.content === "general" ? 0 : unitPool(s.settings).length };
}

export function startGame(s: HostState, now: number): Out[] {
  s.players = s.players.filter((p) => p.connected);
  const ids = s.players.map((p) => p.id);
  if (ids.length < 3) return [];
  const st = s.settings;
  const count = addictCount(st, ids.length);
  const imps = pickImpostors(ids, count, s.prevImpostors);
  s.prevImpostors = imps;
  s.round += 1;
  s.bodies = [];
  s.meeting = null;
  s.eject = null;
  s.winner = null;
  s.winReason = "";
  s.log = [];
  s.sabotage = null;
  s.sabotageReadyAt = now + REVEAL_MS + FIRST_SABOTAGE_MS;
  s.lastKill = null;
  s.doors = null;
  s.doorsReadyAt = now + REVEAL_MS + FIRST_SABOTAGE_MS;
  s.startedAt = now + REVEAL_MS;
  s.bathLocked = !!mapFor(s).spec.bathDoor && randInt(5) === 0;
  s.players.forEach((p) => { p.role = imps.indexOf(p.id) !== -1 ? "impostor" : "crew"; });
  s.players.forEach((p) => {
    p.alive = true;
    p.goneAt = 0;
    giveMissions(s, p);
    p.emergencyLeft = st.emergencies;
    p.killReadyAt = now + REVEAL_MS + START_COOLDOWN_MS;
    p.earned = {};
  });
  s.phase = "reveal";
  s.phaseEndsAt = now + REVEAL_MS;
  return [...teleportAll(s), ...secrets(s, now)];
}

export function teleportAll(s: HostState): Out[] {
  return s.players.map((p, i) => ({ to: p.id, msg: { k: "teleport", ...mapFor(s).spawn(i, s.players.length) } as FromHost }));
}

export function secrets(s: HostState, now: number): Out[] {
  return s.players.map((p) => ({ to: p.id, msg: { k: "secret", s: secretFor(s, p.id, now) } as FromHost }));
}

export function secretFor(s: HostState, id: string, now: number): Secret {
  const p = P(s, id)!;
  const imp = p.role === "impostor";
  return {
    role: p.role,
    partners: imp ? s.players.filter((x) => x.role === "impostor" && x.id !== id).map((x) => x.id) : [],
    tasks: p.tasks,
    done: p.done,
    jobs: p.jobs || {},
    killMsLeft: Math.max(0, p.killReadyAt - now),
    emergencyLeft: p.emergencyLeft,
    sabotageMsLeft: Math.max(0, s.sabotageReadyAt - now),
    doorsMsLeft: Math.max(0, s.doorsReadyAt - now)
  };
}

export function taskTotals(s: HostState) {
  /* somebody who left the game cannot finish their missions: only what they had done still counts */
  const crew = s.players.filter((p) => p.role === "crew");
  return { done: crew.reduce((a, p) => a + p.done.length, 0), total: crew.reduce((a, p) => a + (p.connected || !p.goneAt ? p.tasks.length : p.done.length), 0) };
}

export function kill(s: HostState, killerId: string, targetId: string, pos: Positions, now: number): Out[] {
  if (s.phase !== "play") return [];
  const k = P(s, killerId), t = P(s, targetId);
  if (!k || !t || !k.alive || !t.alive || k.role !== "impostor" || t.role === "impostor") return [];
  if (now < k.killReadyAt) return [];
  const kp = pos[killerId], tp = pos[targetId];
  if (!kp || !tp || kp.vent || tp.vent || dist(kp, tp) > RANGE.kill + 60) return [];
  t.alive = false;
  const bx = Math.round(tp.x), by = Math.round(tp.y);
  s.bodies.push({ id: t.id, x: bx, y: by });
  s.lastKill = { x: bx, y: by, at: now, victim: t.id };
  k.killReadyAt = now + killPause(s);
  s.log.push(`${k.name} eliminated ${t.name}`);
  award(k, "elimination", POINTS.elimination);
  /* like the original: the killer snaps onto the victim's spot */
  kp.x = bx; kp.y = by;
  const out: Out[] = [
    { to: t.id, msg: { k: "killed", by: k.id } },
    { to: k.id, msg: { k: "teleport", x: bx, y: by } },
    { to: k.id, msg: { k: "secret", s: secretFor(s, k.id, now) } }
  ];
  checkWin(s, now);
  return out;
}

export function report(s: HostState, reporter: string, bodyId: string, pos: Positions, now: number): Out[] {
  if (s.phase !== "play") return [];
  const r = P(s, reporter), b = s.bodies.find((x) => x.id === bodyId);
  const rp = pos[reporter];
  if (!r || !r.alive || !b || !rp || dist(rp, b) > RANGE.report + 60) return [];
  award(r, "report", POINTS.report);
  return startMeeting(s, reporter, "report", now, bodyId, mapFor(s).placeAt(b.x, b.y).id);
}

export function emergency(s: HostState, caller: string, pos: Positions, now: number): Out[] {
  if (s.phase !== "play") return [];
  const c = P(s, caller), cp = pos[caller];
  if (!c || !c.alive || c.emergencyLeft <= 0 || !cp || dist(cp, mapFor(s).spec.bell) > RANGE.bell + 60) return [];
  if (s.sabotage) return [{ to: caller, msg: { k: "toast", text: "bellSabotage" } }];
  if (now < s.phaseEndsAt + EMERGENCY_GRACE_MS) return [{ to: caller, msg: { k: "toast", text: "bellCooldown" } }];
  c.emergencyLeft -= 1;
  return startMeeting(s, caller, "emergency", now);
}

export function teacherMeeting(s: HostState, now: number): Out[] {
  if (s.phase !== "play") return [];
  return startMeeting(s, "teacher", "teacher", now);
}

function startMeeting(s: HostState, caller: string, reason: "report" | "emergency" | "teacher", now: number, victim?: string, room?: string): Out[] {
  s.phase = "meeting";
  s.bodies = [];
  s.sabotage = null;
  s.doors = null;
  s.meeting = { caller, reason, victim, room, startedAt: now, ready: [], stage: "talk", endsAt: now + s.settings.talkSecs * 1000, votes: {}, chat: [] };
  return teleportAll(s);
}

/* first-try answers a phone reports with a finished unit challenge */
function noteAnswers(p: PlayerState, station: string, r: unknown) {
  const job = p.jobs?.[station] || "", ref = job.includes("@") && !job.startsWith("errand") ? job.split("@")[1] : "";
  if (!ref || !Array.isArray(r)) return;
  for (const x of r.slice(0, 8)) {
    if (!Array.isArray(x) || typeof x[0] !== "string" || !x[0].startsWith(ref + ":") || x[0].length > 12) continue;
    const n = Math.max(0, Math.min(10, Math.round(Number(x[2]) || 0))), ok = Math.max(0, Math.min(n, Math.round(Number(x[1]) || 0)));
    const cur = p.answers[x[0]] || [0, 0];
    p.answers[x[0]] = [cur[0] + ok, cur[1] + n];
  }
}

export function taskDone(s: HostState, id: string, station: string, now: number, r?: unknown): Out[] {
  if (s.phase !== "play") return [];
  const p = P(s, id);
  if (!p || p.tasks.indexOf(station) === -1 || p.done.indexOf(station) !== -1) return [];
  p.done.push(station);
  noteAnswers(p, station, r);
  if (p.role === "crew") award(p, "mission", POINTS.mission);
  const out: Out[] = [{ to: id, msg: { k: "secret", s: secretFor(s, id, now) } }];
  checkWin(s, now);
  return out;
}

const alive = (s: HostState) => s.players.filter((p) => p.alive);
/* still part of the balance: connected, or gone for a moment only */
const present = (p: PlayerState, now: number) => p.alive && (p.connected || !p.goneAt || now - p.goneAt < GONE_MS);

/* enough people are done talking: go and vote */
export function ready(s: HostState, id: string, now: number): Out[] {
  const p = P(s, id), m = s.meeting;
  if (!p || !p.alive || !m || m.stage !== "talk" || m.ready.includes(id)) return [];
  m.ready.push(id);
  readyCheck(s, now);
  return [];
}
function readyCheck(s: HostState, now: number) {
  const m = s.meeting;
  if (!m || m.stage !== "talk" || now - m.startedAt < READY_AFTER_MS) return;
  const here = alive(s).filter((x) => x.connected);
  if (here.length && here.filter((x) => m.ready.includes(x.id)).length * 3 >= here.length * 2) toVote(s, now);
}

function toVote(s: HostState, now: number) {
  if (!s.meeting) return;
  s.meeting.stage = "vote";
  s.meeting.endsAt = now + s.settings.voteSecs * 1000;
}

export function vote(s: HostState, id: string, target: string, now: number) {
  const p = P(s, id), m = s.meeting;
  if (!p || !p.alive || !m || m.stage !== "vote" || m.votes[id]) return [];
  if (target !== "skip" && !alive(s).some((x) => x.id === target)) return [];
  m.votes[id] = target;
  if (alive(s).filter((x) => x.connected).every((x) => m.votes[x.id])) toResult(s, now);
  return [];
}

export function tally(s: HostState) {
  const t: Record<string, number> = {};
  Object.values(s.meeting?.votes || {}).forEach((v) => { t[v] = (t[v] || 0) + 1; });
  let best: string | null = null, bestN = 0, tie = false;
  Object.keys(t).forEach((k) => {
    if (t[k] > bestN) { best = k; bestN = t[k]; tie = false; } else if (t[k] === bestN) tie = true;
  });
  const id = tie || best === "skip" ? null : best;
  return { id, tie, tally: t };
}

function toResult(s: HostState, now: number) {
  if (!s.meeting) return;
  s.meeting.stage = "result";
  s.meeting.endsAt = now + RESULT_MS;
}

function doEject(s: HostState, now: number): Out[] {
  const r = tally(s);
  const ej = r.id ? P(s, r.id) : undefined;
  if (ej) { ej.alive = false; s.log.push(`${ej.name} was ejected`); }
  /* one point for every vote that pointed at a real impostor */
  Object.entries(s.meeting?.votes || {}).forEach(([voter, target]) => {
    const t = P(s, target), v = P(s, voter);
    if (t && v && t.role === "impostor" && v.role === "crew") award(v, "vote", POINTS.vote);
  });
  s.eject = { id: ej ? ej.id : null, wasImpostor: !!ej && ej.role === "impostor", tie: r.tie, tally: r.tally };
  s.phase = "eject";
  s.phaseEndsAt = now + EJECT_MS;
  return ej ? [{ to: ej.id, msg: { k: "killed" } }] : [];
}

export function checkWin(s: HostState, now: number) {
  if (s.phase === "lobby" || s.phase === "end") return;
  const a = s.players.filter((p) => present(p, now));
  const imps = a.filter((p) => p.role === "impostor").length;
  const crew = a.length - imps;
  const tt = taskTotals(s);
  let w: Role | null = null, why = "";
  if (imps === 0) { w = "crew"; why = s.players.some((p) => p.role === "impostor" && p.alive) ? "impostorLeft" : "impostorsOut"; }
  else if (imps >= crew) { w = "impostor"; why = "outnumber"; }
  else if (tt.total > 0 && tt.done >= tt.total) { w = "crew"; why = "tasks"; }
  if (!w) return;
  s.winner = w;
  s.winReason = why;
  s.phase = "end";
  s.phaseEndsAt = now;
  s.meeting = null;
  s.players.forEach((p) => {
    if (w === "crew" && p.role === "crew") award(p, "win", POINTS.crewWin);
    if (w === "impostor" && p.role === "impostor") award(p, "win", POINTS.impostorWin);
  });
}

export function chat(s: HostState, id: string, text: string, now: number): Out[] {
  const p = P(s, id), m = s.meeting;
  if (!p || !p.alive || !m || m.stage === "result") return [];
  const t = String(text || "").replace(/\s+/g, " ").trim().slice(0, 80);
  if (!t) return [];
  const mine = m.chat.filter((c) => c.id === id);
  if (mine.length && now - mine[mine.length - 1].at < 1500) return [];
  m.chat.push({ id, text: t, at: now });
  if (m.chat.length > 60) m.chat.splice(0, m.chat.length - 60);
  return [];
}

export function sabotage(s: HostState, id: string, kind: SabotageKind, now: number): Out[] {
  if (kind !== "lights" && kind !== "alarm" && kind !== "wifi") return [];
  const p = P(s, id);
  if (s.phase !== "play" || !s.settings.sabotage || !p || p.role !== "impostor" || s.sabotage) return [];
  if (now < s.sabotageReadyAt) return [];
  s.sabotage = { kind, startedAt: now, endsAt: kind === "alarm" ? now + ALARM_MS : 0, holds: kind === "alarm" ? { A: [], B: [] } : {} };
  s.log.push(`sabotage: ${kind}`);
  return [];
}

/* lock a room for a few seconds: nobody goes in or out */
export function doors(s: HostState, id: string, room: string, now: number): Out[] {
  const p = P(s, id), m = mapFor(s);
  if (s.phase !== "play" || !s.settings.sabotage || !p || p.role !== "impostor" || s.doors || now < s.doorsReadyAt) return [];
  if (!m.room(room) || !m.roomDoors(room).length) return [];
  s.doors = { room, endsAt: now + DOORS_MS };
  s.doorsReadyAt = now + DOORS_MS + DOORS_COOLDOWN_MS;
  s.log.push(`doors: ${room}`);
  return s.players.filter((x) => x.role === "impostor").map((x) => ({ to: x.id, msg: { k: "secret", s: secretFor(s, x.id, now) } as FromHost }));
}

function fixed(s: HostState, now: number) {
  s.sabotage = null;
  s.sabotageReadyAt = now + SABOTAGE_COOLDOWN_MS;
}

export function fixLights(s: HostState, id: string, pos: Positions, now: number): Out[] {
  const p = P(s, id), pp = pos[id];
  if (!p || !p.alive || s.sabotage?.kind !== "lights" || !pp || dist(pp, mapFor(s).spec.fuse) > RANGE.fix + 60) return [];
  if (p.role === "crew") award(p, "fix", POINTS.fix);
  fixed(s, now);
  return [];
}

/* the storm of notifications stops at the router */
export function fixWifi(s: HostState, id: string, pos: Positions, now: number): Out[] {
  const p = P(s, id), pp = pos[id];
  if (!p || !p.alive || s.sabotage?.kind !== "wifi" || !pp || dist(pp, mapFor(s).spec.router) > RANGE.fix + 60) return [];
  if (p.role === "crew") award(p, "fix", POINTS.fix);
  fixed(s, now);
  return [];
}

export function hold(s: HostState, id: string, panel: string, on: boolean, pos: Positions, now: number): Out[] {
  const p = P(s, id), sb = s.sabotage, pp = pos[id];
  const panels = mapFor(s).spec.panels, pn = panels.find((x) => x.id === panel);
  if (!p || !p.alive || !sb || sb.kind !== "alarm" || !pn) return [];
  const list = (sb.holds[panel] || []).filter((x) => x !== id);
  if (on && pp && dist(pp, pn) <= RANGE.fix + 60) list.push(id);
  sb.holds[panel] = list;
  if (panels.every((x) => (sb.holds[x.id] || []).length > 0)) {
    new Set(Object.values(sb.holds).flat()).forEach((hid) => { const h = P(s, hid); if (h && h.role === "crew") award(h, "fix", POINTS.fix); });
    fixed(s, now);
  }
  return [];
}

/* holders who walk away let go of the panel */
function pruneHolds(s: HostState, pos: Positions) {
  const sb = s.sabotage;
  if (!sb || sb.kind !== "alarm") return;
  mapFor(s).spec.panels.forEach((pn) => {
    sb.holds[pn.id] = (sb.holds[pn.id] || []).filter((id) => {
      const pp = pos[id], p = P(s, id);
      return p && p.alive && pp && dist(pp, pn) <= RANGE.fix + 80;
    });
  });
}

/* advance timed phases; returns messages to send */
export function tick(s: HostState, now: number, pos: Positions = {}): Out[] {
  if (s.phase === "play" && s.sabotage?.kind === "alarm") {
    pruneHolds(s, pos);
    if (now >= s.sabotage.endsAt) {
      s.sabotage = null;
      s.winner = "impostor";
      s.winReason = "alarm";
      s.phase = "end";
      s.phaseEndsAt = now;
      s.players.forEach((p) => { if (p.role === "impostor") award(p, "win", POINTS.impostorWin); });
      return [];
    }
  }
  if (s.phase === "play" && s.doors && now >= s.doors.endsAt) s.doors = null;
  if (s.phase === "play" && s.players.some((p) => p.goneAt)) { checkWin(s, now); if ((s.phase as string) === "end") return []; }
  readyCheck(s, now);
  if (s.phase === "reveal" && now >= s.phaseEndsAt) {
    s.phase = "play";
    s.phaseEndsAt = now;
    return secrets(s, now);
  }
  if (s.phase === "meeting" && s.meeting && now >= s.meeting.endsAt) {
    if (s.meeting.stage === "talk") { toVote(s, now); return []; }
    if (s.meeting.stage === "vote") { toResult(s, now); return []; }
    return doEject(s, now);
  }
  if (s.phase === "eject" && now >= s.phaseEndsAt) {
    s.meeting = null;
    checkWin(s, now);
    if (s.phase === "eject") {
      s.phase = "play";
      s.phaseEndsAt = now;
      s.players.forEach((p) => { if (p.role === "impostor") p.killReadyAt = now + killPause(s); });
      s.sabotageReadyAt = Math.max(s.sabotageReadyAt, now + FIRST_SABOTAGE_MS / 2);
      return [...teleportAll(s), ...secrets(s, now)];
    }
  }
  return [];
}

export function skipStage(s: HostState, now: number): Out[] {
  if (s.phase === "meeting" && s.meeting) { s.meeting.endsAt = now; return tick(s, now); }
  if (s.phase === "reveal" || s.phase === "eject") { s.phaseEndsAt = now; return tick(s, now); }
  return [];
}

export function backToLobby(s: HostState) {
  s.phase = "lobby";
  s.meeting = null;
  s.eject = null;
  s.bodies = [];
  s.winner = null;
  s.players = s.players.filter((p) => p.connected);
  s.players.forEach((p) => { p.alive = true; p.role = "crew"; p.tasks = []; p.done = []; p.jobs = {}; p.answers = {}; });
}

export function endGame(s: HostState, now: number) {
  if (s.phase === "lobby") return;
  s.winner = null;
  s.winReason = "teacher";
  s.phase = "end";
  s.phaseEndsAt = now;
  s.meeting = null;
}

/* the class together: first-try answers per lesson, weakest lesson first */
export function review(s: HostState) {
  const sum: Record<string, [number, number]> = {};
  s.players.forEach((p) => Object.entries(p.answers || {}).forEach(([k, [ok, n]]) => { const c = (sum[k] ||= [0, 0]); c[0] += ok; c[1] += n; }));
  return Object.entries(sum).filter(([, v]) => v[1] > 0).map(([k, [ok, n]]) => ({ k, ok, n })).sort((a, b) => a.ok / a.n - b.ok / b.n || b.n - a.n).slice(0, 12);
}

export function publicState(s: HostState, now: number): PublicState {
  const showRoles = s.phase === "end";
  const tt = taskTotals(s);
  const m = s.meeting;
  return {
    v: PROTOCOL,
    code: s.code,
    phase: s.phase,
    settings: s.settings,
    players: s.players.map((p) => ({
      id: p.id, name: p.name, look: p.look, alive: p.alive, connected: p.connected, score: p.score, teacher: p.teacher,
      earned: s.phase === "end" ? earnedTotal(p) : undefined,
      role: showRoles || (s.eject && s.eject.id === p.id && s.phase === "eject") ? p.role : undefined
    })),
    bodies: s.bodies,
    tasksDone: tt.done,
    tasksTotal: tt.total,
    meeting: m ? {
      caller: m.caller, reason: m.reason, victim: m.victim, room: m.room, ready: m.ready || [], stage: m.stage, chat: m.chat,
      msLeft: Math.max(0, m.endsAt - now), voted: Object.keys(m.votes),
      votes: m.stage === "result" ? m.votes : undefined
    } : null,
    eject: s.eject,
    winner: s.winner,
    winReason: s.winReason,
    msLeft: Math.max(0, s.phaseEndsAt - now),
    round: s.round,
    sabotage: s.sabotage ? {
      kind: s.sabotage.kind,
      msLeft: s.sabotage.endsAt ? Math.max(0, s.sabotage.endsAt - now) : 0,
      held: Object.keys(s.sabotage.holds).filter((k) => s.sabotage!.holds[k].length > 0)
    } : null,
    doors: s.doors ? { room: s.doors.room, msLeft: Math.max(0, s.doors.endsAt - now) } : null,
    bathLocked: !!s.bathLocked,
    review: s.phase === "end" ? review(s) : undefined,
    lastKill: s.lastKill && now - s.lastKill.at < 4000 ? { x: s.lastKill.x, y: s.lastKill.y, ago: now - s.lastKill.at, victim: s.lastKill.victim } : null
  };
}
