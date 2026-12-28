/*
 * The band of a standalone game: its music by moments and its effects in the same key and on the beat
 * (soundtrack.js is the player; the music comes from scripts/soundtrack/class-games).
 *   var band = ArcadeBand('word-rain', { music: 0.45, fx: 0.7, cues: ['theme', 'rain1'], loud: false });
 *   band.ok                      false if the files cannot be loaded: the game goes back to its first sounds
 *   band.play(cue, opts)         a piece, from now or from an exact moment (see conductor.ts)
 *   band.scene(cue)              a piece, on the next bar (nothing if it is already the one that plays)
 *   band.hit(name, opts)         an effect, on the next sixteenth unless `at` says when
 *   band.count(end, ms, cue)     the clock ends at `end`: `cue` lands its last note exactly there
 *   band.dip(level)              keeps the music low while somebody reads or a voice speaks
 */
(function () {
  'use strict';
  window.ArcadeBand = function (id, o) {
    var S = window.Soundtrack;
    if (!S || !S.scores[id] || !(window.AudioContext && window.OfflineAudioContext)) return null;
    var con = new S.Conductor(S.scores[id], '/audio/' + id + '/', { music: o.music || 0.45, fx: o.fx || 0.7 }, { rest: true });
    var beat = con.beat, now = function () { return performance.now(); }, cur = '';
    var B = {
      ok: true, con: con, beat: beat, score: S.scores[id],
      play: function (cue, p) { cur = cue; con.play(cue, p); },
      scene: function (cue, grid) {
        if (cur === cue) return;
        var first = !cur; cur = cue;
        con.play(cue, { at: first ? now() : con.next(grid || 4) });
      },
      swap: function (cue) { if (cur !== cue) { cur = cue; con.swap(cue); } },
      count: function (end, bed) {
        var ms = B.score.cues.hurry.beats * beat, t = now(), from = end - ms;
        if (bed && from > t + 40) { cur = bed; con.play(bed, { at: t, barAt: from }); }
        con.play('hurry', { at: Math.max(t, from), from: Math.max(0, (t - from) / beat) });
        if (from <= t + 40) cur = 'hurry';
      },
      stop: function (s) { cur = ''; con.stop(s); },
      hit: function (name, p) { return con.hit(name, p && p.at != null ? p : Object.assign({ grid: 0.25 }, p)); },
      dip: function (level, s) { con.dip(level, s); },
      next: function (grid, wait) { return con.next(grid, wait); },
      on: function (music, fx) { con.setMusic(music); con.setFx(fx); },
      playing: function () { return cur; },
    };
    B.on(o.musicOn !== false, o.fxOn !== false);
    con.open(!!o.loud);
    con.load((o.cues || ['theme'])[0]).then(function (r) {
      if (r.some(function (x) { return !x; })) { B.ok = false; con.stop(0); if (o.onFail) o.onFail(); return; }
      return con.load.apply(con, (o.cues || []).slice(1));
    });
    return B;
  };

  // The four word games share the names of their effects (arcade.js) and the screens: menu, play and end.
  var A = window.Arcade, G = A && window.ARCADE_BAND;
  if (!G) return;
  var band = window.ArcadeBand(G.id, { music: G.music || 0.42, fx: 0.7, cues: G.cues, musicOn: !A.muted, fxOn: !A.muted });
  if (!band) return;
  A.band = band;
  A.onMute = function (m) { band.on(!m, !m); };
  A.onSheet = function (open) { band.dip(open ? 0.3 : 1); };
  A.onScreen = function (s) {
    if (s === 'start') band.scene('theme');
    else if (s === 'play' && G.play) band.scene(G.play);
  };
  /** Closing music: the last chord, and the tune of the menu comes back a bar later. */
  A.closing = function (name, wait) {
    if (!band.ok) return A.sfx(name);
    var at = performance.now() + 60 + (wait || 0);
    band.hit(name, { at: at, duck: 0 });
    band.play('theme', { at: at + 8 * band.beat });
  };
  band.scene('theme');
})();
