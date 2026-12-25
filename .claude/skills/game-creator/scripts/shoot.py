#!/usr/bin/env python3
# Copyright (c) 2026 Enrique Rocha (@soyenriquerocha)
# SPDX-License-Identifier: MIT
# id: er-5c360d91
"""Look at a game without playing it: stop its clock, play n seconds unseen, draw one picture, repeat.
  shoot.py DIR OUT --at 0.5 4 9 [--js "start()"] [--keys 4:ArrowLeft,4.6:-ArrowLeft] [--size 1280x720] [--three PATH]
DIR holds index.html. The game must expose globalThis.__game (engine.js does). --three serves a local copy of three.module.min.js
for CDN requests, for machines with no route to the CDN (npm pack three@0.170.0). Prints console errors, draw calls and timings."""
import argparse, http.server, threading, functools, os, sys, time
try: from playwright.sync_api import sync_playwright
except ImportError: sys.exit('Playwright is missing. Ask before installing it: python3 -m pip install playwright && python3 -m playwright install chromium')
a = argparse.ArgumentParser(epilog='Hecho por Enrique Rocha (@soyenriquerocha) · tododeia.com'); a.add_argument('dir'); a.add_argument('out'); a.add_argument('--at', nargs='+', type=float, default=[1, 5]); a.add_argument('--js'); a.add_argument('--look', help='js run just before each picture, for close-ups: move __game.world.camera'); a.add_argument('--keys', default=''); a.add_argument('--size', default='1280x720'); a.add_argument('--three'); a.add_argument('--touch', action='store_true'); a.add_argument('--gpu', action='store_true', help='use this computer\'s graphics card: faster, only where there is one'); a = a.parse_args()
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Q, directory=os.path.abspath(a.dir))); threading.Thread(target=srv.serve_forever, daemon=True).start()
w, h = map(int, a.size.split('x')); bad = []
os.makedirs(a.out, exist_ok=True)
with sync_playwright() as p:
    exe = None if os.path.exists(p.chromium.executable_path) else next((e for e in ('/usr/bin/google-chrome', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', *(os.path.join(os.environ.get(k, ''), *tail) for k in ('PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA') for tail in (('Google', 'Chrome', 'Application', 'chrome.exe'), ('Microsoft', 'Edge', 'Application', 'msedge.exe')))) if os.path.exists(e)), None)
    b = p.chromium.launch(executable_path=exe, args=['--ignore-gpu-blocklist'] if a.gpu else ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = b.new_context(viewport={'width': w, 'height': h}, has_touch=a.touch, is_mobile=a.touch).new_page()
    pg.set_default_timeout(280000)
    pg.on('console', lambda m: bad.append(m.text) if m.type in ('error', 'warning') and 'GPU stall' not in m.text else None); pg.on('pageerror', lambda e: bad.append(str(e)))
    if a.three: pg.route('**/three.module.min.js', lambda r: r.fulfill(path=a.three, content_type='text/javascript', headers={'access-control-allow-origin': '*'}))
    pg.add_init_script('const r=requestAnimationFrame.bind(window); window.__hold=1; window.requestAnimationFrame=f=>window.__hold?0:r(f);')
    t0 = time.time(); pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html')
    try: pg.wait_for_function('globalThis.__game', polling=200, timeout=200000)
    except Exception: print('did not start'); print(*bad[:12], sep='\n'); sys.exit(1)
    print(f'started in {time.time()-t0:.1f}s')
    if a.js: pg.evaluate(a.js)
    ev = sorted([(float(k.split(':')[0]), k.split(':')[1]) for k in a.keys.split(',') if k]) ; now = 0
    for t in a.at:
        while ev and ev[0][0] <= t:
            q, k = ev.pop(0); pg.evaluate(f'__game.play({max(0, q-now)})') if q > now else None; now = max(now, q); (pg.keyboard.up(k[1:]) if k[0] == '-' else pg.keyboard.down(k))
        t1 = time.time(); pg.evaluate(f'__game.play({max(0.03, t-now)})'); now = t
        pg.evaluate((a.look or '') + ';__game.world.render()'); f = f'{a.out}/{t:g}.jpg'
        pg.screenshot(path=f, type='jpeg', quality=88); print(f, pg.evaluate('JSON.stringify(__game.info())'), f'{time.time()-t1:.1f}s')
    b.close()
print('console:', *(bad[:12] or ['clean']), sep='\n')
