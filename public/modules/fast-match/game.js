/* Fast Match — 60, 90 or 120-second rush: English word → picture or Spanish.
 * Every picture of the chosen topic is downloaded (and checked) before the countdown starts;
 * a picture that still fails falls back to its emoji, so an option is never blank. */
(function () {
  'use strict';
  var A = window.Arcade;
  var $ = A.$;
  var TIMES = [60, 90, 120];
  var SECONDS = A.load('fm:secs', 60);
  if (TIMES.indexOf(SECONDS) < 0) SECONDS = 60;
  var OK_DELAY = 420;
  var BAD_DELAY = 950;

  var PACKS = window.FM_PACKS.map(function (p) {
    return {
      id: p.id,
      name: p.name,
      icon: p.icon,
      items: p.items.map(function (s) {
        var x = s.split('|');
        return { en: x[0], emoji: x[1], es: x[2], pack: p.id };
      }),
    };
  });
  var MIX = { id: 'mix', name: 'Mezcla', icon: '🎲', items: [] };
  PACKS.forEach(function (p) {
    MIX.items = MIX.items.concat(p.items);
  });
  var ALL = PACKS.concat([MIX]);
  function packById(id) {
    return (
      ALL.filter(function (p) {
        return p.id === id;
      })[0] || PACKS[0]
    );
  }

  var packId = A.load('fm:pack', 'animals');
  var mode = A.load('fm:mode', 'mixed');

  // 60 s keeps the original record key so earlier records stay; 90 and 120 s keep their own.
  function bestKey(pid, secs) {
    return 'fm:best:' + pid + (secs === 60 ? '' : ':' + secs);
  }

  // -------------------------------------------------------------- start ----
  A.bindMute($('#muteBtn'));
  function paintBest() {
    var b = A.load(bestKey(packId, SECONDS), 0);
    $('#bestNote').textContent = b ? 'Tu récord en ' + packById(packId).name + ' (' + SECONDS + ' s): ' + b + ' puntos' : '';
  }
  var chips = $('#packs');
  ALL.forEach(function (p) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.dataset.id = p.id;
    b.setAttribute('aria-pressed', String(p.id === packId));
    b.innerHTML = '<span class="e">' + p.icon + '</span><span>' + p.name + '<br><small class="muted">' + p.items.length + ' palabras</small></span>';
    b.addEventListener('click', function () {
      packId = p.id;
      A.save('fm:pack', packId);
      A.$$('.chip', chips).forEach(function (c) {
        c.setAttribute('aria-pressed', String(c === b));
      });
      A.sfx('tap');
      paintBest();
      warm();
    });
    chips.appendChild(b);
  });
  A.segmented($('#modeSeg'), {
    items: [
      { id: 'emoji', label: '😀 Imágenes' },
      { id: 'es', label: '🇪🇸 Español' },
      { id: 'mixed', label: '🔀 Alterna' },
    ],
    value: mode,
    onChange: function (m) {
      mode = m;
      A.save('fm:mode', m);
    },
  });
  A.segmented($('#timeSeg'), {
    items: TIMES.map(function (t) {
      return { id: String(t), label: '⏱ ' + t + ' s' };
    }),
    value: String(SECONDS),
    onChange: function (t) {
      SECONDS = parseInt(t, 10);
      A.save('fm:secs', SECONDS);
      paintBest();
    },
  });
  paintBest();

  // ------------------------------------------------------------ preload ----
  // url -> { state: 'loading' | 'ok' | 'fail', src, img, p }. The Image objects stay referenced so the
  // browser keeps the files in memory for the whole round.
  var IMG = {};
  var LOAD_TIMEOUT = 15000;
  function fetchImg(url, src) {
    return new Promise(function (resolve) {
      var img = new Image();
      var done = false;
      var t = setTimeout(function () {
        finish(false);
      }, LOAD_TIMEOUT);
      function finish(ok) {
        if (done) return;
        done = true;
        clearTimeout(t);
        img.onload = img.onerror = null;
        resolve(ok ? img : null);
      }
      img.decoding = 'async';
      img.onload = function () {
        if (!img.naturalWidth) return finish(false);
        // decode() makes the first paint instant; a browser without it (or a refusal) still has the file.
        if (img.decode)
          img.decode().then(
            function () {
              finish(true);
            },
            function () {
              finish(true);
            },
          );
        else finish(true);
      };
      img.onerror = function () {
        finish(false);
      };
      img.src = src;
    });
  }
  function loadImg(url) {
    var e = IMG[url];
    if (e) return e.p;
    e = IMG[url] = { state: 'loading', src: url, img: null, p: null };
    e.p = fetchImg(url, url)
      .then(function (img) {
        // One retry with a fresh address, in case a half-downloaded copy was kept.
        return img || fetchImg(url, url + (url.indexOf('?') < 0 ? '?' : '&') + 'r=' + Date.now());
      })
      .then(function (img) {
        if (img) {
          e.state = 'ok';
          e.img = img;
          e.src = img.src;
        } else e.state = 'fail';
      });
    return e.p;
  }
  function packUrls(pack) {
    var seen = {};
    var out = [];
    pack.items.forEach(function (x) {
      var u = artUrl(x);
      if (u && !seen[u]) {
        seen[u] = 1;
        out.push(u);
      }
    });
    return out;
  }
  function settled(urls) {
    return urls.filter(function (u) {
      return IMG[u] && IMG[u].state !== 'loading';
    }).length;
  }
  // Downloads a list with a few files in flight at a time; resolves when every one has loaded or failed.
  var queues = {};
  function preload(urls, key) {
    if (queues[key]) return queues[key];
    var i = 0;
    var LANES = 6;
    function lane() {
      if (i >= urls.length) return Promise.resolve();
      var u = urls[i++];
      return loadImg(u).then(lane);
    }
    var lanes = [];
    for (var k = 0; k < LANES; k++) lanes.push(lane());
    queues[key] = Promise.all(lanes);
    return queues[key];
  }

  var startBtn = $('#startBtn');
  var waiting = false;
  function paintLoad() {
    var urls = packUrls(packById(packId));
    var n = settled(urls);
    var ready = n === urls.length;
    var pct = urls.length ? Math.round((n / urls.length) * 100) : 100;
    $('#loadFill').style.width = (ready ? 100 : pct) + '%';
    startBtn.classList.toggle('ready', ready);
    startBtn.classList.toggle('waiting', waiting && !ready);
    $('#startTxt').textContent = waiting && !ready ? 'Cargando imágenes… ' + pct + '%' : '¡A jugar! ⚡';
    $('#loadNote').textContent = ready ? '' : 'Preparando ' + urls.length + ' imágenes · ' + n + ' de ' + urls.length;
    return ready;
  }
  var paintT = 0;
  function warm() {
    var pack = packById(packId);
    var urls = packUrls(pack);
    paintLoad();
    clearInterval(paintT);
    if (settled(urls) === urls.length) return Promise.resolve();
    paintT = setInterval(paintLoad, 120);
    return preload(urls, pack.id).then(function () {
      if (packById(packId) === pack) {
        clearInterval(paintT);
        paintLoad();
      }
    });
  }

  // The play button waits for every picture of the topic before the countdown.
  function play() {
    if (waiting) return;
    var pack = packById(packId);
    if (settled(packUrls(pack)) === packUrls(pack).length) return startRound();
    waiting = true;
    A.sfx('tap');
    A.$$('#packs .chip, #modeSeg button, #timeSeg button').forEach(function (b) {
      b.disabled = true;
    });
    paintLoad();
    warm().then(function () {
      waiting = false;
      A.$$('#packs .chip, #modeSeg button, #timeSeg button').forEach(function (b) {
        b.disabled = false;
      });
      paintLoad();
      if (!$('#start').hidden) startRound();
    });
  }

  // -------------------------------------------------------------- round ----
  var st = null;
  var raf = 0;

  function startRound() {
    var pack = packById(packId);
    st = {
      pack: pack,
      deck: A.shuffle(pack.items),
      di: 0,
      q: 0,
      score: 0,
      streak: 0,
      best: 0,
      secs: SECONDS,
      left: SECONDS * 1000,
      last: 0,
      running: false,
      locked: true,
      over: false,
      misses: [],
    };
    lastSec = SECONDS;
    A.show('play');
    $('#pauseBtn').hidden = false;
    paintHud();
    $('#word').textContent = '—';
    $('#opts').innerHTML = '';
    countdown(function (go) {
      A.startRound({ meta: { game: 'fast-match', pack: pack.id, mode: mode, seconds: SECONDS } });
      st.running = true;
      st.last = go || performance.now(); // the clock starts on the hit of GO
      music();
      nextQuestion();
      raf = requestAnimationFrame(tick);
    });
  }
  /** Four layers of the same music, one for each multiplier, and the last ten seconds land on zero. */
  function music() {
    var b = A.band;
    if (!b || !b.ok || !st.running) return;
    b.count(st.last + st.left, 'play' + mult());
  }
  function layer() {
    var b = A.band;
    if (!b || !b.ok || b.playing() === 'hurry' || st.left < 11500) return;
    b.swap('play' + mult());
    b.con.play('hurry', { at: st.last + st.left - 10000 });
  }

  function countdown(done) {
    var ov = document.createElement('div');
    ov.className = 'countdown';
    document.body.appendChild(ov);
    var n = 3;
    var b = A.band;
    if (b && b.ok) {
      // three, two, one with the swing of the music (one beat and a half, one and a half, one) and GO on the hit
      b.stop(0.12);
      var t0 = performance.now() + 60;
      [0, 1.5, 3].forEach(function (k, i) {
        b.hit('count' + (i + 1), { at: t0 + k * b.beat });
        setTimeout(function () {
          ov.innerHTML = '<span>' + (3 - i) + '</span>';
        }, t0 + k * b.beat - performance.now());
      });
      var go = t0 + 4 * b.beat;
      b.hit('go', { at: go });
      setTimeout(function () {
        ov.remove();
        done(go);
      }, go - performance.now());
      return;
    }
    (function step() {
      if (n === 0) {
        ov.remove();
        A.sfx('combo');
        done();
        return;
      }
      ov.innerHTML = '<span>' + n + '</span>';
      A.sfx('tick');
      n--;
      setTimeout(step, 650);
    })();
  }

  function mult() {
    return st.streak >= 10 ? 4 : st.streak >= 6 ? 3 : st.streak >= 3 ? 2 : 1;
  }

  function paintHud() {
    var secs = Math.ceil(st.left / 1000);
    var t = $('#timer');
    t.textContent = '⏱ ' + secs;
    t.classList.toggle('low', secs <= 10);
    $('#timebar').classList.toggle('low', secs <= 10);
    $('#timefill').style.width = (st.left / (st.secs * 1000)) * 100 + '%';
    var m = mult();
    var mb = $('#mult');
    mb.textContent = '×' + m;
    mb.className = 'pill mult x' + m;
    $('#score').textContent = st.score;
    $('#streakNote').innerHTML = st.streak >= 2 ? '🔥 Racha: <b>' + st.streak + '</b>' : '&nbsp;';
  }

  var lastSec = 60;
  function tick(now) {
    if (!st || !st.running) return;
    st.left -= now - st.last;
    st.last = now;
    var secs = Math.ceil(st.left / 1000);
    if (secs !== lastSec) {
      lastSec = secs;
      if (secs <= 5 && secs > 0 && !(A.band && A.band.ok)) A.sfx('tick'); // the music counts them
    }
    if (st.left <= 0) {
      st.left = 0;
      paintHud();
      return finish();
    }
    paintHud();
    raf = requestAnimationFrame(tick);
  }

  function draw() {
    if (st.di >= st.deck.length) {
      var last = st.deck[st.deck.length - 1];
      st.deck = A.shuffle(st.pack.items);
      if (st.deck[0] === last) st.deck.push(st.deck.shift());
      st.di = 0;
    }
    return st.deck[st.di++];
  }

  // Own illustration (shared VOCAB_ART map) when we have one for this word in this pack, else the emoji.
  // The scoped key ("verbs:fish", "jobs:dentist") wins; verbs/adjectives/feelings never fall back to a
  // global drawing of another meaning (same rule as vocabArt() in src/content/vocabArt.ts).
  var STRICT = { verbs: 1, adjectives: 1, feelings: 1 };
  function artUrl(x) {
    var map = window.FM_ART;
    if (!map) return '';
    var w = x.en.toLowerCase();
    var keys = [w, w.replace(/ /g, '-')];
    for (var i = 0; i < keys.length; i++) if (map[x.pack + ':' + keys[i]]) return map[x.pack + ':' + keys[i]];
    if (STRICT[x.pack]) return '';
    for (var j = 0; j < keys.length; j++) if (map[keys[j]]) return map[keys[j]];
    return '';
  }
  function art(x) {
    var u = artUrl(x);
    var e = u && IMG[u];
    // Only a picture that is already downloaded is shown; anything else shows its emoji, never a blank box.
    return e && e.state === 'ok' ? '<img class="art" src="' + A.esc(e.src) + '" alt="" draggable="false">' : A.esc(x.emoji);
  }

  function nextQuestion() {
    if (!st.running) return;
    var item = draw();
    var useEmoji = mode === 'emoji' || (mode === 'mixed' && Math.random() < 0.5);
    var key = useEmoji ? 'emoji' : 'es';
    // Distractors: same pack as the item (so the choice is about meaning), all different.
    var pool = A.shuffle(
      packById(item.pack).items.filter(function (x) {
        return x !== item && x[key] !== item[key];
      }),
    );
    var opts = [item];
    for (var i = 0; i < pool.length && opts.length < 4; i++) {
      var dup = opts.some(function (o) {
        return o[key] === pool[i][key];
      });
      if (!dup) opts.push(pool[i]);
    }
    opts = A.shuffle(opts);
    st.cur = { item: item, key: key, opts: opts, n: st.q++ };
    var w = $('#word');
    w.textContent = item.en;
    A.flash(w, 'in');
    $('#ask').textContent = useEmoji ? '¿Qué imagen es…?' : '¿Cómo se dice en español…?';
    var box = $('#opts');
    box.innerHTML = '';
    opts.forEach(function (o, k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'opt' + (useEmoji ? ' emoji' : '');
      b.innerHTML = '<span class="k">' + (k + 1) + '</span>' + (useEmoji ? art(o) : A.esc(o[key]));
      if (useEmoji) b.setAttribute('aria-label', 'Opción ' + (k + 1));
      b.addEventListener('click', function () {
        choose(k);
      });
      box.appendChild(b);
    });
    st.locked = false;
  }

  function choose(k) {
    if (!st || !st.running || st.locked) return;
    st.locked = true;
    var c = st.cur;
    var ok = c.opts[k] === c.item;
    A.answer(c.n, ok, st.pack.id === 'mix' ? c.item.pack : st.pack.id);
    var btns = A.$$('.opt', $('#opts'));
    btns.forEach(function (b) {
      b.disabled = true;
    });
    var right = c.opts.indexOf(c.item);
    btns[right].classList.add('right');
    if (ok) {
      var before = mult();
      st.streak++;
      st.best = Math.max(st.best, st.streak);
      var pts = 100 * mult();
      st.score += pts;
      var f = document.createElement('div');
      f.className = 'float-pts';
      f.textContent = '+' + pts;
      $('#wordCard').appendChild(f);
      setTimeout(function () {
        f.remove();
      }, 900);
      A.flash($('#wordCard'), 'flash-ok');
      if (mult() > before) {
        comboBurst('COMBO ×' + mult() + '!');
        A.sfx('combo');
        layer();
      } else A.sfx('ok', Math.min(5, ((st.streak - 1) % 5) + 1));
    } else {
      btns[k].classList.add('wrong');
      if (st.streak >= 3) A.toast('💥 Racha perdida');
      st.streak = 0;
      st.misses.push(c.item);
      A.sfx('bad');
      layer();
      A.flash($('#wordCard'), 'shake');
    }
    paintHud();
    st.wait = setTimeout(function () {
      st.wait = 0;
      nextQuestion();
    }, ok ? OK_DELAY : BAD_DELAY);
  }

  function comboBurst(text) {
    var el = document.createElement('div');
    el.className = 'combo';
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(function () {
      el.remove();
    }, 1150);
  }

  function pause() {
    if (!st || !st.running) return;
    st.running = false;
    if (A.band && A.band.ok) A.band.stop(0.2);
    cancelAnimationFrame(raf);
    // An answered question waiting for the next one resumes with a fresh question.
    var resumeNext = !!st.wait;
    clearTimeout(st.wait);
    st.wait = 0;
    A.sheet({
      title: '⏸ Pausa',
      text: 'El reloj está detenido.',
      actions: [
        {
          label: 'Continuar',
          primary: true,
          onClick: function () {
            if (!st || st.over) return;
            st.running = true;
            st.last = performance.now();
            music();
            if (resumeNext) nextQuestion();
            raf = requestAnimationFrame(tick);
          },
        },
        {
          label: 'Salir al menú',
          onClick: function () {
            st.over = true;
            A.abandonRound({ game: 'fast-match', pack: st.pack.id });
            $('#pauseBtn').hidden = true;
            A.show('start');
            paintBest();
            warm();
          },
        },
      ],
    });
  }

  function finish() {
    if (!st || st.over) return;
    st.over = true;
    st.running = false;
    st.locked = true;
    cancelAnimationFrame(raf);
    clearTimeout(st.wait);
    $('#pauseBtn').hidden = true;
    var r = A.round();
    var correct = r ? r.correct : 0;
    var asked = r ? r.asked : 0;
    var pct = A.pct(r);
    // Star goals grow with the clock: 25 / 15 right answers per 60 seconds.
    var f = st.secs / 60;
    var stars = !correct ? 0 : correct >= Math.round(25 * f) && pct >= 85 ? 3 : correct >= Math.round(15 * f) && pct >= 70 ? 2 : 1;
    A.endRound({
      won: stars >= 2,
      stars: stars,
      meta: { game: 'fast-match', pack: st.pack.id, mode: mode, seconds: st.secs, points: st.score, bestStreak: st.best },
    });
    var prev = A.load(bestKey(st.pack.id, st.secs), 0);
    var record = st.score > prev;
    if (record) A.save(bestKey(st.pack.id, st.secs), st.score);
    // the music has just landed on zero: the result comes two beats later
    A.closing(stars >= 2 ? 'win' : 'lose', A.band && A.band.ok ? 2 * A.band.beat : 0);
    var seen = {};
    var misses = st.misses.filter(function (x) {
      return seen[x.en] ? false : (seen[x.en] = 1);
    });
    A.renderEnd($('#endBody'), {
      emoji: '⏰',
      title: record && st.score > 0 ? '¡Nuevo récord!' : '¡Tiempo!',
      text: st.pack.icon + ' ' + st.pack.name + ' · ' + st.secs + ' s · ' + correct + ' aciertos de ' + asked + ' · mejor racha ' + st.best,
      stars: stars,
      stats: [
        [st.score, 'Puntos'],
        [correct, 'Aciertos'],
        [pct + '%', 'Precisión'],
      ],
      review: misses.length
        ? '<ul class="review">' +
          misses
            .map(function (x) {
              return '<li class="ko"><span class="m">' + art(x) + '</span><span><b>' + A.esc(x.en) + '</b> = ' + A.esc(x.es) + '</span></li>';
            })
            .join('') +
          '</ul>'
        : '',
      reviewTitle: 'Para repasar',
    });
    if (record && st.score > 0) setTimeout(A.confetti, 600);
    A.show('end');
  }

  // ------------------------------------------------------------- wiring ----
  startBtn.addEventListener('click', play);
  $('#againBtn').addEventListener('click', startRound);
  $('#menuEndBtn').addEventListener('click', function () {
    A.show('start');
    paintBest();
    warm();
  });
  $('#pauseBtn').addEventListener('click', pause);
  warm();
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) pause();
  });
  document.addEventListener('keydown', function (e) {
    if ($('#play').hidden || document.querySelector('.sheet-backdrop')) return;
    var n = parseInt(e.key, 10);
    if (n >= 1 && n <= 4) choose(n - 1);
    else if (e.key === 'Escape' || e.key === 'p') pause();
  });
})();
