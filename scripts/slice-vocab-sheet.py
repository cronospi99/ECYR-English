#!/usr/bin/env python3
"""Slice an AI-generated sheet of vocabulary illustrations into transparent 512px WebP files.

Usage:
  python3 scripts/slice-vocab-sheet.py SHEET.png COLS ROWS GROUP name1,name2,... [--out public/visuals/vocab] [--force] [--auto --grow N]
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
CELL_INK = 215  # grid mode: threshold used to find the drawing and its neighbours' tips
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
    ink = sub.min(axis=2) <= CELL_INK  # stricter than INK: the pale sticker halo must not glue neighbours together
    lab, step, n = components(ink, grow=0)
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
        if areas[i] < 0.003 * areas[main]:
            continue  # speck
        ys, xs = np.nonzero(lab == i)
        touches = xs.min() == 0 or ys.min() == 0 or xs.max() == lab.shape[1] - 1 or ys.max() == lab.shape[0] - 1
        # a small piece touching the cell border is the tip of a neighbour drawing (the grid is never
        # exact), e.g. a giraffe's head poking into the cell above. Small pieces inside (sparkles) stay.
        if touches and areas[i] < 0.25 * areas[main]:
            continue
        far = abs(xs.mean() - mcx) > lab.shape[1] * 0.3 or abs(ys.mean() - mcy) > lab.shape[0] * 0.3
        if touches and far:
            continue
        keep[i] = True
    full = np.kron(keep[lab], np.ones((step, step), bool))[:h, :w] & ink
    ys, xs = np.nonzero(full)
    box = (cx0 + xs.min(), cy0 + ys.min(), cx0 + xs.max() + 1, cy0 + ys.max() + 1)
    return box, ~np.kron(keep[lab], np.ones((step, step), bool))[:h, :w]  # box, pixels of dropped pieces


def make_alpha(rgb):
    """Flood-fill the outer near-white from the edges; soft alpha on the boundary ring."""
    h, w, _ = rgb.shape
    white = rgb.min(axis=2) > FLOOD
    bg = np.zeros((h, w), bool)
    bg[0, :] = white[0, :]; bg[-1, :] = white[-1, :]; bg[:, 0] = white[:, 0]; bg[:, -1] = white[:, -1]
    while True:  # propagate the background inward through near-white pixels
        d = bg.copy()
        d[1:] |= bg[:-1]; d[:-1] |= bg[1:]; d[:, 1:] |= bg[:, :-1]; d[:, :-1] |= bg[:, 1:]
        d &= white
        if (d == bg).all():
            break
        bg = d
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


def emit(arr, bbox, bounds, dest, other=None):
    """Crop bbox (+margin, never beyond `bounds`), make it transparent, square, 512, save."""
    x0, y0, x1, y1 = bbox
    m = round(0.025 * max(x1 - x0, y1 - y0))
    bx0, by0, bx1, by1 = max(x0 - m, bounds[0]), max(y0 - m, bounds[1]), min(x1 + m, bounds[2]), min(y1 + m, bounds[3])
    crop = arr[by0:by1, bx0:bx1].copy()
    if other is not None:  # whiten pixels that belong to neighbouring drawings
        crop[other[by0:by1, bx0:bx1]] = 255
    rgba = Image.fromarray(make_alpha(crop), 'RGBA')
    side = max(rgba.size)
    sq = Image.new('RGBA', (side, side), (255, 255, 255, 0))
    sq.paste(rgba, ((side - rgba.width) // 2, (side - rgba.height) // 2))
    sq = sq.resize((SIZE, SIZE), Image.LANCZOS)
    sq.save(dest, 'WEBP', quality=86, method=6)
    print(f'{dest}: {SIZE}x{SIZE} bbox=({x0},{y0},{x1},{y1}) {dest.stat().st_size // 1024}KB')


def emit_cell(arr, cell, dest):
    box, dropped = find_bbox(arr, cell)
    other = np.zeros(arr.shape[:2], bool)
    other[cell[1]:cell[3], cell[0]:cell[2]] = dropped  # neighbour tips / specks inside the cell: whiten
    emit(arr, box, cell, dest, other=other)


def auto_boxes(arr, grow, min_frac=0.04):
    """Drawings as connected components of the whole sheet, in reading order (rows may be short/centred)."""
    ink = arr.min(axis=2) <= INK
    lab, step, n = components(ink, grow=grow)
    areas = np.bincount(lab.ravel(), minlength=n + 1)
    areas[0] = 0
    big = [i for i in range(1, n + 1) if areas[i] >= min_frac * areas.max()]
    full = np.kron(lab, np.ones((step, step), int))[: ink.shape[0], : ink.shape[1]]
    boxes = []
    for i in big:
        ys, xs = np.nonzero((full == i) & ink)
        boxes.append((i, (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)))
    # reading order: cluster by vertical centre, then left to right
    boxes.sort(key=lambda b: (b[1][1] + b[1][3]) / 2)
    med_h = float(np.median([b[1][3] - b[1][1] for b in boxes]))
    rows, cur = [], [boxes[0]]
    for b in boxes[1:]:
        if abs((b[1][1] + b[1][3]) / 2 - np.mean([(c[1][1] + c[1][3]) / 2 for c in cur])) < 0.45 * med_h:
            cur.append(b)
        else:
            rows.append(cur); cur = [b]
    rows.append(cur)
    ordered = [b for r in rows for b in sorted(r, key=lambda b: b[1][0])]
    return ordered, full, [len(r) for r in rows]


def slice_sheet(a):
    names = a.names.split(',')
    im = Image.open(a.sheet).convert('RGB')
    arr = np.asarray(im)
    H, W, _ = arr.shape
    outdir = Path(a.out) / a.group
    outdir.mkdir(parents=True, exist_ok=True)

    def dest_of(name):
        d = outdir / f'{name}.webp'
        if d.exists() and not a.force:
            print(f'SKIP {d} exists (use --force)')
            return None
        return d

    if a.auto:
        ordered, full, rowlens = auto_boxes(arr, a.grow)
        print(f'auto: {len(ordered)} drawings, rows {rowlens}, expected {len(names)}')
        if len(ordered) != len(names):
            sys.exit('count mismatch: tune --grow or use the grid mode')
        for (i, bbox), name in zip(ordered, names):
            if name == '_' or (d := dest_of(name)) is None:
                continue
            emit(arr, bbox, (0, 0, W, H), d, other=(full != i) & (full > 0))
        return
    if a.rowcounts:  # irregular grid: e.g. 3,3,2 = three rows with 3, 3 and 2 drawings (each row split evenly)
        rc = [int(v) for v in a.rowcounts.split(',')]
        if sum(rc) != len(names):
            sys.exit(f'{len(names)} names for rowcounts {rc}')
        k = 0
        for r, n in enumerate(rc):
            for c in range(n):
                name, k = names[k], k + 1
                if name == '_' or (d := dest_of(name)) is None:
                    continue
                cell = (round(c * W / n), round(r * H / len(rc)), round((c + 1) * W / n), round((r + 1) * H / len(rc)))
                emit_cell(arr, cell, d)
        return
    if a.cols * a.rows != len(names):
        sys.exit(f'{len(names)} names for a {a.cols}x{a.rows} grid')
    cw, ch = W / a.cols, H / a.rows
    for i, name in enumerate(names):
        if name == '_' or (d := dest_of(name)) is None:
            continue
        r, c = divmod(i, a.cols)
        cell = (round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch))
        emit_cell(arr, cell, d)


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
        p.add_argument('--auto', action='store_true', help='irregular sheet: detect drawings as connected components (COLS/ROWS ignored)')
        p.add_argument('--rowcounts', help='irregular rows split evenly, e.g. 3,3,2 (COLS/ROWS ignored)')
        p.add_argument('--grow', type=int, default=2, help='auto mode: gap (in 4px steps x2) merged into one drawing')
        slice_sheet(p.parse_args())
