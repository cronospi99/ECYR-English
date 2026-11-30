#!/usr/bin/env python3
"""Slice an AI-generated sheet of vocabulary illustrations into transparent 512px WebP files.

Usage:
  python3 scripts/slice-vocab-sheet.py SHEET.png COLS ROWS GROUP name1,name2,... [--out public/visuals/vocab] [--force]
  python3 scripts/slice-vocab-sheet.py --contact OUT.png FILE.webp [FILE.webp ...]

Names are in left-to-right, top-to-bottom order; use "_" to skip a cell. Output goes to
<out>/<GROUP>/<name>.webp. Existing files are never overwritten unless --force.

Per cell: the drawing's bounding box is found by thresholding near-white (>245) on an
expanded cell, tiny specks and pieces of a neighbour drawing bleeding in from a border are
dropped (connected components), the outer white is made transparent by flood fill from the
crop edges (white INSIDE a drawing stays), the edge is anti-aliased and decontaminated, then
the crop is padded to a square and resized so the longest side is 512.
"""
import argparse, sys
from pathlib import Path
import numpy as np
from PIL import Image

INK = 245      # a pixel is "ink" if any channel <= INK
FLOOD = 238    # background flood-fills through pixels whose min channel > FLOOD
SIZE = 512


def components(mask, step=4, grow=1):
    """Label connected components on a downsampled, dilated mask. Returns (labels, step)."""
    h, w = mask.shape
    hh, ww = -(-h // step), -(-w // step)
    pad = np.zeros((hh * step, ww * step), bool)
    pad[:h, :w] = mask
    small = pad.reshape(hh, step, ww, step).any(axis=(1, 3))
    for _ in range(grow):  # dilate to merge detached parts of one drawing
        d = small.copy()
        d[1:] |= small[:-1]; d[:-1] |= small[1:]; d[:, 1:] |= small[:, :-1]; d[:, :-1] |= small[:, 1:]
        small = d
    lab = np.zeros(small.shape, int)
    n = 0
    for y, x in zip(*np.nonzero(small)):
        if lab[y, x]:
            continue
        n += 1
        lab[y, x] = n
        st = [(y, x)]
        while st:
            cy, cx = st.pop()
            for ny, nx in ((cy+1, cx), (cy-1, cx), (cy, cx+1), (cy, cx-1)):
                if 0 <= ny < hh and 0 <= nx < ww and small[ny, nx] and not lab[ny, nx]:
                    lab[ny, nx] = n
                    st.append((ny, nx))
    return lab, step, n


def find_bbox(arr, cell):
    """Bounding box (x0,y0,x1,y1) in arr coords of the drawing that belongs to `cell`."""
    cx0, cy0, cx1, cy1 = cell
    sub = arr[cy0:cy1, cx0:cx1]
    ink = sub.min(axis=2) <= INK
    lab, step, n = components(ink)
    if n == 0:
        raise ValueError('empty cell')
    h, w = ink.shape
    areas = np.bincount(lab.ravel(), minlength=n + 1)
    areas[0] = 0
    main = int(areas.argmax())
    keep = np.zeros(n + 1, bool)
    mx = np.nonzero((lab == main).any(axis=0))[0]
    my = np.nonzero((lab == main).any(axis=1))[0]
    mcx, mcy = (mx.min() + mx.max()) / 2, (my.min() + my.max()) / 2
    for i in range(1, n + 1):
        if i == main:
            keep[i] = True
            continue
        if areas[i] < 0.02 * areas[main]:
            continue  # speck
        ys, xs = np.nonzero(lab == i)
        # a piece of a neighbour touches the cell border and sits mostly outside the main drawing's centre
        touches = xs.min() == 0 or ys.min() == 0 or xs.max() == lab.shape[1] - 1 or ys.max() == lab.shape[0] - 1
        far = abs(xs.mean() - mcx) > lab.shape[1] * 0.3 or abs(ys.mean() - mcy) > lab.shape[0] * 0.3
        if touches and far:
            continue
        # a smallish piece sitting in the outer band of the cell is the tip of a neighbour drawing
        # (the grid is never exact), e.g. a giraffe's head poking into the cell above
        fy, fx = ys.mean() / lab.shape[0], xs.mean() / lab.shape[1]
        if areas[i] < 0.25 * areas[main] and (min(fy, 1 - fy) < 0.22 or min(fx, 1 - fx) < 0.22):
            continue
        keep[i] = True
    full = np.kron(keep[lab], np.ones((step, step), bool))[:h, :w] & ink
    ys, xs = np.nonzero(full)
    return cx0 + xs.min(), cy0 + ys.min(), cx0 + xs.max() + 1, cy0 + ys.max() + 1


def make_alpha(rgb):
    """Flood-fill the outer near-white from the edges; soft alpha on the boundary ring."""
    h, w, _ = rgb.shape
    white = rgb.min(axis=2) > FLOOD
    bg = np.zeros((h, w), bool)
    st = [(y, x) for y in (0, h - 1) for x in range(w) if white[y, x]] + [(y, x) for x in (0, w - 1) for y in range(h) if white[y, x]]
    for y, x in st:
        bg[y, x] = True
    while st:
        y, x = st.pop()
        for ny, nx in ((y+1, x), (y-1, x), (y, x+1), (y, x-1)):
            if 0 <= ny < h and 0 <= nx < w and white[ny, nx] and not bg[ny, nx]:
                bg[ny, nx] = True
                st.append((ny, nx))
    ring = bg.copy()
    for _ in range(2):
        d = ring.copy()
        d[1:] |= ring[:-1]; d[:-1] |= ring[1:]; d[:, 1:] |= ring[:, :-1]; d[:, :-1] |= ring[:, 1:]
        ring = d
    ring &= ~bg
    alpha = np.ones((h, w), float)
    alpha[bg] = 0
    mn = rgb.min(axis=2).astype(float)
    soft = np.clip((252 - mn) / (252 - 205), 0, 1)
    alpha[ring] = soft[ring]
    out = rgb.astype(float)
    r = ring & (alpha > 0.02)
    a = alpha[r][:, None]
    out[r] = np.clip((out[r] - 255 * (1 - a)) / a, 0, 255)  # remove the white contamination
    return np.dstack([np.clip(out, 0, 255), alpha * 255]).astype(np.uint8)


def slice_sheet(a):
    names = a.names.split(',')
    if len(names) != a.cols * a.rows:
        sys.exit(f'{len(names)} names for a {a.cols}x{a.rows} grid')
    im = Image.open(a.sheet).convert('RGB')
    arr = np.asarray(im)
    H, W, _ = arr.shape
    cw, ch = W / a.cols, H / a.rows
    outdir = Path(a.out) / a.group
    outdir.mkdir(parents=True, exist_ok=True)
    made = []
    for i, name in enumerate(names):
        if name == "_":
            continue
        dest = outdir / f'{name}.webp'
        if dest.exists() and not a.force:
            print(f'SKIP {dest} exists (use --force)')
            continue
        r, c = divmod(i, a.cols)
        cell = (round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch))
        x0, y0, x1, y1 = find_bbox(arr, cell)
        m = round(0.025 * max(x1 - x0, y1 - y0))
        # never pad beyond the cell (would pull in neighbours)
        bx0, by0, bx1, by1 = max(x0 - m, cell[0]), max(y0 - m, cell[1]), min(x1 + m, cell[2]), min(y1 + m, cell[3])
        rgba = Image.fromarray(make_alpha(arr[by0:by1, bx0:bx1]), 'RGBA')
        side = max(rgba.size)
        sq = Image.new('RGBA', (side, side), (255, 255, 255, 0))
        sq.paste(rgba, ((side - rgba.width) // 2, (side - rgba.height) // 2))
        sq = sq.resize((SIZE, SIZE), Image.LANCZOS)
        sq.save(dest, 'WEBP', quality=86, method=6)
        made.append(dest)
        print(f'{dest}: {SIZE}x{SIZE} bbox=({x0},{y0},{x1},{y1}) cell={cell} {dest.stat().st_size // 1024}KB')
    return made


def contact(out, files, cols=9, tile=160):
    files = [Path(f) for f in files]
    rows = -(-len(files) // cols)
    from PIL import ImageDraw
    sheet = Image.new('RGB', (cols * tile, rows * (tile + 14)), (128, 128, 128))
    d = ImageDraw.Draw(sheet)
    for i, f in enumerate(files):
        im = Image.open(f).convert('RGBA').resize((tile - 6, tile - 6), Image.LANCZOS)
        x, y = (i % cols) * tile, (i // cols) * (tile + 14)
        sheet.paste(im, (x + 3, y + 14), im)
        d.text((x + 3, y + 1), f.stem, fill=(255, 255, 255))
    sheet.save(out)
    print(f'contact sheet {out}: {len(files)} images')


if __name__ == '__main__':
    if len(sys.argv) > 1 and sys.argv[1] == '--contact':
        contact(sys.argv[2], sys.argv[3:])
    else:
        p = argparse.ArgumentParser()
        p.add_argument('sheet'); p.add_argument('cols', type=int); p.add_argument('rows', type=int)
        p.add_argument('group'); p.add_argument('names')
        p.add_argument('--out', default='public/visuals/vocab'); p.add_argument('--force', action='store_true')
        slice_sheet(p.parse_args())
