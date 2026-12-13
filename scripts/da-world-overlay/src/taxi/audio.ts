/**
 * Taxi Rush — sound. An original French-electro soundtrack played live
 * (music.ts), an engine that follows the speed, and the effects. The music
 * steps back under every effect.
 */
import { Soundtrack, STEP } from './music';

export type Sfx = 'pickup' | 'cash' | 'crash' | 'right' | 'wrong' | 'horn' | 'red' | 'tick' | 'go' | 'drift' | 'dash' | 'kick' | 'launch' | 'land' | 'combo' | 'star' | 'count' | 'bell';

export class TaxiAudio {
  private ac: AudioContext | null = null;
  private out!: GainNode;
  private music!: GainNode;
  private duckG!: GainNode;
  private sfx!: GainNode;
  private engineOsc: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain!: GainNode;
  private engineFilter!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private timer = 0;
  private step = 0;
  private next = 0;
  private track: Soundtrack | null = null;
  musicOn = (() => { try { return localStorage.getItem('taxi.music') !== '0'; } catch { return true; } })();
  private lastCrash = -9;
  private paused = false;

  /** Call from a tap or a key press: phones (iOS above all) only start sound inside a user gesture. */
  unlock(): void {
    const ac = this.ctx();
    if (ac && ac.state === 'suspended') void ac.resume();
  }

  /** The tab went to the background: silence everything (and let the phone sleep the audio). */
  pause(): void {
    this.paused = true;
    if (this.ac && this.ac.state === 'running') void this.ac.suspend();
  }

  resume(): void {
    this.paused = false;
    if (this.ac && this.ac.state === 'suspended') void this.ac.resume().then(() => { if (this.ac) this.next = this.ac.currentTime + 0.08; });
  }

