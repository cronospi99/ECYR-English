/* Computer-controlled players for Demo mode. Each bot is a normal client: it joins
   the (in-memory) room, receives the same messages a phone gets and sends the same
   actions — so the host's rules treat it exactly like a student. */
import { Relay } from "@/lib/relay";
import type { FromHost, PosMsg, PublicState, Secret, ToHost, Look } from "./types";
import { PROTOCOL } from "./types";
import { RANGE, SPEED, VISION, dist, type GameMap, type Pt } from "./map";
import { mapOf } from "./maps";
import { closedDoors } from "./engine";
import { readJob } from "./jobs";
import { pick, randInt } from "../shared/random";

/* how long a bot takes per mission, in ms: about what a student needs (simulations change it) */
export const PACE = { mission: [14000, 26000] as [number, number] };

export class Bot {
  private relay: Relay;
  pos = { x: 0, y: 0, dir: 1, m: false };
  private pub: (PublicState & { at: number }) | null = null;
  private secret: (Secret & { at: number }) | null = null;
  private others: Record<string, { x: number; y: number; v?: string }> = {};
  private map: GameMap = mapOf(undefined);
  path: Pt[] = [];
  goal: { kind: string; x: number; y: number; ref?: string } | null = null;
  waitUntil = 0;
  private lastSend = 0;
  private stuckSince = 0;
  private timer: ReturnType<typeof setInterval>;
  private stageKey = "";
  private timeouts: ReturnType<typeof setTimeout>[] = [];
  private holding: string | null = null;
  private fixer = Math.random() < 0.6;
  private sabotageKey = "";
  private lastSabotageTry = 0;
  private reported = new Set<string>();
  /* memory between meetings: where I was, who I saw where, who looks guilty (0–1) */
  private wasIn = "";
  private seenAt: Record<string, { room: string; at: number }> = {};
  private suspicion: Record<string, number> = {};
  private killKey = "";
  private huntSince = 0;
  private carrying: string | null = null;

  constructor(code: string, public id: string, public name: string, public look: Look) {
    this.relay = new Relay(code, id, "player");
    this.relay.on((env) => {
      if (env.f === "_sys") {
        if (env.d?.type === "peer-join" && env.d.role === "host") this.hello();
        return;
      }
      const m = env.d as FromHost | PosMsg;
      if (!m) return;
      if (m.k === "pos") { this.others[env.f] = { x: m.x, y: m.y, v: m.v }; return; }
      const now = Date.now();
      if (m.k === "state") this.onState({ ...m.s, at: now });
      if (m.k === "secret") this.secret = { ...m.s, at: now };
      if (m.k === "teleport") { this.pos.x = m.x; this.pos.y = m.y; this.path = []; this.goal = null; this.waitUntil = 0; }
    });
    setTimeout(() => this.hello(), 300 + randInt(900));
    this.timer = setInterval(() => this.tick(), 66);
  }

  private hello() { this.send({ k: "hello", name: this.name, look: this.look, v: PROTOCOL }); }
  private send(m: ToHost) { this.relay.send(m, "host"); }
  private later(ms: number, fn: () => void) { this.timeouts.push(setTimeout(fn, ms)); }

  stop() {
    clearInterval(this.timer);
    this.timeouts.forEach(clearTimeout);
    this.relay.close();
  }

  private me() { return this.pub?.players.find((p) => p.id === this.id); }
  private sees(p: Pt, range = VISION.crew) { return dist(this.pos, p) < range && this.map.lineOfSight(this.pos, p); }

