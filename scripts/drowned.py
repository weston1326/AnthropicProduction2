"""Builds La Llorona's face, hands and the children's shoes: public/models/llorona.bin and src/bath/face.json.

Her face is one AI picture (public/models/llorona.jpg). A network reads the direction of every bit of skin out of it, and this
script turns that into a solid face with the picture still fitting on it from the front.

    python scripts/drowned.py <metric3d.onnx or its saved .npz>

The network is onnx/model.onnx of huggingface.co/onnx-community/metric3d-vit-large (CC0). Needs numpy, scipy, scikit-image, Pillow
and onnxruntime. Centimetres, x to her left, y up, z out of her face, origin between the ears.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from skimage.draw import polygon2mask

from sculpt import bell, cap, chain, cut, ell, finish, hand, mix, noise, pack, ridge, smin, srgb

ROOT = Path(__file__).resolve().parent.parent
PICTURE = ROOT / 'public/models/llorona.jpg'
PX, X0, Y0 = 101.2, 833, 955  # picture pixels per centimetre, and the pixel between her ears. her.ts uses the same numbers
TIP = 10.5  # how far her nose sticks out


def directions(path):
    """What the network sees: (x right, y down, z away) of the skin, and how far away it is."""
    if path.endswith('.npz'):
        z = np.load(path)
        return z['n'], z['d']
    import onnxruntime

    im = Image.open(PICTURE).convert('RGB')
    x = np.asarray(im.resize((712, 896), Image.LANCZOS), np.float32).transpose(2, 0, 1)[None]
    d, n, _ = onnxruntime.InferenceSession(path, providers=['CPUExecutionProvider']).run(None, {'pixel_values': x})
    return n[0], d[0]


PIC = np.asarray(Image.open(PICTURE).convert('L'), np.float32) / 255
N, D = directions(sys.argv[1])
ST = 3  # every third pixel becomes a point
CELL = PIC.shape[1] / N.shape[2] * ST / PX


def outline(pts):
    """Inside of a shape drawn on the picture (at 819 pixels wide), on the grid of points."""
    k = N.shape[2] / 819
    return (polygon2mask(N.shape[1:], np.array([(y * k, x * k) for x, y in pts])) & (D < 1.6))[::ST, ::ST]


def solid(mask, deep):
    """Adds up the slopes: height of the skin in centimetres."""
    n = np.stack([gaussian_filter(c, 0.9)[::ST, ::ST] for c in N])
    nz = np.minimum(n[2], -0.17 * np.linalg.norm(n, axis=0))
    gx, gy = np.clip(n[0] / nz, -5, 5) * CELL, np.clip(n[1] / nz, -5, 5) * CELL
    idx = -np.ones(mask.shape, int)
    idx[mask] = np.arange(mask.sum())
    a = np.concatenate([idx[:, :-1].ravel(), idx[:-1].ravel()])
    b = np.concatenate([idx[:, 1:].ravel(), idx[1:].ravel()])
    g = np.concatenate([((gx[:, :-1] + gx[:, 1:]) / 2).ravel(), ((gy[:-1] + gy[1:]) / 2).ravel()])
    ok = (a >= 0) & (b >= 0)
    a, b, g = a[ok], b[ok], g[ok]
    k = np.arange(len(a))
    M = coo_matrix((np.r_[-np.ones(len(a)), np.ones(len(a))], (np.r_[k, k], np.r_[a, b])), (len(a), mask.sum())).tocsr()
    L = (M.T @ M).tolil()
    L[0, 0] += 1e-3
    out = np.full(mask.shape, np.nan)
    out[mask] = spsolve(L.tocsc(), M.T @ g) * deep
    return out


def grid(mask):
    ys, xs = np.nonzero(mask)
    step = PIC.shape[1] / N.shape[2] * ST
    return (xs * step - X0) / PX, (Y0 - ys * step) / PX


def sheet(mask, z, back):
    """Triangles over the mask, and a rim that runs back from its edge so that nobody looks behind the face."""
    idx = -np.ones(mask.shape, int)
    idx[mask] = np.arange(mask.sum())
    a, b, c, d = idx[:-1, :-1], idx[:-1, 1:], idx[1:, :-1], idx[1:, 1:]
    ok = (a >= 0) & (b >= 0) & (c >= 0) & (d >= 0)
    tri = np.concatenate([np.stack([a[ok], c[ok], b[ok]], 1), np.stack([b[ok], c[ok], d[ok]], 1)])
    x, y = grid(mask)
    pos = np.stack([x, y, z[mask]], 1)
    e = np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]])
    key = np.sort(e, 1)
    _, first, n = np.unique(key[:, 0] * len(pos) + key[:, 1], return_index=True, return_counts=True)
    rim = e[first[n == 1]]
    ring = np.unique(rim)
    for _ in range(8):  # the grid leaves steps along her jaw
        near = np.zeros_like(pos)
        np.add.at(near, rim[:, 0], pos[rim[:, 1]])
        np.add.at(near, rim[:, 1], pos[rim[:, 0]])
        pos[ring] = 0.5 * pos[ring] + 0.25 * near[ring]
    last = {v: v for v in ring}
    mid = pos[ring].mean(0)
    for far, shrink in back:
        new = pos[ring].copy()
        new[:, :2] = mid[:2] + (new[:, :2] - mid[:2]) * shrink
        new[:, 2] -= far
        at = {v: len(pos) + i for i, v in enumerate(ring)}
        pos = np.concatenate([pos, new])
        p, q = np.array([last[v] for v in rim[:, 0]]), np.array([last[v] for v in rim[:, 1]])
        r, s = np.array([at[v] for v in rim[:, 0]]), np.array([at[v] for v in rim[:, 1]])
        tri = np.concatenate([tri, np.stack([p, r, q], 1), np.stack([q, r, s], 1)])
        last = at
    w = np.cross(pos[tri[:, 1]] - pos[tri[:, 0]], pos[tri[:, 2]] - pos[tri[:, 0]])
    nrm = np.zeros_like(pos)
    for i in range(3):
        np.add.at(nrm, tri[:, i], w)
    return pos, nrm / np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9), tri


def look(x, y, img):
    """The picture (or something as large) at a point of the face."""
    return map_coordinates(img, [Y0 - y * PX, x * PX + X0], order=1, mode='nearest')


def step(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


JAW = [(104, 560), (112, 620), (132, 700), (162, 775), (212, 848), (272, 905), (340, 940), (410, 950), (480, 940), (548, 905), (604, 852), (652, 778), (686, 700), (710, 620), (716, 560)]
FACE = [(410, 0), (320, 0), (235, 20), (165, 66), (118, 138), (90, 225), (72, 325), (66, 420), (80, 500), *JAW, (738, 500), (752, 420), (746, 325), (730, 225), (702, 138), (655, 66), (585, 20), (500, 0)]  # her skin and the first of her hair

soft = gaussian_filter(PIC, 5)
hole = np.zeros_like(PIC)  # the sockets and the gap between the lips: black in the picture
yy, xx = np.mgrid[: PIC.shape[0], : PIC.shape[1]]
S = PIC.shape[1] / 819
for cx, cy, rx, ry in ((257, 404, 74, 38), (566, 404, 74, 38), (410, 740, 96, 20)):
    inside = ((xx / S - cx) / rx) ** 2 + ((yy / S - cy) / ry) ** 2 < 1
    hole = np.maximum(hole, inside * step(0.115, 0.055, soft))
hole = gaussian_filter(hole, 4)


def face():
    m = outline(FACE)
    z = solid(m, 2.0)  # through a long lens the network takes a face for flatter than it is
    x, y = grid(m)
    z[m] -= 0.03 * np.clip(np.abs(x) - 1, 0, 9) ** 2
    z += TIP - np.nanmax(z[int(520 * S / PIC.shape[0] * m.shape[0]) : int(600 * S / PIC.shape[0] * m.shape[0]), m.shape[1] // 2 - 8 : m.shape[1] // 2 + 8])
    h = look(x, y, hole)
    z[m] -= np.where(y > 0, 2.6, 1.3) * h
    flat = z.copy()
    pos, nrm, tri = sheet(m, z, [(0.5, 0.995), (2.0, 0.97), (5.0, 0.9), (9.0, 0.8)])
    x, y = pos[:, 0], pos[:, 1]
    # how far each point goes along when her jaw drops: nothing above the gap, everything below it, less and less toward the ears
    gap = -5.4 - 0.05 * x**2
    wide = 0.1 + 0.9 * np.clip(np.abs(x) - 2.0, 0, 9)
    jaw = step(-wide, wide, gap - y) * (1 - 0.75 * step(3.2, 6.6, np.abs(x)))
    air = 1 - 0.97 * look(x, y, hole)
    # toward the edge it goes dark, in tongues, so that her hair seems to grow out of it
    n = len(grid(m)[0])
    lit = np.zeros(len(pos))
    edge = distance_transform_edt(np.pad(m, 1))[1:-1, 1:-1][m] * CELL
    lit[:n] = np.maximum(step(0.15, 1.5, edge + 0.9 * noise(np.stack([x, y, 0 * x], 1)[:n] / (0.35, 1.3, 1), 91)), step(-0.5, -2.5, y[:n]))
    # the underside of her jaw is skin too, less and less of it in the light
    lit[n:] = step(-2.5, -5.0, y[n:])
    air[n:] *= np.repeat([0.7, 0.5, 0.35, 0.2], (len(pos) - n) // 4)
    return (pos, nrm, tri, air, np.stack([jaw, lit, 0 * jaw], 1)), flat, m


def neck(p):
    """A long thin neck, every string of it showing."""
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    m = np.stack([np.abs(x), y, z], -1)
    d = cap(p, (0, -4, -2.6), (0, -27, -4.4), 4.3, 4.6)
    d = smin(d, cap(m, (5.0, -4.5, -2.4), (0.9, -25, 1.7), 0.7, 0.9), 1.0)
    d = smin(d, chain(p, [(0, -10.5, 0.0, 0.9), (0, -14.0, 0.45, 1.05), (0, -27, -0.7, 1.0)], 0.5), 1.2)
    d = d + 0.09 * (0.28 - ridge(np.stack([x * 0.12, y * 0.75, z * 0.12], -1), 66)) + 0.05 * noise(p / 0.8, 67)
    return d, 0 * d


def trace(pts, z, m, snap):
    """A line drawn on the picture, laid onto the skin. `snap` pulls it into the dark streak it follows."""
    p = np.array(pts, float) * S
    along = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    t = np.linspace(0, along[-1], max(12, int(along[-1] / 14)))
    q = np.stack([np.interp(t, along, p[:, i]) for i in (0, 1)], 1)
    if snap:
        thin = gaussian_filter(PIC, 2) - gaussian_filter(PIC, 14)
        off = 0.0
        for i in range(len(q)):
            d = np.arange(-16, 17)
            v = map_coordinates(thin, [np.full(33, q[i, 1]), q[i, 0] + d], order=1)
            off = 0.6 * off + 0.4 * d[np.argmin(v + 0.0012 * np.abs(d - off))]
            q[i, 0] += off
    else:
        q[:, 0] = gaussian_filter(q[:, 0] + 7 * np.sin(t / 47 + p[0, 0]) + 4 * np.sin(t / 19 + p[1, 0]), 1.5)
    filled = np.where(np.isnan(z), np.nanmin(z), z)
    step_ = PIC.shape[1] / N.shape[2] * ST
    deep = map_coordinates(filled, [q[:, 1] / step_, q[:, 0] / step_], order=1)
    return [[round(float(a), 3) for a in r] for r in np.stack([(q[:, 0] - X0) / PX, (Y0 - q[:, 1]) / PX, deep], 1)]


TEARS = [
    [(192, 440), (184, 500), (186, 560), (192, 620), (206, 690), (222, 760), (238, 830)],
    [(222, 448), (214, 510), (212, 570), (224, 640), (240, 730), (246, 800)],
    [(262, 440), (262, 500), (256, 570), (252, 650), (250, 720)],
    [(572, 440), (571, 510), (573, 590), (577, 670), (580, 760), (590, 830)],
    [(614, 440), (616, 500), (622, 560), (610, 620), (604, 690)],
    [(652, 452), (652, 510), (653, 565)],
]
WISPS = [
    [(330, 22), (282, 90), (238, 180), (196, 290), (160, 400), (146, 520), (160, 640), (150, 740)],
    [(342, 24), (300, 100), (262, 200), (212, 300), (172, 420), (170, 540), (182, 650)],
    [(470, 24), (520, 100), (566, 200), (622, 310), (668, 430), (676, 560), (650, 690), (622, 790)],
    [(440, 20), (458, 100), (448, 190), (466, 280), (500, 360), (486, 470), (512, 590), (498, 690), (536, 800), (528, 880)],
    [(484, 26), (540, 110), (590, 220), (640, 330), (680, 460), (690, 580)],
]


def shoe(p):
    """A child's strap shoe, 14 cm long, toe toward +z."""
    p = p + 0.12 * np.stack([noise(p / 2.6, s) for s in (61, 62, 63)], -1)
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    sole = smin(ell(p, (0.15, 0.55, 3.4), (2.6, 1.0, 3.7)), ell(p, (0, 0.55, -3.9), (2.15, 1.0, 2.7)), 1.6)
    d = smin(ell(p, (0.12, 1.5, 3.2), (2.35, 2.0, 3.7)), ell(p, (0, 2.3, -3.4), (2.05, 3.1, 2.7)), 2.2)
    d = smin(d, sole, 0.25)
    d = cut(d, ell(p, (0, 5.4, -2.2), (1.62, 4.1, 3.5)), 0.25)
    d = smin(d, chain(p, [(-2.15, 2.2, 0.1, 0.3), (-1.3, 3.75, 0.55, 0.26), (0, 4.25, 0.7, 0.26), (1.3, 3.75, 0.55, 0.26), (2.15, 2.2, 0.1, 0.3)], 0.3), 0.12)
    d = d + 0.16 * bell(z, 2.6, 1.3) * np.clip(y - 1, 0, 1) * (0.3 - ridge(np.stack([x * 0.35, y * 0.5, z * 1.7], -1), 64)) + 0.05 * noise(p / 0.7, 65)
    return np.maximum(d, -y), np.clip((1.05 - y) / 0.2, 0, 1)