  private ctx(): AudioContext | null {
    if (this.ac) { if (this.ac.state === 'suspended' && !this.paused) void this.ac.resume(); return this.ac; }
    const C = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!C) return null;
    const ac = (this.ac = new C());
    this.out = ac.createGain(); this.out.gain.value = 0.8; this.out.connect(ac.destination);
    this.music = ac.createGain(); this.music.gain.value = this.musicOn ? 0.6 : 0;
    this.duckG = ac.createGain(); this.music.connect(this.duckG); this.duckG.connect(this.out);
    this.track = new Soundtrack(ac, this.music);
    this.sfx = ac.createGain(); this.sfx.gain.value = 0.9; this.sfx.connect(this.out);
    const len = ac.sampleRate;
    this.noise = ac.createBuffer(1, len, ac.sampleRate);
    const d = this.noise.getChannelData(0);
    let v = 0;
    for (let i = 0; i < len; i++) { if (i % 3 === 0) v = Math.random() * 2 - 1; d[i] = v; }
    return ac;
  }

  start(): void {
    const ac = this.ctx(); if (!ac) return;
    if (!this.engineOsc) {
      this.engineGain = ac.createGain(); this.engineGain.gain.value = 0;
      this.engineFilter = ac.createBiquadFilter(); this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 600;
      this.engineOsc = ac.createOscillator(); this.engineOsc.type = 'sawtooth'; this.engineOsc.frequency.value = 40;
      this.engineOsc2 = ac.createOscillator(); this.engineOsc2.type = 'square'; this.engineOsc2.frequency.value = 20;
      this.engineOsc.connect(this.engineFilter); this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.sfx);
      this.engineOsc.start(); this.engineOsc2.start();
    }
    if (!this.timer) { this.step = 0; this.next = ac.currentTime + 0.1; this.timer = window.setInterval(() => this.pump(), 25); }
  }

  stop(): void {
    window.clearInterval(this.timer); this.timer = 0;
    if (this.engineGain && this.ac) this.engineGain.gain.setTargetAtTime(0, this.ac.currentTime, 0.05);
  }

  close(): void {
    this.stop();
    try { this.engineOsc?.stop(); this.engineOsc2?.stop(); } catch { /* ignore */ }
    this.engineOsc = this.engineOsc2 = null;
    this.track?.dispose();
    this.track = null;
    void this.ac?.close();
    this.ac = null;
  }

  setMusic(on: boolean): void {
    this.musicOn = on;
    try { localStorage.setItem('taxi.music', on ? '1' : '0'); } catch { /* ignore */ }
    if (this.ac) this.music.gain.setTargetAtTime(on ? 0.6 : 0, this.ac.currentTime, 0.1);
  }

  engine(speed: number, throttle: number): void {
    if (!this.ac || !this.engineOsc || !this.engineOsc2) return;
    const t = this.ac.currentTime, s = Math.min(1, Math.abs(speed) / 30);
    const gear = (s * 4) % 1;
    const f = 34 + s * 60 + gear * 30;
    this.engineOsc.frequency.setTargetAtTime(f, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(f / 2, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(350 + s * 900 + throttle * 400, t, 0.08);
    this.engineGain.gain.setTargetAtTime(0.05 + throttle * 0.05 + s * 0.04, t, 0.1);
  }

  private duck(secs: number): void {
    if (!this.ac) return;
    const g = this.duckG.gain, t = this.ac.currentTime;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.25, t + 0.04);
    g.setValueAtTime(0.25, t + secs); g.linearRampToValueAtTime(1, t + secs + 0.5);
  }

  private tone(f: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
    const ac = this.ac; if (!ac) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }

  /** A pitch slide: whooshes, turbo kicks, ramps. */
  private sweep(f0: number, f1: number, dur: number, type: OscillatorType, vol: number): void {
    const ac = this.ac; if (!ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }

  private hit(t: number, vol: number, dur: number, type: BiquadFilterType, freq: number, dest: AudioNode): void {
    const ac = this.ac!; const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = this.noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest); src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }

  play(kind: Sfx, level = 0): void {
    if (this.paused || !this.ctx()) return;
    const t = this.ac!.currentTime;
    // one crash sound per knock, not one per frame of scraping
    if (kind === 'crash') { if (t - this.lastCrash < 0.22) return; this.lastCrash = t; }
    switch (kind) {
      case 'pickup': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.12, 'square', 0.12, i * 0.07)); this.duck(0.5); break;
      case 'cash': this.tone(1568, 0.08, 'square', 0.12); this.tone(2093, 0.3, 'square', 0.12, 0.08); this.hit(t, 0.2, 0.15, 'highpass', 5000, this.sfx); this.duck(0.5); break;
      case 'crash': this.hit(t, 0.6, 0.35, 'lowpass', 900, this.sfx); this.tone(70, 0.25, 'sawtooth', 0.25); break;
      case 'right': [660, 880, 1320].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.16, i * 0.08)); this.duck(0.6); break;
      case 'wrong': this.tone(220, 0.2, 'sawtooth', 0.14); this.tone(165, 0.35, 'sawtooth', 0.14, 0.16); this.duck(0.6); break;
      case 'horn': this.tone(392, 0.35, 'square', 0.1); this.tone(494, 0.35, 'square', 0.08); break;
      case 'red': this.tone(880, 0.1, 'square', 0.1); this.tone(880, 0.1, 'square', 0.1, 0.18); break;
      case 'tick': this.tone(1200, 0.04, 'square', 0.06); break;
      case 'go': [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.18, 'square', 0.12, i * 0.12)); this.duck(0.8); break;
      case 'drift': this.hit(t, 0.08, 0.25, 'bandpass', 2500, this.sfx); break;
      case 'dash': this.sweep(180, 900, 0.32, 'sawtooth', 0.12); this.hit(t, 0.25, 0.3, 'bandpass', 1800, this.sfx); break;
      case 'kick': this.sweep(300, 1200, 0.18, 'square', 0.07); break;
      case 'launch': this.sweep(220, 660, 0.45, 'triangle', 0.14); this.hit(t, 0.3, 0.4, 'highpass', 2500, this.sfx); break;
      case 'land': this.hit(t, 0.35 + level * 0.25, 0.3, 'lowpass', 500, this.sfx); this.tone(55, 0.2, 'sine', 0.3); break;
      case 'combo': { const f = 660 * Math.pow(2, Math.min(12, level) / 12); this.tone(f, 0.08, 'square', 0.08); this.tone(f * 1.5, 0.12, 'square', 0.06, 0.06); break; }
      case 'star': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.14, i * 0.1)); this.duck(1); break;
      // the tram's bell: two bright strikes with a long, ringing tail
      case 'bell': [0, 0.22].forEach((d) => { this.tone(1318, 0.9, 'sine', 0.1, d); this.tone(2637, 0.5, 'sine', 0.04, d); this.tone(3520, 0.25, 'triangle', 0.02, d); }); break;
      case 'count': this.tone(level ? 1046 : 523, level ? 0.4 : 0.14, 'square', 0.12); break;
    }
  }

  private pump(): void {
    const ac = this.ac; if (!ac || this.paused) return;
    // back from a hidden tab or a stall: skip the missed beats instead of playing them all at once
    if (this.next < ac.currentTime - 0.05) this.next = ac.currentTime + 0.05;
    while (this.next < ac.currentTime + 0.14) { this.beat(this.step, this.next); this.next += STEP; this.step++; }
  }

  private beat(n: number, t: number): void {
    if (!this.musicOn) return;
    this.track?.step(n, t);
  }
}