  private onState(s: PublicState & { at: number }) {
    const fresh = !this.pub || this.pub.round !== s.round;
    this.pub = s;
    this.map = mapOf(s.settings.map);
    this.map.setClosed(s.phase === "play" ? closedDoors(s.settings, s.bathLocked, s.doors?.room) : []);
    if (fresh) { this.suspicion = {}; this.seenAt = {}; this.reported.clear(); this.carrying = null; this.wasIn = ""; }
    /* did I see it happen? */
    const lk = s.lastKill;
    if (lk && this.killKey !== `${s.round}${lk.victim}`) {
      this.killKey = `${s.round}${lk.victim}`;
      if (this.me()?.alive && this.sees(lk)) {
        const near = s.players.filter((p) => p.alive && p.id !== this.id && this.others[p.id] && !this.others[p.id].v).map((p) => ({ id: p.id, d: dist(this.others[p.id], lk) })).sort((a, b) => a.d - b.d)[0];
        if (near && near.d < 200) this.suspicion[near.id] = 1;
      }
    }
    const m = s.meeting;
    const key = m ? `${s.round}:${m.caller}:${m.stage}:${m.victim || ""}` : "";
    if (key === this.stageKey) return;
    this.stageKey = key;
    if (this.holding) { this.send({ k: "hold", panel: this.holding, on: false }); this.holding = null; }
    if (!m || !this.me()?.alive) return;
    const imp = this.secret?.role === "impostor";
    const others = s.players.filter((p) => p.alive && p.id !== this.id && !(imp && this.secret!.partners.includes(p.id)));
    if (m.stage === "talk") {
      /* whoever was last seen where the body was looks bad */
      if (m.room && !imp) Object.entries(this.seenAt).forEach(([id, v]) => { if (v.room === m.room && Date.now() - v.at < 30000) this.suspicion[id] = Math.max(this.suspicion[id] || 0, 0.45); });
      const top = this.suspect(others);
      const lines: string[] = [];
      const place = this.wasIn || this.map.spec.hall.en;
      if (top && top.v > 0.9) lines.push(`I saw ${top.p.name} near the body.`);
      else if (top) lines.push(pick([`I suspect ${top.p.name}.`, `Where were you, ${top.p.name}?`]));
      if (Math.random() < 0.7) lines.push(`I was in the ${place}.`);
      if (imp && others.length && Math.random() < 0.5) lines.push(pick([`${pick(others).name} is acting sus!`, "I didn't see anything."]));
      else if (!top && Math.random() < 0.4) lines.push(pick(["I didn't see anything.", "Let's skip this vote."]));
      lines.forEach((text, n) => this.later(2500 + n * 5000 + randInt(5000), () => this.send({ k: "chat", text })));
      this.later(9000 + randInt(9000), () => this.send({ k: "ready" }));
    }
    if (m.stage === "vote") {
      this.later(2000 + randInt(7000), () => {
        /* listen to the others: an accusation counts a little, two count more */
        const heard = this.pub?.meeting?.chat || [];
        others.forEach((p) => {
          const n = new Set(heard.filter((c) => c.id !== this.id && c.text.includes(p.name) && /saw .* near|suspect|sus|phone/.test(c.text)).map((c) => c.id)).size;
          if (n && !imp) this.suspicion[p.id] = Math.min(1, (this.suspicion[p.id] || 0) + n * 0.18);
        });
        const top = this.suspect(others);
        let target = "skip";
        if (top && Math.random() < 0.35 + top.v * 0.6) target = top.p.id;
        else if (others.length && Math.random() < 0.2) target = pick(others).id;
        this.send({ k: "vote", target });
      });
    }
  }
  private suspect(others: PublicState["players"]) {
    const imp = this.secret?.role === "impostor";
    /* the phone addict points at somebody, not at nobody */
    if (imp) return others.length && Math.random() < 0.5 ? { p: pick(others), v: 0.5 } : null;
    const best = others.map((p) => ({ p, v: this.suspicion[p.id] || 0 })).sort((a, b) => b.v - a.v)[0];
    return best && best.v > 0.15 ? best : null;
  }

  private setGoal(kind: string, x: number, y: number, ref?: string) {
    if (this.goal && this.goal.kind === kind && this.goal.ref === ref && dist(this.goal, { x, y }) < 40) return;
    this.goal = { kind, x, y, ref };
    this.waitUntil = 0;
    this.route();
  }
  private route() {
    const g = this.goal;
    if (!g) return;
    this.path = !this.me()?.alive ? [{ x: g.x, y: g.y }] : this.map.path(this.pos, g) || [];
    /* the way is shut: do something else for now */
    if (!this.path.length && dist(this.pos, g) > 90) { this.goal = null; this.waitUntil = Date.now() + 1500; }
  }

