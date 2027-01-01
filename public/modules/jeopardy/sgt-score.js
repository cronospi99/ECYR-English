/* Star Galactic Trivia - plays the recorded soundtrack of the show (./audio, composed by scripts/galactic-soundtrack).
   Everything runs at 120 BPM, so one second of the clock is two beats and every moment of the show lands on one:
     SGTAudio.sfx(name, arg)      a stinger (stops the music and plays its own ending) or a small effect on top
     SGTAudio.scene(name, opts)   music under a moment: cover, board, think {total}, after, trap, party, none; opts.delay in seconds
     SGTAudio.isOn() | SGTAudio.log | SGTAudio.state()
   If the files cannot be loaded, the live synthesizer of ./sgt-audio.js (the first soundtrack) takes over. */
(function () {
  'use strict';
  var KEY = 'sgt:music', DIR = './audio/', VERSION = '1';
  var AC = window.AudioContext || window.webkitAudioContext, classic = window.SGTClassic || null;
  var on = (function () { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } })();
  var ctx = null, master = null, musicBus = null, fxBus = null, T = null, buf = {}, wait = {}, failed = false, unlocked = false, log = [];
  var db = function (d) { return Math.pow(10, d / 20); };

  // level of the two tracks of the theme (groove, tune) in each moment
  var MIX = { cover: [-2, -2], board: [-6, -8], after: [-12, -90], party: [-1, -1] };
  var SHOT = { start: 'opening', qopen: 'qopen', drumroll: 'suspense', burst: 'reveal', correct: 'correct', wrong: 'wrong', timeup: 'timeup', trapHit: 'traphit', wheel: 'wheel', wagerWin: 'wagerwin', wagerLose: 'wagerlose', double: 'x2', steal: 'steal', victory: 'finale' };
  var FX = { select: 'select', close: 'close', turn: 'turn1', pick: 'pick', question: 'card', wagerUp: 'bet', wagerTick: 'chip', wagerConfirm: 'spinstart', spinTick: 'peg', tick: 'tick1', swap: 'swap', reset: 'reset', applause: 'applause' };
  var PENTA = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24], PEG = [0, 3, 7, 10];
  // what the first soundtrack plays for the names it does not have
  var OLD = { qopen: ['pick', 'fly'], burst: ['answer', 'burst'], tick: ['tick', 'heart'], wheel: ['wagerConfirm'] };

  function init() {
    if (ctx || !AC) return ctx;
    try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (err) { return null; } }
    master = ctx.createGain(); master.gain.value = on ? 1 : 0;
    var lim = ctx.createDynamicsCompressor(); lim.threshold.value = -4; lim.knee.value = 3; lim.ratio.value = 16; lim.attack.value = 0.002; lim.release.value = 0.12;
    master.connect(lim); lim.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.connect(master); fxBus = ctx.createGain(); fxBus.connect(master);
    return ctx;
  }

  // ---------------------------------------------------------------- files
  // An MP3 decoder adds a small delay that changes with the browser. Each file starts with a click at a known place, so it can be measured.
  function skew(b) {
    var x = b.getChannelData(0), n = Math.min(x.length, Math.floor(b.sampleRate * 0.25)), k = 0, m = 0, i, v;
    for (i = 0; i < n; i++) { v = Math.abs(x[i]); if (v > m) { m = v; k = i; } }
    var s = k / b.sampleRate - T.click; return m > 0.2 && Math.abs(s) < 0.09 ? s : 0;
  }
  function decode(ab) { return new Promise(function (ok, no) { var p = ctx.decodeAudioData(ab, ok, no); if (p && p.then) p.then(ok, no); }); }
  function get(url, type) { return fetch(url + '?v=' + VERSION).then(function (r) { if (!r.ok) throw new Error(url + ' ' + r.status); return r[type](); }); }
  function load(name) {
    return wait[name] || (wait[name] = get(DIR + name + '.mp3', 'arrayBuffer').then(decode).then(function (b) { buf[name] = { b: b, skew: skew(b) }; return true; }));
  }
  function boot() {
    if (!window.fetch || !init()) return giveUp('no audio');
    get(DIR + 'tracks.json', 'json').then(function (j) { T = j; return Promise.all([load('show'), load('theme-base'), load('theme-lead')]); })
      .then(function () { refresh(); return load('think'); }).then(function () { refresh(); return load('trap'); }).then(function () { refresh(); return load('finale'); })
      .catch(function (e) { giveUp(e && e.message); });
  }
  function giveUp(why) { if (failed) return; failed = true; log.push({ name: 'classic', why: why, at: Date.now() }); if (classic) { classic.enable(on); btn.remove(); if (unlocked) classic.unlock(); } }

  // ---------------------------------------------------------------- voices
  var voices = [];
  function voice(file, at, from, o) {                    // from: seconds inside the file; o: dur, loop [a, b], gain (dB), rate, bus, fadeIn
    var f = buf[file]; if (!f) return null;
    var s = ctx.createBufferSource(), g = ctx.createGain(), t = Math.max(at, ctx.currentTime);
    s.buffer = f.b; if (o.rate) s.playbackRate.value = o.rate;
    if (o.loop) { s.loop = true; s.loopStart = o.loop[0] + f.skew; s.loopEnd = o.loop[1] + f.skew; }
    g.gain.value = db(o.gain || 0); if (o.fadeIn) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(db(o.gain || 0), t + o.fadeIn); }
    s.connect(g); g.connect(o.bus || fxBus);
    var off = Math.max(0, from + f.skew); if (o.dur) s.start(t, off, o.dur); else s.start(t, off);
    var v = { s: s, g: g, t: t, file: file }; voices.push(v);
    s.onended = function () { var i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1); try { g.disconnect(); } catch (e) { /* gone */ } };
    return v;
  }
  function fade(v, sec) {
    if (!v) return; var t = ctx.currentTime, g = v.g.gain;
    try { if (v.t > t + 0.005) { v.s.stop(); v.g.disconnect(); return; } var x = g.value; g.cancelScheduledValues(t); g.setValueAtTime(x, t); g.linearRampToValueAtTime(0, t + sec); v.s.stop(t + sec + 0.02); } catch (e) { /* already over */ }
  }

  // ---------------------------------------------------------------- music under each moment
  var want = { name: 'cover', at: 0 }, cur = null, theme = null, resumeAt = 0, shotNow = null;
  var isTheme = function (n) { return !!MIX[n]; };
  function themePos() { return theme ? Math.max(0, ctx.currentTime - theme.t0) % theme.len : 0; }
  function dropTheme(sec) {
    if (!theme) return;
    if (ctx.currentTime > theme.t0) { var p = theme.from + (ctx.currentTime - theme.t0), sect = 16; resumeAt = (Math.floor(p / sect) + (p % sect > 4 ? 1 : 0)) * sect % theme.len; } // next time it goes on with the next eight bars
    fade(theme.a, sec); fade(theme.b, sec); theme = null;
  }
  function dropMusic(sec) { dropTheme(sec); if (cur && cur.v) fade(cur.v, sec); cur = null; }
  function level(p, d, at) { p.cancelScheduledValues(at); p.setTargetAtTime(db(d), at, 0.12); }

  function scene(name, o) {
    o = o || {}; if (failed) return oldScene(name);
    var t = ctx ? ctx.currentTime : 0;
    want = { name: name, at: t + (o.delay || 0), total: o.total || 0, wall: performance.now() + (o.delay || 0) * 1000 };
    log.push({ name: 'scene:' + name, at: Date.now(), t: t, due: want.at }); refresh();
  }
  function refresh() {
    if (!ctx || !T || !unlocked || failed) return;
    var n = want.name, now = ctx.currentTime, at = Math.max(want.at, now + 0.012);
    if (cur && cur.want === want) return;
    if (isTheme(n)) {
      if (!buf['theme-base'] || !buf['theme-lead']) return;
      if (cur && cur.v) fade(cur.v, 0.15);
      if (theme) {                                       // already playing: only the balance changes, on the next bar
        var bar = 2, wait2 = bar - ((theme.from + now - theme.t0) % bar), q = now < theme.t0 ? theme.t0 : now + (n === 'after' ? 0 : wait2);
        level(theme.a.g.gain, MIX[n][0], q); level(theme.b.g.gain, MIX[n][1], q);
      } else {
        var len = T.loops.theme.beats * 60 / T.bpm, from = n === 'cover' || n === 'party' ? 0 : resumeAt, L = [T.head, T.head + len];
        theme = { t0: at, from: from, len: len, a: voice('theme-base', at, T.head + from, { loop: L, gain: MIX[n][0], bus: musicBus, fadeIn: 0.012 }), b: voice('theme-lead', at, T.head + from, { loop: L, gain: MIX[n][1], bus: musicBus, fadeIn: 0.012 }) };
      }
      cur = { want: want }; return;
    }
    if (n === 'none') { dropMusic(0.15); cur = { want: want }; return; }
    if (n === 'think') {                                 // the piece lasts 30 s and ends with the countdown: a shorter clock enters later
      if (!buf.think) return;
      var s = T.shots.think, late = Math.max(0, (performance.now() - want.wall) / 1000), pos = s.beats * 60 / T.bpm - want.total + (late > 0.05 ? late : 0);
      dropMusic(0.08); if (pos >= s.dur - 0.05) { cur = { want: want }; return; }
      pos = Math.max(0, pos); cur = { want: want, think: true, v: voice('think', at, s.at + pos, { bus: musicBus, fadeIn: pos ? 0.02 : 0 }) }; return;
    }
    if (n === 'trap') { if (!buf.trap) return; dropMusic(0.12); var l = T.loops.trap.beats * 60 / T.bpm; cur = { want: want, v: voice('trap', at, T.head, { loop: [T.head, T.head + l], gain: -4, bus: musicBus }) }; }
  }
  function cut(sec) { want = { name: 'none', at: 0 }; if (ctx && !failed) { dropMusic(sec == null ? 0.08 : sec); cur = { want: want }; } else if (failed) oldScene('none'); }
  function hush() { if (failed) return classic && classic.hush(); if (shotNow) { fade(shotNow, 0.05); shotNow = null; } }
  function oldScene(n) { if (!classic) return; classic.bed(n === 'think'); classic.tension(false); }

  // ---------------------------------------------------------------- stingers and effects
  var lastPeg = 0, peg = 0;
  function sfx(name, arg) {
    log.push({ name: name, at: Date.now(), t: ctx ? ctx.currentTime : 0, played: !!(on && unlocked && (buf.show || failed)) }); if (log.length > 400) log.shift();
    if (!on && failed || !unlocked) return;
    try {
      if (failed || !buf.show || name === 'victory' && !buf.finale) { if (classic && on) (OLD[name] || [name]).forEach(function (n) { if (n === 'tick' && failed) classic.tension(true); classic.sfx(n, arg); }); return; }
      if (ctx.state !== 'running') ctx.resume();
      var t = ctx.currentTime + 0.012, id, s, o = {};
      if (SHOT[name]) {
        id = SHOT[name]; if (name === 'double' && arg === 3) id = 'x3'; s = T.shots[id];
        hush(); cut(id === 'qopen' || id === 'traphit' ? 0.12 : 0.05);
        shotNow = voice(s.file || 'show', t, s.at, { dur: s.dur, gain: id === 'finale' ? 0 : -1 }); return;
      }
      id = FX[name]; if (!id) return;
      if (name === 'tick' && cur && cur.think) return;    // the countdown music already marks the seconds
      if (name === 'turn' && arg === 2) id = 'turn2';
      if (name === 'wagerTick') o = { rate: Math.pow(2, PENTA[Math.round(Math.max(0, Math.min(1, +arg || 0)) * 10)] / 12) };
      if (name === 'spinTick') {                          // one click for each peg that really goes by; they come forward as the wheel slows down
        if (t - lastPeg < 0.026) return; lastPeg = t; peg++; o = { rate: Math.pow(2, PEG[peg % 4] / 12), gain: -9 + 9 * Math.max(0, Math.min(1, +arg || 0)) };
      } else if (name === 'wagerTick') { if (t - lastPeg < 0.04) return; lastPeg = t; }
      if (name === 'applause') o.gain = arg || 0;
      s = T.fx[id]; voice('show', t + (name === 'applause' ? 0.5 : 0), s.at, { dur: s.dur, rate: o.rate, gain: o.gain || 0 });
    } catch (e) { /* never break the game for a sound */ }
  }

  // ---------------------------------------------------------------- button
  var btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'sgt-music'; btn.setAttribute('aria-label', 'Music and sound on/off');
  var FLOAT = 'position:fixed;right:max(12px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));z-index:2147483600;', INLINE = 'position:static;flex:none;';
  var COMMON = 'width:34px;height:34px;border-radius:10px;border:1px solid rgba(110,200,255,.85);background:rgba(8,20,64,.82);color:#dff3ff;' +
    'font:700 17px Orbitron,system-ui,sans-serif;cursor:pointer;box-shadow:0 0 10px rgba(60,170,255,.5);padding:0;line-height:1;';
  btn.style.cssText = FLOAT + COMMON;
  function place() { // in the top bar during the game, floating on the cover
    if (failed) return; var reset = null, bs = document.querySelectorAll('button');
    for (var i = 0; i < bs.length; i++) if (bs[i] !== btn && /RESET GAME/.test(bs[i].textContent)) { reset = bs[i]; break; }
    // a question covers the top bar: the button comes to the front so the teacher can always silence the game
    if (reset && reset.parentNode && !document.querySelector('.sg-front') && !document.querySelector('.sgq-ov, .sgf')) {
      if (btn.parentNode !== reset.parentNode) reset.parentNode.insertBefore(btn, reset.nextSibling);
      if (btn.getAttribute('data-in') !== '1') { btn.style.cssText = INLINE + COMMON; btn.setAttribute('data-in', '1'); paint(); }
    } else {
      if (btn.parentNode !== document.body) document.body.appendChild(btn);
      if (btn.getAttribute('data-in') === '1') { btn.style.cssText = FLOAT + COMMON; btn.removeAttribute('data-in'); paint(); }
    }
  }
  function paint() { btn.textContent = on ? '♪' : '✕'; btn.title = on ? 'Music: on' : 'Music: off'; btn.setAttribute('aria-pressed', String(on)); btn.style.opacity = on ? '1' : '.7'; }
  btn.addEventListener('click', function (e) {
    e.stopPropagation(); on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (err) { /* ignore */ } paint();
    if (ctx) { var t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(on ? 1 : 0, t, 0.03); } // the music keeps its place while muted
    if (on) unlock();
  });
  paint();

  // ---------------------------------------------------------------- start with a touch (iPhone only accepts the end of a tap), pause in the background
  function unlock() {
    if (failed) { unlocked = true; if (classic) classic.unlock(); return; }
    if (!init()) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older browser */ }
    if (ctx.state !== 'running') { var p = ctx.resume(); if (p && p.then) p.then(ready, function () { /* next tap */ }); }
    if (ctx.state === 'running') ready();
  }
  function ready() { if (ctx.state !== 'running') return; if (!unlocked) { unlocked = true; want.at = ctx.currentTime + 0.25; } refresh(); }
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(function (ev) { window.addEventListener(ev, function () { if (!unlocked || ctx && ctx.state !== 'running' && !document.hidden) unlock(); }, { capture: true, passive: true }); });
  document.addEventListener('visibilitychange', function () {
    if (!ctx || failed) return;
    if (document.hidden) { ctx.suspend(); return; }
    var p = ctx.resume(), back = function () { if (want.name === 'think') { want = Object.assign({}, want, { at: 0 }); refresh(); } }; // the clock went on: the music catches up with it
    if (p && p.then) p.then(back, function () { /* next tap */ }); else back();
  });

  function mount() { place(); setInterval(place, 250); boot(); }
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);

  window.SGTAudio = {
    sfx: sfx, scene: scene, cut: cut, hush: hush, isOn: function () { return on; }, log: log, names: Object.keys(SHOT).concat(Object.keys(FX)),
    state: function () { return { ready: Object.keys(buf), failed: failed, unlocked: unlocked, scene: want.name, playing: cur && cur.want ? cur.want.name : null, theme: themePos(), voices: voices.length, skew: Object.keys(buf).map(function (k) { return buf[k].skew; }), time: ctx ? ctx.currentTime : 0, ctx: ctx && ctx.state, latency: ctx ? (ctx.baseLatency || 0) + (ctx.outputLatency || 0) : 0 }; },
    context: function () { return ctx; }, output: function () { return master; }
  };
})();
