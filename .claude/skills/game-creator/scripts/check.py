#!/usr/bin/env python3
# Copyright (c) 2026 Enrique Rocha (@soyenriquerocha)
# SPDX-License-Identifier: MIT
# id: er-5c360d91
"""Check a game folder before publishing it. Reads files only: no browser, no network, no dependencies.
  check.py DIR [--own NAME]      --own allows a name that is otherwise reported (only for the examples themselves)
Exit codes: 0 ready, 1 something must be fixed, 2 wrong use. Warnings do not change the exit code."""
import argparse, os, pathlib, re, sys

HOST = 'cdn.jsdelivr.net'
TRACES = ('Leeward', '__leeward', 'Doce Pedidos', 'doce-pedidos', '__doce')
CODE = {'.html', '.js', '.mjs', '.css'}
SKIP = {'versiones', 'node_modules', 'package', '.sculpt', '.git'}
KINDS = r'[\w./-]+\.(?:js|mjs|css|webp|png|jpe?g|svg|mp3|wav|ogg|json|glb|woff2?)'
SKILL = pathlib.Path(__file__).resolve().parent.parent


def strip_comments(text):
    text = re.sub(r'<!--.*?-->', '', text, flags=re.S)
    text = re.sub(r'/\*.*?\*/', '', text, flags=re.S)
    return re.sub(r'(?m)(^|\s)//.*$', r'\1', text)


def exists(path):
    """Like is_file, but Capital Letters count even on computers that ignore them."""
    path = pathlib.Path(os.path.normpath(path))
    return path.is_file() and path.name in os.listdir(path.parent)


def check(folder, own=()):
    folder, bad, warn = pathlib.Path(folder), [], []
    page = folder / 'index.html'
    if not page.is_file():
        return ['There is no index.html. The page must have that name.'], warn
    html = page.read_text('utf-8', 'replace')
    every = [p for p in sorted(folder.rglob('*')) if p.is_file() and not SKIP & set(p.relative_to(folder).parts)]
    files = {p: p.read_text('utf-8', 'replace') for p in every if p.suffix in CODE and p.name != 'models.js'}
    code = {p: strip_comments(t) for p, t in files.items()}
    everything = '\n'.join(code.values())
    # engine.js can listen to fingers and mute, but only if the game asks it to
    game = '\n'.join(t for p, t in code.items() if p.name != 'engine.js')

    title = re.search(r'<title>(.*?)</title>', html, re.S)
    if not title or not title[1].strip():
        bad.append('index.html has no title.')
    if not re.search(r'<html[^>]+lang=', html):
        warn.append('index.html does not say its language: add lang="es" or the right one.')
    if 'name="viewport"' not in html:
        bad.append('index.html has no viewport tag, so phones will show it tiny.')
    if 'claude:search' not in html:
        warn.append('index.html has no claude:search description.')

    allowed = {o.lower().strip('_') for o in own}
    for path, text in code.items():
        for trace in TRACES:
            if trace.lower().strip('_') not in allowed and trace in text:
                bad.append(f'{path.name} still says "{trace}", which belongs to an example.')
        for url in re.findall(r'https?://([^/\s"\'`)]+)', re.sub(r'<a\s[^>]*>', '', text)):
            if url not in (HOST, 'www.w3.org'):
                bad.append(f'{path.name} asks for {url}. An artifact only loads from {HOST}.')
        for call in ('alert(', 'window.open(', 'prompt('):
            if re.search(r'(?<![\w.])(?:window\.)?' + re.escape(call), text):
                bad.append(f'{path.name} uses {call[:-1]}, which does not work inside an artifact.')
        for found in re.finditer(r'localStorage', text):
            if 'try' not in text[max(0, found.start() - 160):found.start()]:
                warn.append(f'{path.name} uses localStorage without try/catch near it.')
                break
        near = re.findall(r'''(?:from\s*|import\s*\(\s*|import\s+)["'](\.{1,2}/%s)["']''' % KINDS, text)
        near += re.findall(r'''url\(\s*["']?(%s)["']?\s*\)''' % KINDS, text)
        far = re.findall(r'''<(?!a\b)[^>]+?(?:src|href)=["'](%s)["']''' % KINDS, text)
        far += re.findall(r'''(?:texture|fetch|Audio|load|loadAsync)\(\s*["'](%s)["']''' % KINDS, text)
        for ref, base in [(r, path.parent) for r in near] + [(r, folder) for r in far]:
            if ref.startswith('/'):
                bad.append(f'{path.name} points to {ref}. Use a relative path.')
            elif not exists(base / ref):
                bad.append(f'{path.name} asks for {ref}, and that file is not here. Check capital letters too.')

    pinned = re.search(r'npm/three@([\w.-]+)', html)
    if pinned and pinned[1] != '0.170.0':
        warn.append(f'three.js is pinned to {pinned[1]}. The engine was tested with 0.170.0.')
    if 'three' in everything and re.search(r'npm/three/', html):
        bad.append('three.js has no version in its address, so a future release can break the game.')
    if not re.search(r'createInput\s*\(|pointerdown|touchstart', game):
        bad.append('Nothing listens to a finger, so it cannot be played on a phone.')
    if re.search(r'createSound\s*\(|AudioContext|new Audio\b', game) and not re.search(r'\.mute\s*\(|\.muted\b|\.suspend\s*\(', game):
        bad.append('There is sound and no way to turn it off.')
    if 'prefers-reduced-motion' not in everything:
        warn.append('Nothing respects the reduced motion setting.')
    for models in (p for p in every if p.name == 'models.js'):
        for example in (SKILL / 'assets/starter/models.js', SKILL / 'examples/doce-pedidos/models.js'):
            if example.is_file() and models.resolve() != example and models.stat().st_size == example.stat().st_size and models.read_bytes() == example.read_bytes():
                warn.append(f'models.js is the one from {example.parent.name}. Make models for this game, or remove it.')
    size = sum(p.stat().st_size for p in every) / 1e6
    if size > 12:
        warn.append(f'The game weighs {size:.1f} MB. On a phone that is a long wait.')
    return list(dict.fromkeys(bad)), list(dict.fromkeys(warn))


def main():
    ask = argparse.ArgumentParser(epilog='Hecho por Enrique Rocha (@soyenriquerocha) · tododeia.com', description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ask.add_argument('dir'); ask.add_argument('--own', action='append', default=[])
    ask = ask.parse_args()
    if not pathlib.Path(ask.dir).is_dir():
        print(f'{ask.dir} is not a folder.'); return 2
    bad, warn = check(ask.dir, ask.own)
    for line in bad: print('FIX  ', line)
    for line in warn: print('LOOK ', line)
    print('Ready to publish.' if not bad else f'{len(bad)} to fix before publishing.')
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
