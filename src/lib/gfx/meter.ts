/* The 3D meter (public/modules/_bridge/perf.js): only for whoever looks for it. Any page opened with ?medir=1 shows it in
   every 3D game of that tab, also the ones in a frame (motion.js and ecyr-bridge.js look at the same mark), until the tab
   is closed or a page is opened with ?medir=0. It must be there before a game makes its canvas, so the app waits for it. */
const KEY = 'ecyr:medir';

export function meterOn(): boolean {
  try {
    const q = new URLSearchParams(location.search).get('medir');
    if (q === '1') sessionStorage.setItem(KEY, '1');
    if (q === '0') sessionStorage.removeItem(KEY);
    return sessionStorage.getItem(KEY) === '1';
  } catch { return false; }
}

export const loadMeter = () => new Promise<void>((done) => {
  const s = document.createElement('script');
  s.src = '/modules/_bridge/perf.js';
  s.onload = s.onerror = () => done();
  document.head.append(s);
});