def paint_hand(pos, ao, bump, nail):
    """Skin that has been under water far too long: the colour of her forehead, blue where it is thin, dirt in every crease."""
    c = mix(np.tile(srgb('#a4a5a8'), (len(pos), 1)), srgb('#74797f'), 0.35 + 0.9 * noise(pos / 2.2, 51))
    c = mix(c, srgb('#6d6a85'), 0.9 * noise(pos / 1.3, 53) - 0.25)
    c = mix(c, srgb('#c9c9c6'), 0.55 * bump)
    c = mix(c, srgb('#2c2826'), -0.8 * bump)
    c = mix(c, srgb('#4b4550'), 0.6 * np.clip((pos[:, 1] - 18) / 5, 0, 1))
    return mix(c, mix(np.tile(srgb('#6a6570'), (len(pos), 1)), srgb('#221d1e'), 0.35 + noise(pos / 0.6, 52)), nail)


def paint_shoe(pos, ao, bump, sole):
    c = mix(np.tile(srgb('#4a3020'), (len(pos), 1)), srgb('#241610'), 0.4 + 0.9 * noise(pos / 1.7, 71))
    c = mix(c, srgb('#8a6a4a'), 0.6 * bump)
    c = mix(c, srgb('#15100c'), sole)
    return mix(c, srgb('#39332a'), 1.2 * np.clip((1.6 - pos[:, 1]) / 1.6, 0, 1) * (0.5 + noise(pos / 0.9, 72)))  # mud


