"""Sculpts El Silbón's head and hands out of smooth distance fields and writes public/models/silbon.bin.

Centimetres, x to his left, y up, z out of his face, origin between the ears. Needs numpy, scipy and scikit-image.
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
from skimage.measure import marching_cubes

OUT = Path(__file__).resolve().parent.parent / 'public/models/silbon.bin'


def ell(p, c, r):
    q = (p - np.float32(c)) / np.float32(r)
    k = np.linalg.norm(q, axis=-1)
    return k * (k - 1) / np.maximum(np.linalg.norm(q / np.float32(r), axis=-1), 1e-6)


def cap(p, a, b, ra, rb):
    a, b = np.float32(a), np.float32(b)
    h = np.clip(((p - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)
    return np.linalg.norm(p - a - h[..., None] * (b - a), axis=-1) - (ra + (rb - ra) * h)


def chain(p, pts, k=0.4):
    """A limb through (x, y, z, radius) points."""
    d = None
    for a, b in zip(pts, pts[1:]):
        c = cap(p, a[:3], b[:3], a[3], b[3])
        d = c if d is None else smin(d, c, k)
    return d


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def cut(a, b, k):
    """Takes b out of a, with a soft rim."""
    return -smin(-a, b, k)


def noise(p, seed=0):
    """Smooth 3D noise, -1..1."""
    rng = np.random.default_rng(seed)
    grid = rng.uniform(-1, 1, (32, 32, 32)).astype(np.float32)
    i = np.floor(p).astype(int)
    f = p - i
    f = f * f * f * (f * (f * 6 - 15) + 10)
    out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = (f[..., 0] if a else 1 - f[..., 0]) * (f[..., 1] if b else 1 - f[..., 1]) * (f[..., 2] if c else 1 - f[..., 2])
                out = out + w * grid[(i[..., 0] + a) % 32, (i[..., 1] + b) % 32, (i[..., 2] + c) % 32]
    return out


def ridge(p, seed=0):
    """Sharp valleys between round folds, 0 at the valley."""
    return np.abs(noise(p, seed))


def bell(x, c, w):
    return np.exp(-(((x - c) / w) ** 2))


MOUTH = (0.0, -5.9, 10.5)
EYE = (3.1, 1.5, 7.1)


def dent(p, c, r, k):
    """A soft hollow (k > 0) or swelling (k < 0)."""
    q = (p - np.float32(c)) / np.float32(r)
    return k * np.exp(-(q * q).sum(-1))


def head(p):
    """Returns the distance and, for the paint, how much of each point is tooth."""
    # nobody's face is the same on both sides
    p = p + 0.3 * np.stack([noise(p / 8.5, s) for s in (1, 2, 3)], -1)
    x, y, z = p[..., 0] + 0.35 * bell(p[..., 1], -10, 4.5), p[..., 1], p[..., 2]
    p = np.stack([x, y, z], -1)
    m = np.stack([np.abs(x), y, z], -1)

    d = ell(p, (0, 5.0, -1.0), (7.0, 8.2, 9.2))
    d = smin(d, ell(p, (0, -1.8, 2.3), (5.7, 9.4, 6.7)), 2.2)
    jaw = chain(m, [(5.5, -2.6, -1.2, 0.8), (4.9, -7.9, 0.2, 0.95), (3.3, -10.9, 3.9, 0.8), (1.25, -12.5, 6.0, 0.8)], 0.9)
    d = smin(d, jaw, 1.9)
    d = smin(d, ell(p, (0, -11.3, 5.3), (1.5, 2.2, 1.9)), 2.4)
    d = smin(d, chain(m, [(3.3, -1.1, 7.9, 0.75), (5.3, -0.8, 5.7, 0.8), (6.3, -0.2, 2.0, 0.55), (6.5, 0.2, -1.0, 0.4)], 0.6), 1.5)
    d = smin(d, chain(m, [(0.7, 3.2, 8.5, 0.4), (2.9, 4.4, 8.5, 0.5), (4.9, 4.5, 6.6, 0.4), (5.9, 2.4, 4.9, 0.25), (5.7, 0.2, 4.9, 0.25)], 0.9), 1.9)

    # what is left when everything soft has dried up
    d = d + dent(m, (5.3, -5.0, 5.0), (2.3, 3.0, 3.6), 2.0)
    d = d + dent(m, (7.0, 5.0, 4.4), (2.2, 2.8, 3.0), 1.15)
    d = d + dent(m, (2.7, -3.3, 8.6), (0.9, 2.0, 1.8), 0.55)
    d = d + dent(p, (0, -9.2, 8.0), (2.2, 0.8, 1.8), 0.25)
    d = d + dent(m, (2.9, -10.4, 5.8), (1.0, 1.6, 1.8), 0.25)
    d = cut(d, ell(m, (3.1, 1.55, 9.7), (2.1, 1.8, 3.9)), 0.95)

    d = smin(d, ell(p, (0, 0.4, 7.0), (1.35, 3.6, 2.9)), 1.1)
    nose = chain(p, [(0, 3.4, 8.3, 0.34), (0, 1.2, 9.9, 0.3), (0, -1.6, 11.2, 0.3), (0.08, -2.35, 10.9, 0.26)], 0.5)
    nose = smin(nose, ell(m, (0.72, -2.3, 9.5), (0.2, 0.55, 1.0)), 0.5)
    d = smin(d, nose, 0.95)
    d = cut(d, ell(m, (0.5, -2.95, 10.2), (0.36, 1.0, 0.95)), 0.25)

    # dried lids round the eyeballs
    e = m - np.float32(EYE)
    lids = chain(m, [(1.5, 0.75, 8.0, 0.2), (2.3, 1.95, 8.4, 0.3), (3.5, 2.55, 8.2, 0.34), (4.75, 1.75, 6.8, 0.22)], 0.35)
    lids = smin(lids, chain(m, [(1.5, 0.75, 8.0, 0.18), (2.5, 0.2, 8.15, 0.24), (3.8, 0.55, 7.75, 0.26), (4.75, 1.75, 6.8, 0.2)], 0.35), 0.15)
    d = smin(d, lids, 0.45)
    d = cut(d, np.linalg.norm(e, axis=-1) - 1.27, 0.05)

    # lips pulled into a whistle
    u, w = x / 1.12, y - MOUTH[1]
    rho, th = np.hypot(u, w), np.arctan2(u, w)
    d = smin(d, cap(p, (0, MOUTH[1] - 0.5, 4.6), (0, MOUTH[1], 9.7), 3.7, 1.55), 1.3)
    d = cut(d, ell(p, (0, MOUTH[1], 11.0), (0.98, 0.76, 3.7)) + 0.16 * noise(np.stack([x * 1.3, y * 1.3, z * 0.1], -1), 24), 0.45)
    circle = np.stack([np.sin(th) * 3.1, np.cos(th) * 3.1, rho * 0.2], -1)
    pucker = 0.55 * ridge(circle * 1.6, 11) + 0.45 * ridge(circle * 2.9, 12)
    near = np.clip((rho - 0.75) / 0.5, 0, 1) * np.exp(-np.clip(rho - 1.5, 0, 9) / 1.9) * np.clip((z - 6) / 3, 0, 1)
    d = d + 0.75 * near * (0.28 - pucker)

    # folds that hang from the cheekbones, rings round the eyes, lines on the brow, lumps everywhere
    er, ea = np.hypot(e[..., 0] / 1.2, e[..., 1]), np.arctan2(e[..., 0], e[..., 1])
    crow = np.stack([np.sin(ea) * 2.6 + np.sign(x) * 7, np.cos(ea) * 2.6, er * 0.35], -1)
    d = d + 0.2 * bell(er, 2.9, 1.0) * np.clip((z - 3) / 3, 0, 1) * (0.3 - ridge(crow * 1.7, 13))
    hang = np.stack([x * 1.5, y * 0.17, z * 1.2], -1)
    d = d + 0.34 * bell(y, -4.6, 3.4) * np.clip((np.abs(x) - 2.0) / 1.6, 0, 1) * (0.28 - ridge(hang, 14))
    d = d + 0.18 * bell(y, 6.6, 1.9) * np.clip((z - 4) / 3, 0, 1) * (0.28 - ridge(np.stack([x * 0.16, y * 1.5, z * 0.16], -1), 15))
    d = d + 0.15 * noise(p / 2.1, 21) + 0.07 * noise(p / 0.9, 22) + 0.035 * noise(p / 0.42, 23)

    # a neck of strings
    neck = cap(p, (0, -6.0, -2.6), (0, -34, -6.0), 3.3, 3.1)
    neck = smin(neck, cap(m, (5.0, -4.4, -2.2), (0.6, -34, 0.6), 0.6, 0.7), 1.1)
    neck = smin(neck, chain(p, [(0, -12.0, 1.0, 0.9), (0, -14.5, 1.3, 1.2), (0, -34, -2.0, 1.0)], 0.5), 1.1)
    d = smin(d, neck + 0.08 * np.sin(y * 3.2) * bell(x, 0, 1.2) * np.clip(z, 0, 1), 1.3)

    teeth = None
    R = np.random.default_rng(5)
    for row, (ty, tall) in enumerate(((-4.95, 0.62), (-6.85, 0.5))):
        for i in range(-2, 3):
            if (row, i) == (1, 1):
                continue
            a = (i + (0.4 if row else 0)) * 0.25 + 0.03 * R.normal()
            c, s = np.cos(a), np.sin(a)
            o = np.float32((2.75 * s, ty + 0.1 * R.normal(), 5.9 + 2.75 * c))
            q = p - o
            q = np.stack([c * q[..., 0] - s * q[..., 2], q[..., 1], s * q[..., 0] + c * q[..., 2]], -1)
            q[..., 0] += 0.16 * R.normal() * q[..., 1]
            b = np.abs(q) - np.float32((0.17 + 0.03 * R.normal(), tall * (1 + 0.28 * R.normal()), 0.1))
            t = np.linalg.norm(np.maximum(b, 0), axis=-1) + np.minimum(b.max(-1), 0) - 0.1
            teeth = t if teeth is None else np.minimum(teeth, t)
    tooth = np.clip((d - teeth) / 0.12 + 0.5, 0, 1)
    return np.minimum(d, teeth), tooth


LONG = {1: (5.9, 3.9, 3.0), 2: (6.6, 4.4, 3.2), 3: (6.2, 4.1, 3.1), 4: (4.9, 3.0, 2.6)}
ROOT = {1: (2.75, 8.9, 0.0), 2: (0.95, 9.4, -0.25), 3: (-0.9, 9.1, -0.15), 4: (-2.6, 8.3, 0.2)}


def hand(p, curl, spread, thumb):
    """A right hand: fingers along +y, palm toward +z, thumb on +x. `curl` is the bend of the three joints of each finger."""
    p = p + 0.1 * np.stack([noise(p / 3.1, s) for s in (41, 42, 43)], -1)
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    d = cap(p, (0, -7, 0), (0, 0.2, 0), 1.55, 1.75)
    d = smin(d, ell(p, (0, 4.6, 0.35), (2.9, 5.2, 0.85)), 1.0)
    nails = None
    for i in range(1, 5):
        a = np.float32(ROOT[i])
        d = smin(d, chain(p, [(a[0] * 0.45, 0.5, -0.45, 0.45), (*(a * 0.98), 0.78)]), 0.75)  # the bones on the back of the hand
        side = spread * (2.4 - i)
        bend_, q = 0.0, a
        for j, l in enumerate(LONG[i]):
            bend_ += np.deg2rad(curl[i - 1][j])
            way = np.float32([np.sin(side) * np.cos(bend_), np.cos(side) * np.cos(bend_), np.sin(bend_)])
            e = q + way * l
            r = (0.74, 0.62, 0.52)[j]
            # knuckles thick, bone between them thin
            d = smin(d, chain(p, [(*q, r), (*(q + way * l * 0.42), r * 0.77), (*(q + way * l * 0.78), r * 0.76), (*e, (0.62, 0.52, 0.3)[j])], 0.35), 0.4)
            if j == 2:
                up = np.cross(np.cross(way, np.float32([0, 0, -1])), way)
                up = up / np.linalg.norm(up)
                n = cap(p, q + way * l * 0.62 + up * 0.3, q + way * (l + 1.9) + up * -0.05, 0.3, 0.1)
                nails = n if nails is None else np.minimum(nails, n)
            q = e
    t = [np.float32(v) for v in thumb]
    d = smin(d, chain(p, [(1.0, 1.2, 0.5, 0.95), (*t[0], 0.85), (*((t[0] + t[1]) / 2), 0.58), (*t[1], 0.72), (*t[2], 0.4)], 0.6), 0.9)
    w = (t[2] - t[1]) / np.linalg.norm(t[2] - t[1])
    nails = np.minimum(nails, cap(p, t[2] - w * 0.9 + np.float32([0.3, 0, -0.15]), t[2] + w * 1.5, 0.33, 0.1))
    # tendons, veins and creases
    d = d + 0.13 * np.clip(-z + 0.3, 0, 1) * bell(y, 4.5, 4.5) * (0.3 - ridge(np.stack([x * 1.25 + 0.2 * y * 0.3, y * 0.13, z * 0.3], -1), 44))
    d = d + 0.07 * (0.28 - ridge(np.stack([x * 0.5 + y * 0.35, y * 1.3 - x * 0.3, z * 0.6], -1), 45)) + 0.05 * noise(p / 0.55, 46)
    nail = np.clip((d - nails) / 0.1 + 0.5, 0, 1)
    return np.minimum(d, nails), nail


HANDS = {
    # hooked over an edge, every finger a little different
    'claw': dict(curl=((24, 46, 30), (18, 52, 34), (20, 50, 36), (14, 44, 30)), spread=0.12, thumb=((3.3, 4.4, 1.5), (4.6, 7.6, 3.0), (4.6, 10.2, 4.7))),
    # closed round the neck of the sack
    'fist': dict(curl=((66, 88, 46), (70, 90, 46), (72, 90, 48), (70, 86, 46)), spread=0.03, thumb=((3.2, 4.2, 1.7), (3.5, 7.2, 3.9), (1.0, 8.6, 5.2))),
}


def mesh(f, lo, hi, h, keep=None):
    """Marches a field; only the cells near the surface are worked out at full detail."""
    lo, hi = np.float32(lo), np.float32(hi)
    n = np.ceil((hi - lo) / h).astype(int) + 1
    step = 4
    c = np.ceil(n / step).astype(int) + 1
    axes = [lo[i] + np.arange(c[i]) * h * step for i in range(3)]
    P = np.stack(np.meshgrid(*axes, indexing='ij'), -1).astype(np.float32)
    coarse = np.concatenate([f(s.reshape(-1, 3))[0].reshape(s.shape[:-1]) for s in np.array_split(P, 12)])
    idx = np.stack(np.meshgrid(*[np.arange(k) / step for k in n], indexing='ij'), 0)
    vol = map_coordinates(coarse, idx, order=1).astype(np.float32)
    at = np.argwhere(np.abs(vol) < 1.1)
    q = lo + at * np.float32(h)
    fine = np.concatenate([f(s)[0] for s in np.array_split(q, max(1, len(q) // 400000))])
    vol[tuple(at.T)] = fine
    v, tri, _, _ = marching_cubes(vol, 0.0)
    return vol, v, tri


def finish(f, lo, hi, h, keep):
    vol, v, tri = mesh(f, lo, hi, h)
    lo = np.float32(lo)
    pos = lo + v * h
    # drop loose crumbs and whatever the hat hides
    ok = keep(pos)
    tri = tri[ok[tri].all(1)]
    used, inv = np.unique(tri, return_inverse=True)
    v, pos, tri = v[used], pos[used], inv.reshape(-1, 3)
    grad = np.stack(np.gradient(gaussian_filter(vol, 0.7)), -1)
    nrm = np.stack([map_coordinates(grad[..., i], v.T, order=1) for i in range(3)], -1)
    nrm /= np.maximum(np.linalg.norm(nrm, axis=1, keepdims=True), 1e-9)
    # how much open air each point sees
    R = np.random.default_rng(3)
    dirs = R.normal(size=(40, 3))
    dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
    ao = np.zeros(len(v))
    for r in dirs:
        w = np.where((nrm @ r)[:, None] > 0, r, -r)
        free = np.ones(len(v))
        for s in (0.35, 0.8, 1.5, 2.6, 4.2, 6.5):
            q = (v + (nrm * 0.12 + w * s) / h).T
            free = np.minimum(free, np.clip(0.5 + map_coordinates(vol, q, order=1, mode='nearest') / (0.28 * s), 0, 1))
        ao += free * np.abs(nrm @ r) * 2
    ao /= len(dirs)
    smooth = gaussian_filter(vol, 0.32 / h)
    bump = np.clip(map_coordinates(smooth, v.T, order=1) / 0.07, -1, 1)  # + on a ridge, - in a crease
    return pos, nrm, tri, np.clip(ao, 0, 1), bump


def srgb(h):
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)]) / 255


def mix(a, b, k):
    return a + (b - a) * np.clip(k, 0, 1)[:, None]


def paint(pos, ao, bump, tooth):
    """Grey parchment, black where it has sunk in."""
    spot = noise(pos / 2.6, 31) * 0.6 + noise(pos / 1.1, 32) * 0.4
    c = mix(np.tile(srgb('#a89f8e'), (len(pos), 1)), srgb('#7a6d5c'), 0.45 + 0.9 * spot)
    c = mix(c, srgb('#656a5f'), 1.5 * noise(pos / 3.7, 33) - 0.4)
    c = mix(c, srgb('#d3c9b3'), 0.7 * bump)
    c = mix(c, srgb('#2a201b'), -0.9 * bump)
    x, y, z = np.abs(pos[:, 0]), pos[:, 1], pos[:, 2]
    eye = np.hypot((x - EYE[0]) / 1.3, y - EYE[1])
    c = mix(c, srgb('#1b1412'), 0.85 * np.clip((2.3 - eye) / 1.3, 0, 1) * np.clip((z - 4) / 2, 0, 1))
    lip = np.hypot(pos[:, 0] / 1.12, y - MOUTH[1])
    c = mix(c, srgb('#4a322d'), 0.7 * np.clip((1.9 - lip) / 0.7, 0, 1) * np.clip((z - 9) / 1.2, 0, 1))
    c = mix(c, srgb('#0c0807'), np.clip((1.05 - lip) / 0.3, 0, 1) * np.clip((z - 5) / 2, 0, 1) * (1 - tooth))
    teeth = mix(np.tile(srgb('#94866a'), (len(pos), 1)), srgb('#2e2314'), 0.35 + 1.1 * noise(pos / 0.5, 34))
    return mix(c, teeth, tooth)


def paint_hand(pos, ao, bump, nail):
    c = mix(np.tile(srgb('#a1978a'), (len(pos), 1)), srgb('#6f6355'), 0.45 + 0.9 * noise(pos / 2.2, 51))
    c = mix(c, srgb('#d0c6b1'), 0.65 * bump)
    c = mix(c, srgb('#2a201b'), -0.9 * bump)
    c = mix(c, srgb('#2b211d'), 0.75 * np.clip((pos[:, 1] - 15.5) / 6, 0, 1))  # the finger ends have gone black
    return mix(c, mix(np.tile(srgb('#5b4c36'), (len(pos), 1)), srgb('#1c150f'), 0.4 + noise(pos / 0.6, 52)), nail)


def pack(parts):
    """A JSON line with the sizes, then the numbers themselves."""
    info, blob = {}, b''
    for name, (pos, nrm, tri, ao, col) in parts.items():
        lo, size = pos.min(0), np.ptp(pos, axis=0).max()
        q = np.round((pos - lo) / size * 65535).astype('<u2')
        c = np.round(np.clip(np.concatenate([col, ao[:, None]], 1), 0, 1) * 255).astype('u1')
        n = np.round(np.concatenate([nrm, 0 * ao[:, None]], 1) * 127).astype('i1')
        info[name] = {'at': len(blob), 'verts': len(pos), 'tris': len(tri), 'lo': [round(float(a), 4) for a in lo], 'size': round(float(size), 4)}
        q4 = np.concatenate([q, np.zeros((len(q), 1), '<u2')], 1)
        blob += q4.tobytes() + n.tobytes() + c.tobytes() + tri.astype('<u4').tobytes()
    top = json.dumps(info).encode()
    top += b' ' * (-(len(top) + 4) % 8)
    return len(top).to_bytes(4, 'little') + top + blob


if __name__ == '__main__':
    h = float(sys.argv[1]) if len(sys.argv) > 1 else 0.1
    pos, nrm, tri, ao, bump = finish(head, (-8.8, -31.0, -10.6), (8.8, 13.6, 13.6), h, lambda p: (p[:, 1] < 8.6) & (p[:, 1] > -30.4))
    tooth = head(pos.astype(np.float32))[1]
    parts = {'head': (pos, nrm, tri, ao, paint(pos, ao, bump, tooth))}
    for name, o in HANDS.items():
        f = lambda p: hand(p, **o)
        pos, nrm, tri, ao, bump = finish(f, (-6.5, -7.4, -4.0), (8.0, 27.0, 15.0), h * 0.8, lambda p: p[:, 1] > -6.9)
        parts[name] = (pos, nrm, tri, ao, paint_hand(pos, ao, bump, f(pos.astype(np.float32))[1]))
    OUT.parent.mkdir(exist_ok=True, parents=True)
    OUT.write_bytes(pack(parts))
    print({k: (len(v[0]), len(v[2])) for k, v in parts.items()}, OUT.stat().st_size // 1024, 'kB')
