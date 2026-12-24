/* The game world on the phone: a canvas that redraws every frame (scene.ts) and a light React HUD on top (about ten
   updates a second), so walking stays smooth on modest phones. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Relay } from "@/lib/relay";
import type { EmoteMsg, PosMsg, PublicState, Secret, ToHost, VentFx } from "./types";
import type { GStrings } from "./i18n";
import type { Lang } from "../shared/proximity";
import { GHOST_SPEED, RANGE, SPEED, VISION, dist, type GameMap, type Pt, type Station } from "./map";
import { mapOf, placeName } from "./maps";
import { closedDoors } from "./engine";
import { readJob } from "./jobs";
import { fill, missionLabel } from "./labels";
import { loadPack, splitRef } from "./units";
import { Scene, overview, type Actor, type Marker } from "./render/scene";
import { MissionPanel } from "./MissionPanel";
import { AttendancePanel, ErrandPanel, FusePanel, NotificationRain, WifiPanel } from "./Tools";
import { TaskBar } from "./Host";
import { sfx } from "./sfx";
import { AppIcon, type GlyphName } from "@/components/icons";

export type Other = { x: number; y: number; dir: number; m: boolean; dx: number; dy: number; at: number; v?: string };
export type Fx = { x: number; y: number; at: number };
export type Mine = { x: number; y: number; dir: number; m: boolean; v?: string };
export const EMOTES = ["👋", "😱", "🤔", "👍", "😂", "❗"];

type Ref<T> = React.MutableRefObject<T>;
interface Props {
  T: GStrings; lang: Lang; me: string; pub: PublicState & { at: number }; secret: (Secret & { at: number }) | null;
  relay: Ref<Relay | null>; others: Ref<Record<string, Other>>; mine: Ref<Mine>; send: (m: ToHost) => void; alive: boolean;
  emotes: Ref<Record<string, { e: string; at: number }>>; ventFx: Ref<Fx[]>; shake: Ref<number>; route: Ref<string[]>; keep: Ref<Keep>;
}

/* what must survive a meeting (this view closes while people talk and vote) */
export interface Keep { round: number; done: string[]; books: number[]; carry: Carry | null; track: string | null; list: boolean }
export const newKeep = (round: number): Keep => ({ round, done: [], books: [], carry: null, track: null, list: true });
/* errand in your hands: where it goes, since when, and wrong rooms tried */
type Carry = { station: string; room: string; at: number; miss: number };