HANDS = {
    # pressed flat on a pane of glass
    'flat': dict(curl=((3, 5, 3), (1, 4, 2), (2, 4, 3), (4, 7, 5)), spread=0.17, thumb=((3.5, 3.7, 0.5), (5.5, 6.7, 0.6), (6.6, 9.4, 0.45))),
    # lying on something
    'rest': dict(curl=((14, 24, 14), (17, 30, 18), (20, 34, 20), (24, 36, 22)), spread=0.06, thumb=((3.3, 4.2, 1.0), (4.6, 7.3, 1.7), (5.3, 9.9, 2.0))),
}

if __name__ == '__main__':
    parts = {}
    parts['face'], z, m = face()
    todo = {k: ((lambda p, o=o: hand(p, **o)), (-6.5, -7.4, -4.0), (9.0, 27.0, 9.0), -6.9) for k, o in HANDS.items()}
    todo['neck'] = (neck, (-7.5, -26.5, -9.5), (7.5, -2.0, 5.0), -26)
    for name, (f, lo, hi, end) in todo.items():
        pos, nrm, tri, ao, bump = finish(f, lo, hi, 0.13, lambda p: p[:, 1] > end)
        parts[name] = (pos, nrm, tri, ao, paint_hand(pos, ao, bump, f(pos.astype(np.float32))[1]))
    pos, nrm, tri, ao, bump = finish(shoe, (-3.4, -0.6, -7.4), (3.4, 6.6, 8.0), 0.11, lambda p: p[:, 1] > -9)
    parts['shoe'] = (pos, nrm, tri, ao, paint_shoe(pos, ao, bump, shoe(pos.astype(np.float32))[1]))
    out = ROOT / 'public/models/llorona.bin'
    out.write_bytes(pack(parts))
    lines = {'tears': [trace(p, z, m, True) for p in TEARS], 'wisps': [trace(p, z, m, False) for p in WISPS]}
    (ROOT / 'src/bath').mkdir(exist_ok=True)
    (ROOT / 'src/bath/face.json').write_text(json.dumps(lines))
    print({k: (len(v[0]), len(v[2])) for k, v in parts.items()}, out.stat().st_size // 1024, 'kB')
    f = parts['face'][0]
    tip = f[np.argmax(f[:, 2])]
    assert abs(tip[0]) < 0.6 and -3 < tip[1] < -1, f'her nose is not where the picture has it: {tip}'
    assert all(np.isfinite(v[0]).all() and v[2].max() < len(v[0]) for v in parts.values())
