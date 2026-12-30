/*
 * Movement in the games that run in a frame: always on, unless this person turned on "Reduce motion" in their
 * Profile. The platform shows that switch as the class `reduce-motion` on <html>; this script copies it to the
 * game's own <html> (from the page that holds the frame, or from the saved settings when the game is opened alone).
 * The computer's own setting (Windows "Animation effects") is not read on purpose: see src/lib/motion.ts.
 * Load it in <head>, before the game's code. Games ask window.ECYRMotion.less(),
 * and hear 'ecyr:motion' on window when it changes.
 */
(function () {
  if (window.ECYRMotion) return;
  var html = document.documentElement, KEY = 'ecyr:settings';
  function wanted() {
    try { if (window.parent !== window) return window.parent.document.documentElement.classList.contains('reduce-motion'); } catch (e) { /* other origin */ }
    try { return JSON.parse(localStorage.getItem(KEY) || '{}').state.reduceMotion === true; } catch (e) { return false; }
  }
  function apply() {
    var on = wanted();
    if (on === html.classList.contains('reduce-motion')) return;
    html.classList.toggle('reduce-motion', on);
    dispatchEvent(new Event('ecyr:motion'));
  }
  window.ECYRMotion = { less: function () { return html.classList.contains('reduce-motion'); } };
  apply();
  addEventListener('storage', function (e) { if (e.key === KEY) setTimeout(apply, 0); });
  try { if (window.parent !== window) window.parent.addEventListener('ecyr:motion', apply); } catch (e) { /* other origin */ }
})();
/* The 3D meter, only in a tab opened with ?medir=1 (src/lib/gfx/meter.ts): it has to be there before the game's canvas. */
(function () {
  try { if (/[?&]medir=1/.test(location.search)) sessionStorage.setItem('ecyr:medir', '1'); if (sessionStorage.getItem('ecyr:medir') !== '1' || window.ECYRPerf || window.__ecyrMeter) return; } catch (e) { return; }
  window.__ecyrMeter = true;
  if (document.readyState === 'loading') document.write('<script src="/modules/_bridge/perf.js"><\/script>');
})();
