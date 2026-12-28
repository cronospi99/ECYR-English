/**
 * Taxi Rush — a Crazy-Taxi-style mode on Da World's city, made big.
 *
 * Pick up a passenger (they tell you what they need — "I need to post a
 * letter" — and you say which place that is), follow the arrow to the door
 * before the fare clock runs out, and earn the fare plus a tip. Quiz traffic
 * lights (the ones with a ❓) turn red as you arrive: stop, fix the sentence or
 * answer the ABCD question, and the light goes green with a bonus. How many
 * passengers the shift has is chosen before it starts. In a class room (the
 * game's own QR mode) everybody drives their own cab in the same city, picking
 * from the same queue of passengers towards one shared goal.
 */
import * as THREE from 'three';
import type { Engine } from '../core/engine';
import type { Environment } from '../world/environment';
import type { DayNight } from '../city/daynight';
import { setNightGlow } from '../city/palette';
import { AMBER, Garage, StreetLook, outline, saveWeather, weatherRow, type Weather, look as cityLook, moodFor, type Cab } from './look';
import { ungraded } from '../core/grade';
import { Halos } from '../world/halos';
import { readStored, rememberQuality, type QualityName } from '../core/quality';
import { autoTier } from '../core/gpu';
import { Character, type CharacterColors } from '../city/character';
import { extListeners, type Session } from '../net/session';
import { onPage, postToPage, type LiveGo, type LiveInit } from './live';
import { TaxiWorld, DISTRICT_LABEL, zoneOfBlock, HWY_Z0, HWY_W, HWY_MID, MIN_X, MAX_X, MIN_Z, MAX_Z, VX, HZ, K_MIN, K_MAX, J_MIN, J_MAX, MAP_MIN_X, MAP_MAX_X, MAP_MIN_Z, MAP_MAX_Z, TAXI_START, paintCoastMap, ROAD_W, type QuizLight } from './world';
import { TRAM_J, TRAM_K } from './grid';
import { CarBody, TaxiModel, cabFov, loadLook, saveLook, PAINTS, DRIVER_SHIRTS, DRIVER_SKINS, DRIVER_HAIR, DRIVER_OUTFITS, type TaxiLook, type DriveInput } from './car';
import { LIGHT_QUESTIONS, type LightQuestion } from './questions';
import { Smoke } from './smoke';
import { loadSportCar } from './sportcar';
import { TaxiTraffic, type TrafficCar } from './traffic';
import { Pedestrians, CROWD_TIERS } from './pedestrians';
import { Reactions } from './reactions';
import { TaxiEvents } from './events';
import { Watch, newRide } from './watch';
import { CRASH, NEAR, TOUCH, contact, knock } from './contact';
import { Hands, KEYS } from './pad';
import { Notices, RANK, fitText, type Rank } from './notices';
import { CAMERA, FARE, comboPay, loadLevel, saveLevel, type DriveLevel } from './tuning';
import { castPassenger, CROWD } from '../people/cast';
import { hairCards, rocketboxLite } from '../people/rocketbox';
import { warmPeople } from '../people/warm';
import { Tram, newTramHit } from './tram';
import { FrameGovernor } from './governor';
import { loadCarPack } from '../city/carpack';
import type { StreetCar } from '../city/traffic';
import { cluesFor } from './places';
import { PICKUP_LINES, pick } from './directions';
import { Gps } from './gps';
import { LEVELS, TaxiAudio, type Drive } from './audio';
import { VoiceBank } from './voicebank';
import { VoiceDirector, voiceOfBody, type Take } from './voices';
import { Reader } from './reader';
import { Caption } from './caption';
import { openSoundPanel, soundIcon } from './soundpanel';
import { SkidMarks } from './effects';
import { ArcadeFx } from './fx';
import { FareMarks, destinationMark } from './faremarks';
import { SHIFTS, loadCareer, saveShift, shiftOpen, starsFor, rateDelivery, CLOCK_BONUS, TIP_MULT, type Shift } from './career';
import { TAXI_CSS } from './ui.css';
import { CAMERA_FAR } from '../world/environment';

/** Minimap: pixels per world unit of the cached base map, and the margin painted round the city. */
const MAP_S = 2, MAP_PAD = 40;
let mapBaseCache: HTMLCanvasElement | null = null;
const ZONE_TINT: Record<string, string> = {
  centre: '#6b5b2a', downtown: '#33466a', harbour: '#1f6275', oldtown: '#6a4630', campus: '#5a3f78',
  airport: '#4b5563', suburbs: '#3f7a45', market: '#7a4a22', parkside: '#2f6b3a', coast: '#8a6f3c',
};

/** ECYR perf: how far the taxi's camera draws (the haze is opaque a little before this). */
const TAXI_FAR = 175;


/** Seconds of green lights after a red-light question (ECYR: fewer questions, more flow). */
const QUIZ_GAP = 24;
/** Another car hit faster than this (m/s) is a hard crash. */
const HARD_CAR = 18;

export interface TaxiDeps {
  engine: Engine;
  environment: Environment;
  dayNight: DayNight;
  /** Hide or show the walking game's own things (player, citizens, HUD). */
  setWalking(visible: boolean): void;
  /** Null when the mode runs on its own (taxi.html): no walking-city traffic to dodge. */
  traffic?: null | { carPositions(): { x: number; z: number }[]; group: THREE.Group; cars?(): StreetCar[]; knock?(c: StreetCar, vx: number, vz: number): void };
  /** Da World's own mute button. */
  muted?(): boolean;
  session(): Session;
  myName(): string;
  onExit(): void;
  /** ECYR rebuild: running as its own game (taxi.html) rather than inside Da World. */
  standalone?: boolean;
  /** Standalone: open the class lobby (QR code). */
  onClass?(): void;
  /** Standalone: back to the platform's game library. */
  onHome?(): void;
}

/** The racing-taxi wordmark, shared by the loading screen (taxi.html) and the garage. */
export const LOGO_HTML = `<div class="tr-logo" aria-label="Taxi Rush">
  <div class="tr-flag"></div>
  <div class="tr-word"><span class="tr-taxi">TAXI</span><span class="tr-rush">RUSH</span></div>
  <div class="tr-flag tr-flag-b"></div>
  <div class="tr-tag">★ CITY FARE RACING ★</div>
</div>`;

/** shift 0 = free ride (any goal and pace, no shift clock; class rooms always play it). */
interface Settings { goal: number; pace: 'relaxed' | 'normal' | 'crazy'; shift: number }

interface Passenger {
  id: number;
  x: number;
  z: number;
  dest: number; // index in world.places
  clue: string;
  /** Who has them: '' waiting, else the driver's id. */
  taker: string;
  look: number;
}

interface Remote { name: string; body: THREE.Group; model: TaxiModel | null; look: string; x: number; z: number; yaw: number; tx: number; tz: number; tyaw: number; money: number; delivered: number; seen: number }

const PACE: Record<Settings['pace'], number> = { relaxed: 1.7, normal: 1.25, crazy: 0.95 };
const SHIRTS = ['#e2516a', '#3fa7d6', '#f2c14e', '#7bc96f', '#8f5be8', '#f08a3c', '#f5f2e8', '#2c2f3a'];
const SKINS = ['#f1c7a3', '#e0ac85', '#c58c62', '#8d5a3b', '#5c3a24'];
const HAIRS = ['#2b1a10', '#4a2b1d', '#c0662f', '#e5c27a', '#111111', '#8a8a8a'];

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', html = ''): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html) e.innerHTML = html;
  return e;
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const shuffle = <T,>(a: T[]): T[] => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

type Bridge = { start(o: unknown): void; answer(c: boolean, i: unknown): void; end(r: unknown): void };
/** The shift to offer first: the first open one still short of three stars (or the last open one). */
function firstOpenShift(): number {
  const c = loadCareer();
  let last = 1;
  for (const x of SHIFTS) { if (!shiftOpen(x.id, c)) break; last = x.id; if ((c[x.id]?.stars ?? 0) < 3) return x.id; }
  return last;
}
const bridge = (): Bridge | undefined => (window as unknown as { ECYRBridge?: Bridge }).ECYRBridge;

/** The smallest the arrow over the cab gets to leave room for somebody's words (upright phones). */
const ARROW_LEAST = 0.6;
/** Highlights by day: a breath of warmth, not cream. */
const DAY_GAIN = new THREE.Color('#fffaf0');