export function PlayView(props: Props) {
  const { T, lang, me, pub, secret, relay, others, mine, send, alive, emotes, ventFx, shake, route, keep } = props;
  const es = lang === "es";
  const map = mapOf(pub.settings.map), spec = map.spec;
  if (keep.current.round !== pub.round) keep.current = newKeep(pub.round);
  const K0 = keep.current;
  const [, setTick] = useState(0);
  const [panel, setPanel] = useState<Station | null>(null);
  const [tool, setTool] = useState<"" | "fuse" | "wifi" | "map" | "board" | "errand">("");
  const [showList, setShowList] = useState(K0.list);
  const [showEmotes, setShowEmotes] = useState(false);
  const [sab, setSab] = useState<"" | "menu" | "doors">("");
  const [done, setDone] = useState<string[]>(K0.done);
  const [holding, setHolding] = useState<string | null>(null);
  const [foundBooks, setFoundBooks] = useState<number[]>(K0.books);
  const [note, setNote] = useState<{ text: string; c: string } | null>(null);
  const [bathBanner, setBathBanner] = useState(pub.bathLocked);
  const [track, setTrack] = useState<string | null>(K0.track);
  const [carry, setCarry] = useState<Carry | null>(K0.carry);
  keep.current = { round: pub.round, done, books: foundBooks, carry, track, list: showList };
  const [roomFlash, setRoomFlash] = useState<{ en: string; es: string; accent: string } | null>(null);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const cvRef = useRef<HTMLCanvasElement>(null);
  const joy = useRef<{ ox: number; oy: number; x: number; y: number; id: number } | null>(null);
  const joyEl = useRef<HTMLDivElement>(null);
  const keys = useRef<Record<string, boolean>>({});
  const noteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = useCallback((text: string, c = "#3a5bc7") => {
    setNote({ text, c });
    if (noteTimer.current) clearTimeout(noteTimer.current);
    noteTimer.current = setTimeout(() => setNote(null), 2800);
  }, []);
  useEffect(() => () => { if (noteTimer.current) clearTimeout(noteTimer.current); }, []);

  const p = mine.current;
  /* a phone that comes back in the middle of a game (page reloaded) has no place yet */
  if (!p.x && !p.y) Object.assign(p, map.spawn(Math.max(0, pub.players.findIndex((x) => x.id === me)), pub.players.length));
  const ghost = !alive;
  const imp = secret?.role === "impostor";
  const kind = pub.sabotage?.kind;
  const lights = kind === "lights", alarm = kind === "alarm", storm = kind === "wifi" && !imp;
  const doneSet = new Set([...(secret?.done || []), ...done]);
  const myTasks = (secret?.tasks || []).map((sid) => map.station(sid)!).filter(Boolean);
  const todo = myTasks.filter((s) => !doneSet.has(s.id));
  const jobs = secret?.jobs || {};

  /* walls that are shut right now */
  const shutKey = `${pub.bathLocked}:${pub.doors?.room || ""}`;
  const shutNow = useMemo(() => (pub.doors ? map.roomDoors(pub.doors.room) : []), [map, pub.doors?.room]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { map.setClosed(closedDoors(pub.settings, pub.bathLocked, pub.doors?.room)); return () => map.setClosed([]); }, [map, shutKey]); // eslint-disable-line react-hooks/exhaustive-deps

  /* questions of my unit missions, ready before I reach them */
  const jobsKey = Object.values(jobs).join();
  useEffect(() => {
    new Set(Object.values(jobs).map(readJob).filter((j) => j && j.kind !== "errand").map((j) => splitRef(j!.ref).level)).forEach((l) => void loadPack(l).catch(() => {}));
  }, [jobsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  /* the missing books: three spots, the same all game */
  const booksSt = todo.find((x) => x.mission === "books" && !jobs[x.id]);
  const bookSpots = useMemo(() => {
    let h = 7;
    for (const ch of me + ":" + pub.round) h = (h * 31 + ch.charCodeAt(0)) % 100003;
    const idx = spec.bookSpots.map((_, i) => i).sort((a, b) => ((a * 7919 + h) % 97) - ((b * 7919 + h) % 97));
    return idx.slice(0, 3).map((i) => spec.bookSpots[i]);
  }, [me, pub.round, spec]);
  const booksLeft = booksSt ? bookSpots.filter((_, i) => !foundBooks.includes(i)) : [];

  /* what the dotted path follows: a repair first, then the mission you picked or the closest one */
  const helped = !!carry && (carry.miss >= 2 || performance.now() - carry.at > 45000);
  const target = ((): { key: string; at: Pt; c: string } | null => {
    if (alarm && alive && !imp) { const q = spec.panels.filter((a) => !pub.sabotage!.held.includes(a.id) || a.id === holding).sort((a, b) => dist(p, a) - dist(p, b))[0]; if (q) return { key: "al" + q.id, at: q, c: "#e23d4f" }; }
    if (lights && alive && !imp) return { key: "fuse", at: spec.fuse, c: "#e23d4f" };
    if (storm) return null;
    if (carry) return helped ? { key: "drop", at: map.dropPoint(carry.room), c: "#8fd14f" } : null;
    const goal = (s: Station) => (s === booksSt && booksLeft.length ? booksLeft.slice().sort((a, b) => dist(p, a) - dist(p, b))[0] : { x: s.x, y: s.y });
    const chosen = todo.find((s) => s.id === track) || (imp ? undefined : todo.map((s) => ({ s, d: map.walkDist(p, goal(s)) })).sort((a, b) => a.d - b.d)[0]?.s);
    return chosen ? { key: chosen.id, at: goal(chosen), c: "#f5c518" } : null;
  })();
  /* the closest mission is chosen once and kept until it is done, so the path does not jump around */
  useEffect(() => { if (!track && target && todo.some((s) => s.id === target.key)) setTrack(target.key); if (track && !todo.some((s) => s.id === track)) setTrack(null); });

  /* everything the drawing loop needs, without restarting it */
  const live = { pub, secret, alive, ghost, imp, lights, alarm, storm, todo, booksLeft, bookSpots, foundBooks, booksSt, target, carry, shutNow, holding, busy: !!panel || !!tool, size };
  const L = useRef(live);
  L.current = live;
  const near = useNear(live, map, others, mine, me);

  const sendPos = useCallback(() => {
    const q = mine.current;
    relay.current?.send({ k: "pos", x: Math.round(q.x), y: Math.round(q.y), dir: q.dir, m: q.m, v: q.v } satisfies PosMsg, undefined, true);
  }, [mine, relay]);

  useEffect(() => {
    const onR = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    const typing = (e: KeyboardEvent) => (e.target as HTMLElement)?.tagName === "INPUT";
    const kd = (e: KeyboardEvent) => {
      if (typing(e)) return;
      keys.current[e.key.toLowerCase()] = true;
      if (/^Arrow| $/.test(e.key)) e.preventDefault();
    };
    const ku = (e: KeyboardEvent) => { keys.current[e.key.toLowerCase()] = false; };
    const off = () => { keys.current = {}; joy.current = null; };
    window.addEventListener("resize", onR);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    window.addEventListener("blur", off);
    let lock: { release: () => Promise<void> } | null = null;
    (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<typeof lock> } }).wakeLock?.request("screen").then((l) => { lock = l; }).catch(() => {});
    const iv = setInterval(() => setTick((x) => (x + 1) % 1e6), 100);
    return () => { window.removeEventListener("resize", onR); window.removeEventListener("keydown", kd); window.removeEventListener("keyup", ku); window.removeEventListener("blur", off); clearInterval(iv); lock?.release().catch(() => {}); };
  }, []);

  /* ---------------- the loop: move, then draw ---------------- */
  useEffect(() => {
    const cv = cvRef.current;
    if (!cv) return;
    const scene = new Scene(map, cv);
    let raf = 0, last = performance.now(), lastSend = 0, wasMoving = false, ema = 1 / 60, lite = false, slow = 0, lastRoom = "", guide: Pt[] | null = null, guideAt: Pt = { x: 0, y: 0 }, guideKey = "", inScan = false, scanAt = -9999;
    let sizeKey = "";
    const dust: (Fx & { r: number })[] = [], lastDust: Record<string, number> = {};
    const v = { x: 0, y: 0 };
    const loop = (t: number) => {
      raf = requestAnimationFrame(loop);
      const S = L.current, q = mine.current;
      const raw = (t - last) / 1000;
      /* at most ~60 frames a second, also on 120 Hz screens */
      if (raw < 0.0125) return;
      const dt = Math.min(0.05, raw);
      last = t;
      /* a phone that cannot keep up gets fewer pixels, no dust and coarser light; it is judged once it has settled */
      ema = ema * 0.96 + dt * 0.04;
      slow = ema > 0.029 ? slow + dt : 0;
      if (!lite && slow > 2.5) { lite = true; sizeKey = ""; }

      let vx = 0, vy = 0;
      if (!S.busy && !q.v) {
        const k = keys.current;
        vx = (k["d"] || k["arrowright"] ? 1 : 0) - (k["a"] || k["arrowleft"] ? 1 : 0);
        vy = (k["s"] || k["arrowdown"] ? 1 : 0) - (k["w"] || k["arrowup"] ? 1 : 0);
        const j = joy.current;
        if (j) {
          const dx = j.x - j.ox, dy = j.y - j.oy, d = Math.hypot(dx, dy);
          if (d > 8) { const s = Math.min(1, 0.35 + d / 70); vx = (dx / d) * s; vy = (dy / d) * s; }
        }
      }
      const mag = Math.hypot(vx, vy);
      const x0 = q.x, y0 = q.y;
      if (mag > 0.05) {
        const s = (Math.min(1, mag) / mag) * SPEED * dt * (S.ghost ? GHOST_SPEED : 1);
        const r = S.ghost ? map.ghostMove(q.x, q.y, vx * s, vy * s) : map.move(q.x, q.y, vx * s, vy * s);
        q.m = Math.hypot(r.x - q.x, r.y - q.y) > 0.2;
        q.x = r.x; q.y = r.y;
        if (Math.abs(vx) > 0.1) q.dir = vx > 0 ? 1 : -1;
      } else {
        q.m = false;
        /* a door that shut on top of you lets you out */
        if (!S.ghost && !q.v && !map.walkable(q.x, q.y)) { const r = map.move(q.x, q.y, 0, 0); q.x = r.x; q.y = r.y; }
      }
      let carried = false;
      const belt = S.ghost || q.v ? null : map.beltAt(q.x, q.y);
      if (belt) { const r = map.move(q.x, q.y, belt.vx * dt, belt.vy * dt); carried = r.x !== q.x || r.y !== q.y; q.x = r.x; q.y = r.y; }
      const going = q.m || carried;
      if ((going && t - lastSend > 90) || (wasMoving && !going) || t - lastSend > 1000) { sendPos(); lastSend = t; }
      wasMoving = going;
      v.x = v.x * 0.9 + ((q.x - x0) / dt / SPEED) * 0.1; v.y = v.y * 0.9 + ((q.y - y0) / dt / SPEED) * 0.1;

      const f = 1 - Math.exp(-dt * 12);
      Object.values(others.current).forEach((o) => { o.dx += (o.x - o.dx) * f; o.dy += (o.y - o.dy) * f; });

      /* the way you came: rooms in order, for the meeting */
      const room = map.roomAt(q.x, q.y);
      if (!S.ghost && !q.v && (room?.id || "") !== lastRoom) {
        lastRoom = room?.id || "";
        if (room) {
          if (route.current[route.current.length - 1] !== room.id) route.current = route.current.concat(room.id).slice(-6);
          setRoomFlash({ en: room.en, es: room.es, accent: room.accent });
        }
      }

      /* books are picked up by walking over them */
      if (S.booksSt && !S.ghost) S.bookSpots.forEach((b, i) => { if (!S.foundBooks.includes(i) && dist(q, b) < 70) { S.foundBooks = S.foundBooks.concat(i); setFoundBooks((a) => (a.includes(i) ? a : a.concat(i))); sfx.task(); } });

      if (!lite) {
        const add = (key: string, x: number, y: number) => { if (t - (lastDust[key] || 0) < 120) return; lastDust[key] = t; dust.push({ x: x + (Math.random() - 0.5) * 16, y: y - 2, at: t, r: 5 + Math.random() * 4 }); };
        if (q.m && !S.ghost) add("me", q.x, q.y);
        Object.entries(others.current).forEach(([oid, o]) => { if (o.m && !o.v) add(oid, o.dx, o.dy); });
      }
      while (dust.length && t - dust[0].at > 520) dust.shift();
      ventFx.current = ventFx.current.filter((e) => t - e.at < 700);

      /* camera */
      const { w, h } = S.size, portrait = h >= w;
      const vw = portrait ? 900 : Math.min(1700, 820 * (w / h)), vh = portrait ? Math.min(1750, 900 * (h / w)) : 820;
      const scale = Math.max(w / vw, h / vh);
      const key = `${w}x${h}:${lite}`;
      if (key !== sizeKey) { sizeKey = key; scene.resize(w, h, scale, lite); }
      const sa = (t - shake.current) / 1000, sh = sa < 0.35 ? Math.sin(sa * 90) * 10 * (1 - sa / 0.35) : 0;

      /* sight */
      const vision = S.imp ? VISION.impostor : VISION.crew * (S.lights ? VISION.lightsOut : 1);
      const eye = { x: q.x, y: q.y - 30 };
      const sees = (a: Pt) => S.ghost || (dist(eye, a) < vision + 30 && map.lineOfSight(eye, { x: a.x, y: a.y - 30 }));

      /* guide line */
      if (S.target && !S.ghost && !q.v) {
        if (S.target.key !== guideKey || dist(guideAt, q) > 50) {
          guideKey = S.target.key; guideAt = { x: q.x, y: q.y };
          const way = map.path(q, S.target.at);
          guide = way && way.length ? [{ x: q.x, y: q.y }, ...way] : null;
        } else if (guide) guide[0] = { x: q.x, y: q.y };
      } else { guide = null; guideKey = ""; }

      const now = Date.now(), secs = t / 1000;
      const { pub: P, secret: X } = S;
      const actors: Actor[] = [];
      const kt = nearestPrey(S, map, others.current, q, me, now);
      for (const pl of P.players) {
        const partner = S.imp && X!.partners.includes(pl.id);
        const em = emotes.current[pl.id], age = em ? (t - em.at) / 1000 : 99;
        const name = (pl.teacher ? "🎓 " : "") + pl.name, nameColor = partner || (pl.id === me && S.imp) ? "#ff6a6a" : "#f2efe6";
        if (pl.id === me) {
          if (!q.v) actors.push({ id: me, look: pl.look, x: q.x, y: q.y, name, nameColor, me: true, carry: !!S.carry, emote: em ? { e: em.e, age } : undefined, pose: { dir: q.dir, moving: q.m, ghost: S.ghost, happy: sa < 0.6 } });
          continue;
        }
        const o = others.current[pl.id];
        if (!pl.connected || !o || o.v || (!pl.alive && !S.ghost) || !sees({ x: o.dx, y: o.dy })) continue;
        actors.push({ id: pl.id, look: pl.look, x: o.dx, y: o.dy, name, nameColor, ring: kt === pl.id, emote: em ? { e: em.e, age } : undefined, pose: { dir: o.dir, moving: o.m, ghost: !pl.alive } });
      }
      for (const b of P.bodies) { const who = P.players.find((x) => x.id === b.id); if (who && sees(b)) actors.push({ id: "b" + b.id, seed: who.id, look: who.look, x: b.x, y: b.y, pose: { dead: true } }); }

      /* the watchman looks at whoever is closest */
      const g = spec.guard;
      let guardLook = Math.sin(secs * 0.5) > 0 ? 1 : -1;
      const nearGuard = !!g && !S.ghost && dist(q, g) < 260;
      if (g) { let bd = 400; for (const o of [{ x: q.x, y: q.y }, ...Object.values(others.current).filter((o) => !o.v).map((o) => ({ x: o.dx, y: o.dy }))]) { const d = dist(o, g); if (d < bd) { bd = d; guardLook = o.x < g.x ? -1 : 1; } } }
      const sc = spec.scanner;
      if (sc) {
        const inside = (a: Pt) => a.x > sc.x && a.x < sc.x + sc.w && a.y > sc.y - 10 && a.y < sc.y + sc.h + 10;
        const some = (!S.ghost && inside(q)) || Object.values(others.current).some((o) => !o.v && inside({ x: o.dx, y: o.dy }));
        if (some && !inScan) { scanAt = t; if (dist(q, sc) < 500) sfx.vote(); }
        inScan = some;
      }

      const markers: Marker[] = [];
      if (!S.storm) {
        S.todo.forEach((s) => { if (!(s === S.booksSt && S.booksLeft.length) && s.id !== S.carry?.station) markers.push({ x: s.x, y: s.y, c: "#f5c518", kind: "mission", tracked: s.id === S.target?.key }); });
        S.booksLeft.forEach((b) => markers.push({ x: b.x, y: b.y, c: "#3fa7d6", kind: "book" }));
      }
      if (S.target?.key === "drop") markers.push({ ...S.target.at, c: "#8fd14f", kind: "drop", tracked: true });
      if (!S.ghost) {
        if (S.lights) markers.push({ ...spec.fuse, c: "#e23d4f", kind: "fix" });
        if (P.sabotage?.kind === "wifi") markers.push({ ...spec.router, c: "#4fb7e8", kind: "fix" });
        if (S.alarm) spec.panels.forEach((a) => markers.push({ x: a.x, y: a.y, c: "#e23d4f", kind: "fix", on: P.sabotage!.held.includes(a.id) }));
      }
      const lk = P.lastKill, kAge = lk ? (now - (P.at - lk.ago)) / 1000 : 99;
      const vents = [
        ...(P.settings.vents && S.imp && q.v ? map.vents.filter((e) => e.id === q.v).map((e) => ({ x: e.x, y: e.y, open: 1 })) : []),
        ...ventFx.current.filter((e) => sees(e)).map((e) => ({ x: e.x, y: e.y, open: Math.sin(Math.min(1, (t - e.at) / 600) * Math.PI) }))
      ];
      scene.draw({
        t: secs, cx: q.x + sh, cy: q.y - 40, moving: v, actors, vents,
        dust: dust.map((d) => ({ x: d.x, y: d.y, r: d.r, a: (t - d.at) / 520 })),
        zap: lk && kAge < 1.4 && sees(lk) ? { x: lk.x, y: lk.y, age: kAge } : undefined,
        guard: g ? { look: guardLook, alert: nearGuard, say: nearGuard ? (S.todo.some((x) => x.mission === "security" && !X?.jobs?.[x.id]) ? "Security check, please!" : "Good evening!") : undefined } : undefined,
        shut: S.shutNow, bathShut: P.bathLocked ? spec.bathDoor : undefined,
        sight: S.ghost ? null : map.sight(eye.x, eye.y, vision, lite ? 100 : 180), eye, vision, dark: S.lights && !S.imp,
        markers, guide, guideColor: S.target?.c || "#f5c518", scan: Math.max(0, 1 - (t - scanAt) / 700)
      }, lite);

      /* thumb stick */
      const je = joyEl.current, j = joy.current;
      if (je) {
        je.style.display = j && !S.busy ? "block" : "none";
        if (j) { const dx = j.x - j.ox, dy = j.y - j.oy, d = Math.hypot(dx, dy) || 1, m = Math.min(56, d); je.style.transform = `translate(${j.ox - 62}px,${j.oy - 62}px)`; (je.firstChild as HTMLElement).style.transform = `translate(${(dx / d) * m}px,${(dy / d) * m}px)`; }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [map, spec, mine, others, sendPos, ventFx, emotes, shake, route, me]);

  /* ---------------- HUD ---------------- */
  /* on a phone the full list folds after a moment and leaves only the mission you follow */
  useEffect(() => { if (window.innerWidth > 720 || K0.done.length || !K0.list) return; const t = setTimeout(() => setShowList(false), 9000); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!roomFlash) return; const t = setTimeout(() => setRoomFlash(null), 1700); return () => clearTimeout(t); }, [roomFlash]);
  useEffect(() => { if (!bathBanner) return; const t = setTimeout(() => setBathBanner(false), 7000); return () => clearTimeout(t); }, [bathBanner]);
  /* walking away lets go of the alarm panel */
  useEffect(() => { if (holding && near.panel?.id !== holding) { send({ k: "hold", panel: holding, on: false }); setHolding(null); } }, [holding, near.panel, send]);
  /* somebody else repaired it, or I died: close what no longer applies */
  useEffect(() => { if ((tool === "fuse" && !lights) || (tool === "wifi" && kind !== "wifi") || ((tool === "map") && storm)) setTool(""); }, [tool, lights, kind, storm]);

  const nowMs = Date.now();
  const since = secret ? nowMs - secret.at : 0;
  const killMs = secret ? Math.max(0, secret.killMsLeft - since) : 0;
  const sabMs = secret ? Math.max(0, secret.sabotageMsLeft - since) : 0;
  const doorMs = secret ? Math.max(0, secret.doorsMsLeft - since) : 0;
  const inVent = p.v ? map.vents.find((x) => x.id === p.v) : undefined;
  const here = map.roomAt(p.x, p.y);

  const finish = (sid: string, r?: [string, number, number][]) => { setDone((d) => d.concat(sid)); send({ k: "task", station: sid, r }); };
  const use = () => {
    if (near.fuse) setTool("fuse");
    else if (near.router) setTool("wifi");
    else if (carry && here) {
      if (here.id === carry.room) { sfx.task(); if (!imp) finish(carry.station); else setDone((d) => d.concat(carry.station)); say(`✓ ${here.en}: ${here.about}`, "#3f8f4a"); setCarry(null); }
      else { sfx.wrong(); setCarry({ ...carry, miss: carry.miss + 1 }); say(T.notHere, "#b4441f"); }
    } else if (near.station) {
      const st = near.station;
      if (st === booksSt && booksLeft.length) say(`${3 - booksLeft.length}/3 · ${T.booksHint}`);
      else if (readJob(jobs[st.id])?.kind === "errand") { setPanel(st); setTool("errand"); }
      else setPanel(st);
    } else if (near.bell) send({ k: "emergency" });
    else if (near.board) setTool("board");
  };
  /* keyboard: E or space to act, Q to eliminate, R to report, M for the map */
  const act = useRef<Record<string, () => void>>({});
  act.current = {
    e: use, " ": use, q: () => near.prey && send({ k: "kill", target: near.prey }), r: () => near.body && send({ k: "report", body: near.body }), m: () => !storm && setTool((x) => (x === "map" ? "" : "map"))
  };
  useEffect(() => {
    const kd = (e: KeyboardEvent) => { if (e.repeat || (e.target as HTMLElement)?.tagName === "INPUT" || (e.target as HTMLElement)?.closest?.("button")) return; const k = e.key.toLowerCase(); if (L.current.busy && k !== "m") return; act.current[k]?.(); };
    window.addEventListener("keydown", kd);
    return () => window.removeEventListener("keydown", kd);
  }, []);

  const ventTo = (vid: string | undefined) => {
    const e = map.vents.find((x) => x.id === (vid || p.v));
    if (!e) return;
    relay.current?.send({ k: "ventfx", x: e.x, y: e.y } satisfies VentFx, undefined, true);
    ventFx.current.push({ x: e.x, y: e.y, at: performance.now() });
    p.x = e.x; p.y = e.y + 2; p.v = vid;
    sfx.vent();
    sendPos();
  };
  const emote = (e: string) => {
    relay.current?.send({ k: "emote", e } satisfies EmoteMsg, undefined, true);
    emotes.current[me] = { e, at: performance.now() };
    setShowEmotes(false);
    sfx.pop();
  };

  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button,[data-ui]") || joy.current) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    joy.current = { ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const onMove = (e: React.PointerEvent) => {
    const j = joy.current;
    if (!j || j.id !== e.pointerId) return;
    j.x = e.clientX; j.y = e.clientY;
    /* the base follows a thumb that wanders off, so turning around is always quick */
    const dx = j.x - j.ox, dy = j.y - j.oy, d = Math.hypot(dx, dy);
    if (d > 78) { j.ox += (dx / d) * (d - 78); j.oy += (dy / d) * (d - 78); }
  };
  const onUp = (e: React.PointerEvent) => { if (joy.current?.id === e.pointerId) joy.current = null; };

  const level = pub.settings.level, tier = level === "A1" || level === "A2" ? 0 : level === "B1" || level === "Mixed" ? 1 : 2;
  const clueOf = (room: string) => map.room(room)?.clue[tier] || "";
  const useLabel = near.fuse || near.router ? T.fix : carry && here ? T.deliver : near.station ? T.use : near.bell ? T.bell : near.board ? T.attendance : T.use;
  const useIcon: GlyphName = near.fuse || near.router ? "wrench" : carry && here ? "package" : near.station ? "hand" : near.bell ? "bell" : near.board ? "team" : "hand";
  const canUse = !!(near.fuse || near.router || (carry && here) || near.station || near.bell || near.board);

  /* one arrow at the edge of the screen: only for what you are following */
  const arrow = (() => {
    if (!target) return null;
    const { w, h } = size, portrait = h >= w, vw = portrait ? 900 : Math.min(1700, 820 * (w / h)), vh = portrait ? Math.min(1750, 900 * (h / w)) : 820, k = Math.max(w / vw, h / vh);
    const dx = (target.at.x - p.x) * k, dy = (target.at.y - 20 - (p.y - 40)) * k, mx = w / 2 - 28, my0 = h / 2 - (pub.code === "DEMO" ? 160 : 104), my1 = h / 2 - 150;
    if (Math.abs(dx) < mx && dy > -my0 && dy < my1) return null;
    const f = Math.min(dx ? mx / Math.abs(dx) : 9, dy ? (dy > 0 ? my1 : my0) / Math.abs(dy) : 9);
    return { x: w / 2 + dx * f, y: h / 2 + dy * f, a: (Math.atan2(dy, dx) * 180) / Math.PI };
  })();

  const banner = alarm ? { c: "#b4441f", blink: true, el: <><AppIcon name="siren" /> {Math.max(0, Math.ceil((pub.sabotage!.msLeft - (nowMs - pub.at)) / 1000))}s · {fill(T.alarmMsg, { a: placeName(map, spec.panels[0].room, es), b: placeName(map, spec.panels[1].room, es) })}</> }
    : lights ? { c: "#b4441f", blink: true, el: <><AppIcon name="bulb" /> {fill(T.lightsMsg, { room: placeName(map, spec.fuse.room, es) })}</> }
      : kind === "wifi" ? { c: "#253c8c", blink: true, el: <><AppIcon name="phone" /> {fill(T.wifiMsg, { room: placeName(map, spec.router.room, es) })}</> }
        : note ? { c: note.c, blink: false, el: <>{note.text}</> }
          : pub.doors && here && pub.doors.room === here.id ? { c: "#59646b", blink: false, el: <><AppIcon name="lock" /> {es ? here.es : here.en} {T.locked}</> }
            : carry ? { c: "#6b4a2e", blink: false, el: <><AppIcon name="package" /> <b>{T.clue}:</b> {clueOf(carry.room)}{helped ? <><br />{fill(T.itIs, { room: map.room(carry.room)?.en || "" })} {T.helpNow}</> : null}</> }
              : bathBanner ? { c: "#f2efe6", blink: false, el: <><AppIcon name="ban" style={{ color: "#e23d4f" }} /> {T.bathLocked}</> } : null;

  return (
    <div style={{ position: "fixed", inset: 0, touchAction: "none", userSelect: "none", WebkitUserSelect: "none", overflow: "hidden", background: "#141a1d" }}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} onContextMenu={(e) => e.preventDefault()}>
      <canvas ref={cvRef} data-testid="world" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} />
      {storm && <NotificationRain />}
      {alarm && <div style={{ position: "absolute", inset: 0, pointerEvents: "none", boxShadow: "inset 0 0 80px rgba(226,61,79,0.75)", animation: "imp-blink 1s infinite" }} />}

      {arrow && (
        <div style={{ position: "absolute", left: 0, top: 0, transform: `translate(${arrow.x - 20}px,${arrow.y - 20}px) rotate(${arrow.a}deg)`, transition: "transform .1s linear", pointerEvents: "none" }}>
          <svg width={40} height={40} viewBox="-20 -20 40 40" style={{ display: "block", overflow: "visible" }}><path d="M 14 0 L -9 -13 L -3 0 L -9 13 Z" fill={target!.c} stroke="#0e1113" strokeWidth={3.5} strokeLinejoin="round" /></svg>
        </div>
      )}
      {roomFlash && !panel && (
        <div key={roomFlash.en} style={{ position: "absolute", left: 0, right: 0, bottom: "24%", textAlign: "center", pointerEvents: "none", animation: "imp-roomFlash 1.7s ease-out both" }}>
          <div style={{ font: "400 clamp(22px,6vw,40px) 'Archivo Black',sans-serif", textTransform: "uppercase", color: "#f2efe6", textShadow: `3px 3px 0 #0e1113, 0 0 18px ${roomFlash.accent}` }}>{roomFlash.en}</div>
          <div style={{ font: "700 13px 'Space Mono',monospace", letterSpacing: "0.2em", textTransform: "uppercase", color: roomFlash.accent, textShadow: "2px 2px 0 #0e1113" }}>{roomFlash.es}</div>
        </div>
      )}

      <div style={{ position: "absolute", top: pub.code === "DEMO" ? 66 : "max(8px, env(safe-area-inset-top))", left: 8, right: 8, display: "flex", flexDirection: "column", gap: 8, pointerEvents: "none" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
          <div style={{ flex: 1 }}><TaskBar label={T.taskBar} done={pub.tasksDone} total={pub.tasksTotal} /></div>
          <span className="tag" style={{ color: here?.accent || spec.hall.accent, background: "#1b2023ee", flex: "none" }}>{here ? here.en : spec.hall.en}</span>
        </div>
        {banner && (
          <div role="status" style={{ alignSelf: "center", maxWidth: "min(94vw,520px)", padding: "8px 12px", border: "3px solid #0e1113", borderRadius: 6, background: banner.c, color: banner.c === "#f2efe6" ? "#0e1113" : "#fff", fontSize: 14.5, fontWeight: 600, lineHeight: 1.35, textAlign: "center" }}>{banner.el}</div>
        )}
        <div data-ui style={{ maxWidth: "min(66vw,330px)", pointerEvents: "auto" }}>
          <button type="button" className="tag" onClick={() => setShowList((x) => !x)} style={{ color: imp ? "#ff6a6a" : "#f5c518", cursor: "pointer" }}>
            <AppIcon name={imp ? "phone" : "books"} /> {imp ? T.impostor : T.crew} {showList ? "▾" : "▸"}
          </button>
          {(showList || (!!target && !storm && todo.some((x) => x.id === target.key))) && (storm ? <div style={{ marginTop: 4, padding: "8px 10px", border: "2px solid #0e1113", borderRadius: 5, background: "#1b2023ee", fontSize: 13 }}><AppIcon name="ban" /> {T.noSignal}</div>
            : <MissionList T={T} es={es} map={map} tasks={showList ? myTasks : myTasks.filter((x) => x.id === target?.key)} short={!showList} done={doneSet} jobs={jobs} tracked={target?.key} imp={imp} ghost={ghost} books={booksSt ? 3 - booksLeft.length : -1} onTrack={(id) => { setTrack(id); sfx.pop(); }} />)}
        </div>
      </div>

      <div ref={joyEl} style={{ position: "absolute", left: 0, top: 0, display: "none", width: 124, height: 124, borderRadius: "50%", border: "3px solid rgba(242,239,230,0.4)", background: "rgba(14,17,19,0.28)", pointerEvents: "none" }}>
        <div style={{ position: "absolute", left: 32, top: 32, width: 54, height: 54, borderRadius: "50%", background: "#f5c518", border: "3px solid #0e1113" }} />
      </div>

      {inVent ? (
        <div data-ui style={{ position: "absolute", left: 0, right: 0, bottom: "max(14px, env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
          <span className="tag" style={{ color: "#f5c518" }}>{T.inVent}</span>
          <div className="row" style={{ justifyContent: "center" }}>
            {inVent.links.map((lid) => {
              const e = map.vents.find((x) => x.id === lid)!;
              const ang = (Math.atan2(e.y - inVent.y, e.x - inVent.x) * 180) / Math.PI;
              return <button key={lid} type="button" className="btn btn-o btn-sm" onClick={() => ventTo(lid)}><span style={{ display: "inline-block", transform: `rotate(${ang}deg)` }}>➜</span> {map.place(e.room).en}</button>;
            })}
            <button type="button" className="btn btn-y btn-sm" onClick={() => ventTo(undefined)}>{T.exitVent}</button>
          </div>
        </div>
      ) : (
        <>
          <div data-ui style={{ position: "absolute", right: 10, bottom: "max(14px, env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", gap: "min(10px,1.4dvh)", alignItems: "flex-end" }}>
            {imp && pub.settings.sabotage && (
              <ActBtn label={T.sabotage} cool={pub.sabotage ? "…" : sabMs > 0 && (doorMs > 0 || !!pub.doors) ? Math.ceil(Math.min(sabMs, doorMs) / 1000) + "s" : ""} color="#9b6bd3" disabled={(sabMs > 0 || !!pub.sabotage) && (doorMs > 0 || !!pub.doors)} onClick={() => setSab((x) => (x ? "" : "menu"))} icon="flame" small />
            )}
            {near.vent && <ActBtn label={T.vent} color="#8b969c" disabled={false} onClick={() => ventTo(near.vent!.id)} icon="fan" small />}
            {imp && alive && <ActBtn label={T.kill} cool={killMs > 0 ? Math.ceil(killMs / 1000) + "s" : ""} color="#e23d4f" disabled={!near.prey} onClick={() => near.prey && send({ k: "kill", target: near.prey })} icon="bolt" />}
            {!ghost && <ActBtn label={T.report} color="#f07a1a" disabled={!near.body} pulse={!!near.body} onClick={() => near.body && send({ k: "report", body: near.body })} icon="megaphone" />}
            {near.panel ? (
              <button type="button"
                onPointerDown={() => { setHolding(near.panel!.id); send({ k: "hold", panel: near.panel!.id, on: true }); }}
                onPointerUp={() => { setHolding(null); send({ k: "hold", panel: near.panel!.id, on: false }); }}
                onPointerLeave={() => { if (holding) { setHolding(null); send({ k: "hold", panel: near.panel!.id, on: false }); } }}
                style={{ width: "clamp(64px,14dvh,104px)", height: "clamp(64px,14dvh,104px)", borderRadius: "50%", border: "4px solid #0e1113", background: holding ? "#7bbf5a" : "#e23d4f", color: "#0e1113", boxShadow: holding ? "0 1px 0 #0e1113" : "0 5px 0 #0e1113", font: "800 13px Archivo,sans-serif", textTransform: "uppercase", cursor: "pointer", transform: holding ? "translateY(4px)" : "none", touchAction: "none" }}>
                <AppIcon name="hand" size={22} /><br />{T.hold} {near.panel.id}
              </button>
            ) : <ActBtn label={useLabel} color="#f5c518" disabled={!canUse} pulse={canUse} onClick={use} icon={useIcon} />}
          </div>
          <div data-ui style={{ position: "absolute", left: 10, bottom: "max(14px, env(safe-area-inset-bottom))", display: "flex", gap: 8, alignItems: "flex-end" }}>
            <button type="button" className="btn btn-s btn-sm" disabled={storm} onClick={() => setTool("map")}><AppIcon name="map" /> {T.map}</button>
            <button type="button" className="btn btn-s btn-sm" onClick={() => setShowEmotes((x) => !x)} aria-label="Emotes"><AppIcon name="smile" /></button>
          </div>
          {showEmotes && (
            <div data-ui style={{ position: "absolute", left: 10, bottom: 70, display: "flex", gap: 6, padding: 6, border: "3px solid #0e1113", borderRadius: 8, background: "#1b2023ee", animation: "imp-popIn .2s" }}>
              {EMOTES.map((e) => <button key={e} type="button" onClick={() => emote(e)} style={{ fontSize: 26, width: 44, height: 44, padding: 0, border: "2px solid #0e1113", borderRadius: 6, background: "#3b4349", cursor: "pointer" }}>{e}</button>)}
            </div>
          )}
          {sab && imp && (
            <div data-ui style={{ position: "absolute", right: "calc(clamp(54px,12dvh,84px) + 22px)", bottom: 90, width: sab === "doors" ? "min(280px,calc(100vw - 120px))" : undefined, display: "flex", flexDirection: "column", gap: 8, padding: 10, border: "3px solid #0e1113", borderRadius: 8, background: "#1b2023f5", animation: "imp-popIn .2s" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}><span className="lbl" style={{ color: "#c9a2ff" }}>{sab === "doors" ? T.doors : T.sabotage}</span><button type="button" className="sq btn-s" style={{ width: 30, height: 30, fontSize: 14 }} onClick={() => setSab("")} aria-label="Close">✕</button></div>
              {sab === "menu" ? <>
                {([["lights", "bulb", T.lightsOut], ["alarm", "siren", T.fireAlarm], ["wifi", "phone", T.wifi]] as const).map(([k, ic, l]) => (
                  <button key={k} type="button" className="btn btn-s btn-sm" disabled={sabMs > 0 || !!pub.sabotage} onClick={() => { send({ k: "sabotage", kind: k }); setSab(""); }}><AppIcon name={ic} /> {l}</button>
                ))}
                <button type="button" className="btn btn-s btn-sm" disabled={doorMs > 0 || !!pub.doors} onClick={() => setSab("doors")}><AppIcon name="lock" /> {T.doors}{doorMs > 0 ? ` ${Math.ceil(doorMs / 1000)}s` : ""}</button>
              </> : <>
                <div style={{ fontSize: 12.5, color: "rgba(242,239,230,0.7)" }}>{T.doorsHelp}</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5, maxHeight: "44dvh", overflowY: "auto", touchAction: "pan-y" }}>
                  {map.rooms.filter((r) => map.roomDoors(r.id).length).map((r) => <button key={r.id} type="button" className="opt off" style={{ padding: "7px 9px", fontSize: 12, textTransform: "none", letterSpacing: 0 }} onClick={() => { send({ k: "doors", room: r.id }); setSab(""); }}>{r.en}</button>)}
                </div>
              </>}
            </div>
          )}
        </>
      )}
      {near.panel && !inVent && <div style={{ position: "absolute", left: 0, right: 0, bottom: 128, textAlign: "center", pointerEvents: "none" }}><span className="tag" style={{ color: "#fff3e0", background: "#b4441f", whiteSpace: "normal" }}>{T.holdHelp}</span></div>}
      {!inVent && pub.msLeft === 0 && !joy.current && !p.m && nowMs - (secret?.at || 0) < 9000 && <div style={{ position: "absolute", left: 0, right: 0, bottom: 72, textAlign: "center", pointerEvents: "none", fontSize: 13, fontWeight: 600, color: "rgba(242,239,230,0.8)", textShadow: "0 1px 3px #000" }}>{T.moveHelp}</div>}

      {tool === "map" && <MiniMap T={T} es={es} map={map} me={p} todo={todo} done={myTasks.filter((x) => doneSet.has(x.id))} books={booksLeft} drop={target?.key === "drop" ? target.at : null} tracked={target?.key} sabotage={kind} shut={pub.doors?.room} onTrack={(id) => { setTrack(id); setTool(""); sfx.pop(); }} onClose={() => setTool("")} />}
      {tool === "fuse" && <FusePanel T={T} title={spec.fuse.room} onClose={() => setTool("")} onFixed={() => { send({ k: "fixLights" }); setTool(""); }} />}
      {tool === "wifi" && <WifiPanel T={T} onClose={() => setTool("")} onFixed={() => { send({ k: "fixWifi" }); setTool(""); }} />}
      {tool === "board" && <AttendancePanel T={T} es={es} map={map} count={() => headcount(map, pub, others.current, p, me, alive)} onClose={() => setTool("")} />}
      {tool === "errand" && panel && (
        <ErrandPanel T={T} es={es} map={map} station={panel} clue={clueOf(readJob(jobs[panel.id])!.ref)} onClose={() => { setTool(""); setPanel(null); }}
          onTake={() => { setCarry({ station: panel.id, room: readJob(jobs[panel.id])!.ref, at: performance.now(), miss: 0 }); setTool(""); setPanel(null); sfx.step(); }} />
      )}
      {panel && tool !== "errand" && (
        <MissionPanel map={map} station={panel} job={jobs[panel.id]} level={level} lang={lang} fake={imp}
          onDone={(r) => { if (imp) setDone((d) => d.concat(panel.id)); else finish(panel.id, r); }} onClose={() => setPanel(null)} />
      )}
    </div>
  );
}

/* living people (and bodies nobody has reported) in each room, as the attendance board counts them */
function headcount(map: GameMap, pub: PublicState, others: Record<string, Other>, me: Pt, id: string, alive: boolean) {
  const n: Record<string, number> = {};
  const add = (q: Pt) => { const r = map.placeAt(q.x, q.y).id; n[r] = (n[r] || 0) + 1; };
  pub.players.forEach((pl) => { if (!pl.alive) return; if (pl.id === id) { if (alive) add(me); return; } const o = others[pl.id]; if (o && pl.connected && !o.v) add(o); });
  pub.bodies.forEach(add);
  return n;
}

type Live = { pub: PublicState & { at: number }; secret: (Secret & { at: number }) | null; alive: boolean; ghost: boolean; imp: boolean; lights: boolean; alarm: boolean; todo: Station[]; carry: Carry | null };
/* the student an impostor could eliminate right now */
function nearestPrey(S: Live, map: GameMap, others: Record<string, Other>, p: Mine, me: string, now: number): string | undefined {
  if (!S.imp || !S.alive || p.v || !S.secret || S.secret.killMsLeft - (now - S.secret.at) > 0) return undefined;
  let best: string | undefined, bd = RANGE.kill;
  for (const q of S.pub.players) {
    const o = others[q.id];
    if (q.id === me || !q.alive || !q.connected || !o || o.v || S.secret.partners.includes(q.id)) continue;
    const d = dist(p, { x: o.dx, y: o.dy });
    if (d < bd && map.lineOfSight(p, { x: o.dx, y: o.dy })) { bd = d; best = q.id; }
  }
  return best;
}
/* what is within reach */
function useNear(S: Live, map: GameMap, others: Ref<Record<string, Other>>, mine: Ref<Mine>, me: string) {
  const p = mine.current, spec = map.spec, free = !p.v, on = !S.ghost && free;
  const station = free ? S.todo.filter((s) => s.id !== S.carry?.station).map((s) => ({ s, d: dist(p, s) })).filter((x) => x.d < RANGE.use).sort((a, b) => a.d - b.d)[0]?.s : undefined;
  return {
    station,
    fuse: on && S.lights && dist(p, spec.fuse) < RANGE.fix,
    router: on && S.pub.sabotage?.kind === "wifi" && dist(p, spec.router) < RANGE.fix,
    panel: on && S.alarm ? spec.panels.find((a) => dist(p, a) < RANGE.fix) : undefined,
    bell: on && (S.secret?.emergencyLeft || 0) > 0 && dist(p, spec.bell) < RANGE.bell,
    board: free && !!spec.board && dist(p, spec.board) < RANGE.use,
    vent: S.imp && S.alive && S.pub.settings.vents && free ? map.vents.find((v) => dist(p, v) < RANGE.vent) : undefined,
    body: on ? S.pub.bodies.find((b) => dist(p, b) < RANGE.report && map.lineOfSight(p, b))?.id : undefined,
    prey: nearestPrey(S, map, others.current, p, me, Date.now())
  };
}

function MissionList({ T, es, map, tasks, done, jobs, tracked, imp, ghost, books, onTrack, short }: {
  short: boolean;
  T: GStrings; es: boolean; map: GameMap; tasks: Station[]; done: Set<string>; jobs: Record<string, string>; tracked?: string; imp: boolean; ghost: boolean; books: number; onTrack: (id: string) => void;
}) {
  return (
    <div style={{ marginTop: 4, padding: "6px", border: "2px solid #0e1113", borderRadius: 5, background: "#1b2023e6", display: "flex", flexDirection: "column", gap: 3 }}>
      {!short && <div style={{ padding: "0 4px", fontSize: 11.5, color: "rgba(242,239,230,0.65)" }}>{imp ? T.fakeMissions : T.tapTrack}</div>}
      {tasks.map((s) => {
        const ok = done.has(s.id), m = missionLabel(map, s, jobs[s.id], es), on = tracked === s.id;
        return (
          <button key={s.id} type="button" disabled={ok} onClick={() => onTrack(s.id)}
            style={{ display: "block", width: "100%", textAlign: "left", whiteSpace: "normal", padding: "4px 6px", border: 0, borderLeft: `4px solid ${ok ? "#7bbf5a" : m.accent}`, borderRadius: 3, background: on ? "rgba(245,197,24,0.2)" : "transparent", color: ok ? "#9fd486" : "#f2efe6", opacity: 1, cursor: "pointer", fontSize: 12.5, lineHeight: 1.3, fontWeight: on ? 800 : 500 }}>
            {ok ? "✓ " : ""}{m.text}{s.mission === "books" && books >= 0 && !ok ? ` ${books}/3` : ""}
            <span style={{ display: "block", fontSize: 11, fontWeight: 600, color: "rgba(242,239,230,0.6)" }}>{m.place}{m.unit ? ` · ${m.unit}` : ""}</span>
          </button>
        );
      })}
      {ghost && !short && <div style={{ color: "#f5c518", fontSize: 12, padding: "2px 4px" }}>{T.ghost}</div>}
    </div>
  );
}

function ActBtn({ label, icon, color, disabled, onClick, small, cool, pulse }: { label: string; icon: GlyphName; color: string; disabled: boolean; onClick: () => void; small?: boolean; cool?: string; pulse?: boolean }) {
  const s = small ? "clamp(50px,10dvh,66px)" : "clamp(58px,12.5dvh,86px)";
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      style={{ width: s, height: s, borderRadius: "50%", border: "4px solid #0e1113", background: color, color: "#0e1113", boxShadow: pulse ? "0 5px 0 #0e1113, 0 0 0 5px rgba(255,255,255,0.35)" : "0 5px 0 #0e1113", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, cursor: "pointer", font: `800 ${small ? "clamp(8px,1.4dvh,10px)" : "clamp(9px,1.6dvh,12px)"} Archivo,sans-serif`, textTransform: "uppercase", opacity: disabled ? 0.45 : 1, overflow: "hidden", padding: 0, whiteSpace: "nowrap" }}>
      <span style={{ fontSize: small ? "clamp(14px,3dvh,20px)" : "clamp(18px,3.6dvh,26px)", lineHeight: 1 }}>{cool ? <span style={{ font: "400 clamp(15px,3dvh,22px) 'Archivo Black',sans-serif" }}>{cool}</span> : <AppIcon name={icon} />}</span>{label}
    </button>
  );
}

/* the plan of the map: your missions, tap one to follow it */
function MiniMap({ T, es, map, me, todo, done, books, drop, tracked, sabotage, shut, onTrack, onClose }: {
  T: GStrings; es: boolean; map: GameMap; me: Pt; todo: Station[]; done: Station[]; books: Pt[]; drop: Pt | null; tracked?: string; sabotage?: string; shut?: string; onTrack: (id: string) => void; onClose: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [fit, setFit] = useState({ w: 0, h: 0, k: 0, turn: false });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const run = () => {
      const W = el.clientWidth, H = el.clientHeight, a = { w: map.w + 120, h: map.h + 120 };
      const flat = Math.min(W / a.w, H / a.h), side = Math.min(W / a.h, H / a.w);
      /* a wide map on an upright phone is turned on its side, so it comes out much bigger */
      const turn = side > flat * 1.15;
      const k = turn ? side : flat;
      setFit({ w: a.w * k, h: a.h * k, k, turn });
    };
    run();
    const ro = new ResizeObserver(run);
    ro.observe(el);
    return () => ro.disconnect();
  }, [map]);
  useEffect(() => {
    if (!fit.k || !cv.current) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1), v = overview(map, Math.min(0.42, fit.k * dpr), false), c = cv.current;
    let raf = 0;
    const paint = () => {
      const ready = v.step(12);
      if (c.width !== v.cv.width) { c.width = v.cv.width; c.height = v.cv.height; }
      c.getContext("2d")!.drawImage(v.cv, 0, 0);
      if (!ready) raf = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(raf);
  }, [map, fit]);
  const at = (q: Pt) => ({ left: (q.x + 60) * fit.k, top: (q.y + 60) * fit.k });
  const up = fit.turn ? "rotate(-90deg)" : "";
  const pin = (q: Pt, d: number): React.CSSProperties => ({ position: "absolute", ...at(q), width: d, height: d, margin: `${-d / 2}px 0 0 ${-d / 2}px`, borderRadius: "50%", border: "2.5px solid #0e1113", padding: 0, display: "flex", alignItems: "center", justifyContent: "center" });
  const fixes: Pt[] = sabotage === "lights" ? [map.spec.fuse] : sabotage === "alarm" ? map.spec.panels : sabotage === "wifi" ? [map.spec.router] : [];
  const fs = Math.max(8.5, Math.min(13, fit.k * 74));
  return (
    <div data-ui style={{ position: "fixed", inset: 0, zIndex: 60, background: "#0e1113", display: "flex", flexDirection: "column", padding: 10, gap: 8 }} onPointerDown={(e) => e.stopPropagation()}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <div>
          <div style={{ font: "400 18px 'Archivo Black',sans-serif" }}>{es ? map.spec.es : map.spec.en}</div>
          <div style={{ fontSize: 13, color: "rgba(242,239,230,0.7)" }}>{T.tapTrack}</div>
        </div>
        <button type="button" className="sq btn-s" onClick={onClose} aria-label="Close">✕</button>
      </div>
      <div ref={box} style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "relative", flex: "none", width: fit.w, height: fit.h, transform: fit.turn ? "rotate(90deg)" : undefined, borderRadius: 6, overflow: "hidden" }}>
          <canvas ref={cv} style={{ width: "100%", height: "100%", display: "block" }} />
          {map.rooms.map((r) => {
            const long = fit.turn ? r.r.h : r.r.w;
            return <span key={r.id} style={{ position: "absolute", ...at({ x: r.r.x + r.r.w / 2, y: r.r.y + r.r.h / 2 }), transform: `translate(-50%,-50%) ${up}`, maxWidth: Math.max(54, long * fit.k * 1.05), textAlign: "center", fontSize: fs, fontWeight: 800, lineHeight: 1.05, color: "#fff", textShadow: "0 0 3px #000,0 0 3px #000,0 1px 2px #000", pointerEvents: "none" }}>{shut === r.id ? "🔒 " : ""}{r.en}</span>;
          })}
          {done.map((s) => <span key={"d" + s.id} style={{ ...pin(s, 22), background: "#7bbf5a", color: "#0e1113", fontWeight: 900, fontSize: 13, transform: up }}>✓</span>)}
          {books.map((b, i) => <span key={"b" + i} style={{ ...pin(b, 20), background: "#3a5bc7", borderRadius: 4 }} />)}
          {fixes.map((q, i) => <span key={"f" + i} style={{ ...pin(q, 28), background: "#e23d4f", animation: "imp-blink .7s infinite" }} />)}
          {drop && <span style={{ ...pin(drop, 28), background: "#8fd14f" }} />}
          {todo.map((s) => <button key={s.id} type="button" onClick={() => onTrack(s.id)} aria-label={s.label} style={{ ...pin(s, tracked === s.id ? 38 : 32), background: "#f5c518", color: "#0e1113", font: "400 17px 'Archivo Black',sans-serif", cursor: "pointer", boxShadow: tracked === s.id ? "0 0 0 4px #fff" : "0 0 0 2px rgba(255,255,255,0.5)", transform: up }}>!</button>)}
          <span style={{ ...pin(me, 24), background: "#3fa7d6", borderColor: "#fff", boxShadow: "0 0 0 6px rgba(63,167,214,0.35)", animation: "imp-blink 1.4s infinite" }} />
        </div>
      </div>
      <div style={{ display: "flex", gap: "4px 16px", flexWrap: "wrap", fontSize: 13 }}>
        <span><b style={{ color: "#3fa7d6" }}>●</b> {T.youAreHere}{(() => { const r = map.roomAt(me.x, me.y); return r ? `: ${r.en}` : ""; })()}</span>
        <span><b style={{ color: "#f5c518" }}>●</b> {T.yourMissions}: {todo.length}</span>
        <span><b style={{ color: "#7bbf5a" }}>✓</b> {done.length} {T.done}</span>
      </div>
    </div>
  );
}
