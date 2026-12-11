"""Cuts a fighter spritesheet laid out as a grid (any columns x rows, no labels) into a strip of
named frames with a transparent background, all at the same scale and aligned on the feet.

The backdrop can be a flat colour or a baked "transparency" checkerboard: whatever is plain
(low saturation) or matches the border colours and is connected to the cell's edges goes away.

usage: python scripts/sprites/cut_grid.py <sheet> <fighter-id> <cols> <rows> <name,name,...>
       (use - for a cell to skip; names: idle walk run jump defend attack heavy special charge
        hurt down win land)
writes public/media/arena/sheets/<id>.webp and updates src/games/arena/sheets.ts
"""
import json, os, re, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# Height of the standing pose in the game, in backing pixels (the arena canvas is 2x its logical size).
TARGET_H = 164


def backdrop(img):
    a = img.astype(int)
    mx, mn = a.max(-1), a.min(-1)
    border = np.concatenate([a[0], a[-1], a[:, 0], a[:, -1]])
    # The backdrop's own colours (one flat colour, or the two squares of a checkerboard).
    cols, counts = np.unique(border // 4 * 4, axis=0, return_counts=True)
    refs = cols[np.argsort(-counts)[:3]] + 2
    dist = np.min([np.linalg.norm(a - r, axis=-1) for r in refs], axis=0)
    plain = ((mx - mn) < 24) & (mn > 165)
    # Textured grey backdrops: greyish pixels about as bright as the border.
    bright = a.mean(-1)
    bb = np.concatenate([bright[0], bright[-1], bright[:, 0], bright[:, -1]])
    lo, hi = np.percentile(bb, 3) - 12, np.percentile(bb, 97) + 12
    # Includes the soft darker halo some sheets paint around the figures (outlines stay: they are darker).
    grey = ((mx - mn) < 30) & (bright > max(lo - 70, 78)) & (bright < hi)
    like = plain | (dist < 40) | grey
    if os.environ.get('GLOW'):
        # Pale glow painted around a figure (halos of light) goes with the backdrop.
        like |= (mn > 140) & ((mx - mn) < 140) & (a.mean(-1) > 185)
    lab, _ = ndimage.label(like)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bg = np.isin(lab, list(edge))
    # Pockets enclosed by a figure: only when they really are the backdrop's exact colours
    # (light parts of clothes are close to white but not the same squares).
    exact = dist < 9
    for i in set(np.unique(lab)) - edge - {0}:
        m = lab == i
        if m.sum() > 150 and (exact[m].mean() > 0.85 or (grey[m].mean() > 0.95 and abs(bright[m].mean() - np.median(bb)) < 18 and m.sum() > 400)):
            bg |= m
    bg |= ndimage.binary_dilation(bg, iterations=1) & ((mx - mn) < 30) & (mn > 140)
    return bg


def main(path, fid, cols, rows, names):
    im = Image.open(path).convert('RGB')
    W, H = im.size
    cw, ch = W // cols, H // rows
    arr = np.asarray(im)
    fg = ~backdrop(arr)
    lab, n = ndimage.label(fg)
    # Figures that touch each other across a grid line (a staff reaching the next drawing) are
    # split along that line; a figure that only spills a little over keeps its whole body.
    cellmap = (np.arange(H)[:, None] // ch).clip(0, rows - 1) * cols + (np.arange(W)[None, :] // cw).clip(0, cols - 1)
    nxt = n
    for i in range(1, n + 1):
        m = lab == i
        cnt = np.bincount(cellmap[m], minlength=cols * rows)
        if cnt.sum() < 60:
            continue
        if cnt.max() < cnt.sum() * 0.8:
            for c in np.nonzero(cnt > cnt.sum() * 0.08)[0][1:]:
                nxt += 1
                lab[m & (cellmap == c)] = nxt
    n = nxt
    fg = lab > 0
    objs = ndimage.find_objects(lab)
    sizes = ndimage.sum(fg, lab, range(1, n + 1))
    centers = ndimage.center_of_mass(fg, lab, range(1, n + 1))
    owner = {}
    for i in range(n):
        if objs[i] is None or sizes[i] < 60:
            continue
        cy, cx = centers[i]
        owner.setdefault(int(cy // ch) * cols + int(cx // cw), []).append(i + 1)
    frames = []
    for k, name in enumerate(names):
        if name == '-' or k not in owner:
            continue
        ids = owner[k]
        big = max(sizes[i - 1] for i in ids)
        ids = [i for i in ids if sizes[i - 1] > big * 0.004]
        # Small pieces far from the figure are strays from a neighbouring drawing.
        main_i = max(ids, key=lambda i: sizes[i - 1])
        my, mx_ = objs[main_i - 1]
        pad = (mx_.stop - mx_.start) * 0.25
        ids = [i for i in ids if sizes[i - 1] > big * 0.05 or (objs[i - 1][1].start < mx_.stop + pad and objs[i - 1][1].stop > mx_.start - pad)]
        y0 = min(objs[i - 1][0].start for i in ids)
        y1 = max(objs[i - 1][0].stop for i in ids)
        x0 = min(objs[i - 1][1].start for i in ids)
        x1 = max(objs[i - 1][1].stop for i in ids)
        mask = np.isin(lab[y0:y1, x0:x1], ids)
        # Shave the grey fringe left from the backdrop's halo (the dark outline itself stays).
        sub = arr[y0:y1, x0:x1].astype(int)
        greyish = ((sub.max(-1) - sub.min(-1)) < 30) & (sub.mean(-1) > 72)
        for _ in range(3):
            mask &= ~(mask & ~ndimage.binary_erosion(mask) & greyish)
        mask = ndimage.binary_opening(mask, iterations=1) | (mask & ~greyish)
        if os.environ.get('GLOW'):
            # Pale halo patches on the outside of the figure (outlined parts like wings stay).
            pale = mask & (sub.min(-1) > 95) & (sub.mean(-1) > 155)
            outside = ndimage.binary_dilation(~mask, iterations=2)
            plab, pn = ndimage.label(pale)
            for j in range(1, pn + 1):
                pm = plab == j
                if (pm & outside).sum() > pm.sum() * 0.08:
                    mask &= ~pm
            mask = ndimage.binary_opening(mask, iterations=1)
        rgba = np.dstack([arr[y0:y1, x0:x1], (mask * 255).astype(np.uint8)])
        ys, xs = np.nonzero(mask)
        bottom = ys.max()
        low = mask[max(0, bottom - int(ch * 0.08)):bottom + 1]
        fx = np.nonzero(low)[1]
        ox = fx.mean() if fx.size else xs.mean()
        if name in ('jump', 'down', 'hurt'):
            ox = (xs.min() + xs.max()) / 2
        frames.append((name, rgba, ox, bottom, xs.min(), xs.max(), ys.min()))
    idle = next(f for f in frames if f[0] == 'idle')
    s = TARGET_H / (idle[3] - idle[6])
    left = max(f[2] - f[4] for f in frames) + 3
    right = max(f[5] - f[2] for f in frames) + 3
    up = max(f[3] - f[6] for f in frames) + 3
    fw, fh = int(left + right), int(up + 3)
    out_w, out_h = round(fw * s), round(fh * s)
    strip = Image.new('RGBA', (out_w * len(frames), out_h))
    for k, (name, rgba, ox, bottom, *_rest) in enumerate(frames):
        frame = Image.new('RGBA', (fw, fh))
        frame.paste(Image.fromarray(rgba, 'RGBA'), (int(round(left - ox)), int(round(up - bottom))))
        frame = frame.resize((out_w, out_h), Image.LANCZOS)
        a = np.asarray(frame).copy()
        a[..., 3] = np.where(a[..., 3] > 110, 255, 0)
        strip.paste(Image.fromarray(a, 'RGBA'), (k * out_w, 0))
    os.makedirs(os.path.join(ROOT, 'public/media/arena/sheets'), exist_ok=True)
    strip.save(os.path.join(ROOT, f'public/media/arena/sheets/{fid}.webp'), lossless=True, quality=100, method=6)
    meta = {'w': out_w, 'h': out_h, 'ox': round(float(left * s), 1), 'oy': round(float(up * s)), 'frames': [f[0] for f in frames]}
    ts = os.path.join(ROOT, 'src/games/arena/sheets.ts')
    data = {}
    if os.path.exists(ts):
        m = re.search(r'= (\{.*\});', open(ts).read(), re.S)
        if m:
            data = json.loads(m.group(1))
    data[fid] = meta
    open(ts, 'w').write(
        '/** Generated by scripts/sprites/cut_grid.py: frame size, foot point and frame names of each fighter strip (backing pixels). */\n'
        'export interface SheetMeta {\n  w: number;\n  h: number;\n  ox: number;\n  oy: number;\n  frames: string[];\n}\n'
        f'export const SHEETS: Record<string, SheetMeta> = {json.dumps(data, indent=2)};\n')
    print(fid, meta)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5].split(','))