export class TaxiMode {
  active = false;
  private world: TaxiWorld | null = null;
  private root: HTMLElement;
  private hud: HTMLElement | null = null;
  private audio = new TaxiAudio();
  /* the people's voices: who speaks (voices.ts), with what recording (voicebank.ts), in what words (caption.ts) */
  private reader = new Reader();
  private bank = new VoiceBank(`${import.meta.env.BASE_URL}voices/`, () => this.audio.context);
  private voices = new VoiceDirector({
    length: (id) => (this.audio.voices > 0 && this.audio.running ? this.bank.length(id) : 0),
    play: (t) => this.say(t), cut: (t, fade) => this.unsay(t, fade), over: (t) => this.unsay(t, 0), reading: () => this.reader.reading,
  });
  private caption!: Caption;
  /** Whoever is speaking is being heard from a recording: the mouth follows it. */
  private heard = false;
  private readonly rolling: Drive = { speed: 0, throttle: 0, slide: 0, brake: false, scrape: false, turbo: false, air: false };
  private qDeck: LightQuestion[] = [];
  private smoke = new Smoke();
  /** Exhaust flame, speed lines, landing shockwave, headlight pools. */
  private fx = new ArcadeFx();
  /** Camera roll into a slide (radians, smoothed). */
  private camRoll = 0;
  /** How far the camera looks into the bend (radians, smoothed), and the cab's yaw a frame ago. */
  private camLead = 0;
  /** How far out along its line the camera is: 1, or less with a house or a tree in between (sight.ts). */
  private camBoom = 1;
  private camBoomV = 0;
  /** And how far it has stepped aside from a post or a sign (m). */
  private camSide = 0;
  private camSideV = 0;
  private camYaw = 0;
  /** The device asks for less movement: no shake, no roll. */
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private street: TaxiTraffic | null = null;
  /** People on the pavements (ECYR). */
  private walkers: Pedestrians | null = null;
  /** The tram on its loop (tram.ts), and scratch for its collisions with the cab. */
  private tram: Tram | null = null;
  private readonly tramHit = newTramHit();
  private lastTramCrash = -9;
  /** Crazy-style combo: near misses and drifts in a row. */
  private combo = 0;
  private comboTime = 0;
  private comboLabel = '';
  private driftTick = 0;
  private look: TaxiLook = loadLook();
  private settings: Settings = { goal: 5, pace: 'normal', shift: firstOpenShift() };
  private car = new CarBody();
  private model: TaxiModel | null = null;
  private arrow: THREE.Group;
  private destMarker: THREE.Mesh;
  /** The rings and beams of whoever waits: one draw for all of them. */
  private readonly fareMarks = new FareMarks();
  private passengerMarks = new Map<number, { g: THREE.Group; person: Character; hailT: number }>();
  /** Who each passenger is, from the pavement to the back seat and out again. */
  private readonly casting = new Map<number, CharacterColors>();
  /** Passengers who have got out: they thank the driver and walk to the door. */
  private leavers: { person: Character; x: number; z: number; tx: number; tz: number; t: number; happy: boolean; /** What they have said so far (1: about the tip, 2: goodbye). */ told: number; fare: number; tip: number }[] = [];
  /** Everything that happens, said once (events.ts); who feels what about it (reactions.ts: the voices hook on there). */
  readonly events = new TaxiEvents();
  readonly reactions = new Reactions(this.events);
  /** The eyes on the ride: they find out most of what `events` tells. */
  private readonly watch = new Watch(this.events);
  private readonly ride = newRide();
  /** Keyboard, touch and gamepad. */
  private readonly hands = new Hands();
  private notices!: Notices;
  /** Easy or normal driving, as chosen in the garage (a class always drives easy). */
  private level: DriveLevel = loadLevel();
  private paused = false;
  private governor: FrameGovernor;
  private passengers: Passenger[] = [];
  private nextPid = 1;
  private carrying: Passenger | null = null;
  /** The passenger has said where (the student answered): the arrow and the card may show it. */
  private destKnown = false;
  private fareTime = 0;
  private money = 0;
  private delivered = 0;
  private teamDelivered = 0;
  private missed = 0;
  private asked = 0;
  private correct = 0;
  private time = 0;
  private driftTime = 0;
  private lastQuiz = new Map<number, number>();
  /** When the last red-light question came up (ECYR: at most one every QUIZ_GAP seconds). */
  private lastAnyQuiz = -99;
  /** The chase camera's smoothed street height. */
  private camGround = 0;
  private ranRed = new Set<number>();
  private preview: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; model: TaxiModel; raf: number; disc: THREE.Object3D; free(): void } | null = null;
  /** The preview drives (title screen) instead of turning on its stand (garage). */
  private previewDrive = false;
  private remotes = new Map<string, Remote>();
  private lastSend = 0;
  private savedGrade: Record<string, number> | null = null;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private mapCanvas: HTMLCanvasElement | null = null;
  private mapBase: HTMLCanvasElement | null = null;
  private gps = new Gps();
  private gpsLineId = '';
  private gpsVoice = (() => { try { return localStorage.getItem('taxi.gpsVoice') !== '0'; } catch { return true; } })();
  private lastSpeakAt = -99;
  private shownMoney = 0;
  private hudCache = new Map<string, string>();
  private hudEls: Record<string, HTMLElement> = {};
  private chaosSp = 0;
  /** Tyre marks on the road. */
  private skids = new SkidMarks();
  /** The career shift being played (null in free ride and in class). */
  private shift: Shift | null = null;
  /** Seconds left on the shift clock (career only). */
  private clock = 0;
  /** The fare clock this passenger was given (for the delivery rating). */
  private fareGiven = 1;
  /** 3-2-1-GO before the cab may move. */
  private countdown = 0;
  /** How many things hold the game still (question cards, the exit card...): it runs at 0. */
  private holds = 0;
  /** This shift has shown its results (and reported them): never twice. */
  private shiftOver = false;
  private lastPick = -9;
  private lastDashCombo = -9;
  private mapT = 0;
  /** The red light the driver has already been warned about. */
  private lightTold = -1;
  /** How fast the cab came to the red light it is stopped at. */
  private redSpeed = 0;
  private landShake = 0;
  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpC = new THREE.Vector3();

  constructor(private deps: TaxiDeps) {
    this.governor = new FrameGovernor({
      engine: deps.engine, environment: deps.environment,
      world: () => this.world, street: () => this.street,
    });
    const style = document.createElement('style');
    style.textContent = TAXI_CSS;
    document.head.appendChild(style);
    this.root = el('div', 'tx');
    this.root.style.display = 'none';
    document.body.appendChild(this.root);
    this.notices = new Notices(this.root, () => [this.hudEls.txMap, this.hudEls.txTl, this.hudEls.txCombo, this.hudEls.txTime, this.hudEls.txClock, this.hudEls.txEarn, this.hudEls.txGpsL, this.hudEls.txGpsS]);
    this.hands.onHorn = () => { if (this.active && !this.paused) this.horn(); };
    this.hands.onStart = () => { if (this.active && !this.paused) this.confirmExit(); };
    // everything that happens may be worth a word (voices.ts decides), and some of it has a sound of its own
    this.caption = new Caption(this.root);
    this.audio.mutedOutside = () => deps.muted?.() ?? false;
    this.reactions.on('*', (r) => this.voices.hear(r));
    this.events.on('nearMiss', (e) => this.audio.play('swish', this.events.time % 3 < 0.8 ? 1 : 0, e.data.side));
    this.events.on('boost', (e) => { if (e.data.kind === 'turbo') this.audio.play('turbo'); });
    this.events.on('tip', () => this.audio.play('coin'));
    // whoever is hailing speaks with their own voice (this comes before the reactions hear of it)
    this.events.on('greeting', () => { const p = this.nearestWaiting(); if (p) { this.voices.rider = voiceOfBody(this.castOf(p).body); this.reactions.outside = this.passengerMarks.get(p.id)?.person ?? null; } });
    // a brush along a wall: a few sparks, no crash
    this.events.on('scrape', (e) => { const c = this.car, a = c.yaw + e.data.side * 0.9; this.smoke.sparks(c.x + Math.sin(a) * 1.1, c.z + Math.cos(a) * 1.1, 5, c.y); });

    // the arrow over the cab
    this.arrow = new THREE.Group();
    const shape = new THREE.Shape();
    shape.moveTo(0, 1.25); shape.lineTo(0.8, 0.15); shape.lineTo(0.32, 0.15); shape.lineTo(0.32, -0.9); shape.lineTo(-0.32, -0.9); shape.lineTo(-0.32, 0.15); shape.lineTo(-0.8, 0.15); shape.closePath();
    const ag = new THREE.ExtrudeGeometry(shape, { depth: 0.26, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 3 });
    ag.translate(0, 0, -0.13); ag.rotateX(Math.PI / 2); // (the point is +z, like the cab's nose: it used to point back at the camera)
    const am = new THREE.MeshStandardMaterial({ color: '#7dff6a', emissive: new THREE.Color('#2bd62b'), emissiveIntensity: 0.8, roughness: 0.25, metalness: 0.1 });
    const arrowMesh = new THREE.Mesh(ag, am);
    arrowMesh.castShadow = true;
    // tilted back towards the chase camera, so it reads as an arrow and not as a bar
    arrowMesh.rotation.x = -0.75;
    // ECYR fix: at 1.35 it hid the whole road ahead (and the traffic on it) from the chase camera
    arrowMesh.scale.setScalar(0.72);
    if (cityLook.on) { am.emissiveIntensity = 1.5; am.toneMapped = true; arrowMesh.add(outline(ag)); }
    this.arrow.add(arrowMesh);
    this.arrow.visible = false;

    // the destination: a glowing column and a ring on the ground
    this.destMarker = destinationMark();
    this.destMarker.visible = false;

    addEventListener('keydown', (e) => {
      this.audio.unlock();
      if (!this.active || this.paused) return;
      const k = e.key.toLowerCase();
      if (KEYS.includes(k)) e.preventDefault();
      this.hands.keys.add(k);
      if (k === 'h' && !e.repeat) this.horn();
      if (k === 'm' && !e.repeat) { this.audio.setMute(!this.audio.mix.mute); this.showSound(); this.callout(this.audio.muted ? 'SOUND OFF' : 'SOUND ON', '#7fd8ff', RANK.info); }
    });
    addEventListener('keyup', (e) => this.hands.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.hands.release(true));
    // a hidden tab: silence (and the touch buttons let go); back: sound again
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { this.audio.pause(); this.reader.cancel(); this.hands.release(); }
      else this.audio.resume();
    });
    // (after a call or Siri, an iPhone only gives the sound back to a touch)
    for (const e of ['pointerdown', 'touchend'] as const) addEventListener(e, () => { if (this.active) this.audio.unlock(); }, { passive: true, capture: true });
    addEventListener('resize', () => this.fitHud());
    document.fonts?.addEventListener?.('loadingdone', () => this.fitHud()); // (the real letters are wider)

    // a class room starting a shift pulls everybody in
    extListeners.add((from, d) => this.onNet(from, d as Record<string, unknown>));
  }

  /* ================================================================ *
   * Setup screen                                                      *
   * ================================================================ */

  /**
   * The title screen (Dec 2026): a sunset city scrolling past, the cab cruising down the road
   * in 3D, the logo and a menu: play (the garage), free ride, garage, class, back. Enter or
   * Space plays.
   */
  openTitle(): void {
    if (this.active) this.leaveShift();
    if (this.deps.standalone) this.deps.engine.stop();
    if (this.look.body === 'sport') void loadSportCar();
    void loadCarPack();
    this.deps.setWalking(false);
    if (isTouchDevice()) document.documentElement.classList.add('tx-touchmode');
    this.custOpen = false;
    this.root.style.display = '';
    this.root.innerHTML = '';
    const sess = this.deps.session();
    const career = loadCareer();
    const stars = SHIFTS.reduce((n, x) => n + (career[x.id]?.stars ?? 0), 0);
    const next = SHIFTS.find((x) => shiftOpen(x.id, career) && (career[x.id]?.stars ?? 0) === 0) ?? SHIFTS.find((x) => shiftOpen(x.id, career));
    const touch = isTouchDevice();
    // two copies of the same skyline side by side, so the scroll loops without a seam
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const skyline = (n: number, hMin: number, hMax: number) => {
      const parts: string[] = [];
      let x = 0;
      for (let i = 0; i < n && x < 100; i++) {
        const w = 3 + rnd() * 6, h = hMin + rnd() * (hMax - hMin);
        parts.push(`<i class="tt-b" style="left:${x.toFixed(1)}%;width:${w.toFixed(1)}%;height:${h.toFixed(0)}%"></i>`);
        x += w + rnd() * 1.4;
      }
      const half = `<div class="half">${parts.join('')}</div>`;
      return half + half;
    };
    const far = skyline(40, 28, 100), near = skyline(30, 18, 70);
    const btns = [
      `<button class="tt-btn play" data-t="play"><span><span class="go">▶</span> PLAY</span>${next && !sess.connected ? `<small>SHIFT ${next.id}</small>` : ''}</button>`,
      sess.connected ? '' : `<button class="tt-btn" data-t="free"><span>∞ FREE RIDE</span><small>ANY GOAL</small></button>`,
      `<button class="tt-btn" data-t="garage"><span>🎨 GARAGE</span><small>PAINT · RIMS · DRIVER</small></button>`,
      this.deps.standalone && !sess.connected ? `<button class="tt-btn" data-t="class"><span>📱 CLASS (QR)</span><small>PLAY TOGETHER</small></button>` : '',
    ].join('');
    const tips = [
      '<b>Full speed</b> over the top of a hill and the cab flies',
      'Hit a <b>tow truck\'s ramp</b> at speed: big air!',
      '<b>Brake, then gas</b> from a crawl for a Crazy Dash',
      'Watch out for the <b>tram</b>: it does not stop for anybody',
      'Answer the <b>traffic light</b> questions for cash and time',
      'Slip past cars at speed for a <b>CRAZY THROUGH</b> combo',
    ];
    const t = el('div', 'tx-title');
    t.innerHTML = `
      <div class="tt-stars"></div><div class="tt-sun"></div>
      <div class="tt-city">${far}</div><div class="tt-city near">${near}</div>
      <div class="tt-road"></div>
      <div class="tt-wrap">
        <div class="tt-menu">${LOGO_HTML}<div class="tt-btns">${btns}</div></div>
        <div class="tt-cab"><div class="tx-preview" id="txPreview"></div></div>
        <div class="tt-foot">
          <button class="tx-back" data-t="back">${this.deps.standalone ? '← Games' : '← Da World'}</button>
          <div class="tt-tip">${tips[0]}</div>
          <span class="tt-press">${touch ? '' : 'PRESS ENTER'}</span>
          <span style="font:400 13px 'Russo One',sans-serif;color:#ffd21f;white-space:nowrap">★ ${stars}/${SHIFTS.length * 3}</span>
        </div>
      </div>`;
    this.root.appendChild(t);
    const go = (a: string | undefined) => {
      if (!a) return;
      this.audio.unlock();
      if (a === 'play') { this.previewDrive = false; this.settings.shift = sess.connected ? 0 : next?.id ?? firstOpenShift(); this.openSetup(); }
      else if (a === 'free') { this.previewDrive = false; this.settings.shift = 0; this.openSetup(); }
      else if (a === 'garage') { this.previewDrive = false; this.custOpen = true; this.openSetup(); }
      else if (a === 'class') { this.previewDrive = false; this.closePreview(); this.root.style.display = 'none'; this.deps.onClass?.(); }
      else if (a === 'back') { this.previewDrive = false; this.closePreview(); if (this.deps.standalone) this.deps.onHome?.(); else this.exit(); }
    };
    t.addEventListener('click', (e) => go(((e.target as HTMLElement).closest('button') as HTMLButtonElement | null)?.dataset.t));
    const onKey = (e: KeyboardEvent) => {
      if (!t.isConnected) { removeEventListener('keydown', onKey); return; }
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); removeEventListener('keydown', onKey); go('play'); }
    };
    addEventListener('keydown', onKey);
    let tip = 0;
    const tipBox = t.querySelector('.tt-tip') as HTMLElement;
    const timer = setInterval(() => {
      if (!t.isConnected) { clearInterval(timer); return; }
      tip = (tip + 1) % tips.length;
      tipBox.innerHTML = tips[tip];
      tipBox.style.animation = 'none'; void tipBox.offsetWidth; tipBox.style.animation = '';
    }, 4200);
    this.previewDrive = true;
    this.mountPreview(null);
    (t.querySelector('.tt-btn.play') as HTMLElement | null)?.focus({ preventScroll: true });
  }

  openSetup(): void {
    this.previewDrive = false;
    // coming back from a shift (results, "change taxi"): put the whole shift away first
    if (this.active) this.leaveShift();
    // ECYR perf: the garage covers the whole screen, so the city behind it stops drawing
    if (this.deps.standalone) this.deps.engine.stop();
    if (this.look.body === 'sport') void loadSportCar();
    void loadCarPack();
    this.deps.setWalking(false);
    if (isTouchDevice()) document.documentElement.classList.add('tx-touchmode');
    this.root.style.display = '';
    this.root.innerHTML = '';
    const s = el('div', 'tx-setup');
    const sess = this.deps.session();
    const inRoom = sess.connected;
    const host = inRoom && sess.myId === 'host';
    const chip = (attr: string, val: string, on: boolean, label: string) => `<button class="tx-chip${on ? ' on' : ''}" data-${attr}="${val}">${label}</button>`;
    const sw = (attr: string, c: string, on: boolean) => `<button class="tx-sw${on ? ' on' : ''}" data-${attr}="${c}" style="background:${c}" aria-label="${attr} ${c}"></button>`;
    const classBtn = inRoom ? (host ? '<button class="tx-chip" data-class="1">📱 QR</button>' : '') : this.deps.standalone ? '<button class="tx-chip" data-class="1">📱 <span>Class (QR)</span></button>' : '';
    const roomMsg = inRoom && !host ? '<div class="tx-room">⏳ Waiting for your teacher to start…</div>' : '';
    // the career (solo only): five shifts, each opened by a star on the one before
    if (inRoom) this.settings.shift = 0;
    const career = loadCareer();
    if (this.settings.shift && !shiftOpen(this.settings.shift, career)) this.settings.shift = firstOpenShift();
    const cur = SHIFTS.find((x) => x.id === this.settings.shift) ?? null;
    const shiftRow = inRoom ? '' : `<div class="tx-row tx-shifts"><span class="tx-lbl">Career shifts</span>${SHIFTS.map((x) => {
      const open = shiftOpen(x.id, career), st = career[x.id]?.stars ?? 0;
      return `<button class="tx-shift${x.id === this.settings.shift ? ' on' : ''}${open ? '' : ' locked'}" data-shift="${x.id}"${open ? '' : ' aria-disabled="true"'} aria-label="Shift ${x.id}: ${esc(x.name)}${open ? '' : ' (locked)'}"><b>${open ? x.id : '🔒'}</b><span>${esc(x.name)}</span><i>${'★'.repeat(st)}${'☆'.repeat(3 - st)}</i></button>`;
    }).join('')}<button class="tx-shift free${this.settings.shift === 0 ? ' on' : ''}" data-shift="0" aria-label="Free ride"><b>∞</b><span>Free ride</span><i>&nbsp;</i></button></div>`;
    const best = cur ? career[cur.id] : undefined;
    const shiftInfo = cur ? `<div class="tx-shift-info">Shift ${cur.id} · <b>${esc(cur.name)}</b> — ${esc(cur.tag)} · ${cur.goal} passengers · ⏱ ${fmt(cur.clock)}${best ? ` · best $${best.money}` : ''}</div>` : '';
    const goalRow = cur ? '' : `<div class="tx-row"><span class="tx-lbl">Passengers to deliver</span>${[3, 5, 8, 10, 15, 20].map((n) => chip('goal', String(n), n === this.settings.goal, String(n))).join('')}</div>`;
    s.innerHTML = `
      <div class="tx-wrap">
        <div class="tx-head">
          <button class="tx-back" data-back="1">${this.deps.standalone ? '← Menu' : '← Da World'}</button>
          <div class="tx-logo">${LOGO_HTML}</div>
          <div class="tx-head-r"><button class="tx-chip on" data-cust="1">🎨 <span>Customize</span></button>${classBtn}</div>
        </div>
        <div class="tx-view"><div class="tx-card"><div class="tx-preview" id="txPreview"></div></div></div>
        <div class="tx-opts-main">
          ${shiftRow}${shiftInfo}${goalRow}
          <div class="tx-row sws"><span class="tx-lbl">Taxi colour</span>${PAINTS.map((c) => sw('paint', c, c === this.look.color)).join('')}</div>
        </div>
        <div class="tx-bottom">
          ${roomMsg || '<button class="tx-go" data-go="1">▶ START SHIFT</button>'}
        </div>
        ${this.custOpen ? `<div class="tx-cust"><div class="tx-card">
          <h2>Customize</h2><button class="tx-cust-x" data-cust="0" aria-label="Close">✕</button>
          <div class="tx-row"><span class="tx-lbl">Fare clock (free ride)</span>${(['relaxed', 'normal', 'crazy'] as const).map((p) => chip('pace', p, p === this.settings.pace, p === 'relaxed' ? '🐢 Relaxed' : p === 'normal' ? '🚕 Normal' : '🔥 Crazy')).join('')}</div>
          ${inRoom ? '' : `<div class="tx-row"><span class="tx-lbl">Driving · Conducción</span>${chip('drive', 'easy', this.level === 'easy', '🙂 Easy · Fácil')}${chip('drive', 'normal', this.level === 'normal', '🏁 Normal')}<small class="tx-hint">${this.level === 'easy' ? 'The cab helps you in the corners and keeps its lane · Te ayuda en las esquinas y a seguir tu carril' : 'No help: you do all the driving · Sin ayudas: manejas tú'}</small></div>`}
          <div class="tx-row"><span class="tx-lbl">Graphics</span>${(['auto', 'low', 'medium', 'high', 'ultra'] as const).map((v) => chip('gfx', v, v === (readStored() ?? 'auto'), v === 'auto' ? `Auto (${autoTier()})` : v)).join('')}</div>
          ${cityLook.on ? weatherRow(chip) : ''}
          <div class="tx-row"><span class="tx-lbl">Cab</span>${(['classic', 'sport'] as const).map((v) => chip('body', v, v === (this.look.body ?? 'classic'), v === 'classic' ? '🚕 Classic' : '🏎️ Sport')).join('')}</div>
          <div class="tx-row"><span class="tx-lbl">Livery</span>${(['checker', 'stripe', 'flames', 'none'] as const).map((v) => chip('stripe', v, v === this.look.stripe, v)).join('')}</div>
          <div class="tx-row"><span class="tx-lbl">Rims</span>${(['chrome', 'black', 'gold'] as const).map((v) => chip('rims', v, v === this.look.rims, v)).join('')}</div>
          <div class="tx-row"><span class="tx-lbl">Roof sign</span>${(['classic', 'neon', 'none'] as const).map((v) => chip('roof', v, v === this.look.roof, v)).join('')}</div>
          <div class="tx-row"><span class="tx-lbl">Skin</span>${DRIVER_SKINS.map((c) => sw('skin', c, c === this.look.driver.skin)).join('')}</div>
          <div class="tx-row"><span class="tx-lbl">Hair</span>${DRIVER_HAIR.map((c) => sw('hair', c, c === this.look.driver.hair)).join('')}</div>
          <div class="tx-row"><span class="tx-lbl">Shirt</span>${DRIVER_SHIRTS.map((c) => sw('shirt', c, c === this.look.driver.shirt)).join('')}</div>
          <div class="tx-row"><span class="tx-lbl">Style</span>${DRIVER_OUTFITS.map((o) => chip('outfit', o ?? '', o === this.look.driver.outfit, o === 'cap' ? '🧢 Cap' : o === 'hat' ? '👒 Hat' : o === 'glasses' ? '🕶️ Shades' : 'None')).join('')}</div>
          <div class="tx-note">Drive: <b>W A S D</b> or arrows · <b>Space</b> drift · <b>Shift</b> turbo · <b>H</b> horn. Tap the brake, then the gas, for a <b>Crazy Dash</b>. Jump the ramps on the beach and the tow trucks' ramps in the streets, fly over the tops of the hills at full speed, and watch out for the tram! On a phone, steer with the bar on the left and use the buttons on the right. A <b>gamepad</b> works too: stick to steer, <b>A</b> gas, <b>B</b> brake, <b>X</b> drift, <b>Y</b> turbo.</div>
        </div></div>` : ''}
      </div>`;
    this.root.appendChild(s);
    if (this.setupKey) removeEventListener('keydown', this.setupKey);
    this.setupKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.custOpen && this.root.querySelector('.tx-setup')) { this.custOpen = false; this.rerenderSetup(); }
    };
    addEventListener('keydown', this.setupKey);
    s.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
      if (!b) return;
      const d = b.dataset;
      this.audio.unlock();
      if (d.cust !== undefined) this.custOpen = d.cust === '1';
      else if (d.shift !== undefined) { const id = Number(d.shift); if (id === 0 || shiftOpen(id)) this.settings.shift = id; else { this.callout('WIN A STAR ON THE SHIFT BEFORE', '#ff8a3d', RANK.alert); return; } }
      else if (d.goal) this.settings.goal = Number(d.goal);
      else if (d.gfx) {
        // most of a tier is decided while the city is built: start again with the new one
        rememberQuality(d.gfx === 'auto' ? null : d.gfx as QualityName); saveLook(this.look);
        const u = new URL(location.href); u.searchParams.delete('q'); location.replace(u.href); return;
      }
      else if (d.drive) { this.level = d.drive === 'normal' ? 'normal' : 'easy'; saveLevel(this.level); }
      else if (d.pace) this.settings.pace = d.pace as Settings['pace'];
      else if (d.sky) saveWeather(d.sky as Weather);
      else if (d.paint) this.look.color = d.paint;
      else if (d.body) this.look.body = d.body as TaxiLook['body'];
      else if (d.stripe) this.look.stripe = d.stripe as TaxiLook['stripe'];
      else if (d.rims) this.look.rims = d.rims as TaxiLook['rims'];
      else if (d.roof) this.look.roof = d.roof as TaxiLook['roof'];
      else if (d.skin) this.look.driver.skin = d.skin;
      else if (d.hair) this.look.driver.hair = d.hair;
      else if (d.shirt) this.look.driver.shirt = d.shirt;
      else if (d.outfit !== undefined && 'outfit' in d) this.look.driver.outfit = (d.outfit || undefined) as TaxiLook['driver']['outfit'];
      else if (d.go) { this.custOpen = false; saveLook(this.look); this.closePreview(); if (host) sess.ext({ k: 'start', goal: this.settings.goal, pace: this.settings.pace }); this.start(); return; }
      else if (d.back) { this.closePreview(); if (this.deps.standalone) { this.openTitle(); return; } this.exit(); return; }
      else if (d.class) { this.closePreview(); this.root.style.display = 'none'; this.deps.onClass?.(); return; }
      else return;
      saveLook(this.look);
      this.rerenderSetup();
    });
    this.mountPreview(null);
  }

  private custOpen = false;
  private setupKey: ((e: KeyboardEvent) => void) | null = null;
  private previewRO: ResizeObserver | null = null;
  /** Re-render the setup after a choice: the preview keeps its renderer (only the cab is rebuilt). */
  private rerenderSetup(): void {
    this.openSetup();
  }

  private mountPreview(_unused: null): void {
    const host = this.root.querySelector('#txPreview') as HTMLElement | null;
    if (!host) return;
    // ECYR fix: one WebGL context for the garage, ever. A new renderer per tap leaked contexts
    // until the browser dropped the game's own (a black screen after ~16 taps).
    const live = this.preview;
    if (live) {
      host.appendChild(live.renderer.domElement);
      live.scene.remove(live.model.group);
      live.model.dispose();
      live.model = new TaxiModel(this.look);
      live.scene.add(live.model.group);
      this.watchPreview(host, live.renderer, live.cam);
      return;
    }
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    const w = host.clientWidth || 480, h = host.clientHeight || 330;
    renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
    renderer.setSize(w, h, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    host.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene();
    env.background = new THREE.Color('#9ad4ff');
    const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 8), new THREE.MeshBasicMaterial({ color: '#bfe6ff', side: THREE.BackSide }));
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff6dc' }));
    sunBall.position.set(4, 6, 3);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#3b4660' }));
    floor.position.y = -2;
    env.add(sky, sunBall, floor);
    const around = pm.fromScene(env, 0.02);
    scene.environment = around.texture;
    for (const m of [sky, sunBall, floor]) { m.geometry.dispose(); m.material.dispose(); }
    const sun = new THREE.DirectionalLight('#fff2dc', 2.4); sun.position.set(3, 6, 4); sun.castShadow = true;
    scene.add(sun, new THREE.HemisphereLight('#dff0ff', '#3a4a6b', 0.5));
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.12, 48), new THREE.MeshStandardMaterial({ color: '#232b3e', roughness: 0.4, metalness: 0.4 }));
    disc.position.y = -0.06; disc.receiveShadow = true;
    scene.add(disc);
    const cam = new THREE.PerspectiveCamera(32, w / h, 0.1, 50);
    cam.position.set(2.9, 1.35, 3.6); cam.lookAt(0, 0.38, 0);
    const garage: { it: Garage | null } = { it: null };
    const p = { renderer, scene, cam, model: new TaxiModel(this.look), raf: 0, disc, free: () => { around.dispose(); pm.dispose(); sun.dispose(); garage.it?.dispose(); } };
    scene.add(p.model.group);
    const wetFloor = garage.it = cityLook.on ? new Garage(renderer, scene, disc, sun) : null;
    let t = 0, last = 0;
    // a turntable needs no more than ~30 frames a second (half the GPU time of the old loop)
    const loop = (now: number) => {
      p.raf = requestAnimationFrame(loop);
      if (now - last < 32) return;
      const step = Math.min(0.1, (now - last) / 1000 || 1 / 30);
      last = now;
      this.hands.menus(this.root, now);
      t += step * 0.7;
      // the garage turns the cab on its stand; the title screen has it cruising down the road
      p.disc.visible = !this.previewDrive || !!wetFloor;
      p.model.group.rotation.y = this.previewDrive ? 0.62 + Math.sin(t * 0.6) * 0.12 : 0.6 + t;
      p.model.group.position.y = this.previewDrive ? Math.abs(Math.sin(t * 9)) * 0.012 : 0;
      p.model.animate(this.previewDrive ? 15 : 0, this.previewDrive ? Math.sin(t * 0.6) * -0.4 : 0, step, false, 0);
      ungraded(() => { if (wetFloor) wetFloor.draw(p.model.group, cam, this.previewDrive, step); else renderer.render(scene, cam); }); // (the city's grade is not the garage's)
    };
    p.raf = requestAnimationFrame(loop);
    this.preview = p;
    this.watchPreview(host, renderer, cam);
  }

  private watchPreview(host: HTMLElement, renderer: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera): void {
    const w = host.clientWidth, h = host.clientHeight;
    if (w && h) { renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
    this.previewRO?.disconnect();
    this.previewRO = new ResizeObserver(() => {
      const nw = host.clientWidth, nh = host.clientHeight;
      if (!nw || !nh) return;
      renderer.setSize(nw, nh, false);
      cam.aspect = nw / nh; cam.updateProjectionMatrix();
    });
    this.previewRO.observe(host);
  }

  private closePreview(): void {
    this.previewRO?.disconnect(); this.previewRO = null;
    if (this.setupKey && !this.root.querySelector('.tx-setup')) { removeEventListener('keydown', this.setupKey); this.setupKey = null; }
    if (!this.preview) return;
    cancelAnimationFrame(this.preview.raf);
    this.preview.model.dispose();
    this.preview.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      for (const mt of Array.isArray(m.material) ? m.material : [m.material]) mt.dispose();
    });
    this.preview.free();
    this.preview.renderer.dispose();
    this.preview.renderer.forceContextLoss();
    this.preview.renderer.domElement.remove();
    this.preview = null;
  }

  /* ================================================================ *
   * Start / stop                                                      *
   * ================================================================ */

  /**
   * `?perf=1`, "Run test": the cab on a fixed route and nobody at the wheel — no player, no fares,
   * no questions, no crashes — so the same minute is drawn on every machine (taxi/testdrive.ts).
   */
  rail: ((dt: number, car: CarBody) => void) | null = null;

  startTest(rail: (dt: number, car: CarBody) => void): void {
    this.closePreview();
    if (this.active) this.leaveShift();
    this.testSettings ??= { ...this.settings };
    this.settings = { goal: 20, pace: 'normal', shift: 0 };
    this.rail = rail;
    this.governor.reset(); this.governor.off = true;
    this.start();
  }
  endTest(): void {
    if (!this.rail) return;
    this.rail = null; this.governor.off = false; this.shiftOver = true;
    if (this.testSettings) { this.settings = this.testSettings; this.testSettings = null; }
    this.openSetup();
  }
  private testSettings: Settings | null = null;
  /** The city, once it is built and running. */
  get testWorld(): TaxiWorld | null { return this.active && this.street ? this.world : null; }

  start(): void {
    this.audio.unlock();
    this.deps.engine.start();
    this.root.innerHTML = '<div class="tx-loading">🚕 Building the big city…</div>';
    this.root.style.display = '';
    this.deps.setWalking(false);
    // give the loading card a frame to paint before the heavy build
    requestAnimationFrame(() => setTimeout(() => this.begin(), 30));
  }

  /** Build the city once (the live waiting room does it ahead of time, so a round starts at once). */
  private ensureWorld(): void {
    if (this.world) return;
    const scene = this.deps.engine.scene;
    this.world = new TaxiWorld();
    scene.add(this.world.group);
    this.walkers = new Pedestrians(this.world.walks, CROWD_TIERS[this.deps.engine.quality.name] ?? CROWD_TIERS.medium, this.deps.engine.camera);
    this.walkers.onDodge = (x, z) => { this.events.emit('dodge', { side: this.sideOf(x, z) }); };
    scene.add(this.walkers.group);
    this.walkers.onBody = () => { if (this.walkers) void this.deps.engine.precompile(this.walkers.group); };
    this.tram = new Tram();
    scene.add(this.tram.group);
    void loadCarPack().then(() => {
      if (this.street) return;
      const tier = this.deps.engine.quality.name;
      this.street = new TaxiTraffic(FrameGovernor.trafficDensity(tier));
      this.street.setCrowd(this.shift?.crowd ?? 0.85);
      if (this.tram) this.street.blockers = this.tram.blockers;
      this.governor.attachStreet();
      this.deps.engine.scene.add(this.street.group);
      this.street.setVisible(this.active);
      this.street.clearArea(TAXI_START.x, TAXI_START.z, 22);
      void this.deps.engine.precompile(this.street.group);
    });
  }

  private begin(): void {
    const scene = this.deps.engine.scene;
    this.deps.engine.start();
    this.ensureWorld();
    if (!this.world) return;
    // the career shift (solo) or free ride (custom goal and pace; class rooms)
    const sess = this.deps.session();
    this.shift = !sess.connected && this.settings.shift > 0 ? SHIFTS.find((x) => x.id === this.settings.shift) ?? null : null;
    if (this.shift) { this.settings.goal = this.shift.goal; this.settings.pace = this.shift.pace; }
    this.clock = this.shift ? this.shift.clock : 0;
    this.street?.setCrowd(this.shift?.crowd ?? 0.85);
    this.world.setVisible(true);
    this.street?.setVisible(true);
    this.walkers?.setVisible(true);
    this.tram?.setVisible(true);
    this.lastTramCrash = -9;
    scene.add(this.arrow, this.destMarker, this.fareMarks.mesh, this.skids.mesh, this.fx.group, this.fx.speedLines);
    this.fx.reset(); this.camRoll = 0;
    this.skids.clear();
    if (this.model) { scene.remove(this.model.group); this.model.dispose(); }
    this.model = new TaxiModel(this.look);
    if (this.look.body === 'sport') this.signHalo.points.position.set(0, 1.3, -0.12); else this.signHalo.points.position.set(0, 1.7, -1.3);
    this.signHalo.points.updateMatrix();
    this.model.group.add(this.signHalo.points);
    this.events.reset(); this.watch.reset(); this.reactions.reset(); this.notices.clear(); this.lightTold = -1;
    this.reactions.attach(this.model);
    this.clearLeavers();
    this.casting.clear();
    scene.add(this.model.group);
    // start on Ocean Drive, by the taxi rank; everything from the last shift is dropped
    this.car.reset(TAXI_START.x, TAXI_START.z, TAXI_START.yaw);
    this.car.solid = this.world;
    // a class drives easy, all of it, so that everybody plays the same
    this.car.level = sess.connected || this.liveG ? 'easy' : this.level;
    this.car.onRails = !!this.rail;
    this.camLead = 0; this.camBoom = 1; this.camBoomV = 0; this.camSide = 0; this.camSideV = 0; this.camYaw = this.car.yaw;
    this.street?.clearArea(TAXI_START.x, TAXI_START.z, 22);
    this.money = 0; this.delivered = 0; this.teamDelivered = 0; this.missed = 0; this.asked = 0; this.correct = 0; this.time = 0;
    this.carrying = null; this.destKnown = false; this.passengers = []; this.ranRed.clear(); this.lastQuiz.clear(); this.lastAnyQuiz = -99;
    this.combo = 0; this.comboTime = 0; this.comboLabel = ''; this.driftTick = 0; this.driftTime = 0; this.fareTime = 0; this.fareGiven = 1;
    this.lastSpeakAt = -99; this.lastPick = -9; this.lastDashCombo = -9; this.landShake = 0;
    this.hands.release();
    this.caption.hide(); this.voices.reset(); this.fetching = 0;
    for (const m of this.passengerMarks.values()) this.dropMark(m);
    this.passengerMarks.clear();
    this.active = true;
    this.paused = false; this.holds = 0;
    this.shiftOver = false; this.reported = false;
    this.deps.dayNight.hours = this.shift?.hours ?? 16.2; // golden afternoon unless the shift says otherwise
    if (cityLook.on) (this.taxiLook ??= new StreetLook(scene, this.deps.engine.renderer, this.deps.environment, () => this.deps.engine.quality)).enter(moodFor(this.shift?.id ?? 0));
    this.retroGrade(true);
    this.audio.setClass(sess.connected || !!this.liveG);
    this.buildHud();
    this.audio.start(!this.rail);
    // 3-2-1-GO: the city is drawn and the traffic rolls, the cab waits
    this.countdown = this.rail ? 0 : 3.2; this.lastCount = -1;
    this.callout(this.shift ? `SHIFT ${this.shift.id} · ${this.shift.name.toUpperCase()}` : this.liveG ? 'DRIVE! EARN THE MOST $' : `DELIVER ${this.settings.goal}!`, '#7fd8ff', RANK.money);
    if (this.liveG) this.liveBegin(this.liveG);
    if (this.isAuthority()) this.topUpPassengers();
    this.loadVoices();
    if (!this.rail) bridge()?.start({ mode: sess.connected || this.liveG ? 'class' : 'solo', meta: { gameMode: 'taxi', passengers: this.settings.goal, pace: this.settings.pace, shift: this.shift?.id ?? 0 } });
    this.camPos.set(this.car.x - Math.sin(this.car.yaw) * 9, 5, this.car.z - Math.cos(this.car.yaw) * 9);
    this.camLook.set(this.car.x, 1, this.car.z);
    // ECYR perf: draw only as far as the haze reaches (it is opaque past ~160 m), keep the sky dome
    // inside that range, and refresh reflections every few seconds instead of every block.
    const cam = this.deps.engine.camera;
    cam.far = TAXI_FAR; cam.updateProjectionMatrix();
    this.deps.environment.setDomeScale(0.5);
    this.deps.environment.setProbeCadence(6, 140);
    this.governor.restart();
    // every shader of the city, the traffic and the smoke before the countdown is over
    if (!this.smoke.points.parent) { scene.add(this.smoke.points); this.smoke.setViewportHeight(window.innerHeight); }
    void this.deps.engine.precompile();
    // (and those of the passengers, who are not here yet)
    const waiting = this.passengers.filter((p) => !p.taker).map((p) => this.castOf(p).body!), warm = (id: string): void => void warmPeople(id, { top: '#7a3b2a', hair: '#2a1c17' }, false);
    if (waiting.length) warm(waiting[0]);
    // (that one may have no hair cards, a pilot or a bald man: the next who has, or somebody of the street, already here)
    if (rocketboxLite()) warm(CROWD[0]); else if (!hairCards(waiting[0])) warm(waiting.find(hairCards) ?? CROWD[0]);
  }

  /**
   * Put a shift away without leaving Taxi Rush (results → garage): the world, the traffic,
   * the cab, the markers, the sound and the screen effects all stop.
   */
  private leaveShift(): void {
    if (this.active && !this.shiftOver && !this.rail) this.finishReport(false);
    this.active = false;
    this.paused = false; this.holds = 0; this.countdown = 0;
    this.voices.hush(0.05); this.reader.cancel(); this.audio.stop();
    const scene = this.deps.engine.scene;
    this.world?.setVisible(false);
    this.taxiLook?.leave();
    this.street?.setVisible(false);
    this.walkers?.setVisible(false);
    this.tram?.setVisible(false);
    scene.remove(this.arrow, this.destMarker, this.fareMarks.mesh, this.skids.mesh, this.fx.group, this.fx.speedLines);
    this.fx.reset();
    this.smoke.points.parent?.remove(this.smoke.points);
    if (this.model) { scene.remove(this.model.group); this.model.dispose(); this.model = null; }
    this.reactions.attach(null);
    this.clearLeavers();
    for (const m of this.passengerMarks.values()) this.dropMark(m);
    this.passengerMarks.clear();
    for (const r of this.remotes.values()) { scene.remove(r.body); r.model?.dispose(); }
    this.remotes.clear();
    this.caption.hide(); this.notices.clear();
    this.deps.engine.post.setSpeedBlur(0);
    this.retroGrade(false);
    this.hud = null; this.mapCanvas = null;
  }

  /** Back to the walking game (or, standalone, to the garage). */
  exit(): void {
    const cam = this.deps.engine.camera;
    cam.far = CAMERA_FAR; cam.updateProjectionMatrix();
    this.deps.environment.setDomeScale(1);
    this.deps.environment.setProbeCadence(2.5, 18);
    this.leaveShift();
    this.deps.engine.start();
    this.root.innerHTML = '';
    this.root.style.display = 'none';
    this.deps.setWalking(true);
    this.deps.onExit();
  }

  private retroGrade(on: boolean): void {
    const u = this.deps.engine.post.grade.uniforms;
    if (on) {
      if (this.savedGrade) return; // already saved (a second shift in a row): keep the original
      this.savedGrade = { s: u.uSaturation.value as number, c: u.uContrast.value as number, w: u.uWarmth.value as number };
    } else if (this.savedGrade) {
      u.uSaturation.value = this.savedGrade.s; u.uContrast.value = this.savedGrade.c; u.uWarmth.value = this.savedGrade.w;
      this.savedGrade = null;
    }
  }

  /* ================================================================ *
   * HUD                                                               *
   * ================================================================ */

  private buildHud(): void {
    this.root.innerHTML = '';
    const h = el('div', 'tx-hud');
    h.innerHTML = `
      <div class="tx-tl" id="txTl"><div class="tx-arrow" id="txArrow"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 4 L94 60 L64 52 L64 96 L36 96 L36 52 L6 60 Z"/></svg></div>
        <div class="tx-info"><div class="tx-k" id="txDK">PASSENGER</div><div class="tx-dn" id="txDN"></div><div class="tx-fare" id="txFare"></div><div class="tx-prog" id="txProg"></div></div></div>
      <div class="tx-tc" id="txMapBox"><canvas id="txMap" width="440" height="300"></canvas></div>
      <div class="tx-tr"><div class="tx-time" id="txTime"><span id="txTimeV">-</span><i class="tx-bonus" id="txBonus"></i></div>
        <div><span class="tx-clock" id="txClock"></span></div>
        <div class="tx-earn">EARNED <b id="txEarn">$0</b></div>
        <div class="tx-gps" id="txGps" data-gps="1"><div class="tx-gpsl big" id="txGpsL"></div><div class="tx-gpss" id="txGpsS"></div></div></div>
      <div class="tx-mates" id="txMates"></div>
      <div class="tx-combo" id="txCombo"></div>
      <div class="tx-speed"><div class="n big outline" id="txSpeed">0</div><div class="u">KM/H</div><div class="tx-boost"><i id="txBoost"></i></div></div>
      <button class="tx-home" data-home="1">🏠 Exit</button>
      <button class="tx-music" data-music="1" aria-label="Sound: voices, effects and music">${soundIcon(this.audio)}</button>
      <div class="tx-touch" id="txTouch"></div>`;
    this.root.appendChild(h);
    this.hud = h;
    h.querySelector('[data-home]')!.addEventListener('click', () => this.confirmExit());
    h.querySelector('[data-music]')!.addEventListener('click', () => {
      if (this.shiftOver || this.root.querySelector('.tx-modal')) return;
      this.hold();
      openSoundPanel(this.root, this.audio, () => { this.release(); this.showSound(); this.loadVoices(); });
    });
    this.hudEls = {}; this.comboUnder = false;
    for (const id of ['txMap', 'txArrow', 'txDK', 'txDN', 'txFare', 'txProg', 'txTime', 'txTimeV', 'txBonus', 'txEarn', 'txGps', 'txGpsL', 'txGpsS', 'txMates', 'txCombo', 'txSpeed', 'txBoost', 'txClock', 'txTl']) this.hudEls[id] = h.querySelector('#' + (id === 'txMap' ? 'txMapBox' : id)) as HTMLElement;
    this.hudCache.clear();
    this.gps.reset(); this.gpsLineId = ''; this.shownMoney = this.money;
    h.querySelector('#txGps')!.addEventListener('click', () => {
      this.gpsVoice = !this.gpsVoice;
      try { localStorage.setItem('taxi.gpsVoice', this.gpsVoice ? '1' : '0'); } catch { /* ignore */ }
      if (!this.gpsVoice && this.voices.current?.who === 'phone') this.voices.hush(0.05);
      this.callout(this.gpsVoice ? 'GPS VOICE ON' : 'GPS VOICE OFF', '#7fd8ff', RANK.info);
    });
    this.mapCanvas = h.querySelector('#txMap');
    this.mapBase = this.drawMapBase();
    this.mapT = 1;
    if (isTouchDevice()) this.hands.buildTouch(h.querySelector('#txTouch')!, () => this.audio.unlock());
    this.fitHud();
  }

  /** The labels have changed (or the screen has): make the words fit, and put what hangs below them in its place. */
  private fitHud(): void {
    const E = this.hudEls;
    if (!this.hud?.isConnected || !E.txDN) return;
    fitText(E.txDN, 2, 11); fitText(E.txGpsL, 2, 12);
    const tl = E.txTl.getBoundingClientRect(), box = this.hud.querySelector<HTMLElement>('.tx-tr')!;
    // (a long name on a narrow phone takes one line more: the clock waits under it)
    box.style.top = ''; if (box.getBoundingClientRect().left < innerWidth * 0.3) { const y = box.getBoundingClientRect().top; if (tl.bottom + 2 > y) box.style.top = `${Math.round(tl.bottom + 2)}px`; }
    const tr = E.txGps.getBoundingClientRect();
    // upright phones have the clock and the GPS under the name; everybody else, beside it
    E.txCombo.style.top = `${Math.round((tr.left < innerWidth * 0.3 ? Math.max(tl.bottom, tr.bottom) : tl.bottom) + 10)}px`;
    // the words of whoever speaks, on a phone: under the combo's place, over the steering strip
    const strip = this.hud.querySelector('.tx-strip')?.getBoundingClientRect(), combo = E.txCombo;
    this.upright = innerWidth < 700 && innerHeight > innerWidth;
    this.caption.column = parseFloat(combo.style.top) + (this.upright ? 0 : Math.max(50, combo.offsetHeight) + 6);
    this.caption.floor = Math.min(strip ? strip.top : innerHeight, innerHeight) - 8;
    this.caption.refit();
    this.notices.place();
  }

  private horn(): void { this.audio.play('horn'); this.events.emit('horn', {}); }

  /** Something on screen holds the game still (a card); release() lets it go. */
  private hold(): void { this.holds++; this.paused = true; this.hands.release(true); }
  private release(): void { this.holds = Math.max(0, this.holds - 1); this.paused = this.holds > 0 || this.shiftOver; }

  private confirmExit(): void {
    if (this.liveG) { this.confirmLeave(); return; }
    if (this.shiftOver || this.root.querySelector('.tx-modal.exit')) return;
    this.hold();
    const m = el('div', 'tx-modal exit');
    m.innerHTML = `<div class="tx-q"><div class="k">END THE SHIFT?</div><div class="qq">You have $${this.money} and ${this.delivered} passenger${this.delivered === 1 ? '' : 's'} delivered.</div><div class="tx-opts"><button class="tx-opt" data-a="results"><b>✓</b>See my results</button><button class="tx-opt" data-a="keep"><b>↩</b>Keep driving</button></div></div>`;
    this.root.appendChild(m);
    m.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
      if (!b) return;
      m.remove();
      this.release();
      if (b.dataset.a === 'results') this.results(false);
    });
  }

  /** Big words over the road, one at a time (notices.ts). */
  private callout(text: string, color = '#ffd21f', rank: Rank = RANK.feat): void { this.notices.show(text, color, rank); }

  /* ---------------------------------------------------- the voices -- */

  private showSound(): void { const b = this.hud?.querySelector('.tx-music'); if (b) b.textContent = soundIcon(this.audio); }

  /**
   * The recordings of the driver, of whoever is in the cab and of whoever is next: after the shift has
   * begun (which takes a tap), one by one and in the background. With the voices off, none at all.
   */
  private loadVoices(): void {
    if (this.rail || !this.active || this.audio.voices <= 0) return;
    const next = this.carrying ? null : this.nearestWaiting();
    this.bank.want(next ? ['driver', this.voices.rider, voiceOfBody(this.castOf(next).body)] : ['driver', this.voices.rider]);
  }
  /** The passenger the cab is on its way to (0: none). */
  private fetching = 0;

  /** Somebody begins to speak (voices.ts): their voice, their face, and the words on the screen. */
  private say(t: Take): void {
    const A = this.audio, loud = A.voices;
    A.talking(loud > 0);
    if (t.who === 'phone') { if (this.gpsVoice) this.reader.speak(t.text, null, loud); return; }
    this.heard = false;
    if (!t.id) { this.reader.speak(t.text, t.persona, loud); this.reactions.chat(t.who, t.seconds); }
    else {
      const clip = loud > 0 ? this.bank.clip(t.id) : null;
      // a louder feeling is said louder; and never twice at exactly the same pace
      if (clip) this.heard = A.speak(clip, (0.9 + t.intensity * 0.07) * (t.sound === 'gasp' || t.sound === 'sigh' ? LEVELS.breath : 1), t.who === 'driver' ? -0.16 : this.reactions.riding ? 0.16 : 0.3, 0.975 + (this.voices.spoken * 0.37 % 1) * 0.05);
      if (!this.heard && t.text) this.reactions.chat(t.who, t.seconds * 0.8);
      this.reactions.tell(t.who, t.emotion, 0.45 + t.intensity * 0.18, t.seconds + 0.5);
    }
    if (t.text && !t.card) this.caption.show(t.text, t.es, t.who, t.seconds * 2 + 3, t.who === 'driver' ? -1 : this.riderSide());
  }

  /** They have finished, or have been cut short (`fade` > 0). */
  private unsay(t: Take, fade: number): void {
    this.audio.talking(false);
    if (!t.id && fade > 0) this.reader.cancel();
    if (fade > 0) this.audio.hushVoice(fade);
    if (t.who === 'phone') return;
    this.heard = false;
    this.reactions.setTalking(t.who, 0);
    if (fade > 0) this.reactions.chat(t.who, -1);
    // (the words stay a moment longer than the voice, so that they can be read; not if they were cut)
    if (t.text && !t.card) this.caption.linger(fade > 0 ? 0.15 : 0.55);
  }

  /** On which side of the cab, as the screen sees it, is whoever has got out. */
  private riderSide(): number {
    const l = this.leavers[0];
    if (this.reactions.riding || !l) return 1;
    const c = this.deps.engine.camera, e = c.matrixWorld.elements;
    return (l.x - this.car.x) * e[0] + (l.z - this.car.z) * e[2] >= 0 ? 1 : -1;
  }

  /** Once a frame, card or no card. */
  private updateVoices(dt: number): void {
    this.voices.silent = this.audio.voices <= 0;
    this.voices.update(this.audio.clock());
    const t = this.voices.current;
    if (t && this.heard && t.who !== 'phone') this.reactions.setTalking(t.who, this.audio.mouth());
    const cap = this.caption, box = this.hudEls.txCombo;
    if (box && this.upright) { const over = cap.on && cap.over; if (over !== this.comboUnder) { this.comboUnder = over; box.style.visibility = over ? 'hidden' : ''; } }
    if (!cap.on) return;
    if (this.upright) { cap.combo = this.combo > 0 ? Math.max(50, box?.offsetHeight ?? 0) + 6 : 0; cap.ceiling = this.arrowTop(ARROW_LEAST); }
    const c = this.car, l = this.leavers[0], out = this.caption.who === 'rider' && !this.reactions.riding && !!l;
    if (out) this.caption.update(dt, this.deps.engine.camera, l.x, c.ground + 1.5, l.z, 0.5, this.notices.bottom, this.notices.left, this.notices.top);
    else this.caption.update(dt, this.deps.engine.camera, c.x, c.y + 0.9, c.z, 1.75, this.notices.bottom, this.notices.left, this.notices.top);
  }

  private upright = false; private comboUnder = false; private arrowSize = 1; private arrowWant = 1;
  /** How high over the cab the arrow floats at `k` of its size, and where its top is on the screen (px). */
  private arrowTop(k: number): number {
    const c = this.car, v = this.arrowAt.set(c.x + Math.sin(c.yaw) * 1.2, c.y + 1.85 + 2.15 * k, c.z + Math.cos(c.yaw) * 1.2).project(this.deps.engine.camera);
    return (0.5 - v.y * 0.5) * innerHeight;
  }
  private readonly arrowAt = new THREE.Vector3();
  /** Upright, the words are over the road: the arrow shrinks towards the roof to leave them room, or waits for them to end (the one in the corner goes on pointing). */
  private arrowRoom(dt: number): number {
    const low = this.upright && this.caption.on ? this.caption.bottom + 6 : 0;
    // (it grows back only with room to spare: the camera breathes, and it would come and go)
    const fits = (y: number): number => (this.arrowTop(1) > y ? 1 : this.arrowTop(ARROW_LEAST) > y ? ARROW_LEAST : 0);
    const want = this.arrowWant = low ? Math.max(fits(low + 26), Math.min(this.arrowWant, fits(low))) : 1;
    this.arrowSize += (want - this.arrowSize) * Math.min(1, dt * 12);
    return Math.abs(want - this.arrowSize) < 0.02 ? (this.arrowSize = want) : this.arrowSize;
  }

  private setText(id: string, v: string): boolean {
    if (this.hudCache.get(id) === v) return false;
    this.hudCache.set(id, v);
    const e = this.hudEls[id]; if (e) e.textContent = v;
    return true;
  }
  private setHtml(id: string, v: string): void {
    if (this.hudCache.get(id) === v) return;
    this.hudCache.set(id, v);
    const e = this.hudEls[id]; if (e) e.innerHTML = v;
  }

  private frameWp: { x: number; z: number } | null = null;

  private updateHud(dt: number): void {
    const h = this.hud; if (!h || !this.world) return;
    const E = this.hudEls;
    const sess = this.deps.session();
    const done = sess.connected ? this.teamDelivered : this.delivered;
    const dest = this.carrying && this.destKnown ? this.world.places[this.carrying.dest] : null;
    const wait = this.carrying ? null : this.nearestWaiting();
    const tgt = dest ?? wait;
    // top left: arrow (relative to the heading), what and where, the fare
    const wp = this.frameWp;
    if (tgt && wp) {
      const a = Gps.bearing(this.car, wp.x, wp.z);
      E.txArrow.style.transform = `rotate(${a.toFixed(3)}rad)`;
    }
    E.txArrow.classList.toggle('pick', !dest);
    const dm = tgt ? Math.round(Math.hypot(tgt.x - this.car.x, tgt.z - this.car.z) * 1.5) : 0;
    let name = false;
    if (dest) {
      this.setText('txDK', 'DESTINATION');
      name = this.setText('txDN', dest.emoji + ' ' + dest.name);
      this.setText('txFare', `FARE $${this.fareOf(this.carrying!)} · ${dm} m`);
    } else if (this.carrying) {
      this.setText('txDK', 'PASSENGER ABOARD');
      name = this.setText('txDN', 'Where to?');
      this.setText('txFare', '');
    } else {
      this.setText('txDK', 'NEXT FARE');
      name = this.setText('txDN', wait ? 'Pick up a passenger' : 'Looking for fares…');
      this.setText('txFare', wait ? `${dm} m · follow the arrow` : '');
    }
    if (name) this.fitHud();
    this.setText('txProg', this.liveG ? `🧍 ${done}  ✅ ${this.correct}/${this.asked}` : `🧍 ${done}/${this.settings.goal}  ✅ ${this.correct}/${this.asked}`);
    // top right: time, earnings (counting up), the GPS under them
    const live = !!(this.carrying && this.destKnown);
    const t = Math.max(0, this.fareTime);
    this.setText('txTimeV', live ? `${Math.floor(t / 60)}'${String(Math.floor(t % 60)).padStart(2, '0')}"${String(Math.floor((t % 1) * 100)).padStart(2, '0')}` : fmt(this.time));
    E.txTime.classList.toggle('hot', live && t <= 10);
    E.txTime.classList.toggle('idle', !live);
    if (this.shownMoney !== this.money) {
      const up = this.money > this.shownMoney;
      this.shownMoney += (this.money - this.shownMoney) * 0.12;
      if (Math.abs(this.money - this.shownMoney) < 0.6) this.shownMoney = this.money;
      if (up && !E.txEarn.classList.contains('pop')) { E.txEarn.classList.add('pop'); setTimeout(() => E.txEarn.classList.remove('pop'), 350); }
    }
    this.setText('txEarn', '$' + Math.round(this.shownMoney));
    // the shift clock (career): when it runs out, the shift is over
    if (this.shift) {
      const c = Math.max(0, this.clock);
      this.setText('txClock', `⏱ ${Math.floor(c / 60)}:${String(Math.floor(c % 60)).padStart(2, '0')}`);
      E.txClock.classList.toggle('hot', c <= 10);
    } else if (this.liveG && !this.shiftOver) {
      const c = Math.max(0, Math.ceil((this.liveEndAt - performance.now()) / 1000));
      this.setText('txClock', `⏱ ${Math.floor(c / 60)}:${String(c % 60).padStart(2, '0')}`);
      E.txClock.classList.toggle('hot', c <= 10);
    } else this.setText('txClock', '');
    this.updateGps(live);
    this.setText('txSpeed', String(Math.round(Math.abs(this.car.speed) * 5.4)));
    const combo = E.txCombo;
    const on = this.combo > 0;
    combo.style.opacity = on ? '1' : '0';
    if (on) this.setHtml('txCombo', `<div class="t big outline">${this.comboLabel}!</div><div class="c"><b class="big outline">${this.combo}</b> COMBO · TIP ×${(1 + Math.min(10, this.combo) * 0.1).toFixed(1)}</div>`);
    const bw = Math.round(this.car.boostFuel * 100) + '%';
    if (this.hudCache.get('boost') !== bw) { this.hudCache.set('boost', bw); E.txBoost.style.width = bw; }
    if (this.remotes.size || this.hudCache.get('txMates')) this.setHtml('txMates', [...this.remotes.values()].map((r) => `<span>🚕 ${esc(r.name)} · $${r.money}</span>`).join(''));
    // ECYR perf: the minimap at ~20 frames a second is as smooth to the eye and a third of the cost
    this.mapT += dt;
    if (this.mapT >= 0.05) { this.mapT = 0; this.drawMap(); }
  }

  private flashBonus(txt: string): void {
    const e = this.hudEls.txBonus; if (!e) return;
    e.textContent = txt; e.classList.remove('go'); void e.offsetWidth; e.classList.add('go');
  }

  private fareOf(p: Passenger): number {
    const d = this.world!.places[p.dest];
    return Math.round(8 + Math.hypot(d.x - p.x, d.z - p.z) / 5);
  }

  /** The big GPS phrase: only rewritten when the manoeuvre changes. */
  private updateGps(live: boolean): void {
    const E = this.hudEls, w = this.world!;
    if (!live || !this.carrying) {
      if (this.gpsLineId) { this.gpsLineId = ''; this.gps.reset(); E.txGps.classList.remove('on'); E.txGpsL.textContent = ''; E.txGpsS.textContent = ''; this.fitHud(); }
      return;
    }
    const d = w.places[this.carrying.dest];
    const { line, changed } = this.gps.update(w, this.car, d, this.time, this.carrying.id);
    if (!changed && this.gpsLineId === line.id) return;
    this.gpsLineId = line.id;
    E.txGpsL.textContent = line.text.toUpperCase();
    E.txGpsS.textContent = line.es ?? '';
    E.txGps.classList.remove('on'); void E.txGps.offsetWidth; E.txGps.classList.add('on');
    E.txGps.dataset.key = line.key;
    this.fitHud();
    // optional voice: it waits for its turn among the people's (or keeps quiet), never faster than every few seconds
    if (this.gpsVoice && this.audio.voices > 0 && this.time - this.lastSpeakAt > 3.5) { this.lastSpeakAt = this.time; this.voices.read(line.text, line.es ?? '', 'phone', 2, 1.8); }
  }

  /* ---- minimap ---- */
  /**
   * The static map — lawn, sea, districts, roads, highway, labels — is painted once (it is the same
   * city every shift) and reused; each frame only rotates it and draws the markers on top.
   */
  private drawMapBase(): HTMLCanvasElement {
    if (mapBaseCache) return mapBaseCache;
    const s = MAP_S, P = MAP_PAD;
    const W = MAP_MAX_X - MAP_MIN_X + P * 2, H = MAP_MAX_Z - MAP_MIN_Z + P * 2;
    const cv = document.createElement('canvas');
    cv.width = W * s; cv.height = H * s;
    const c = cv.getContext('2d')!;
    const X = (x: number) => (x - MAP_MIN_X + P) * s, Z = (z: number) => (z - MAP_MIN_Z + P) * s;
    c.fillStyle = '#26472e'; c.fillRect(0, 0, cv.width, cv.height);
    paintCoastMap(c, X, Z, s, false); // the sea, the beach and the boardwalk (world.ts)
    // districts: every block tinted by where it is
    const sums = new Map<string, { x: number; z: number; n: number }>();
    for (let k = K_MIN - 1; k <= K_MAX; k++) {
      for (let j = J_MIN - 1; j <= J_MAX; j++) {
        const x0 = Math.max(VX(k) + ROAD_W, MIN_X), x1 = Math.min(VX(k + 1), MAX_X);
        const z0 = Math.max(HZ(j) + ROAD_W, MIN_Z), z1 = j >= J_MAX ? HWY_Z0 : HZ(j + 1);
        const zone = zoneOfBlock(k, j);
        c.fillStyle = ZONE_TINT[zone]; c.fillRect(X(x0), Z(z0), (x1 - x0) * s, (z1 - z0) * s);
        const e = sums.get(zone) ?? { x: 0, z: 0, n: 0 };
        e.x += (x0 + x1) / 2; e.z += (z0 + z1) / 2; e.n++; sums.set(zone, e);
      }
    }
    c.fillStyle = '#3b4252';
    for (let k = K_MIN; k <= K_MAX; k++) c.fillRect(X(VX(k)), Z(MIN_Z), ROAD_W * s, (HWY_Z0 - MIN_Z) * s);
    for (let j = J_MIN; j <= J_MAX; j++) c.fillRect(X(MIN_X), Z(HZ(j)), (MAX_X - MIN_X) * s, ROAD_W * s);
    // the highway: six lanes, a yellow median
    c.fillStyle = '#5a6272'; c.fillRect(X(MIN_X), Z(HWY_Z0), (MAX_X - MIN_X) * s, HWY_W * s);
    c.fillStyle = '#f2c230'; c.fillRect(X(MIN_X), Z(HWY_MID) - 1, (MAX_X - MIN_X) * s, 2);
    paintCoastMap(c, X, Z, s, true); // Ocean Drive and the pier
    // the tram loop: a red line round its avenues and streets, with a dot at each stop's corner
    {
      const h = ROAD_W / 2, x0 = X(VX(TRAM_K[0]) + h), x1 = X(VX(TRAM_K[1]) + h), z0 = Z(HZ(TRAM_J[0]) + h), z1 = Z(HZ(TRAM_J[1]) + h);
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(11,14,20,.75)'; c.lineWidth = 7; c.strokeRect(x0, z0, x1 - x0, z1 - z0);
      c.strokeStyle = '#e8384f'; c.lineWidth = 3.5; c.strokeRect(x0, z0, x1 - x0, z1 - z0);
    }
    // tow trucks with a ramp: small orange bars, so the jumps can be found
    if (this.world) {
      c.fillStyle = '#ff9a1f'; c.strokeStyle = '#0b0e14'; c.lineWidth = 2;
      for (const t of this.world.tows.points()) { c.fillRect(X(t.x) - 7, Z(t.z) - 4, 14, 8); c.strokeRect(X(t.x) - 7, Z(t.z) - 4, 14, 8); }
    }
    c.strokeStyle = 'rgba(255,210,31,.55)'; c.lineWidth = 3; c.setLineDash([10, 8]);
    c.strokeRect(X(VX(-1) + ROAD_W), Z(HZ(-1) + ROAD_W), (VX(4) - VX(-1) - ROAD_W) * s, (HZ(5) - HZ(-1) - ROAD_W) * s);
    c.setLineDash([]);
    // labels
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.font = '800 22px "Trebuchet MS",Arial,sans-serif'; c.lineWidth = 5; c.strokeStyle = 'rgba(8,12,20,.85)'; c.fillStyle = '#fff';
    for (const [zone, e] of sums) { const t = DISTRICT_LABEL[zone as keyof typeof DISTRICT_LABEL].toUpperCase(); c.strokeText(t, X(e.x / e.n), Z(e.z / e.n)); c.fillText(t, X(e.x / e.n), Z(e.z / e.n)); }
    c.font = '800 20px Arial,sans-serif'; c.strokeText('HIGHWAY 1', X((MIN_X + MAX_X) / 2), Z(HWY_Z0 + HWY_W / 2)); c.fillText('HIGHWAY 1', X((MIN_X + MAX_X) / 2), Z(HWY_Z0 + HWY_W / 2));
    c.font = '800 20px Arial,sans-serif'; c.strokeText('SEA', X(MAX_X) + 60, Z((MIN_Z + MAX_Z) / 2)); c.fillText('SEA', X(MAX_X) + 60, Z((MIN_Z + MAX_Z) / 2));
    mapBaseCache = cv;
    return cv;
  }

  private drawMap(): void {
    const cv = this.mapCanvas, base = this.mapBase; if (!cv || !base || !this.world) return;
    const c = cv.getContext('2d')!, s = MAP_S, R = 75; // world units shown each side
    const k = cv.width / (R * 2 * s), ang = 0; // north up: labels stay upright, the cab's arrow turns
    c.save();
    c.fillStyle = '#2b4a6b'; c.fillRect(0, 0, cv.width, cv.height);
    c.translate(cv.width / 2, cv.height / 2);
    c.rotate(ang);
    c.scale(k, k);
    c.drawImage(base, -(this.car.x - MAP_MIN_X + MAP_PAD) * s, -(this.car.z - MAP_MIN_Z + MAP_PAD) * s);
    const dot = (x: number, z: number, col: string, r: number) => {
      c.fillStyle = col; c.strokeStyle = '#0b0e14'; c.lineWidth = 2.5;
      c.beginPath(); c.arc((x - this.car.x) * s, (z - this.car.z) * s, r, 0, 7); c.fill(); c.stroke();
    };
    for (const p of this.passengers) if (!p.taker) dot(p.x, p.z, this.fareColor(p), 9);
    for (const L of this.world.lights) if (L.red && !L.cleared) dot(L.x, L.z, '#ff4a3d', 5);
    for (const r of this.remotes.values()) dot(r.x, r.z, '#ff7af6', 7);
    const dest = this.carrying && this.destKnown ? this.world.places[this.carrying.dest] : null;
    if (dest && this.gps.route.length > 1) {
      // the route to the door, cyan
      c.strokeStyle = '#38d6ff'; c.lineWidth = 5; c.lineJoin = 'round'; c.beginPath();
      this.gps.route.forEach((q, i) => { const X = (q.x - this.car.x) * s, Z = (q.z - this.car.z) * s; if (i) c.lineTo(X, Z); else c.moveTo(X, Z); });
      c.stroke();
    }
    if (dest) {
      // the chequered pin
      const X = (dest.x - this.car.x) * s, Z = (dest.z - this.car.z) * s, q = 7;
      c.save(); c.translate(X, Z); c.rotate(-ang);
      for (let i = 0; i < 4; i++) { c.fillStyle = (i % 3 === 0) ? '#fff' : '#0b0b0c'; c.fillRect((i % 2 - 1) * q, (Math.floor(i / 2) - 1) * q, q, q); }
      c.strokeStyle = '#ffd21a'; c.lineWidth = 2.5; c.strokeRect(-q, -q, q * 2, q * 2);
      c.restore();
    }
    c.restore();
    // a destination off the map: an arrow on the rim, pointing at it
    if (dest) {
      const rx = (dest.x - this.car.x) * s * k, rz = (dest.z - this.car.z) * s * k;
      const sx = rx * Math.cos(ang) - rz * Math.sin(ang), sy = rx * Math.sin(ang) + rz * Math.cos(ang);
      const hw = cv.width / 2 - 18, hh = cv.height / 2 - 18;
      if (Math.abs(sx) > hw || Math.abs(sy) > hh) {
        const dist = Math.hypot(sx, sy), ux = sx / dist, uy = sy / dist, tk = Math.min(hw / Math.max(1e-6, Math.abs(ux)), hh / Math.max(1e-6, Math.abs(uy))), bx = cv.width / 2 + ux * tk, by = cv.height / 2 + uy * tk;
        c.fillStyle = '#7dff6a'; c.strokeStyle = '#0b0e14'; c.lineWidth = 3;
        c.beginPath(); c.moveTo(bx + ux * 11, by + uy * 11); c.lineTo(bx - ux * 7 - uy * 9, by - uy * 7 + ux * 9); c.lineTo(bx - ux * 7 + uy * 9, by - uy * 7 - ux * 9); c.closePath(); c.fill(); c.stroke();
      }
    }
    c.fillStyle = '#ffd21f'; c.strokeStyle = '#0b0e14'; c.lineWidth = 3;
    c.save(); c.translate(cv.width / 2, cv.height / 2); c.rotate(Math.PI - this.car.yaw);
    c.beginPath(); c.moveTo(0, -14); c.lineTo(10, 10); c.lineTo(-10, 10); c.closePath(); c.fill(); c.stroke(); c.restore();
  }

  /* ================================================================ *
   * Passengers                                                        *
   * ================================================================ */

  /** The host (or a solo player) owns the queue of passengers. */
  private isAuthority(): boolean {
    const s = this.deps.session();
    return !s.connected || s.myId === 'host';
  }

  private myId(): string {
    return this.deps.session().myId ?? 'me';
  }

  private fareColor(p: Passenger): string {
    if (!this.world) return '#fff';
    const d = this.world.places[p.dest];
    const dist = Math.hypot(d.x - p.x, d.z - p.z);
    if (cityLook.on) return dist > 150 ? '#3df0a0' : dist > 80 ? '#38d6ff' : '#ff6fb4'; // (amber belongs to the goal)
    return dist > 150 ? '#7dff6a' : dist > 80 ? '#ffd21f' : '#ff7a3d';
  }

  private topUpPassengers(): void {
    if (!this.world) return;
    const done = this.deps.session().connected ? this.teamDelivered : this.delivered;
    const left = this.settings.goal - done;
    const want = Math.min(left - this.passengers.filter((p) => p.taker).length, 6);
    let changed = false;
    const places = this.world.places;
    while (this.passengers.filter((p) => !p.taker).length < want) {
      const from = places[Math.floor(Math.random() * places.length)];
      if (Math.hypot(from.x - this.car.x, from.z - this.car.z) < 30) continue;
      let dest = 0, tries = 0;
      do { dest = Math.floor(Math.random() * places.length); tries++; } while (tries < 50 && (Math.hypot(places[dest].x - from.x, places[dest].z - from.z) < 50 || Math.hypot(places[dest].x - from.x, places[dest].z - from.z) > 230));
      const clues = cluesFor(places[dest].type, places[dest].name);
      this.passengers.push({ id: this.nextPid++, x: from.x + (Math.random() - 0.5) * 2, z: from.z, dest, clue: clues[Math.floor(Math.random() * clues.length)], taker: '', look: Math.floor(Math.random() * 1000) });
      changed = true;
    }
    if (changed) this.syncPassengers();
  }

  private syncPassengers(): void {
    this.refreshMarks();
    const s = this.deps.session();
    if (s.connected && this.isAuthority()) s.ext({ k: 'pool', list: this.passengers, done: this.teamDelivered, goal: this.settings.goal });
  }

  private refreshMarks(): void {
    const scene = this.deps.engine.scene;
    const live = new Set(this.passengers.filter((p) => !p.taker).map((p) => p.id));
    for (const [id, m] of this.passengerMarks) if (!live.has(id)) { this.dropMark(m); this.passengerMarks.delete(id); }
    for (const p of this.passengers) {
      if (p.taker || this.passengerMarks.has(p.id)) continue;
      const g = new THREE.Group();
      const person = new Character(this.castOf(p), 0.95, { stream: true, shadows: false });
      person.group.position.y = 0.16;
      g.add(person.group);
      g.position.set(p.x, this.world ? this.world.groundAt(p.x, p.z) : 0, p.z);
      scene.add(g);
      person.group.rotation.y = Math.atan2(this.car.x - p.x, this.car.z - p.z);
      this.passengerMarks.set(p.id, { g, person, hailT: 1 });
    }
    this.fareMarks.set(this.passengers.filter((p) => !p.taker).map((p) => ({ x: p.x, y: this.world ? this.world.groundAt(p.x, p.z) : 0, z: p.z, color: this.fareColor(p) })));
  }

  /** Who this passenger is: a job that fits the trip when there is one, and nobody's twin. */
  private castOf(p: Passenger): CharacterColors {
    let c = this.casting.get(p.id);
    if (!c) {
      for (const id of this.casting.keys()) if (this.casting.size > 24) this.casting.delete(id);
      const taken = new Set<string>();
      for (const q of this.passengers) { const o = this.casting.get(q.id)?.body; if (o) taken.add(o); }
      const place = this.world?.places[p.dest];
      c = {
        shirt: SHIRTS[p.look % SHIRTS.length], pants: '#2d3a5a', skin: SKINS[(p.look >> 3) % SKINS.length], hair: HAIRS[(p.look >> 5) % HAIRS.length],
        body: castPassenger(p.look, `${p.clue} ${place?.type ?? ''}`, taken),
      };
      this.casting.set(p.id, c);
    }
    return c;
  }

  /** The passengers get out on the side of the door they were going to, and walk to it. */
  private letOut(place: { x: number; z: number } | null, happy: boolean, fare = 0, tip = 0): void {
    const car = this.car, people = this.model?.takeRiders() ?? [];
    this.reactions.riding = false; this.reactions.outside = people[0] ?? null;
    this.audio.play('doorOpen'); window.setTimeout(() => { if (this.active) this.audio.play('doorShut'); }, 900);
    const lx = Math.cos(car.yaw), lz = -Math.sin(car.yaw); // the cab's left
    const to = place ?? { x: car.x + lx * 6, z: car.z + lz * 6 };
    const side = (to.x - car.x) * lx + (to.z - car.z) * lz >= 0 ? 1 : -1;
    people.forEach((person, i) => {
      const x = car.x + lx * side * 1.9 - Math.sin(car.yaw) * (0.5 + i * 0.9), z = car.z + lz * side * 1.9 - Math.cos(car.yaw) * (0.5 + i * 0.9);
      person.group.scale.setScalar(0.95);
      person.group.position.set(x, this.world?.groundAt(x, z) ?? 0, z);
      person.group.rotation.set(0, Math.atan2(car.x - x, car.z - z), 0);
      this.deps.engine.scene.add(person.group);
      if (happy) { person.setEmotion('happy', 1, 3); person.gesture(i ? 'cheer' : 'wave'); } else { person.setEmotion('angry', 1, 3); person.gesture('headShake'); }
      this.leavers.push({ person, x, z, tx: to.x + i * 0.8, tz: to.z, t: 0, happy, told: i ? 2 : 0, fare, tip });
    });
  }

  private updateLeavers(dt: number): void {
    for (let i = this.leavers.length - 1; i >= 0; i--) {
      const l = this.leavers[i];
      l.t += dt;
      const dx = l.tx - l.x, dz = l.tz - l.z, d = Math.hypot(dx, dz), walking = l.t > 1.7;
      // (one thing at a time: the thanks on arriving, then the tip, then goodbye)
      if (l.told < 1 && l.t > 1) { l.told = 1; if (l.happy && l.tip >= l.fare * 0.35) this.events.emit('tip', { tip: l.tip }); else if (l.happy && l.tip < l.fare * 0.15) this.events.emit('noTip', { tip: l.tip }); }
      if (l.told < 2 && walking) { l.told = 2; this.events.emit('goodbye', { happy: l.happy }); }
      if (l.t > 6.5 || (walking && d < 0.5)) { l.person.group.removeFromParent(); l.person.dispose(); this.leavers.splice(i, 1); if (!this.leavers.length) { this.reactions.outside = null; this.loadVoices(); } continue; }
      if (walking) {
        const v = Math.min(d, dt * 1.5);
        l.x += (dx / d) * v; l.z += (dz / d) * v;
        l.person.faceTowards(Math.atan2(dx, dz), dt);
        l.person.group.position.set(l.x, this.world?.groundAt(l.x, l.z) ?? 0, l.z);
      }
      // the last moments: gone through the door
      l.person.group.scale.setScalar(0.95 * Math.min(1, Math.max(0.01, (6.5 - l.t) * 4)));
      l.person.update(dt, walking ? 0.95 : 0);
    }
  }
  private clearLeavers(): void { for (const l of this.leavers) { l.person.group.removeFromParent(); l.person.dispose(); } this.leavers.length = 0; this.reactions.outside = null; }

  /** Take a waiting passenger out of the scene and free what they owned (their ring and beam: `fareMarks`). */
  private dropMark(m: { g: THREE.Group; person: Character }): void {
    m.g.parent?.remove(m.g);
    m.person.dispose();
  }

  private nearestWaiting(): Passenger | null {
    let best: Passenger | null = null, bd = Infinity;
    for (const p of this.passengers) if (!p.taker) { const d = Math.hypot(p.x - this.car.x, p.z - this.car.z); if (d < bd) { bd = d; best = p; } }
    return best;
  }

  private tryPickup(): void {
    if (this.carrying || !this.world) return;
    for (const p of this.passengers) {
      if (p.taker) continue;
      if (Math.hypot(p.x - this.car.x, p.z - this.car.z) < FARE.pickRadius && Math.abs(this.car.speed) < FARE.pickSpeed && !this.car.airborne) {
        if (this.isAuthority()) { p.taker = this.myId(); this.syncPassengers(); this.board(p); }
        else if (this.time - this.lastPick > 1) { this.lastPick = this.time; this.deps.session().ext({ k: 'pick', id: p.id }); } // once a second, not every frame
        return;
      }
    }
  }

  /** A passenger gets in: they say what they need, you say which place it is. */
  private board(p: Passenger): void {
    if (!this.world || !this.active || this.shiftOver) return;
    this.carrying = p;
    this.destKnown = false;
    this.audio.play('pickup'); this.audio.play('doorOpen'); window.setTimeout(() => { if (this.active) this.audio.play('doorShut'); }, 620);
    this.callout('HEY, TAXI!');
    this.car.vx *= 0.3; this.car.vz *= 0.3;
    // ECYR: the fare climbs onto the back bench (a friend comes along now and then)
    const me = this.castOf(p);
    const friend = p.look % 3 === 0 ? { ...me, body: castPassenger(p.look * 7 + 3, '', new Set([me.body ?? ''])) } : null;
    this.model?.boardPassengers(friend ? [me, friend] : [me]);
    this.reactions.riding = true; this.reactions.outside = null;
    this.voices.rider = voiceOfBody(me.body);
    this.loadVoices();
    this.events.emit('pickup', { count: friend ? 2 : 1 });
    const places = this.world.places;
    const right = places[p.dest];
    const others = shuffle(places.filter((q) => q.type !== right.type && !(/theatre/.test(q.type) && /theatre/.test(right.type)))).slice(0, 2);
    const opts = shuffle([right, ...others]);
    const dist = Math.hypot(right.x - p.x, right.z - p.z);
    this.fareTime = Math.max(16, Math.min(110, dist / 9 * PACE[this.settings.pace] + 8));
    this.fareGiven = this.fareTime;
    if (this.shift) { this.clock += 6; this.flashBonus('+6s'); }
    // the clue, read aloud once they have said hello (the card has it written)
    if (this.audio.voices > 0) this.voices.after(p.clue, 6);
    this.ask({
      title: '🧳 WHERE TO?',
      say: `“${esc(p.clue)}”`,
      q: 'Where does the passenger want to go?',
      options: opts.map((o) => `${o.emoji} ${esc(o.name)} <small style="opacity:.7">(${esc(o.type)})</small>`),
      correct: opts.indexOf(right),
      explain: `${right.emoji} <b>${esc(right.name)}</b> is ${esc(right.type)}.`,
      topic: 'places in the city',
      onDone: (ok) => {
        this.destKnown = true;
        this.events.emit('answer', { ok, what: 'place' });
        if (ok) { this.money += 5; this.callout('+$5 GOOD ENGLISH!', '#7dff6a', RANK.money); }
        const say = pick(PICKUP_LINES, p.id * 17 + this.delivered), line = say.text.replace('{place}', right.name);
        this.voices.read(line, (say.es ?? '').replace('{place}', right.name), 'rider', 3, 1.5);
        this.events.emit('destination', { place: right.name, seconds: line.length / 14 });
        this.lastSpeakAt = this.time;
        this.gps.reset(); this.gpsLineId = '';
      },
    });
  }

  private deliver(): void {
    if (!this.carrying || !this.world) return;
    const p = this.carrying, dest = this.world.places[p.dest];
    const dist = Math.hypot(dest.x - p.x, dest.z - p.z);
    const fare = Math.round(8 + dist / 5);
    // the tip: time to spare and style (drifts, a combo going), scaled by how fast it was
    const rating = rateDelivery(this.fareTime, this.fareGiven);
    const style = 1 + Math.min(10, this.combo) * 0.1;
    const tip = Math.round((Math.max(0, this.fareTime) * 0.8 + Math.min(12, this.driftTime) * 1.5) * TIP_MULT[rating] * style);
    this.money += fare + tip;
    this.delivered++;
    this.audio.play('cash');
    this.callout(rating === 'SPEEDY' ? `SPEEDY! +$${fare + tip}` : rating === 'GOOD' ? `GOOD! +$${fare + tip}` : `+$${fare + tip}`, rating === 'SLOW' ? '#ffd21f' : '#7dff6a', RANK.money);
    if (this.shift) { const b = CLOCK_BONUS[rating]; this.clock += b; this.flashBonus(`+${b}s`); }
    this.smoke.sparks(this.car.x, this.car.z, 22, this.car.ground);
    this.events.emit(rating === 'SPEEDY' ? 'arriveFast' : rating === 'GOOD' ? 'arriveOk' : 'arriveLate', { fare, tip, left: this.fareTime });
    this.car.vx *= 0.5; this.car.vz *= 0.5; // (they get out: the cab eases off by itself)
    this.letOut(dest, true, fare, tip);
    this.carrying = null;
    this.driftTime = 0;
    const s = this.deps.session();
    if (s.connected && !this.isAuthority()) s.ext({ k: 'drop', id: p.id, money: this.money, delivered: this.delivered });
    else { this.teamDelivered++; this.passengers = this.passengers.filter((q) => q.id !== p.id); this.topUpPassengers(); this.syncPassengers(); }
    this.sendCar(true);
    this.checkGoal();
  }

  private failFare(): void {
    if (!this.carrying) return;
    const p = this.carrying;
    this.carrying = null;
    this.events.emit('tooLate', {});
    this.letOut(null, false);
    this.missed++;
    this.audio.play('wrong');
    this.callout('TOO LATE!', '#ff4a3d', RANK.alert);
    const s = this.deps.session();
    if (s.connected && !this.isAuthority()) s.ext({ k: 'lost', id: p.id });
    else { this.passengers = this.passengers.filter((q) => q.id !== p.id); this.topUpPassengers(); this.syncPassengers(); }
  }

  private goalTimer = 0;
  private checkGoal(): void {
    const done = this.deps.session().connected ? this.teamDelivered : this.delivered;
    if (done < this.settings.goal || this.shiftOver || this.goalTimer) return;
    this.goalTimer = window.setTimeout(() => { this.goalTimer = 0; this.results(true); }, 1200);
  }

  /* ================================================================ *
   * Quiz traffic lights                                               *
   * ================================================================ */

  private checkLights(): void {
    if (!this.world) return;
    const sp = Math.hypot(this.car.vx, this.car.vz);
    // ECYR: a question then a good long run of green lights, so the ride keeps flowing
    const resting = this.time - this.lastAnyQuiz < QUIZ_GAP;
    for (const L of this.world.lights) {
      if (!L.red || L.cleared) continue;
      const dx = L.x - this.car.x, dz = L.z - this.car.z, d = Math.hypot(dx, dz);
      if (resting) {
        if (d < 45) { L.red = false; L.cleared = true; L.timer = 7; L.hold = 0; }
        continue;
      }
      // Reaching a red ❓ light: the cab stops dead and the question comes up.
      const towards = (dx * this.car.vx + dz * this.car.vz) / (d * Math.max(sp, 1e-3));
      const last = this.lastQuiz.get(L.id) ?? -99;
      if (d < 34 && d > 9 && towards > 0.9 && sp > 5 && this.lightTold !== L.id && this.time - last > 2 && this.events.emit('lightNear', { metres: d })) this.lightTold = L.id;
      if (d < 9 && (towards > 0.2 || sp < 1) && this.time - last > 2) {
        this.lastQuiz.set(L.id, this.time);
        this.lastAnyQuiz = this.time;
        this.redSpeed = sp;
        this.car.vx = 0; this.car.vz = 0;
        this.audio.play('red');
        this.lightTold = -1;
        this.events.emit('redStop', {});
        this.smoke.puff(this.car.x, this.car.z, this.car.yaw, 1, this.car.ground);
        this.smoke.puff(this.car.x, this.car.z, this.car.yaw, 1, this.car.ground);
        this.lightQuestion(L);
        return;
      }
    }
  }

  private lightQuestion(L: QuizLight): void {
    // A shuffled deck: no question comes back until every one has been asked.
    if (!this.qDeck.length) this.qDeck = shuffle(LIGHT_QUESTIONS);
    const q: LightQuestion = this.qDeck.pop()!;
    const order = shuffle(q.o.map((_, i) => i));
    this.ask({
      title: q.kind === 'fix' ? '🚦 RED LIGHT · FIX THE SENTENCE' : '🚦 RED LIGHT · QUICK QUESTION',
      q: esc(q.q),
      options: order.map((i) => esc(q.o[i])),
      correct: order.indexOf(q.c),
      explain: esc(q.e),
      topic: q.topic,
      onDone: (ok) => {
        this.events.emit('answer', { ok, what: 'light' });
        if (ok) {
          L.red = false; L.cleared = true; L.timer = 8; L.hold = 0;
          this.money += 10;
          if (this.carrying) { this.fareTime += 4; this.flashBonus('+4s'); }
          this.callout(this.carrying ? 'GREEN! +$10 +4s' : 'GREEN! +$10', '#7dff6a', RANK.money);
        } else {
          // a wrong answer costs money, and the light still lets the cab through
          L.red = false; L.cleared = true; L.timer = 8; L.hold = 0;
          this.money = Math.max(0, this.money - 5);
          this.callout('−$5 · GO!', '#ff4a3d', RANK.money);
          this.events.emit('redLight', { speed: this.redSpeed });
        }
      },
    });
  }

  /** One question card, used by the passengers and the lights. The game pauses under it. */
  private ask(o: { title: string; say?: string; q: string; options: string[]; correct: number; explain: string; topic: string; onDone(ok: boolean): void }): void {
    this.hold();
    const opened = performance.now();
    const m = el('div', 'tx-modal');
    m.innerHTML = `<div class="tx-q"><div class="k${o.title.startsWith('🧳') ? ' go' : ''}">${o.title}</div>${o.say ? `<div class="say">${o.say}</div>` : ''}<div class="qq">${o.q}</div>
      <div class="tx-opts">${o.options.map((t, i) => `<button class="tx-opt" data-i="${i}"><b>${'ABCD'[i]}</b><span>${t}</span></button>`).join('')}</div><div class="ex" style="display:none"></div></div>`;
    this.root.appendChild(m);
    let answered = false;
    const pick = (i: number) => {
      // the shift can end while the card is open (results() clears the screen): a closed card takes no answer
      if (answered || !m.isConnected) return;
      answered = true;
      const ok = i === o.correct;
      this.asked++;
      if (ok) this.correct++;
      bridge()?.answer(ok, { topic: o.topic, kind: 'taxi' });
      this.audio.play(ok ? 'right' : 'wrong');
      m.querySelectorAll('.tx-opt').forEach((b, k) => { if (k === o.correct) b.classList.add('ok'); else if (k === i) b.classList.add('bad'); });
      const ex = m.querySelector('.ex') as HTMLElement;
      ex.style.display = '';
      ex.innerHTML = (ok ? '✅ ' : '❌ ') + o.explain;
      removeEventListener('keydown', onKey);
      setTimeout(() => { m.remove(); this.release(); if (this.active && !this.shiftOver) o.onDone(ok); }, ok ? 1100 : 2300);
    };
    // a steering key held when the card opened ('a', 'd'...) repeats: never take that as an answer
    const onKey = (e: KeyboardEvent) => {
      if (!m.isConnected) { removeEventListener('keydown', onKey); return; }
      if (e.repeat || performance.now() - opened < 350) return;
      const i = 'abcd1234'.indexOf(e.key.toLowerCase());
      if (i >= 0 && i % 4 < o.options.length) pick(i % 4);
    };
    addEventListener('keydown', onKey);
    m.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest('.tx-opt') as HTMLElement | null; if (b) pick(Number(b.dataset.i)); });
  }

  /* ================================================================ *
   * Results                                                           *
   * ================================================================ */

  private results(won: boolean, why = ''): void {
    if (!this.active || this.shiftOver) return;
    this.shiftOver = true;
    this.paused = true;
    if (this.goalTimer) { clearTimeout(this.goalTimer); this.goalTimer = 0; }
    this.hands.release(); this.notices.clear();
    this.audio.idle();
    this.deps.engine.post.setSpeedBlur(0);
    this.root.querySelectorAll('.tx-modal').forEach((m) => m.remove());
    if (this.carrying) { this.model?.alight(false); this.carrying = null; }
    this.finishReport(won);
    const acc = this.asked ? this.correct / this.asked : 0;
    const pct = Math.round(acc * 100);
    const S = this.shift;
    const stars = S ? starsFor(S, won, this.money, acc) : 0;
    const record = S ? saveShift(S.id, stars, this.money) : false;
    const next = S && won ? SHIFTS.find((x) => x.id === S.id + 1) : undefined;
    const rank = S
      ? (stars === 3 ? 'CRAZY!' : stars === 2 ? 'AWESOME' : stars === 1 ? 'GOOD' : 'TRY AGAIN')
      : (this.money >= this.settings.goal * 60 && acc >= 0.8 ? 'CRAZY!' : this.money >= this.settings.goal * 40 ? 'AWESOME' : this.money >= this.settings.goal * 20 ? 'GOOD' : 'ROOKIE');
    this.audio.over(stars > 0 || (!S && won));
    if (stars > 0 || (!S && won)) this.audio.play('star'); else this.audio.play('wrong');
    const title = why || (won ? (S ? `SHIFT ${S.id} COMPLETE` : 'SHIFT COMPLETE') : 'SHIFT OVER');
    const starRow = S ? `<div class="stars" aria-label="${stars} of 3 stars">${[0, 1, 2].map((i) => `<span${i < stars ? '' : ' class="off"'}>★</span>`).join('')}</div>` : '';
    const goalLine = S && won && stars < 3 ? `<div class="sub" style="font-size:12px;margin-top:4px">${stars < 2 ? `★★ at $${S.stars[0]}` : `★★★ at $${S.stars[1]} and 70% right`}</div>` : '';
    const r = el('div', 'tx-res');
    r.innerHTML = `<div class="box"><div class="sub">${esc(title)}</div><div class="rank">${rank}</div>${starRow}${record ? '<div class="rec">NEW BEST!</div>' : ''}${goalLine}
      <div class="stats"><div><b>$${this.money}</b>earned</div><div><b>${this.delivered}</b>passengers</div><div><b>${pct}%</b>English right</div><div><b>${fmt(this.time)}</b>time</div><div><b>${this.correct}/${this.asked}</b>answers</div><div><b>${this.missed}</b>missed fares</div></div>
      <div class="row">${next ? `<button class="tx-go" style="width:auto;padding:14px 22px;font-size:20px" data-a="next">▶ SHIFT ${next.id}</button>` : ''}<button class="${next ? 'tx-back' : 'tx-go'}" ${next ? '' : 'style="width:auto;padding:14px 22px;font-size:20px" '}data-a="again">↻ AGAIN</button><button class="tx-back" data-a="setup">🎨 Garage</button>${this.deps.standalone ? '<button class="tx-back" data-a="menu">☰ Menu</button>' : '<button class="tx-back" data-a="exit">← Da World</button>'}</div></div>`;
    this.root.appendChild(r);
    let gone = false;
    r.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
      if (!b || gone) return;
      gone = true;
      this.audio.unlock();
      const a = b.dataset.a;
      const sess = this.deps.session();
      if (a === 'next' && next) { r.remove(); this.settings.shift = next.id; this.begin(); }
      else if (a === 'again') {
        r.remove();
        if (sess.connected && sess.myId === 'host') sess.ext({ k: 'start', goal: this.settings.goal, pace: this.settings.pace });
        this.begin();
      } else if (a === 'setup') { this.leaveShift(); this.openSetup(); }
      else if (a === 'menu') { this.leaveShift(); this.openTitle(); }
      else this.exit();
    });
  }

  private reported = false;
  /** Tell the platform how the shift went: once per shift (begin() clears the flag). */
  private finishReport(won: boolean): void {
    if (this.reported) return;
    this.reported = true;
    const acc = this.asked ? this.correct / this.asked : 0;
    bridge()?.end({ won, asked: this.asked, correct: this.correct, mode: this.deps.session().connected || this.liveG ? 'class' : 'solo', stars: won ? (acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : 1) : undefined,
      meta: { gameMode: 'taxi', money: this.money, delivered: this.delivered, goal: this.settings.goal, shift: this.shift?.id ?? 0, durationSec: Math.round(this.time), abandoned: !won && this.asked === 0 ? true : undefined } });
  }

  /* ================================================================ *
   * Taxi Rush LIVE: a student's cab in the teacher's class round      *
   * (the platform page does the networking; see taxi/live.ts)          *
   * ================================================================ */

  /** The round being driven (null in solo and in the old QR room). */
  private liveG: LiveGo | null = null;
  private liveEndAt = 0;
  private liveSentAt = 0;

  /** Boot of a live student: wait in the garage for the teacher with the cab colour picked on the join page. */
  openLive(): void {
    onPage({ init: (i) => this.liveInit(i), go: (g) => this.liveStart(g), end: (r) => this.liveStop(r) });
    this.renderLiveWait();
    postToPage('ready');
  }

  private liveInit(i: LiveInit): void {
    this.look = { ...this.look, color: i.color };
    if (!this.active) this.renderLiveWait();
  }

  private renderLiveWait(): void {
    this.previewDrive = false;
    if (this.deps.standalone) this.deps.engine.stop();
    if (this.look.body === 'sport') void loadSportCar();
    void loadCarPack();
    if (isTouchDevice()) document.documentElement.classList.add('tx-touchmode');
    this.root.style.display = '';
    this.root.innerHTML = '';
    const s = el('div', 'tx-setup tx-livewait');
    s.innerHTML = `<div class="tx-wrap">
      <div class="tx-head" style="padding-top:max(62px,calc(env(safe-area-inset-top) + 56px))"><div class="tx-logo">${LOGO_HTML}</div></div>
      <div class="tx-view"><div class="tx-card"><div class="tx-preview" id="txPreview"></div></div></div>
      <div class="tx-bottom" style="padding-bottom:150px"></div>
    </div>`;
    s.addEventListener('pointerdown', () => this.audio.unlock());
    this.root.appendChild(s);
    this.mountPreview(null);
    // build the city while waiting, so the round starts at once when the teacher presses start
    setTimeout(() => {
      if (this.world || this.active) return;
      this.ensureWorld();
      (this.world as TaxiWorld | null)?.setVisible(false); (this.walkers as Pedestrians | null)?.setVisible(false); (this.tram as Tram | null)?.setVisible(false);
    }, 700);
  }

  private liveStart(g: LiveGo): void {
    // the same round handed over again (a reload, a second `go`): keep driving
    if (this.active && !this.shiftOver && this.liveG?.r === g.r) return;
    this.liveG = g;
    this.settings = { goal: 999, pace: g.pace, shift: 0 };
    this.closePreview();
    if (this.active) this.leaveShift();
    this.root.querySelectorAll('.tx-res, .tx-livewait').forEach((r) => r.remove());
    this.start();
  }

  /** Called by begin(): the round clock starts with the 3-2-1-GO. */
  private liveBegin(g: LiveGo): void {
    this.liveEndAt = performance.now() + 3200 + g.left * 1000;
    this.liveSentAt = performance.now() + 2000;
    if (g.base) { this.money = g.base.m; this.delivered = g.base.d; this.correct = g.base.c; this.asked = g.base.a; this.shownMoney = this.money; }
  }

  private liveReport(type: 'st' | 'fin'): void {
    if (!this.liveG) return;
    postToPage(type, { r: this.liveG.r, m: this.money, d: this.delivered, c: this.correct, a: this.asked });
  }

  private liveTick(): void {
    if (this.shiftOver) return;
    const now = performance.now();
    if (now >= this.liveEndAt) { this.liveFinish(); return; }
    if (now - this.liveSentAt >= 1000) { this.liveSentAt = now; this.liveReport('st'); }
  }

  /** The teacher stopped the round. */
  private liveStop(r: number): void {
    if (this.liveG && this.liveG.r === r && this.active && !this.shiftOver) this.liveFinish();
  }

  private liveFinish(): void {
    const g = this.liveG;
    if (!g || !this.active || this.shiftOver) return;
    this.shiftOver = true;
    this.paused = true;
    if (this.goalTimer) { clearTimeout(this.goalTimer); this.goalTimer = 0; }
    this.hands.release(); this.notices.clear();
    this.audio.idle();
    this.deps.engine.post.setSpeedBlur(0);
    this.root.querySelectorAll('.tx-modal').forEach((m) => m.remove());
    if (this.carrying) { this.model?.alight(false); this.carrying = null; }
    this.callout("TIME'S UP!", '#ff5a3d', RANK.alert);
    this.audio.over(true); this.audio.play('star');
    this.finishReport(false);
    this.liveReport('fin');
    // the page shows the class results over this; here the cab goes back to the waiting room
    setTimeout(() => {
      if (this.liveG !== g || !this.shiftOver) return;
      this.leaveShift();
      this.liveG = null;
      this.renderLiveWait();
    }, 900);
  }

  private confirmLeave(): void {
    if (this.shiftOver || this.root.querySelector('.tx-modal.exit')) return;
    this.hold();
    const m = el('div', 'tx-modal exit');
    m.innerHTML = `<div class="tx-q"><div class="k">LEAVE THE CLASS?</div><div class="qq">You have $${this.money} and ${this.delivered} passenger${this.delivered === 1 ? '' : 's'} delivered. Your teacher keeps your points.</div><div class="tx-opts"><button class="tx-opt" data-a="leave"><b>🏠</b>Leave</button><button class="tx-opt" data-a="keep"><b>↩</b>Keep driving</button></div></div>`;
    this.root.appendChild(m);
    m.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
      if (!b) return;
      m.remove();
      this.release();
      if (b.dataset.a === 'leave') this.deps.onHome?.();
    });
  }

  /* ================================================================ *
   * Network (Da World's own QR class room)                            *
   * ================================================================ */

  private sendCar(force = false): void {
    const s = this.deps.session();
    if (!s.connected) return;
    const now = performance.now();
    if (!force && now - this.lastSend < 110) return;
    this.lastSend = now;
    s.ext({ k: 'car', n: this.deps.myName(), x: +this.car.x.toFixed(2), z: +this.car.z.toFixed(2), y: +this.car.yaw.toFixed(3), c: this.look.color, m: this.money, d: this.delivered });
  }

  private onNet(from: string, d: Record<string, unknown>): void {
    if (!d || typeof d !== 'object') return;
    switch (d.k) {
      case 'start': {
        // only the teacher's device starts a class shift
        if (from !== 'host' || this.isAuthority()) return;
        const goal = Math.round(Number(d.goal));
        const pace = d.pace === 'relaxed' || d.pace === 'crazy' ? d.pace : 'normal';
        this.settings = { goal: goal >= 1 && goal <= 30 ? goal : 5, pace, shift: 0 };
        if (this.active) this.leaveShift();
        this.root.querySelectorAll('.tx-res').forEach((r) => r.remove());
        this.closePreview();
        this.start();
        break;
      }
      case 'car': {
        if (!this.active) return;
        // a garbled message must not put a cab at NaN (it would vanish and break the push)
        if (![d.x, d.z, d.y].every((v) => Number.isFinite(Number(v)))) return;
        let r = this.remotes.get(from);
        if (!r) {
          const body = new THREE.Group();
          r = { name: String(d.n || 'Driver'), body, model: null, look: '', x: Number(d.x), z: Number(d.z), yaw: Number(d.y), tx: 0, tz: 0, tyaw: 0, money: 0, delivered: 0, seen: 0 };
          this.deps.engine.scene.add(body);
          this.remotes.set(from, r);
        }
        if (r.look !== d.c) {
          if (r.model) { r.body.remove(r.model.group); r.model.dispose(); }
          r.model = new TaxiModel({ ...loadLook(), color: String(d.c), driver: { shirt: '#e8637c', pants: '#2d3a5a', skin: '#e0ac85', hair: '#2b1a10', outfit: 'cap' } }, 'lite');
          r.body.add(r.model.group);
          r.look = String(d.c);
        }
        r.tx = Number(d.x); r.tz = Number(d.z); r.tyaw = Number(d.y); r.money = Number(d.m) || 0; r.delivered = Number(d.d) || 0; r.seen = performance.now();
        r.name = String(d.n || r.name);
        break;
      }
      case 'pool':
        if (this.isAuthority()) return;
        this.passengers = Array.isArray(d.list) ? (d.list as Passenger[]).filter((q) => q && Number.isFinite(q.x) && Number.isFinite(q.z) && Number.isInteger(q.dest) && q.dest >= 0) : [];
        this.teamDelivered = Number(d.done) || 0;
        if (Number(d.goal) >= 1) this.settings.goal = Math.round(Number(d.goal));
        if (this.active) this.refreshMarks();
        if (this.active) this.checkGoal();
        break;
      case 'grant': {
        if (!this.active || this.shiftOver || d.to !== this.myId() || this.carrying) return;
        const p = this.passengers.find((q) => q.id === d.id) || (d.p as Passenger);
        if (p && !this.carrying) this.board(p);
        break;
      }
      case 'pick': {
        if (!this.isAuthority()) return;
        const p = this.passengers.find((q) => q.id === d.id);
        if (!p || p.taker) return;
        p.taker = from;
        this.deps.session().ext({ k: 'grant', id: p.id, to: from, p });
        this.syncPassengers();
        break;
      }
      case 'drop':
        if (!this.isAuthority()) return;
        // idempotent: a repeated message cannot count a passenger twice
        if (!this.passengers.some((q) => q.id === d.id)) return;
        this.passengers = this.passengers.filter((q) => q.id !== d.id);
        this.teamDelivered++;
        this.topUpPassengers();
        this.syncPassengers();
        this.checkGoal();
        break;
      case 'lost':
        if (!this.isAuthority()) return;
        this.passengers = this.passengers.filter((q) => q.id !== d.id);
        this.topUpPassengers();
        this.syncPassengers();
        break;
    }
  }

  /* ================================================================ *
   * Ambient traffic in the new districts                              *
   * ================================================================ */

  private updateAmbient(dt: number): void {
    this.street?.update(dt, this.car);
    this.walkers?.update(dt, this.car, this.time);
    const tram = this.tram;
    if (tram) {
      tram.update(dt, this.car, this.street?.cars ?? []);
      if (tram.bell && Math.hypot(tram.bell.x - this.car.x, tram.bell.z - this.car.z) < 55) this.audio.play('bell');
    }
  }

  /**
   * The cab against the tram: pushed out of it and bounced off its motion. A real hit
   * throws sparks and shakes the camera; a hard one rocks the tram on its springs and
   * stops it, ends the combo and makes the passenger yell.
   */
  private tramCrash(): void {
    const tram = this.tram, car = this.car, h = this.tramHit;
    if (!tram || !tram.collide(car, h)) return;
    const cs = car.shove(h.nx, h.nz, h.depth, h.vx, h.vz);
    if (cs < 5) return;
    this.audio.play('crash', cs / 14);
    this.smoke.sparks(h.x, h.z, Math.min(40, 10 + Math.round(cs * 1.6)), h.y + 0.8);
    this.landShake = Math.max(this.landShake, Math.min(0.75, 0.2 + cs * 0.025));
    if (cs < 10) { this.events.emit('crash', { what: 'tram', speed: cs }); return; }
    tram.knock(h.tram, cs, h.lat);
    if (this.time - this.lastTramCrash > 2.5) { this.callout('TRAM CRASH!', '#ff8a3d'); this.flash(); }
    this.lastTramCrash = this.time;
    this.model?.land(Math.min(1.5, cs / 14));
    this.dropCombo('crash');
    this.events.emit('crashHard', { what: 'tram', speed: cs });
  }

  /**
   * The chaos (Crazy-style): hit a car at speed and it goes flying while the cab
   * ploughs on; slip past one at speed without touching it and that is a near
   * miss, CRAZY THROUGH, worth a tip that grows with every one in a row.
   * Drifting with a fare aboard counts too. A crash ends the combo.
   */
  private trafficChaos(dt: number, gas: boolean): void {
    this.chaosSp = Math.hypot(this.car.vx, this.car.vz);
    const street = this.street;
    if (street) for (const c of street.cars) this.chaosHit(c, 0, dt, gas);
    const tr = this.deps.traffic;
    if (tr?.cars && tr.knock) for (const c of tr.cars()) this.chaosHit(c, 1, dt, gas);
    // drifting with a passenger: a tip for every second of it
    if (this.car.drifting && this.carrying && this.chaosSp > 9) {
      this.driftTick += dt;
      if (this.driftTick > 1.5) { this.driftTick = 0; this.bumpCombo('CRAZY DRIFT'); }
    } else this.driftTick = 0;
    if (this.comboTime > 0) { this.comboTime -= dt; if (this.comboTime <= 0) this.dropCombo('time'); }
  }

  /** One car against the cab (contact.ts). kind 0 = the taxi game's own street traffic, 1 = the walking city's (no per-frame closures). */
  private chaosHit(c: StreetCar & Partial<TrafficCar>, kind: 0 | 1, dt: number, gas: boolean): void {
    const sp = this.chaosSp, what = contact(this.car, c, this.time, dt, gas);
    if (what === CRASH) {
      if (kind === 0) this.street!.knock(c as TrafficCar, knock.x, knock.z);
      else this.deps.traffic!.knock!(c, knock.x, knock.z);
      this.audio.play('crash', sp / 24);
      this.smoke.sparks((this.car.x + c.x) / 2, (this.car.z + c.z) / 2, 18, this.car.ground);
      if (this.combo > 1) this.callout('CRASH! COMBO LOST', '#ff8a3d');
      this.dropCombo('crash');
      this.events.emit(sp > HARD_CAR ? 'crashHard' : 'crash', { what: 'car', speed: sp });
    } else if (what === TOUCH) { if (sp > 4) this.audio.play('bump'); }
    else if (what === NEAR) {
      this.bumpCombo('CRAZY THROUGH');
      this.events.emit('nearMiss', { side: this.sideOf(c.x, c.z), speed: sp, combo: this.combo });
    }
  }

  /** The combo is over: somebody was hit, or nothing has happened for three seconds. */
  private dropCombo(why: 'crash' | 'time'): void {
    if (this.combo > 1) this.events.emit('comboLost', { count: this.combo, why });
    this.combo = 0; this.comboTime = 0;
  }

  /** Which side of the cab something is on: +1 left, -1 right. */
  private sideOf(x: number, z: number): 1 | -1 {
    return (x - this.car.x) * Math.cos(this.car.yaw) - (z - this.car.z) * Math.sin(this.car.yaw) >= 0 ? 1 : -1;
  }

  private bumpCombo(label: string): void {
    this.combo++;
    this.comboTime = 3;
    this.comboLabel = label;
    this.money += comboPay(this.combo);
    this.audio.play('combo', Math.min(8, this.combo));
    if (this.combo > 1) this.events.emit('comboUp', { label, count: this.combo });
    const box = this.hudEls.txCombo ?? (this.root?.querySelector('#txCombo') as HTMLElement | null);
    if (box) { box.classList.remove('pop'); void box.offsetWidth; box.classList.add('pop'); }
  }

  /** The big 3-2-1-GO in the middle of the screen. */
  private showCount(text: string): void {
    if (!this.root) return;
    this.root.querySelectorAll('.tx-count').forEach((e) => e.remove());
    const c = el('div', 'tx-count', esc(text));
    this.root.appendChild(c);
    setTimeout(() => c.remove(), 950);
  }

  private flash(): void {
    if (!this.root) return;
    const f = el('div', 'tx-flash');
    this.root.appendChild(f);
    setTimeout(() => f.remove(), 400);
  }

  /* ================================================================ *
   * The frame                                                         *
   * ================================================================ */

  update(dt: number, elapsed: number): void {
    if (!this.active || !this.world || !this.model) return;
    if (this.liveG) this.liveTick();
    if (!this.active || !this.model) return;
    this.governor.tick(this.paused);
    const { engine, environment, dayNight } = this.deps;
    const lk = this.taxiLook, sky = lk ? lk.sky(dayNight.current()) : this.world.tintSky(dayNight.current(), engine.quality.name);
    if (lk) lk.light(environment, sky); else environment.apply(sky);
    engine.post.setMood(sky.night);
    setNightGlow(sky.night);
    this.world.setNight(sky.night);
    this.signHalo.setNight(this.look.roof === 'none' ? 0 : lk ? sky.night * 0.38 : sky.night);
    // the grade: an arcade's clean blues and saturated paint under a warm sun, with the shadows
    // open enough to see into (Dec 2026: it used to turn every sunlit wall and street to sand)
    const u = engine.post.grade.uniforms;
    // (by night it cools and calms down, so the neon reads instead of a tea-coloured haze)
    const nt = Math.max(0, Math.min(1, sky.night));
    u.uSaturation.value = 1.2 - 0.08 * nt; u.uContrast.value = 1.11 + 0.07 * nt; u.uWarmth.value = 0.012 - 0.06 * nt;
    u.uVignette.value = 0.2 + 0.12 * nt;
    u.uGain.value.lerp(DAY_GAIN, 1 - nt);
    lk?.grade(u);

    // 3-2-1-GO: the city runs, the cab waits
    if (!this.paused && this.countdown > 0) {
      this.countdown = Math.max(0, this.countdown - dt);
      const n = this.countdown > 0.2 ? Math.ceil(this.countdown - 0.2) : 0;
      if (n !== this.lastCount) {
        this.lastCount = n;
        this.showCount(n > 0 ? String(n) : 'GO!'); // (its sound: audio.clocks)
      }
    }
    const counting = this.countdown > 0.2;
    this.audio.setReading(this.paused && !this.shiftOver);
    if (!this.shiftOver) this.audio.clocks(counting ? (this.paused ? -1 : this.countdown - 0.2) : 0,
      this.paused ? 0 : this.liveG ? (this.liveEndAt - performance.now()) / 1000 : this.shift && !this.goalTimer ? this.clock : 0,
      !this.paused && this.carrying ? this.fareTime : 0);
    const live = !this.paused && !counting;
    const inp = counting ? this.idleInput : this.input();
    const car = this.car;
    if (live) {
      this.time += dt;
      // the shift clock
      if (this.shift && !this.shiftOver) {
        this.clock -= dt; // (the last ten seconds tick: audio.clocks)
        if (this.clock <= 0) { this.clock = 0; if (!this.goalTimer) { this.callout('TIME UP!', '#ff5a3d', RANK.alert); this.results(false, 'TIME UP'); } }
      }
      this.events.time = this.time;
      if (this.street) car.assist.cars = this.street.cars;
      const { hit } = car.update(dt, inp, this.world);
      if (this.rail) this.rail(dt, car);
      const ev = car.events, lit = inp.boost && car.boostFuel > 0.02;
      this.chaosSp = Math.hypot(car.vx, car.vz);
      if (!this.rail) this.lookAround(dt, lit, inp.brake > 0);
      const knocked = hit && !(ev.graze && ev.impact < 7);
      if (knocked) this.audio.play(ev.impact > 5 ? 'crash' : 'bump', ev.impact / 20);
      if (ev.dash) {
        this.audio.play('dash'); if (!this.carrying) this.callout('CRAZY DASH!'); this.flash();
        this.fx.shock(car.x - Math.sin(car.yaw) * 1.6, car.z - Math.cos(car.yaw) * 1.6, 0.6, car.ground);
        if (this.carrying && this.time - this.lastDashCombo > 2) { this.lastDashCombo = this.time; this.bumpCombo('CRAZY DASH'); }
      }
      if (ev.slingshot > 3) { this.audio.play('dash'); this.fx.shock(car.x - Math.sin(car.yaw) * 1.6, car.z - Math.cos(car.yaw) * 1.6, 0.3 + ev.slingshot * 0.05, car.ground); }
      if (ev.kick) { this.audio.play('kick'); this.smoke.puff(car.x, car.z, car.yaw, 1, car.ground); }
      if (ev.launch) { this.audio.play('launch'); this.callout('AIR!', '#7de0ff'); }
      if (ev.land) {
        this.model.land(ev.land);
        this.audio.play('land', ev.land);
        this.landShake = Math.min(0.55, 0.15 + ev.land * 0.25);
        if (ev.land > 0.5) this.fx.shock(car.x, car.z, ev.land, car.ground);
        for (let i = 0; i < 3; i++) this.smoke.puff(car.x, car.z, car.yaw, 1, car.ground);
        if (ev.air > 0.5) { this.bumpCombo('CRAZY AIR'); this.flashBonus(`AIR ${ev.air.toFixed(1)}s`); }
      }
      if (this.deps.traffic && !this.deps.traffic.cars) for (const p of this.deps.traffic.carPositions()) if (car.push(p.x, p.z, 1.9) && Math.hypot(car.vx, car.vz) > 6) this.audio.play('bump');
      this.updateAmbient(dt);
      if (!this.rail) { this.trafficChaos(dt, inp.throttle > 0); this.tramCrash(); }
      this.reactions.update(dt);
      if (car.drifting) this.driftTime += dt;
      // tyre smoke when drifting, spinning away from a stop or braking hard; sparks on a hit; marks on the road
      {
        const spd = Math.hypot(car.vx, car.vz);
        const onGround = !car.airborne;
        const amt = !onGround ? 0 : car.drifting ? 0.9 : inp.throttle > 0 && spd < 5 ? 0.3 : inp.brake > 0 && car.speed > 9 ? 0.45 : car.scrubbing && spd > 14 ? 0.3 : 0;
        if (!this.smoke.points.parent) { engine.scene.add(this.smoke.points); this.smoke.setViewportHeight(window.innerHeight); }
        if (amt > 0) this.smoke.puff(car.x, car.z, car.yaw, amt, car.y);
        if (knocked) this.smoke.sparks(car.x + Math.sin(car.yaw) * 1.5, car.z + Math.cos(car.yaw) * 1.5, 14, car.y);
        this.skids.track(car.x, car.z, car.ground, car.yaw, onGround && (car.drifting || car.kickT > 0 || (inp.brake > 0 && car.speed > 12) || (car.scrubbing && spd > 13)));
        const boosting = lit;
        engine.post.setSpeedBlur(boosting || car.dashT > 0 ? 0.9 : Math.max(0, (spd - 20) / 45));
      }
      if (this.carrying && !this.shiftOver) {
        this.fareTime -= dt;
        const dest = this.world.places[this.carrying.dest];
        if (Math.hypot(dest.x - car.x, dest.z - car.z) < FARE.dropRadius && Math.abs(car.speed) < FARE.dropSpeed && !car.airborne) this.deliver();
        else if (this.fareTime <= 0) this.failFare();
      } else if (!this.carrying && !this.shiftOver && !this.rail) this.tryPickup();
      if (!this.rail) this.checkLights();
      this.sendCar();
    } else {
      this.updateAmbient(0);
    }
    this.skids.update(live ? dt : 0);
    this.world.update(this.paused ? 0 : dt, elapsed);
    this.world.focus(car.x, car.z);
    {
      const D = this.rolling;
      if (live) {
        D.speed = car.speed; D.throttle = inp.throttle; D.brake = inp.brake > 0 && car.speed > 4; D.air = car.airborne;
        D.slide = car.vx * Math.cos(car.yaw) - car.vz * Math.sin(car.yaw); D.scrape = car.events.graze; D.turbo = inp.boost && car.boostFuel > 0.02;
      } else { D.speed = 0; D.throttle = 0; D.brake = false; D.air = false; D.slide = 0; D.scrape = false; D.turbo = false; }
      this.audio.drive(D, dt);
    }

    // the cab: rides the ramps, noses up off the lip and down into the landing
    const g = this.model.group;
    if (g.rotation.order !== 'YXZ') g.rotation.order = 'YXZ';
    g.position.set(car.x, car.y, car.z);
    g.rotation.y = car.yaw;
    let pitchT = 0;
    if (car.airborne) pitchT = Math.max(-0.28, Math.min(0.28, -car.vy * 0.035));
    else {
      const fx0 = Math.sin(car.yaw), fz0 = Math.cos(car.yaw);
      const hf = this.world.groundAt(car.x + fx0 * 1.6, car.z + fz0 * 1.6), hb = this.world.groundAt(car.x - fx0 * 1.6, car.z - fz0 * 1.6);
      pitchT = -Math.atan2(hf - hb, 3.2);
    }
    g.rotation.x += (pitchT - g.rotation.x) * Math.min(1, dt * 10);
    // roll, pitch, springs and steering are the model's own (smoothed, still when parked)
    this.model.animate(car.speed, car.steer, dt, (inp.brake > 0 && car.speed > 0.5) || car.scrubbing, sky.night, car.drifting);

    // the arrow (and the waypoint the HUD arrow reads: worked out once a frame)
    const target = this.carrying ? (this.destKnown ? this.world.places[this.carrying.dest] : null) : this.nearestWaiting();
    if (target) {
      const wp = this.world.waypoint(car.x, car.z, car.yaw, target.x, target.z);
      this.frameWp = wp;
      const ang = Math.atan2(wp.x - car.x, wp.z - car.z);
      const room = this.arrowRoom(dt);
      this.arrow.visible = room > 0.05; this.arrow.scale.setScalar(Math.max(0.05, room));
      this.arrow.position.set(car.x + Math.sin(car.yaw) * 1.2, car.y + 1.75 + 1.15 * room + Math.sin(elapsed * 4) * 0.12, car.z + Math.cos(car.yaw) * 1.2);
      let diff = ang - this.arrow.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.arrow.rotation.y += diff * Math.min(1, dt * 8);
      lk?.tilt(this.arrow, engine.camera);
      const am = (this.arrow.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
      am.color.set(lk ? AMBER : this.carrying ? '#7dff6a' : '#ffd21f');
      am.emissive.set(lk ? '#ff9d00' : this.carrying ? '#2bd62b' : '#d6a400');
    } else { this.arrow.visible = false; this.frameWp = null; }
    if (this.carrying && this.destKnown) {
      const d = this.world.places[this.carrying.dest];
      this.destMarker.visible = true;
      this.destMarker.position.set(d.x, this.world.groundAt(d.x, d.z), d.z);
      this.destMarker.rotation.y += dt;
    } else this.destMarker.visible = false;
    // waiting passengers watch the cab come and hail it; only the ones near enough to see have a body
    for (const m of this.passengerMarks.values()) {
      const dx = car.x - m.g.position.x, dz = car.z - m.g.position.z, d = Math.hypot(dx, dz);
      m.person.stream(d, 62, 78);
      if (d > 78) continue;
      m.person.faceTowards(Math.atan2(dx, dz), dt * 0.6);
      m.hailT -= dt;
      if (m.hailT <= 0) { m.hailT = d < 40 ? 3.6 + Math.random() * 1.5 : 1; if (d < 40 && !this.carrying) { m.person.gesture('wave'); m.person.setEmotion('happy', 0.9, 2.5); } }
      m.person.update(dt, 0);
    }
    this.updateLeavers(this.paused ? 0 : dt);

    // other drivers glide to where they said they were
    const now = performance.now();
    for (const [id, r] of this.remotes) {
      if (now - r.seen > 8000) { engine.scene.remove(r.body); r.model?.dispose(); this.remotes.delete(id); continue; }
      const k = Math.min(1, dt * 8);
      r.x += (r.tx - r.x) * k; r.z += (r.tz - r.z) * k;
      let dy = r.tyaw - r.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
      r.yaw += dy * k;
      r.body.position.set(r.x, this.world.groundAt(r.x, r.z), r.z);
      r.body.rotation.y = r.yaw;
      r.model?.animate(0, 0, dt, false, 0);
      car.push(r.x, r.z, 2);
    }

    // chase camera (no allocations: three reused vectors)
    const cam = engine.camera;
    const sp = Math.abs(car.speed);
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    // ECYR hills: the camera rides the street (smoothed, so a crest doesn't jolt it) and never
    // dips under the hill behind the cab
    this.camGround += (car.ground - this.camGround) * ease(6, dt);
    if (Math.abs(car.ground - this.camGround) > 12) this.camGround = car.ground;
    const air = Math.max(0, car.air), calm = this.calm.matches;
    // it looks into the bend as the cab turns, and a touch towards the arrow's corner before it
    {
      let turned = car.yaw - this.camYaw; if (turned > Math.PI) turned -= Math.PI * 2; else if (turned < -Math.PI) turned += Math.PI * 2;
      this.camYaw = car.yaw;
      const near = car.assist.turnIn, corner = sp > 4 && near < CAMERA.cornerFrom ? -this.watch.route.side * CAMERA.corner * (1 - near / CAMERA.cornerFrom) : 0;
      const bend = dt > 0 ? Math.max(-CAMERA.leadMax, Math.min(CAMERA.leadMax, (turned / dt) * CAMERA.lead)) : 0;
      this.camLead += ((sp > 1 ? bend + corner : 0) - this.camLead) * ease(5, dt);
    }
    const back = 7.4 + sp * 0.11, up = this.camGround + 3.3 + sp * 0.03 + air * 0.6;
    const want = this.tmpA.set(car.x - fx * back, up, car.z - fz * back);
    this.camPos.lerp(want, ease(CAMERA.follow, dt));
    const camFloor = this.world.groundAt(this.camPos.x, this.camPos.z) + 1.6;
    if (this.camPos.y < camFloor) this.camPos.y = camFloor;
    const lx = Math.sin(car.yaw + this.camLead), lz = Math.cos(car.yaw + this.camLead), far = 4 + sp * 0.06;
    const look = this.tmpB.set(car.x + lx * far, this.camGround + 1.1 + air * 0.8, car.z + lz * far);
    this.camLook.lerp(look, ease(CAMERA.look, dt));
    if (this.landShake > 0) this.landShake = Math.max(0, this.landShake - dt * 1.6);
    const shake = calm ? 0 : ((car.bump < 0.25 ? (0.25 - car.bump) * 0.9 : 0) + this.landShake) * CAMERA.shake;
    // a house or a tree between the camera and the cab: it comes in, and up, until the cab is in sight
    let cx = this.camPos.x, cy = this.camPos.y, cz = this.camPos.z;
    {
      const ax = car.x, ay = car.y + 1.3, az = car.z;
      // standing or barely moving, it steps aside from whatever thin thing is in the way (at speed they fly by)
      {
        const slow = Math.max(0, Math.min(1, (CAMERA.stepBelow - sp) / 4)), goal = slow > 0 ? Math.max(-CAMERA.stepMax, Math.min(CAMERA.stepMax, this.world.sight.step(ax, az, cx, cz, this.camSide))) * slow : 0;
        const w = CAMERA.stepRate, n = Math.max(1, Math.ceil(dt * 90)), h = dt / n;
        for (let i = 0; i < n; i++) { this.camSideV += (w * w * (goal - this.camSide) - 2 * w * this.camSideV) * h; this.camSide += this.camSideV * h; }
        const sx = cx - ax, sz = cz - az, l = Math.sqrt(sx * sx + sz * sz);
        if (l > 0.5) { cx += (sz / l) * this.camSide; cz -= (sx / l) * this.camSide; }
      }
      const dx = cx - ax, dz = cz - az, L = Math.sqrt(dx * dx + dz * dz);
      const free = L > 0.5 ? this.world.sight.free(ax, ay, az, cx, cy, cz, this.world) : 1, goal = free < 1 ? Math.max(0.04, free - CAMERA.clear / L) : 1;
      // (a spring without bounce, in small steps: it starts and stops softly, so it never jumps)
      const w = goal < this.camBoom ? CAMERA.comeIn : CAMERA.goOut, n = Math.max(1, Math.ceil(dt * 90)), h = dt / n;
      for (let i = 0; i < n; i++) { this.camBoomV += (w * w * (goal - this.camBoom) - 2 * w * this.camBoomV) * h; this.camBoom += this.camBoomV * h; }
      if (this.camBoom > 1 || (goal === 1 && this.camBoom > 0.998)) { this.camBoom = 1; this.camBoomV = 0; } else if (this.camBoom < 0.02) { this.camBoom = 0.02; this.camBoomV = 0; }
      if (this.camBoom < 1) {
        const low = cy - ay, up = low + Math.max(0, CAMERA.nearest * (cam.aspect < 1 ? CAMERA.upright : 1) - low) * (1 - this.camBoom * this.camBoom);
        cx = ax + dx * this.camBoom; cz = az + dz * this.camBoom; cy = ay + up;
      }
    }
    cam.position.set(cx + Math.sin(elapsed * 61) * 0.5 * shake, cy + Math.sin(elapsed * 83 + 1) * 0.5 * shake, cz);
    if (this.camBoom < 1) { const k = (1 - this.camBoom) * CAMERA.tilt, l = this.camLook; cam.lookAt(l.x + (car.x - l.x) * k, l.y, l.z + (car.z - l.z) * k); }
    else cam.lookAt(this.camLook);
    // lean into a slide, the way arcade racers sell a drift (a few degrees, smoothed)
    {
      const vl = car.vx * fz - car.vz * fx;
      const want = car.airborne || calm ? 0 : Math.max(-1, Math.min(1, vl / 14)) * (car.drifting ? CAMERA.rollDrift : CAMERA.roll);
      this.camRoll += (want - this.camRoll) * ease(4, dt);
      if (Math.abs(this.camRoll) > 1e-4) cam.rotateZ(this.camRoll);
    }
    const fov = cabFov(sp, (inp.boost && car.boostFuel > 0.02) || car.dashT > 0) + (car.dashT > 0 ? 4 : 0);
    if (Math.abs(cam.fov - fov) > 0.05) { cam.fov += (fov - cam.fov) * ease(4, dt); cam.updateProjectionMatrix(); }
    environment.follow(elapsed, this.tmpC.set(car.x, car.ground, car.z));
    cam.updateMatrixWorld();
    if (lk) { this.cab.x = car.x; this.cab.y = car.y; this.cab.z = car.z; this.cab.yaw = car.yaw; this.cab.speed = car.speed; this.cab.vx = car.vx; this.cab.vz = car.vz; this.cab.ground = car.ground; this.cab.braking = inp.brake > 0; lk.frame(dt, elapsed, this.cab, this.street ? this.street.cars : null, this.world.lights, this.destMarker.visible ? this.destMarker.position : null, cam.position, this.walkers ? this.walkers.people : null); }
    this.fx.update(dt, {
      x: car.x, y: car.y, z: car.z, yaw: car.yaw, speed: car.speed,
      ground: car.ground, groundAhead: this.world.groundAt(car.x + fx * 10.5, car.z + fz * 10.5),
      thrust: live ? (car.dashT > 0 ? 1 : inp.boost && car.boostFuel > 0.02 ? 0.8 : 0) : 0,
      night: sky.night, tier: engine.quality.name,
    }, cam);

    this.updateVoices(dt);
    this.smoke.update(dt);
    this.updateHud(dt);
  }

  private taxiLook: StreetLook | null = null;
  private readonly cab: Cab = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, vx: 0, vz: 0, ground: 0, braking: false };

  /** The roof sign's own glow by night (it used to be the bloom's). */
  private readonly signHalo = new Halos([0, 0, 0, 3.2], '#ffc83a', 0.85);
  private readonly idleInput: DriveInput = { throttle: 0, brake: 0, steer: 0, handbrake: false, boost: false };
  private lastCount = -1;

  /** What watch.ts needs to know of the ride this frame. */
  private lookAround(dt: number, turbo: boolean, brake: boolean): void {
    const r = this.ride, p = this.carrying, w = this.world!, wait = p ? null : this.nearestWaiting(), dest = p && this.destKnown ? w.places[p.dest] : null;
    r.target = dest ?? wait;
    r.fare = dest ? p!.id : 0; r.place = dest ? dest.name : ''; r.fareLeft = this.fareTime; r.fetching = wait ? wait.id : 0;
    if (r.fetching !== this.fetching) { this.fetching = r.fetching; if (wait) this.loadVoices(); }
    r.turbo = turbo; r.brake = brake; r.traffic = this.street ? this.street.cars : null;
    r.personAhead = this.walkers ? this.walkers.nearAhead : 99; r.personSide = this.walkers ? this.walkers.nearSide : 1;
    this.watch.update(dt, this.car, r, w);
  }

  private readonly railInput: DriveInput = { throttle: 1, brake: 0, steer: 0, handbrake: false, boost: false };
  private input(): DriveInput {
    if (this.paused) { this.hands.menus(this.root, performance.now()); return this.idleInput; }
    return this.rail ? this.railInput : this.hands.read();
  }
}

function isTouchDevice(): boolean {
  return matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

/** How much of the way there after `dt` seconds, at `rate` per second: the same at any frame rate. */
function ease(rate: number, dt: number): number { return 1 - Math.exp(-rate * dt); }

function fmt(t: number): string {
  const m = Math.floor(t / 60), s = Math.floor(t % 60);
  return m + ':' + (s < 10 ? '0' : '') + s;
}