  private tick() {
    const now = Date.now();
    const s = this.pub, me = this.me(), map = this.map, spec = map.spec;
    if (!s || s.phase !== "play" || !me || !this.secret) { this.pos.m = false; return; }
    const alive = me.alive;
    const imp = this.secret.role === "impostor";
    const sab = s.sabotage;
    if (alive) {
      const here = map.placeAt(this.pos.x, this.pos.y);
      if (here.id !== "hall") this.wasIn = here.en;
      if (now % 5 === 0) Object.entries(this.others).forEach(([id, o]) => { if (!o.v && this.sees(o)) this.seenAt[id] = { room: map.placeAt(o.x, o.y).id, at: now }; });
    }
    if (!sab && this.goal && (this.goal.kind === "fuse" || this.goal.kind === "panel" || this.goal.kind === "router")) { this.goal = null; this.path = []; }

    /* 1. sabotage repairs (crew) */
    if (alive && !imp && sab) {
      const sk = sab.kind + s.round + Math.floor((s.at - sab.msLeft) / 1000);
      if (sk !== this.sabotageKey) { this.sabotageKey = sk; this.fixer = Math.random() < (sab.kind === "alarm" ? 0.75 : 0.5); }
      if ((sab.kind === "lights" || sab.kind === "wifi") && this.fixer) {
        const at = sab.kind === "lights" ? spec.fuse : spec.router;
        this.setGoal(sab.kind === "lights" ? "fuse" : "router", at.x, at.y + 20);
        if (dist(this.pos, at) < RANGE.fix - 20) this.send({ k: sab.kind === "lights" ? "fixLights" : "fixWifi" });
      }
      if (sab.kind === "alarm" && this.fixer) {
        const free = spec.panels.filter((x) => !sab.held.includes(x.id));
        const panel = this.holding ? spec.panels.find((x) => x.id === this.holding)! : (free.length ? free : spec.panels).slice().sort((a, b) => dist(this.pos, a) - dist(this.pos, b))[0];
        this.setGoal("panel", panel.x, panel.y + 30, panel.id);
        if (dist(this.pos, panel) < RANGE.fix - 20 && this.holding !== panel.id) { this.holding = panel.id; this.send({ k: "hold", panel: panel.id, on: true }); }
      }
    } else if (this.holding && !sab) this.holding = null;

    /* 2. crew report bodies they see */
    if (alive && !imp && !this.holding) {
      const body = s.bodies.find((b) => !this.reported.has(b.id) && this.sees(b, sab?.kind === "lights" ? 200 : 420));
      if (body) {
        this.setGoal("body", body.x, body.y, body.id);
        if (dist(this.pos, body) < RANGE.report - 30) { this.reported.add(body.id); this.send({ k: "report", body: body.id }); }
      }
    }

    /* 3. impostors hunt when nobody is looking (and sometimes sabotage) */
    if (alive && imp) {
      const since = now - this.secret.at, killReady = this.secret.killMsLeft - since <= 0;
      if (s.settings.sabotage && now - this.lastSabotageTry > 9000) {
        this.lastSabotageTry = now;
        if (!sab && this.secret.sabotageMsLeft - since <= 0 && Math.random() < 0.3) this.send({ k: "sabotage", kind: pick(["lights", "lights", "alarm", "wifi"] as const) });
        else if (this.secret.doorsMsLeft - since <= 0 && Math.random() < 0.15) this.send({ k: "doors", room: pick(map.rooms).id });
      }
      if (!killReady) this.huntSince = 0;
      else {
        if (!this.huntSince) this.huntSince = now;
        const near = s.players
          .filter((p) => p.alive && p.id !== this.id && !this.secret!.partners.includes(p.id) && this.others[p.id] && !this.others[p.id].v)
          .map((p) => ({ p, d: dist(this.pos, this.others[p.id]) }))
          .sort((a, b) => a.d - b.d);
        const prey = near[0];
        /* patience runs out little by little */
        const witnesses = near.slice(1).filter((x) => this.sees(this.others[x.p.id], 420)).length;
        const bold = (now - this.huntSince) / 90000;
        if (prey && prey.d < RANGE.kill - 20 && (!witnesses || Math.random() < bold * 0.02)) { this.send({ k: "kill", target: prey.p.id }); this.goal = null; this.path = []; }
        else if (prey && prey.d < 800 && witnesses < 2) { const o = this.others[prey.p.id]; this.setGoal("hunt", o.x, o.y, prey.p.id + Math.floor(now / 1200)); }
      }
    }

    /* 4. otherwise: missions (impostors fake them) */
    if (!this.goal || ((this.goal.kind === "task" || this.goal.kind === "deliver") && now >= this.waitUntil && this.path.length === 0 && this.waitUntil > 0)) {
      if (now < this.waitUntil) { this.pos.m = false; this.maybeSend(now); return; }
      if (this.goal && this.waitUntil > 0) {
        const job = readJob(this.secret.jobs?.[this.goal.ref!]);
        if (this.goal.kind === "task" && job?.kind === "errand") this.carrying = this.goal.ref!;
        else { if (!imp) this.send({ k: "task", station: this.goal.ref! }); this.carrying = null; }
        this.goal = null;
        this.waitUntil = 0;
      }
      const left = this.secret.tasks.filter((t) => !this.secret!.done.includes(t));
      const st = imp ? pick(map.stations) : map.station(this.carrying || left[0] || "");
      const drop = this.carrying ? readJob(this.secret.jobs?.[this.carrying]) : null;
      if (drop) { const q = map.dropPoint(drop.ref); this.setGoal("deliver", q.x, q.y, this.carrying!); }
      else if (st) this.setGoal("task", st.x, st.y + 30, st.id);
      else { const q = pick(map.stations); this.setGoal("wander", q.x, q.y + 30, "w" + now); }
    }

    /* walk */
    if (now < this.waitUntil) { this.pos.m = false; this.maybeSend(now); return; }
    const next = this.path[0];
    if (!next) {
      if (this.goal && (this.goal.kind === "task" || this.goal.kind === "deliver") && this.waitUntil === 0) {
        const [a, b] = PACE.mission, quick = this.goal.kind === "deliver" || readJob(this.secret.jobs?.[this.goal.ref!])?.kind === "errand";
        this.waitUntil = now + (quick ? 4000 : a + randInt(b - a));
      } else if (this.goal && !["task", "deliver", "panel", "fuse", "router"].includes(this.goal.kind)) this.goal = null;
      this.pos.m = false;
      this.maybeSend(now);
      return;
    }
    const step = (SPEED * 0.92 * 66) / 1000;
    const dx = next.x - this.pos.x, dy = next.y - this.pos.y, d = Math.hypot(dx, dy);
    if (d < step + 2) { this.path.shift(); }
    const mx = (dx / (d || 1)) * Math.min(step, d), my = (dy / (d || 1)) * Math.min(step, d);
    const r = alive ? map.move(this.pos.x, this.pos.y, mx, my) : map.ghostMove(this.pos.x, this.pos.y, mx, my);
    const moved = Math.hypot(r.x - this.pos.x, r.y - this.pos.y);
    this.pos.m = moved > 0.5;
    if (Math.abs(mx) > 0.5) this.pos.dir = mx > 0 ? 1 : -1;
    this.pos.x = r.x; this.pos.y = r.y;
    if (moved > 0.5) this.stuckSince = 0;
    else if (!this.stuckSince) this.stuckSince = now;
    else if (now - this.stuckSince > 700 && this.goal) {
      /* wiggle free, then re-plan */
      const a = Math.random() * Math.PI * 2;
      const r2 = map.move(this.pos.x, this.pos.y, Math.cos(a) * 14, Math.sin(a) * 14);
      this.pos.x = r2.x; this.pos.y = r2.y;
      this.route();
      this.stuckSince = 0;
    }
    this.maybeSend(now);
  }

  private maybeSend(now: number) {
    if ((this.pos.m && now - this.lastSend > 90) || now - this.lastSend > 900) {
      this.lastSend = now;
      this.relay.send({ k: "pos", x: Math.round(this.pos.x), y: Math.round(this.pos.y), dir: this.pos.dir, m: this.pos.m } satisfies PosMsg, undefined, true);
    }
  }
}
