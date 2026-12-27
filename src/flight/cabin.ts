import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Tube} from '../three/figure';
import {mesh, rbox, std} from '../three/room';
import type {Stage} from '../three/stage';
import * as T from '../three/textures';
import {clamp, lerp, n1, n2, rng, ss, v, V3} from '../three/util';

// The plane, in metres. The aisle runs along z: the cockpit is at -z, and everybody faces it.
// Row 0 is yours. Seats A B C are at -x, D E F at +x, and C and D are on the aisle.

export const PITCH = 0.82;
export const SEAT = {A: -1.45, B: -0.975, C: -0.5, D: 0.5, E: 0.975, F: 1.45};
export type Letter = keyof typeof SEAT;
export const NOSE = -6.9;
const TAIL = 5.9;
const ROW0 = -7;
const ROWS = 14;
/** Your tray, and the things on it. */
export const TRAY = v(SEAT.C, 0.668, -0.39);
export const CUP = v(-0.4, 0.677, -0.42);
export const NAPKIN = v(-0.535, 0.6785, -0.385);
/** The hook that the captain's handset belongs on, and the button that calls her. */
export const HOOK = v(-0.465, 1.36, NOSE + 0.05);
export const BUTTON = v(-0.86, 1.632, -0.1);
export const GRILLE = v(-1.0, 1.636, -0.13);

type P2 = [number, number];
type P3 = [number, number, number];

// one side of the hull, from the floor up and over to the middle of the ceiling
const WALL: P2[] = [[1.66, 0], [1.72, 0.14], [1.765, 0.42], [1.785, 0.78], [1.782, 1.05], [1.752, 1.27], [1.68, 1.46], [1.6, 1.555]];
const RAIL: P2[] = [[1.6, 1.555], [1.54, 1.59], [1.2, 1.629], [0.86, 1.668], [0.79, 1.675]];
const BIN: P2[] = [[0.79, 1.675], [0.7, 1.672], [0.625, 1.715], [0.592, 1.8], [0.6, 1.9], [0.645, 1.99], [0.72, 2.045]];
const CEIL: P2[] = [[0.74, 2.1], [0.6, 2.135], [0.35, 2.175], [0, 2.19]];

/** Pulls an outline along the plane. Texture coordinates are in metres. */
const loft = (pts: P2[], side: number, n: number) => {
  const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => v(x, y, 0)), false, 'centripetal');
  const len = c.getLength();
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const ix: number[] = [];
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(i / n);
    const d = c.getTangentAt(i / n);
    for (const z of [NOSE, TAIL]) {
      pos.push(p.x * side, p.y, z);
      nor.push(-d.y * side, d.x, 0);
      uv.push(z, (i / n) * len);
    }
    if (i < n) {
      const a = i * 2;
      if (side > 0) ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      else ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  return g;
};

const slab = (w: number, h: number, r: number, hole?: [number, number, number]) => {
  const path = (P: THREE.Path, a: number, b: number, c: number) => {
    P.moveTo(-a / 2 + c, -b / 2);
    P.lineTo(a / 2 - c, -b / 2);
    P.absarc(a / 2 - c, -b / 2 + c, c, -Math.PI / 2, 0, false);
    P.lineTo(a / 2, b / 2 - c);
    P.absarc(a / 2 - c, b / 2 - c, c, 0, Math.PI / 2, false);
    P.lineTo(-a / 2 + c, b / 2);
    P.absarc(-a / 2 + c, b / 2 - c, c, Math.PI / 2, Math.PI, false);
    P.lineTo(-a / 2, -b / 2 + c);
    P.absarc(-a / 2 + c, -b / 2 + c, c, Math.PI, Math.PI * 1.5, false);
    return P;
  };
  const s = path(new THREE.Shape(), w, h, r) as THREE.Shape;
  if (hole) s.holes.push(path(new THREE.Path(), ...hole));
  return s;
};

/** Merges parts that share a material, each moved and turned into place. */
const join = (parts: [THREE.BufferGeometry, P3, P3?][]) =>
  mergeGeometries(
    parts.map(([g, at, rot]) => {
      const q = g.index ? g.toNonIndexed() : g;
      if (rot) q.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]);
      q.translate(...at);
      for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k);
      return q;
    }),
  );
const warp = (g: THREE.BufferGeometry, f: (p: V3) => void) => {
  const a = g.attributes.position as THREE.BufferAttribute;
  const p = v();
  for (let i = 0; i < a.count; i++) {
    f(p.fromBufferAttribute(a, i));
    a.setXYZ(i, p.x, p.y, p.z);
  }
  return g;
};

// ---------------------------------------------------------------- pictures

const wallMap = () =>
  T.tex(384, 1152, (g, w, h) => {
    g.fillStyle = '#9aa1ab';
    g.fillRect(0, 0, w, h);
    const y = (m: number) => h * (1 - m / 1.69);
    g.fillStyle = '#2b303a';
    g.fillRect(0, y(0.27), w, h);
    for (let i = 0; i < 9; i++) {
      g.fillStyle = i % 2 ? '#14171d' : '#4a515e';
      g.fillRect(w * 0.12, y(0.22) + i * 9, w * 0.76, 5);
    }
    g.fillStyle = 'rgba(0,0,0,.55)';
    g.fillRect(0, 0, 4, y(0.27));
    g.fillStyle = 'rgba(255,255,255,.35)';
    g.fillRect(4, 0, 3, y(0.27));
    const R = rng(4);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${R() > 0.4 ? '20,24,30' : '255,255,255'},${R() * 0.07})`;
      g.fillRect(R() * w, R() * h, 1 + R() * 60, 1 + R() * 2);
    }
  }, true, [1 / (PITCH / 1.5), 1 / 1.69]);

const binMap = () =>
  T.tex(1024, 256, (g, w, h) => {
    g.fillStyle = '#a4abb5';
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,.7)';
    g.fillRect(0, 0, 5, h);
    g.fillStyle = 'rgba(255,255,255,.4)';
    g.fillRect(5, 0, 4, h);
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fillRect(0, h * 0.68, w, 4);
    g.fillStyle = '#30353e';
    g.beginPath();
    g.roundRect(w / 2 - 46, h * 0.72, 92, 26, 10);
    g.fill();
  }, true, [1 / (PITCH * 2), 1 / 0.55]);

/** Lights, air vents and the call button, for all the rows that never come close. */
const railMap = () =>
  T.tex(512, 192, (g, w, h) => {
    g.fillStyle = '#4b515c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#232831';
    g.beginPath();
    g.roundRect(6, 6, w - 12, h - 12, 26);
    g.fill();
    for (let i = 0; i < 3; i++) {
      for (const [x, y, r, c] of [[80 + i * 92, 62, 26, '#0c0e12'], [80 + i * 92, 62, 17, '#8d96a4'], [80 + i * 92, 134, 22, '#0c0e12'], [80 + i * 92, 134, 9, '#59616e']] as [number, number, number, string][]) {
        g.fillStyle = c;
        g.beginPath();
        g.arc(x, y, r, 0, 7);
        g.fill();
      }
    }
    g.fillStyle = '#6b7482';
    g.beginPath();
    g.roundRect(370, 40, 84, 48, 10);
    g.fill();
  });

/** The map on the seat backs. */
const routeMap = () =>
  T.tex(512, 320, (g, w, h) => {
    g.fillStyle = '#04122b';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#123463';
    const land = (ox: number, oy: number, k: number, seed: number) => {
      g.beginPath();
      for (let a = 0; a <= 40; a++) {
        const r = k * (0.7 + 0.6 * n2(Math.cos((a / 40) * 6.283) * 1.8 + 5, Math.sin((a / 40) * 6.283) * 1.8 + 5, seed));
        g.lineTo(ox + Math.cos((a / 40) * 6.283) * r * 1.5, oy + Math.sin((a / 40) * 6.283) * r);
      }
      g.fill();
    };
    land(60, 130, 90, 3);
    land(470, 90, 80, 9);
    land(420, 280, 60, 6);
    g.strokeStyle = '#9cd0ff';
    g.lineWidth = 6;
    g.setLineDash([16, 10]);
    g.beginPath();
    g.moveTo(90, 190);
    g.quadraticCurveTo(250, 40, 430, 130);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(262, 102, 13, 0, 7);
    g.fill();
    g.fillRect(24, 268, 190, 14);
    g.fillRect(24, 290, 120, 10);
  });

/** The call button shows who comes: her bun, her smile, her scarf. */
const callMap = () =>
  T.tex(376, 240, (g, w, h) => {
    const x = w / 2;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#0b0c0f';
    g.beginPath();
    g.arc(x, 34, 17, 0, 7);
    g.ellipse(x, 92, 41, 47, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.moveTo(x - 84, h);
    g.bezierCurveTo(x - 82, 178, x - 48, 166, x - 16, 152);
    g.lineTo(x + 16, 152);
    g.bezierCurveTo(x + 48, 166, x + 82, 178, x + 84, h);
    g.fill();
    g.strokeStyle = g.fillStyle = '#fff';
    g.lineWidth = 8;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(x, 90, 25, 0.15 * Math.PI, 0.85 * Math.PI);
    g.stroke();
    g.beginPath();
    g.moveTo(x - 25, 163);
    g.lineTo(x + 25, 163);
    g.lineTo(x, 206);
    g.fill();
  });

const sign = (w: number, h: number, bg: string, fg: string, lines: [string, number, number][]) =>
  T.tex(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.textAlign = 'center';
    for (const [s, y, px] of lines) {
      g.font = `800 ${px}px Archivo`;
      g.fillText(s, w / 2, y, w - 24);
    }
  });

// ---------------------------------------------------------------- the safety card

export const CARD = {w: 0.2, h: 0.33};
const CW = 1024;
const CH = 1690;
const RULE: [string, number, number, boolean?][] = [['IF THE FLIGHT', 838, 132], ['ATTENDANT', 966, 132], ['SMILES AT YOU,', 1094, 132], ['SMILE BACK.', 1254, 176, true]];

/** `said` words of the rule have been read out. `turned`: the woman in the picture has noticed you. */
const printCard = (g: CanvasRenderingContext2D, said: number, turned: boolean) => {
  const INK = '#1b2433';
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
    g.fillStyle = fill;
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  };
  const line = (w: number, c: string, ...p: number[]) => {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.stroke();
  };
  const oval = (x: number, y: number, a: number, b: number, fill: string, edge = 0) => {
    g.beginPath();
    g.ellipse(x, y, a, b, 0, 0, 7);
    g.fillStyle = fill;
    g.fill();
    if (edge) {
      g.strokeStyle = INK;
      g.lineWidth = edge;
      g.stroke();
    }
  };
  const smile = (x: number, y: number, r: number, w: number, a = 0.42) => {
    g.strokeStyle = '#c0151b';
    g.lineWidth = w;
    g.beginPath();
    g.arc(x, y, r, Math.PI * a * 0.42, Math.PI * (1 - a * 0.42));
    g.stroke();
  };
  g.lineCap = g.lineJoin = 'round';
  g.clearRect(0, 0, CW, CH);
  box(0, 0, CW, CH, 52, '#e9e7dd');
  g.save();
  g.clip();
  g.fillStyle = '#a8141b';
  g.fillRect(0, 0, CW, 168);
  g.fillStyle = '#fff';
  g.textAlign = 'left';
  g.fontStretch = 'condensed';
  g.font = '800 92px Archivo';
  g.fillText('SAFETY CARD', 62, 116, 610);
  g.font = '700 44px Archivo';
  g.textAlign = 'right';
  g.fillText('FLIGHT 341', 962, 108, 240);
  // where your thumbs go
  g.fillRect(0, CH - 236, CW, 236);
  g.fillStyle = '#a8141b';
  g.fillRect(0, CH - 230, CW, 230);
  g.fillStyle = '#f0d9d6';
  g.textAlign = 'center';
  g.font = '700 38px Archivo';
  g.fillText('DO NOT REMOVE', CW / 2, CH - 124, 420);
  g.fillText('FROM AIRCRAFT', CW / 2, CH - 76, 420);
  g.textAlign = 'left';

  // one: she smiles at you
  const [y0, y1] = [208, 676];
  box(62, y0, 438, y1 - y0, 26, '#c3d2e2');
  box(524, y0, 438, y1 - y0, 26, '#c3d2e2');
  g.save();
  g.beginPath();
  g.roundRect(62, y0, 438, y1 - y0, 26);
  g.clip();
  g.fillStyle = '#9fb3c8';
  g.fillRect(62, 610, 438, 80);
  line(46, '#53637a', 150, 660, 128, 440); // seat
  line(46, '#53637a', 160, 610, 262, 610);
  line(26, INK, 178, 580, 176, 500); // you
  line(20, INK, 180, 584, 268, 584, 282, 670);
  line(16, INK, 178, 520, 226, 560, 258, 552);
  oval(180, 448, 45, 47, '#f4f2ea', 9);
  oval(198, 440, 6, 9, INK);
  line(58, '#22304c', 418, 690, 414, 470, 384, 356); // her: too tall for the picture
  line(18, INK, 392, 396, 344, 500, 282, 532);
  line(18, INK, 400, 400, 452, 520, 440, 640);
  line(20, '#e9e7dd', 382, 346, 352, 306);
  line(24, '#b3141b', 396, 352, 366, 344);
  oval(turned ? 338 : 350, 236, 27, 25, INK);
  oval(326, 282, 50, 62, '#f4f2ea', 9);
  g.fillStyle = INK;
  g.beginPath();
  g.ellipse(328, 268, 53, 56, 0, Math.PI * 1.03, Math.PI * (turned ? 1.97 : 2.12));
  g.fill();
  if (turned) {
    for (const x of [307, 345]) {
      oval(x, 284, 13, 15, '#fff', 4);
      oval(x, 285, 4.5, 4.5, '#000');
    }
    smile(326, 288, 41, 9, 0.2);
  } else {
    oval(300, 280, 5, 9, INK);
    smile(300, 292, 26, 8);
  }
  g.restore();
  // two: you smile back
  oval(743, 436, 150, 156, '#f4f2ea', 14);
  for (const x of [686, 800]) oval(x, 408, 17, 25, INK);
  smile(743, 446, 82, 20);
  oval(888, 604, 48, 48, '#2f8f4e');
  line(14, '#fff', 866, 606, 883, 624, 912, 586);

  let k = 0;
  for (const [text, y, size, red] of RULE) {
    g.font = `900 ${size}px Archivo`;
    g.font = `900 ${size * Math.min(1, 900 / g.measureText(text).width)}px Archivo`;
    let x = 62;
    for (const w of text.split(' ')) {
      g.fillStyle = k++ < said ? (red ? '#c4121a' : '#10151f') : '#b9bdc0';
      g.fillText(w, x, y);
      x += g.measureText(w + ' ').width;
    }
  }
  // the last line, which somebody did not want you to read
  g.fillStyle = '#4b5361';
  g.font = '700 50px Archivo';
  g.fillText('IF YOU CAN’T SMILE,', 64, 1360);
  const R = rng(14);
  const from = 64 + g.measureText('IF YOU CAN’T SMILE, ').width;
  g.fillText('DO NOT LET HER SEE', from, 1360);
  for (let i = 0; i < 26; i++) line(5 + 7 * R(), '#0c0d10', from - 12 + 10 * R(), 1322 + 44 * R(), from + 430 + 22 * R(), 1322 + 44 * R());
  g.restore();
};

// ---------------------------------------------------------------- the coiled cord

/** From its hook, down to the floor, along the aisle and up behind you. */
const CORD = new THREE.CatmullRomCurve3(
  [
    HOOK.clone().add(v(0, -0.13, 0.02)),
    v(-0.45, 0.72, NOSE + 0.14),
    v(-0.41, 0.2, NOSE + 0.22),
    v(-0.3, 0.012, NOSE + 0.5),
    v(-0.12, 0.012, NOSE + 1.2),
    v(-0.2, 0.012, NOSE + 2.1),
    v(-0.09, 0.012, NOSE + 3.2),
    v(-0.19, 0.012, NOSE + 4.3),
    v(-0.1, 0.012, NOSE + 5.4),
    v(-0.17, 0.012, NOSE + 6.4),
    v(-0.13, 0.012, NOSE + 7.0),
    v(-0.19, 0.03, NOSE + 7.4),
    v(-0.225, 0.42, NOSE + 7.6),
    v(-0.23, 0.86, NOSE + 7.62),
  ],
  false,
  'centripetal',
);
export const cordAt = (k: number) => CORD.getPointAt(clamp(k));

const coil = (path: THREE.Curve<V3>, RINGS: number) => {
  const SIDES = 6;
  const pos = new Float32Array((RINGS + 1) * (SIDES + 1) * 3);
  const nor = new Float32Array(pos.length);
  const ix: number[] = [];
  const steps = Math.ceil(RINGS / 8);
  const pts = path.getSpacedPoints(steps);
  const N = v(1, 0, 0);
  const D = v();
  const B = v();
  const p = v();
  const q = v();
  const e1 = v();
  const e2 = v();
  for (let i = 0; i <= RINGS; i++) {
    const f = (i / RINGS) * (steps - 0.001);
    const k = Math.floor(f);
    p.copy(pts[k]).lerp(pts[k + 1], f - k);
    D.copy(pts[k + 1]).sub(pts[k]).normalize();
    N.addScaledVector(D, -N.dot(D)).normalize();
    B.crossVectors(D, N);
    const a = i * 0.62; // about ten rings to a turn
    q.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
    p.addScaledVector(q, 0.0072);
    e1.copy(N).multiplyScalar(-Math.sin(a)).addScaledVector(B, Math.cos(a)).multiplyScalar(0.0045).addScaledVector(D, 0.0019).normalize();
    e2.crossVectors(e1, q);
    for (let j = 0; j <= SIDES; j++) {
      const b = (j / SIDES) * Math.PI * 2;
      const o = (i * (SIDES + 1) + j) * 3;
      for (const [c, axis] of [[0, 'x'], [1, 'y'], [2, 'z']] as [number, 'x' | 'y' | 'z'][]) {
        nor[o + c] = q[axis] * Math.cos(b) + e2[axis] * Math.sin(b);
        pos[o + c] = p[axis] + nor[o + c] * 0.0027;
      }
      if (i < RINGS && j < SIDES) {
        const m = i * (SIDES + 1) + j;
        ix.push(m, m + 1, m + SIDES + 1, m + 1, m + SIDES + 2, m + SIDES + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setIndex(ix);
  return g;
};

// ---------------------------------------------------------------- the napkin

/** Letters as pen strokes in a box one unit high. */
const PEN: Record<string, [number, P2[][]]> = {
  H: [0.7, [[[0.05, 1], [0, 0]], [[0.66, 1], [0.62, 0]], [[0, 0.5], [0.66, 0.54]]]],
  E: [0.6, [[[0.04, 1], [0, 0]], [[0, 1], [0.58, 0.98]], [[0.02, 0.52], [0.48, 0.54]], [[0, 0.02], [0.6, 0]]]],
  "'": [0.16, [[[0.1, 1.06], [0.04, 0.78]]]],
  S: [0.62, [[[0.58, 0.86], [0.4, 1], [0.12, 0.94], [0.06, 0.72], [0.28, 0.54], [0.52, 0.38], [0.54, 0.14], [0.3, 0], [0, 0.12]]]],
  N: [0.72, [[[0.02, 0], [0.04, 1], [0.62, 0.02], [0.68, 1]]]],
  O: [0.74, [[[0.4, 1], [0.1, 0.84], [0, 0.44], [0.18, 0.06], [0.44, 0], [0.68, 0.24], [0.7, 0.66], [0.5, 0.96], [0.3, 0.98]]]],
  T: [0.68, [[[0, 0.96], [0.68, 1]], [[0.36, 0.98], [0.32, 0]]]],
  C: [0.64, [[[0.62, 0.84], [0.42, 1], [0.12, 0.86], [0, 0.46], [0.14, 0.1], [0.42, 0], [0.64, 0.14]]]],
  A: [0.7, [[[0, 0], [0.36, 1], [0.7, 0]], [[0.14, 0.36], [0.58, 0.38]]]],
  P: [0.62, [[[0.04, 0], [0.04, 1], [0.44, 0.96], [0.58, 0.74], [0.42, 0.52], [0.04, 0.46]]]],
  I: [0.12, [[[0.07, 1], [0.05, 0]]]],
};
const LINES: [string, number, number, number][] = [
  // words, left edge, baseline, height, all as shares of the napkin
  ["HE'S", 0.2, 0.35, 0.215],
  ['NOT THE', 0.1, 0.635, 0.2],
  ['CAPTAIN', 0.085, 0.91, 0.2],
];
const STROKES: P2[][] = LINES.flatMap(([words, x0, y0, h]) => {
  let x = x0;
  const out: P2[][] = [];
  for (const ch of words) {
    if (ch === ' ') {
      x += h * 0.36;
      continue;
    }
    const [w, st] = PEN[ch];
    for (const s of st) out.push(s.map(([a, b]): P2 => [x + a * h * 0.78, y0 - b * h + (n1(x * 9, 3) + a * 0.1) * 0.012]));
    x += (w * 0.78 + 0.13) * h;
  }
  return out;
});
const span = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const before = (i: number) => (i ? STROKES[i - 1][STROKES[i - 1].length - 1] : STROKES[0][0]);
/** Moving the lifted pen costs time too, so her hand can glide back for a new line. */
const HOPS = STROKES.map((s, i) => Math.max(0.05, span(before(i), s[0])));
const LENGTHS = STROKES.map((s, i) => s.slice(1).reduce((a, p, j) => a + span(s[j], p), HOPS[i]));
const INK = LENGTHS.reduce((a, b) => a + b, 0);

/** Where the lipstick is after `k` of the writing (0..1), in shares of the napkin, and whether it touches. */
export const pen = (k: number): {at: P2; down: number} => {
  let left = clamp(k) * INK;
  for (let i = 0; i < STROKES.length; i++) {
    if (left <= LENGTHS[i] || i === STROKES.length - 1) {
      const s = STROKES[i];
      if (left < HOPS[i]) {
        const from = before(i);
        const u = ss(0, HOPS[i], left);
        return {at: [lerp(from[0], s[0][0], u), lerp(from[1], s[0][1], u)], down: 1 - Math.sin(u * Math.PI)};
      }
      let d = left - HOPS[i];
      for (let j = 1; j < s.length; j++) {
        const l = span(s[j - 1], s[j]);
        if (d <= l || j === s.length - 1) {
          const u = clamp(d / l);
          return {at: [lerp(s[j - 1][0], s[j][0], u), lerp(s[j - 1][1], s[j][1], u)], down: 1};
        }
        d -= l;
      }
    }
    left -= LENGTHS[i];
  }
  return {at: [0.5, 0.5], down: 0};
};

const paperTone = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = '#e9e6e0';
  g.fillRect(0, 0, w, h);
  const R = rng(6);
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = `rgba(${R() > 0.5 ? '255,255,255' : '90,84,74'},${R() * 0.1})`;
    g.fillRect(R() * w, R() * h, 2 + R() * 5, 1 + R() * 2);
  }
  // embossed edge and the folds
  g.strokeStyle = 'rgba(90,84,74,.28)';
  g.lineWidth = 3;
  for (const m of [22, 34]) g.strokeRect(m, m, w - m * 2, h - m * 2);
  g.fillStyle = 'rgba(90,84,74,.16)';
  g.fillRect(w / 2 - 3, 0, 6, h);
  g.fillRect(0, h / 2 - 3, w, 6);
};

// ---------------------------------------------------------------- the set

interface Rows {
  /** hides seats that would stand between the camera and the picture */
  hide?: (row: number, seat: Letter) => boolean;
  /** no folded tray on the seat in front of you */
  down?: boolean;
}

export class Cabin {
  readonly hull = new THREE.Group();
  readonly nose = new THREE.Group();
  readonly overhead = new THREE.Group();
  readonly tray = new THREE.Group();
  readonly cup = new THREE.Group();
  readonly napkin: THREE.Mesh;
  readonly card = new THREE.Group();
  readonly pocket = new THREE.Group();
  private leaf: {g: CanvasRenderingContext2D; tex: THREE.CanvasTexture; geo: THREE.BufferGeometry; key: string};
  readonly cart = new THREE.Group();
  readonly cord: THREE.Mesh;
  /** The last bit of cord, from behind your seat up to the handset. */
  private lead: THREE.Mesh;
  readonly pot = new THREE.Group();
  readonly lipstick = new THREE.Group();
  readonly handset = new THREE.Group();
  /** Empty cups that went over: Everyone else drank theirs. */
  readonly empties = new THREE.Group();
  readonly stream = new Tube(22, 10);
  private streamMesh: THREE.Mesh;
  private bullet = new THREE.Group();
  private cap = new THREE.Group();
  private seats: THREE.InstancedMesh[] = [];
  private screens: THREE.InstancedMesh;
  private screenMat: THREE.MeshBasicMaterial;
  private leds: THREE.Mesh[] = [];
  private cove = new THREE.MeshBasicMaterial();
  private strips = new THREE.MeshBasicMaterial();
  private galley = new THREE.MeshBasicMaterial();
  private redStrips = new THREE.MeshBasicMaterial();
  private exit: THREE.MeshBasicMaterial;
  private onAir = new THREE.MeshBasicMaterial();
  readonly button: THREE.MeshStandardMaterial;
  private belts: THREE.MeshBasicMaterial;
  /** CREW CALL, above the loudspeaker. */
  readonly sign: THREE.Mesh;
  readonly lens: THREE.MeshBasicMaterial;
  private led = new THREE.MeshBasicMaterial();
  readonly key: THREE.Mesh;
  private sky: THREE.ShaderMaterial;
  private juice: THREE.Mesh;
  private top: THREE.Mesh;
  private topRest: THREE.BufferAttribute;
  private ink: {g: CanvasRenderingContext2D; tex: THREE.CanvasTexture; paper: HTMLCanvasElement; k: number};
  private motes: THREE.InstancedMesh;

  constructor(s: Stage) {
    const {env} = s.room;
    const E = s.extra;
    s.scene.fog = new THREE.FogExp2('#0b1526', 0.045);
    const plastic = (color: string, rough = 0.55, more: THREE.MeshStandardMaterialParameters = {}) => std({color, roughness: rough, envMap: env, envMapIntensity: 0.12, ...more});
    const speck = T.grime(20, 3, [6, 3]);

    // hull
    const h = this.hull;
    E.add(h);
    const wall = plastic('#aab0ba', 0.6, {map: wallMap(), bumpMap: speck, bumpScale: 0.12});
    const rail = plastic('#6d747f', 0.6, {bumpMap: speck, bumpScale: 0.15});
    const bin = plastic('#aeb4be', 0.42, {map: binMap(), envMapIntensity: 0.22});
    const ceil = plastic('#8f97a3', 0.7);
    for (const side of [-1, 1]) {
      for (const [pts, m, n] of [[WALL, wall, 22], [RAIL, rail, 8], [BIN, bin, 20], [CEIL, ceil, 10]] as [P2[], THREE.Material, number][]) mesh(loft(pts, side, n), m, h, [0, 0, 0], false);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, TAIL - NOSE), this.cove);
      led.position.set(side * 0.742, 2.072, (TAIL + NOSE) / 2);
      this.leds.push(led);
      h.add(led);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, TAIL - NOSE - 2.2), this.strips);
      strip.position.set(side * 0.255, 0.003, (TAIL + NOSE) / 2 + 1.1);
      const near = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, 2.2), this.redStrips);
      near.position.set(side * 0.255, 0.003, NOSE + 1.1);
      h.add(strip, near);
    }
    const carpet = T.tex(512, 512, (g, w, hh) => {
      g.fillStyle = '#232b3c';
      g.fillRect(0, 0, w, hh);
      const R = rng(9);
      for (let i = 0; i < 30000; i++) {
        g.fillStyle = `rgba(${R() > 0.55 ? '120,140,180' : '4,6,12'},${R() * 0.34})`;
        g.fillRect(R() * w, R() * hh, 1 + R() * 2, 2 + R() * 4);
      }
    }, true, [4, 14]);
    const floor = mesh(new THREE.PlaneGeometry(3.6, TAIL - NOSE), std({map: carpet, bumpMap: T.grime(40, 7, [8, 28]), bumpScale: 1.2, roughness: 1}), h, [0, 0, (TAIL + NOSE) / 2], false);
    floor.rotation.x = -Math.PI / 2;

    // windows: the glass looks out at a sky that is really far away
    const N = 23;
    const frame = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(slab(0.3, 0.41, 0.115, [0.215, 0.325, 0.088]), {depth: 0.008, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 9}), plastic('#a6adb8', 0.5), N * 2);
    this.sky = new THREE.ShaderMaterial({
      uniforms: {uN: {value: T.grime(8, 21, [1, 1])}, uK: {value: 1}, uT: {value: 0}, uTilt: {value: 0}},
      vertexShader: 'varying vec3 vW; void main(){ vec4 p = modelMatrix*instanceMatrix*vec4(position,1.0); vW = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }',
      fragmentShader: `varying vec3 vW; uniform sampler2D uN; uniform float uK, uT, uTilt;
        void main(){ vec3 d = normalize(vW - cameraPosition); float h = d.y - 0.05 + d.z*uTilt;
          vec3 c = mix(vec3(0.012,0.022,0.055), vec3(0.10,0.18,0.36), exp(-abs(h)*6.0));
          if (h < 0.0) { vec2 q = d.xz/(0.05 - h); float n = texture2D(uN, q*0.05 + vec2(0.0, uT*0.01)).r*0.6 + texture2D(uN, q*0.17 + vec2(0.3, uT*0.03)).r*0.4;
            c = mix(c, mix(vec3(0.02,0.035,0.08), vec3(0.34,0.47,0.72), smoothstep(0.40,0.72,n)), smoothstep(0.0,-0.12,h)); }
          gl_FragColor = vec4(c*uK, 1.0); }`,
    });
    const glass = new THREE.InstancedMesh(new THREE.ShapeGeometry(slab(0.225, 0.335, 0.09), 9), this.sky, N * 2);
    const shade = new THREE.InstancedMesh(new THREE.ShapeGeometry(slab(0.222, 0.332, 0.088), 9), plastic('#8b929d', 0.7), N * 2);
    const R = rng(12);
    const M = new THREE.Matrix4();
    const Q = new THREE.Quaternion();
    for (let i = 0; i < N * 2; i++) {
      const side = i < N ? -1 : 1;
      const z = NOSE + 0.95 + (i % N) * (PITCH / 1.5);
      Q.setFromEuler(new THREE.Euler(0, (-side * Math.PI) / 2, 0));
      const at = (d: number, y = 0) => v(side * (1.783 - d), 1.03 + y, z);
      frame.setMatrixAt(i, M.compose(at(0.006), Q, v(1, 1, 1)));
      glass.setMatrixAt(i, M.compose(at(0.008), Q, v(1, 1, 1)));
      const open = R() > 0.52 ? 0.15 + 0.25 * R() : 0.92;
      shade.setMatrixAt(i, M.compose(at(0.011, 0.166 * (1 - open)), Q, v(1, open, 1)));
    }
    h.add(frame, glass, shade);

    const unit = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.56, 0.21), plastic('#c8ced8', 0.5, {map: railMap()}), ROWS * 2);
    for (let i = 0; i < ROWS * 2; i++) {
      const side = i < ROWS ? -1 : 1;
      Q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, side * 0.114, 'ZYX'));
      const row = ROW0 + (i % ROWS);
      M.compose(v(side * 1.16, 1.631, row * PITCH - 0.12), Q, side < 0 && row === 0 ? v(1e-5, 1e-5, 1e-5) : v(1, 1, 1));
      unit.setMatrixAt(i, M);
    }
    h.add(unit);
    const back = mesh(new THREE.PlaneGeometry(3.7, 2.3), std({color: '#1c2436', roughness: 1, map: T.tex(512, 64, (g, w, hh) => {
      for (let x = 0; x < w; x++) {
        const k = 120 + 100 * Math.sin(x * 0.12 + 2 * Math.sin(x * 0.031));
        g.fillStyle = `rgb(${k},${k},${k})`;
        g.fillRect(x, 0, 1, hh);
      }
    })}), h, [0, 1.12, TAIL], false);
    back.rotation.y = Math.PI;

    // seats
    const lean = (g: THREE.BufferGeometry) => warp(g, (p) => (p.z += (p.y - 0.39) * 0.2));
    const cheeks = (g: THREE.BufferGeometry) => warp(g, (p) => (p.z -= 0.032 * Math.pow(Math.abs(p.x) / 0.22, 3)));
    const arm = (x: number): [THREE.BufferGeometry, P3][] => [[rbox(0.046, 0.034, 0.37, 0.014), [x, 0.632, -0.01]], [rbox(0.026, 0.2, 0.06, 0.01), [x, 0.53, 0.13]]];
    const seams = T.tex(256, 256, (g, w, hh) => {
      g.fillStyle = '#999';
      g.fillRect(0, 0, w, hh);
      const S = rng(31);
      for (let i = 0; i < 5000; i++) {
        g.fillStyle = `rgba(${S() > 0.5 ? '255,255,255' : '0,0,0'},${S() * 0.16})`;
        g.fillRect(S() * w, S() * hh, 2, 2);
      }
      g.fillStyle = '#222';
      for (const x of [58, 196]) g.fillRect(x, 0, 4, hh);
      for (const y of [84, 170]) g.fillRect(0, y, w, 3);
    }, false);
    const kinds: [THREE.BufferGeometry, THREE.Material][] = [
      [join([[rbox(0.452, 0.13, 0.47, 0.05), [0, 0.385, -0.07]], [lean(warp(cheeks(rbox(0.452, 0.66, 0.095, 0.042)), (p) => (p.y += 0.72))), [0, 0, 0.128]], [warp(rbox(0.31, 0.2, 0.08, 0.036), (p) => (p.z -= Math.max(0, Math.abs(p.x) - 0.09) * 0.5)), [0, 1.08, 0.25], [0.14, 0, 0]]]), std({color: '#27324a', roughness: 0.5, bumpMap: seams, bumpScale: 0.7, envMap: env, envMapIntensity: 0.16})],
      [join([[warp(rbox(0.262, 0.165, 0.102, 0.036), (p) => (p.z -= Math.max(0, Math.abs(p.x) - 0.09) * 0.5)), [0, 1.103, 0.249], [0.14, 0, 0]]]), std({color: '#8f97a6', roughness: 1, bumpMap: T.weave([5, 4]), bumpScale: 0.5})],
      [join([[lean(warp(rbox(0.44, 0.65, 0.03, 0.014), (p) => (p.y += 0.725))), [0, 0, 0.182]], [rbox(0.36, 0.2, 0.026, 0.01), [0, 0.52, 0.222], [-0.2, 0, 0]], ...arm(0.2375), ...arm(-0.2375)]), plastic('#4a5261', 0.5)],
      [join([[rbox(0.395, 0.215, 0.018, 0.008), [0, 0.755, 0.277], [-0.19, 0, 0]], [rbox(0.05, 0.026, 0.016, 0.006), [0, 0.886, 0.303], [-0.19, 0, 0]]]), plastic('#7d8593', 0.45)],
      [join([[rbox(0.252, 0.166, 0.014, 0.006), [0, 0.985, 0.316], [-0.19, 0, 0]], ...[-0.17, 0.17].flatMap((x): [THREE.BufferGeometry, P3, P3?][] => [[rbox(0.03, 0.34, 0.03, 0.008), [x, 0.17, -0.2], [0.12, 0, 0]], [rbox(0.03, 0.34, 0.03, 0.008), [x, 0.17, 0.12], [-0.12, 0, 0]], [rbox(0.03, 0.02, 0.44, 0.008), [x, 0.012, -0.04]]])]), plastic('#0d0f14', 0.3, {metalness: 0.2, envMapIntensity: 0.3})],
    ];
    for (const [g, m] of kinds) {
      const im = new THREE.InstancedMesh(g, m, ROWS * 6);
      im.castShadow = im.receiveShadow = true;
      im.frustumCulled = false;
      this.seats.push(im);
      E.add(im);
    }
    this.screenMat = new THREE.MeshBasicMaterial({map: routeMap()});
    this.screens = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.228, 0.143).rotateX(-0.19).translate(0, 0.9865, 0.3243), this.screenMat, ROWS * 6);
    this.screens.frustumCulled = false;
    E.add(this.screens);

    // the front of the cabin
    const f = this.nose;
    E.add(f);
    const panel = plastic('#8e95a1', 0.55, {bumpMap: speck, bumpScale: 0.12});
    mesh(new THREE.PlaneGeometry(3.7, 2.3), panel, f, [0, 1.12, NOSE], false);
    mesh(rbox(0.66, 1.94, 0.04, 0.012), plastic('#a3a9b4', 0.45, {envMapIntensity: 0.2}), f, [0.04, 0.98, NOSE + 0.012]);
    mesh(rbox(0.74, 0.05, 0.05, 0.01), plastic('#5b626e'), f, [0.04, 1.98, NOSE + 0.02]);
    for (const x of [-0.325, 0.405]) mesh(rbox(0.045, 2.0, 0.05, 0.01), plastic('#5b626e'), f, [x, 1.0, NOSE + 0.02]);
    const steel = std({color: '#b9bec7', roughness: 0.3, metalness: 0.9, envMap: env, envMapIntensity: 0.55});
    const lever = mesh(rbox(0.12, 0.022, 0.022, 0.008), steel, f, [0.29, 0.98, NOSE + 0.065]);
    lever.rotation.z = 0.05;
    mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 16).rotateX(Math.PI / 2), std({color: '#050608', roughness: 0.1}), f, [0.04, 1.5, NOSE + 0.036]);
    mesh(new THREE.PlaneGeometry(0.3, 0.075), plastic('#ffffff', 0.5, {map: sign(480, 120, '#c9ced6', '#181b21', [['CREW ONLY', 86, 78]])}), f, [0.04, 1.64, NOSE + 0.034], false);
    for (const side of [-1, 1]) {
      mesh(rbox(1.25, 2.3, 0.62, 0.02), plastic('#79818d', 0.5, {bumpMap: speck, bumpScale: 0.12}), f, [side * 1.27, 1.1, NOSE + 0.3]);
      mesh(rbox(0.05, 2.1, 0.02, 0.008), steel, f, [side * 0.655, 1.05, NOSE + 0.615]);
    }
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.16).rotateX(Math.PI / 2), this.galley);
    lamp.position.set(0.04, 2.168, NOSE + 0.95);
    f.add(lamp);
    const exit = sign(512, 192, '#160202', '#ff3a28', [['EXIT', 150, 168]]);
    this.exit = new THREE.MeshBasicMaterial({map: exit});
    mesh(rbox(0.36, 0.14, 0.05, 0.012), plastic('#22262e'), f, [0.04, 2.09, NOSE + 0.1]);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.105), this.exit);
    face.position.set(0.04, 2.09, NOSE + 0.127);
    f.add(face);
    // the empty hook
    const hook = new THREE.Group();
    hook.position.copy(HOOK);
    f.add(hook);
    mesh(rbox(0.13, 0.34, 0.05, 0.016), plastic('#2a2f39', 0.4, {envMapIntensity: 0.3}), hook, [0, 0, -0.02]);
    mesh(new THREE.PlaneGeometry(0.1, 0.034), plastic('#fff', 0.5, {map: sign(320, 108, '#d8dce2', '#14171c', [['CAPTAIN', 82, 82]])}), hook, [0, 0.135, 0.0058], false);
    for (const y of [0.075, -0.09]) {
      mesh(rbox(0.074, 0.05, 0.02, 0.009), plastic('#11141a', 0.35, {envMapIntensity: 0.4}), hook, [0, y, 0.008]);
      for (const x of [-0.043, 0.043]) mesh(rbox(0.012, 0.046, 0.05, 0.005), plastic('#3a404c', 0.4, {envMapIntensity: 0.35}), hook, [x, y, 0.024]);
    }
    const live = new THREE.Mesh(new THREE.SphereGeometry(0.0068, 16, 12), this.onAir);
    live.position.set(0.036, 0.002, 0.007);
    hook.add(live);
    mesh(new THREE.PlaneGeometry(0.056, 0.016), plastic('#fff', 0.5, {map: sign(280, 80, '#2a2f39', '#cfd5de', [['LINE OPEN', 58, 52]])}), hook, [-0.008, 0.002, 0.0058], false);
    this.cord = mesh(coil(CORD, 5200), std({color: '#b9b3a4', roughness: 0.42, envMap: env, envMapIntensity: 0.3}), E);
    this.lead = mesh(new THREE.BufferGeometry(), this.cord.material as THREE.Material, E);
    this.cord.frustumCulled = this.lead.frustumCulled = false;

    // over your seat
    const o = this.overhead;
    E.add(o);
    o.position.set(0, 0, 0);
    const down = -Math.PI / 2;
    const plate = mesh(rbox(0.62, 0.03, 0.3, 0.012), plastic('#59616e', 0.45, {bumpMap: speck, bumpScale: 0.2, envMapIntensity: 0.25}), o, [-1.09, 1.6605, -0.1]);
    plate.rotation.z = 0.02;
    this.button = std({color: '#ffffff', map: callMap(), emissiveMap: callMap(), emissive: '#ff2214', emissiveIntensity: 0, roughness: 0.32, envMap: env, envMapIntensity: 0.35});
    const bezel = mesh(rbox(0.074, 0.012, 0.056, 0.005), plastic('#15181e', 0.35, {envMapIntensity: 0.4}), o, [BUTTON.x, 1.6455, BUTTON.z]);
    bezel.castShadow = false;
    const body = plastic('#c4cad4', 0.35, {envMapIntensity: 0.35});
    this.key = mesh(rbox(0.058, 0.016, 0.041, 0.0055), body, o, [BUTTON.x, 1.6395, BUTTON.z]);
    const icon = mesh(new THREE.PlaneGeometry(0.047, 0.03), this.button, this.key, [0, -0.0082, 0], false);
    icon.rotation.set(-down, 0, 0);
    for (let i = 0; i < 3; i++) {
      const x = -1.09 - i * 0.075;
      const ring = mesh(new THREE.TorusGeometry(0.024, 0.0055, 10, 32).rotateX(Math.PI / 2), plastic('#1a1d24', 0.35, {envMapIntensity: 0.4}), o, [x - 0.03, 1.643, -0.045]);
      ring.castShadow = false;
      const nozzle = mesh(new THREE.CylinderGeometry(0.02, 0.013, 0.02, 24), plastic('#262b34', 0.35, {envMapIntensity: 0.4}), o, [x - 0.03, 1.636, -0.17]);
      nozzle.castShadow = false;
    }
    this.lens = new THREE.MeshBasicMaterial();
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.021, 28).rotateX(Math.PI / 2), this.lens);
    bulb.position.set(-1.12, 1.6425, -0.045);
    o.add(bulb);
    const holes = T.tex(256, 256, (g, w, hh) => {
      g.fillStyle = '#5a6270';
      g.fillRect(0, 0, w, hh);
      g.fillStyle = '#020304';
      for (let r = 0; r < 8; r++)
        for (let k = 0; k < Math.max(1, r * 6); k++) {
          const a = (k / Math.max(1, r * 6)) * 6.2832;
          g.beginPath();
          g.arc(w / 2 + Math.cos(a) * r * 15, hh / 2 + Math.sin(a) * r * 15, 5.2, 0, 7);
          g.fill();
        }
    });
    const grille = mesh(new THREE.CircleGeometry(0.044, 48).rotateX(Math.PI / 2), plastic('#c9d0da', 0.4, {map: holes, envMapIntensity: 0.3}), o, [GRILLE.x, 1.6435, GRILLE.z], false);
    grille.name = 'grille';
    mesh(new THREE.TorusGeometry(0.047, 0.005, 10, 48).rotateX(Math.PI / 2), plastic('#14171d', 0.3, {envMapIntensity: 0.45}), o, [GRILLE.x, 1.644, GRILLE.z]).castShadow = false;
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 14, 10), this.led);
    dot.position.set(GRILLE.x + 0.058, 1.6435, GRILLE.z + 0.035);
    o.add(dot);
    this.belts = new THREE.MeshBasicMaterial({map: sign(512, 150, '#0a0c10', '#ffd9a8', [['CREW CALL', 108, 96]])});
    const belt = (this.sign = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.034).rotateX(Math.PI / 2).rotateY(0), this.belts));
    belt.position.set(-0.985, 1.6433, -0.03);
    o.add(belt);

    // your tray
    const tr = this.tray;
    E.add(tr);
    const grey = plastic('#8b929f', 0.42, {envMapIntensity: 0.25, bumpMap: speck, bumpScale: 0.06});
    mesh(new THREE.ExtrudeGeometry(slab(0.41, 0.27, 0.03), {depth: 0.01, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3}).rotateX(-Math.PI / 2), grey, tr, [TRAY.x, TRAY.y - 0.009, TRAY.z]);
    const lip = mesh(new THREE.ExtrudeGeometry(slab(0.405, 0.265, 0.028, [0.378, 0.238, 0.02]), {depth: 0.0035, bevelEnabled: true, bevelSize: 0.0016, bevelThickness: 0.0016, bevelSegments: 2}).rotateX(-Math.PI / 2), grey, tr, [TRAY.x, TRAY.y + 0.004, TRAY.z]);
    lip.castShadow = false;
    for (const x of [-0.19, 0.19]) mesh(rbox(0.014, 0.02, 0.2, 0.005), plastic('#3b424e'), tr, [TRAY.x + x, TRAY.y - 0.016, TRAY.z - 0.06]);

    // the drink
    const wall2 = [[0.0265, 0], [0.027, 0.004], [0.033, 0.088], [0.0338, 0.0895], [0.0326, 0.0895], [0.0318, 0.087], [0.0258, 0.0055], [0, 0.005]].map(([x, y]) => new THREE.Vector2(x, y));
    const clear = std({color: '#05070a', transparent: true, blending: THREE.AdditiveBlending, roughness: 0.08, envMap: env, envMapIntensity: 0.9, side: THREE.DoubleSide, depthWrite: false}); // only its shine shows
    const beaker = new THREE.LatheGeometry(wall2, 48);
    const red = std({color: '#8a0508', roughness: 0.16, envMap: env, envMapIntensity: 0.35});
    E.add(this.cup);
    this.cup.position.copy(CUP);
    const glassCup = mesh(beaker, clear, this.cup, [0, 0, 0], false);
    glassCup.renderOrder = 2;
    this.juice = mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), red, this.cup);
    const disc = new THREE.RingGeometry(0.0001, 1, 48, 26).rotateX(-Math.PI / 2);
    this.top = mesh(disc, red, this.cup, [0, 0, 0], false);
    this.topRest = (disc.attributes.position as THREE.BufferAttribute).clone();
    this.streamMesh = mesh(this.stream.geo, red, E);
    this.streamMesh.frustumCulled = false;
    // cups that somebody emptied, with what is left in them
    E.add(this.empties);
    const film = std({color: '#8c0a0c', roughness: 0.2, transparent: true, opacity: 0.62, side: THREE.DoubleSide, envMap: env, envMapIntensity: 0.6, depthWrite: false});
    const spots: [Letter, number, boolean, number][] = [['D', -2, false, 0.4], ['E', -2, true, 1.2], ['D', -1, true, -0.5], ['E', -1, false, 0], ['D', 0, true, 2.4], ['E', 0, false, 1]];
    for (const [k, r, tipped, a] of spots) {
      const g = new THREE.Group();
      g.position.set(SEAT[k], TRAY.y, r * PITCH + TRAY.z);
      this.empties.add(g);
      mesh(rbox(0.41, 0.016, 0.27, 0.007), grey, g, [0, -0.004, 0]);
      const c = new THREE.Group();
      g.add(c);
      mesh(beaker, clear, c, [0, 0, 0], false).renderOrder = 2;
      mesh(new THREE.CylinderGeometry(0.0315, 0.0262, 0.066, 40, 1, true), film, c, [0, 0.038, 0], false);
      mesh(new THREE.CylinderGeometry(0.0262, 0.0258, 0.008, 40), red, c, [0, 0.0095, 0]);
      c.position.set(0.05 * Math.sin(a), 0.0045, 0.02);
      if (tipped) {
        c.rotation.set(0, a, Math.PI / 2 + 0.06, 'YXZ');
        c.position.y = 0.036;
        const out = v(-Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.12);
        const spill = mesh(warp(new THREE.CylinderGeometry(1, 1, 0.0022, 48, 1), (p) => {
          const th = Math.atan2(p.z, p.x);
          const k2 = 1 + 0.32 * Math.sin(th * 3 + a) + 0.16 * Math.sin(th * 5 + 2 * a);
          p.x *= k2;
          p.z *= k2;
        }), red, g, [c.position.x + out.x * 0.62, 0.0052, 0.02 + out.z * 0.62], false);
        spill.scale.set(0.044, 1, 0.034);
        spill.rotation.y = a;
      }
    }

    // napkin
    const paper = document.createElement('canvas');
    paper.width = paper.height = 1024;
    paperTone(paper.getContext('2d')!, 1024, 1024);
    const c2 = document.createElement('canvas');
    c2.width = c2.height = 1024;
    const nt = new THREE.CanvasTexture(c2);
    nt.colorSpace = THREE.SRGBColorSpace;
    nt.anisotropy = 8;
    this.ink = {g: c2.getContext('2d')!, tex: nt, paper, k: -1};
    const sheet = new THREE.PlaneGeometry(0.155, 0.155, 24, 24).rotateX(-Math.PI / 2);
    warp(sheet, (p) => (p.y += 0.0012 + 0.0016 * Math.pow(Math.abs(p.x) / 0.0775, 4) * n2(p.z * 60 + 9, 3, 5) + 0.004 * Math.pow(clamp((p.x + p.z - 0.11) / 0.045), 2)));
    sheet.computeVertexNormals();
    this.napkin = mesh(sheet, std({map: nt, roughness: 0.96, bumpMap: T.weave([5, 5]), bumpScale: 0.35, side: THREE.DoubleSide}), E);
    this.napkin.position.copy(NAPKIN);
    this.write(0);

    // the pocket in front of your knees, and what is in it
    const pk = this.pocket;
    E.add(pk);
    pk.position.set(SEAT.C, 0, -PITCH);
    const hem = (x: number) => 0.518 - 0.012 * (1 - Math.pow(x / 0.18, 2));
    const bag = warp(new THREE.PlaneGeometry(0.36, 1, 30, 16), (p) => {
      const k = p.y + 0.5;
      p.y = lerp(0.3, hem(p.x), k);
      p.z = 0.236 + (0.02 + 0.026 * Math.sin(Math.PI * Math.min(1, k * 0.86))) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(p.x) / 0.181, 6)), 0.5) + 0.0016 * n2(p.x * 26 + 9, k * 5, 4);
    });
    bag.computeVertexNormals();
    mesh(bag, std({color: '#2c3444', roughness: 0.62, bumpMap: seams, bumpScale: 0.8, envMap: env, envMapIntensity: 0.16, side: THREE.DoubleSide}), pk);
    const band = new Tube(24, 10);
    band.set(Array.from({length: 24}, (_, i) => {
      const x = lerp(-0.18, 0.18, i / 23);
      return v(x, hem(x), 0.236 + 0.036 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / 0.181, 6)), 0.5));
    }), () => 0.0058);
    mesh(band.geo, std({color: '#151a24', roughness: 0.8}), pk).frustumCulled = false;
    const mag = mesh(rbox(0.19, 0.25, 0.004, 0.0015), std({color: '#1c2a3c', roughness: 0.4, envMap: env, envMapIntensity: 0.3}), pk, [-0.055, 0.42, 0.2445]);
    mag.rotation.set(-0.03, 0, 0.05);

    // the safety card
    const cc = document.createElement('canvas');
    cc.width = CW;
    cc.height = CH;
    const ct2 = new THREE.CanvasTexture(cc);
    ct2.colorSpace = THREE.SRGBColorSpace;
    ct2.anisotropy = 8;
    this.leaf = {g: cc.getContext('2d')!, tex: ct2, geo: new THREE.PlaneGeometry(CARD.w, CARD.h, 14, 20), key: ''};
    const foil = {roughness: 0.34, envMap: env, envMapIntensity: 0.22, alphaTest: 0.5};
    mesh(this.leaf.geo, std({map: ct2, ...foil}), this.card);
    mesh(this.leaf.geo, std({...foil, side: THREE.BackSide, map: T.tex(CW / 2, CH / 2, (g, w, h) => {
      g.fillStyle = '#d9d8cf';
      g.beginPath();
      g.roundRect(0, 0, w, h, 26);
      g.fill();
      g.save();
      g.clip();
      g.fillStyle = '#a8141b';
      g.fillRect(0, h - 210, w, 210);
      g.restore();
      g.fillStyle = '#a8141b';
      g.textAlign = 'center';
      g.translate(w / 2, 0);
      g.scale(-1, 1); // read from behind
      g.font = '800 86px Archivo';
      g.fillText('FOR YOUR', 0, 220, w - 60);
      g.fillText('SAFETY', 0, 310, w - 60);
    })}), this.card);
    E.add(this.card);
    this.print(0);

    // steel pot
    const pot = this.pot;
    E.add(pot);
    const curve = [[0, 0], [0.046, 0], [0.049, 0.004], [0.051, 0.03], [0.05, 0.1], [0.043, 0.142], [0.037, 0.158], [0.039, 0.168], [0.0375, 0.169], [0.035, 0.158]].map(([x, y]) => new THREE.Vector2(x, y));
    const chrome = std({color: '#c3c8d0', roughness: 0.17, metalness: 1, envMap: env, envMapIntensity: 0.95});
    mesh(new THREE.LatheGeometry(curve, 48), chrome, pot);
    mesh(new THREE.SphereGeometry(0.037, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), chrome, pot, [0, 0.166, 0]).scale.y = 0.4;
    mesh(new THREE.SphereGeometry(0.009, 16, 12), std({color: '#0c0d10', roughness: 0.3}), pot, [0, 0.186, 0]);
    const spout = new Tube(16, 14);
    spout.set(new THREE.QuadraticBezierCurve3(v(0, 0.075, 0.045), v(0, 0.1, 0.088), v(0, 0.166, 0.105)).getPoints(15), (k) => lerp(0.017, 0.0085, k));
    mesh(spout.geo, chrome, pot);
    const grip = new Tube(22, 12);
    grip.set(new THREE.CubicBezierCurve3(v(0, 0.146, -0.04), v(0, 0.17, -0.112), v(0, 0.05, -0.118), v(0, 0.03, -0.05)).getPoints(21), () => 0.0078);
    mesh(grip.geo, std({color: '#0d0e12', roughness: 0.4}), pot);

    // lipstick: +y is the tip
    const l = this.lipstick;
    E.add(l);
    const gold = std({color: '#d9b15c', roughness: 0.24, metalness: 1, envMap: env, envMapIntensity: 0.9});
    const lacquer = std({color: '#0a0a0d', roughness: 0.16, envMap: env, envMapIntensity: 0.55});
    mesh(new THREE.CylinderGeometry(0.0098, 0.0098, 0.032, 32), lacquer, l, [0, 0.016, 0]);
    mesh(new THREE.CylinderGeometry(0.0101, 0.0101, 0.004, 32), gold, l, [0, 0.031, 0]);
    mesh(new THREE.CylinderGeometry(0.0082, 0.0082, 0.018, 32), gold, l, [0, 0.041, 0]);
    l.add(this.bullet);
    const wax = warp(new THREE.CylinderGeometry(0.0064, 0.0064, 0.026, 36, 14), (p) => {
      const k = clamp((p.y - 0.0) / 0.013);
      p.y -= k * (0.0085 * (p.x / 0.0064 + 1) * 0.5);
      const rr = 1 - 0.35 * Math.pow(k, 5);
      p.x *= rr;
      p.z *= rr;
    });
    wax.computeVertexNormals();
    mesh(wax, std({color: '#a40d14', roughness: 0.24, envMap: env, envMapIntensity: 0.45}), this.bullet, [0, 0.013, 0]);
    mesh(new THREE.CylinderGeometry(0.0102, 0.0102, 0.036, 32), lacquer, this.cap);
    mesh(new THREE.CylinderGeometry(0.0104, 0.0104, 0.0035, 32), gold, this.cap, [0, -0.0165, 0]);
    E.add(this.cap);

    // the captain's handset: ear at +y, mouth at -y, both facing +z
    const hs = this.handset;
    E.add(hs);
    const dark = std({color: '#1b1e25', roughness: 0.36, envMap: env, envMapIntensity: 0.45});
    const bone = std({color: '#cfc7b4', roughness: 0.4, envMap: env, envMapIntensity: 0.35});
    const bar = new Tube(28, 18);
    bar.set(new THREE.CubicBezierCurve3(v(0, 0.092, 0), v(0, 0.052, -0.034), v(0, -0.052, -0.034), v(0, -0.092, 0)).getPoints(27), (k) => 0.0135 + 0.006 * Math.pow(Math.abs(k - 0.5) * 2, 4));
    mesh(bar.geo, bone, hs);
    for (const y of [0.093, -0.093]) {
      mesh(new THREE.CylinderGeometry(0.0265, 0.022, 0.026, 32).rotateX(Math.PI / 2), bone, hs, [0, y, 0.006]);
      mesh(new THREE.CircleGeometry(0.019, 28), plastic('#aab2bd', 0.5, {map: holes}), hs, [0, y, 0.0195], false);
    }

    // drinks cart
    const ct = this.cart;
    E.add(ct);
    const brushed = std({color: '#8f96a1', roughness: 0.38, metalness: 0.75, bumpMap: T.grime(3, 8, [0.4, 24]), bumpScale: 0.15, envMap: env, envMapIntensity: 0.45});
    mesh(rbox(0.3, 0.86, 0.72, 0.012), brushed, ct, [0, 0.55, 0]);
    mesh(rbox(0.325, 0.03, 0.75, 0.012), std({color: '#2a303b', roughness: 0.5}), ct, [0, 0.99, 0]);
    for (const sgn of [-1, 1]) {
      mesh(rbox(0.27, 0.37, 0.008, 0.004), brushed, ct, [0, 0.76, sgn * 0.361]);
      mesh(rbox(0.27, 0.37, 0.008, 0.004), brushed, ct, [0, 0.355, sgn * 0.361]);
      mesh(rbox(0.09, 0.022, 0.02, 0.007), std({color: '#b3121a', roughness: 0.4}), ct, [0, 0.93, sgn * 0.37]);
      mesh(rbox(0.31, 0.025, 0.03, 0.01), dark, ct, [0, 1.02, sgn * 0.375]);
      for (const x of [-0.12, 0.12]) mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 24).rotateZ(Math.PI / 2), std({color: '#0b0c10', roughness: 0.7}), ct, [x, 0.045, sgn * 0.28]);
    }
    for (let i = 0; i < 3; i++) mesh(beaker, clear, ct, [-0.08, 1.006 + i * 0.012, 0.2], false);
    for (const [x, z, hh, col] of [[0.07, 0.22, 0.2, '#1d3a2a'], [0.075, 0.1, 0.24, '#3a1512'], [-0.05, 0.04, 0.17, '#5a0709'], [0.03, -0.12, 0.22, '#20242e']] as [number, number, number, string][]) {
      mesh(new THREE.LatheGeometry([[0, 0], [0.03, 0], [0.032, 0.006], [0.032, hh * 0.6], [0.013, hh * 0.78], [0.0125, hh], [0, hh]].map(([a, b]) => new THREE.Vector2(a, b)), 28), std({color: col, roughness: 0.14, envMap: env, envMapIntensity: 0.6}), ct, [x, 1.005, z]);
    }

    this.motes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), std({color: '#d8d8d8', roughness: 1, emissive: '#7f9ccc', emissiveIntensity: 0.3}), 90);
    this.motes.frustumCulled = false;
    E.add(this.motes);
    // built in the middle of a frame, after the stage hid everything
    for (const x of E.children) x.visible = false;
  }

  /** Prints the safety card: how many words have been read out, and whether she looks up. `flex` bends it. */
  print(said: number, turned = false, flex = 0) {
    const {g, tex, geo, key} = this.leaf;
    const now = `${said} ${turned}`;
    if (now !== key) {
      this.leaf.key = now;
      printCard(g, said, turned);
      tex.needsUpdate = true;
    }
    const a = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) a.setZ(i, flex * 0.03 * (1 - Math.pow((2 * a.getY(i)) / CARD.h, 2)) + 0.002 * Math.sin(a.getX(i) * 22));
    a.needsUpdate = true;
    geo.computeVertexNormals();
  }

  /** Runs the cord up to the handset, wherever that is now. */
  plug() {
    const a = cordAt(1);
    this.handset.updateWorldMatrix(true, false);
    const b = this.handset.localToWorld(v(0, -0.112, -0.004));
    const down = this.handset.localToWorld(v(0, -0.19, -0.004));
    this.lead.geometry.dispose();
    this.lead.geometry = coil(new THREE.CatmullRomCurve3([a, a.clone().add(v(0, 0.06, 0)), a.clone().lerp(down, 0.6).add(v(0, -0.02, 0)), down, b], false, 'centripetal'), 340);
    this.lead.visible = true;
  }

  /** Puts the plane around you. `cove` blue light along the bins, `floor` the strips in the aisle, `sky` the windows, `maps` the seat-back screens. */
  /** `lit`: the lights along the ceiling burn from the front as far back as this. */
  show(t: number, o: {cove?: number; floor?: number; sky?: number; maps?: number; tilt?: number; nose?: boolean; galley?: number; lit?: number} & Rows = {}) {
    this.hull.visible = true;
    this.overhead.visible = true;
    this.nose.visible = o.nose ?? false;
    const far = Math.max(NOSE + 0.001, o.lit ?? TAIL);
    for (const l of this.leds) {
      l.scale.z = (far - NOSE) / (TAIL - NOSE);
      l.position.z = (far + NOSE) / 2;
    }
    this.cove.color.set('#3f7dff').multiplyScalar(0.02 + 1.5 * (o.cove ?? 1));
    this.strips.color.set('#a9d2ff').multiplyScalar(0.02 + 1.1 * (o.floor ?? 1));
    this.redStrips.color.set('#ff2b1c').multiplyScalar(0.02 + 1.6 * (o.floor ?? 1));
    this.exit.color.setScalar(1.6);
    this.galley.color.set('#a9c8ff').multiplyScalar(2.2 * (o.galley ?? 1));
    this.onAir.color.set('#ff2a18').multiplyScalar(5);
    this.sky.uniforms.uK.value = 1.3 * (o.sky ?? 1);
    this.sky.uniforms.uT.value = t;
    this.sky.uniforms.uTilt.value = o.tilt ?? 0;
    this.screenMat.color.setScalar(0.75 * (o.maps ?? 1));
    this.lamp(1);
    this.call(0);
    this.key.position.y = 1.6395;
    this.belts.color.setScalar(0.05);
    this.sign.visible = true;
    this.tray.position.set(0, 0, 0);
    this.napkin.position.copy(NAPKIN);
    this.led.color.setScalar(0.02);
    const m = new THREE.Matrix4();
    const letters = Object.keys(SEAT) as Letter[];
    for (let i = 0; i < ROWS * 6; i++) {
      const row = ROW0 + Math.floor(i / 6);
      const k = letters[i % 6];
      const off = o.hide?.(row, k) || (row === ROWS + ROW0 - 1 && false);
      m.makeTranslation(SEAT[k], 0, row * PITCH);
      if (off) m.makeScale(1e-6, 1e-6, 1e-6);
      this.seats.forEach((im, j) => im.setMatrixAt(i, o.down && j === 3 && row === -1 && k === 'C' ? new THREE.Matrix4().makeScale(1e-6, 1e-6, 1e-6) : m)); // 3 is the folded tray
      if (!off && (i * 7) % 5 === 1) m.makeScale(1e-6, 1e-6, 1e-6); // some people switched theirs off
      this.screens.setMatrixAt(i, m);
    }
    for (const im of [...this.seats, this.screens]) {
      im.visible = true;
      im.instanceMatrix.needsUpdate = true;
    }
  }

  /** The reading light over your seat. */
  lamp(k: number) {
    this.lens.color.set('#ffd9a6').multiplyScalar(0.03 + 7 * k);
  }
  /** The call light, 0 off, 1 on. */
  call(k: number) {
    this.button.emissiveIntensity = 3.4 * k;
    this.button.color.setScalar(lerp(0.5, 0.25, k));
  }
  /** `k` is how loud the voice from the ceiling is. */
  speaker(k: number, chime = 0) {
    this.led.color.set('#ff2a18').multiplyScalar(0.4 + 7 * k);
    this.belts.color.setScalar(0.05 + 1.5 * chime);
  }

  /** Your drink. `fill` 0..1, `ring` ripples from the middle, `tilt` how far the plane leans (the drink stays level). */
  drink(t: number, o: {fill?: number; ring?: number; tilt?: number; at?: V3} = {}) {
    this.cup.visible = true;
    this.cup.position.copy(o.at ?? CUP);
    this.juice.visible = this.top.visible = o.fill !== 0;
    const y1 = lerp(0.0065, 0.08, o.fill ?? 0.92);
    const r0 = 0.0258;
    const r1 = lerp(0.0258, 0.0316, clamp((y1 - 0.005) / 0.082));
    const a = this.juice.geometry.attributes.position as THREE.BufferAttribute;
    const lean = Math.tan(o.tilt ?? 0);
    for (let i = 0; i < a.count; i++) {
      const j = i % 49;
      const th = (j / 48) * Math.PI * 2;
      const up = i < 49;
      const r = (up ? r1 : r0) * 0.985;
      a.setXYZ(i, Math.sin(th) * r, up ? y1 + Math.cos(th) * r * lean : 0.0056, Math.cos(th) * r);
    }
    a.needsUpdate = true;
    const p = this.top.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = this.topRest.getX(i);
      const z = this.topRest.getZ(i);
      const d = Math.hypot(x, z);
      p.setXYZ(i, x * r1 * 0.985, y1 + z * r1 * lean + (o.ring ?? 0) * 0.0011 * Math.sin(d * 19 - t * 21) * (0.35 + 0.65 * (1 - d)), z * r1 * 0.985);
    }
    p.needsUpdate = true;
    this.top.geometry.computeVertexNormals();
  }

  /** Something thick falling from `a` into your cup, `fill` full; `k` thins it out until it breaks. */
  pour(t: number, a: V3, fill: number, k: number) {
    const b = CUP.clone().add(v(0, lerp(0.0065, 0.08, fill) - 0.004, 0));
    this.streamMesh.visible = k > 0.02;
    if (k <= 0.02) return;
    const pts = Array.from({length: 22}, (_, i) => {
      const u = i / 21;
      const w = 0.0016 * u;
      return v(lerp(a.x, b.x, Math.sqrt(u) * 0.75 + u * 0.25) + w * n1(t * 9 + u * 5, 1), lerp(a.y, b.y, u), lerp(a.z, b.z, Math.sqrt(u) * 0.75 + u * 0.25) + w * n1(t * 9 + u * 5, 2));
    });
    this.stream.set(pts, (u) => 0.0052 * k * (1.25 - 0.55 * u + 0.12 * Math.sin(u * 16 - t * 34)));
  }

  /** `k` 0..1 of the message. */
  write(k: number) {
    const {g, tex, paper, k: was} = this.ink;
    if (k === was) return;
    this.ink.k = k;
    g.drawImage(paper, 0, 0);
    let left = clamp(k) * INK;
    g.lineCap = g.lineJoin = 'round';
    const run = (s: P2[], len: number, dx: number, width: number, color: string) => {
      let d = len;
      g.strokeStyle = color;
      g.lineWidth = width;
      g.beginPath();
      g.moveTo(s[0][0] * 1024 + dx, s[0][1] * 1024 + dx);
      for (let j = 1; j < s.length && d > 0; j++) {
        const l = span(s[j - 1], s[j]);
        const u = clamp(d / l);
        g.lineTo(lerp(s[j - 1][0], s[j][0], u) * 1024 + dx, lerp(s[j - 1][1], s[j][1], u) * 1024 + dx);
        d -= l;
      }
      g.stroke();
    };
    STROKES.forEach((s, i) => {
      if (left > HOPS[i]) {
        run(s, left - HOPS[i], 0, 33, '#a50f16');
        run(s, left - HOPS[i], 5, 11, 'rgba(72,2,6,.5)');
        run(s, left - HOPS[i], -6, 7, 'rgba(236,72,72,.5)');
      }
      left -= LENGTHS[i];
    });
    tex.needsUpdate = true;
  }

  /** Lipstick with its tip at `tip`, pointing along `dir`. `out` 0 twisted in, 1 out. `cap` is seconds since she flicked the cap off (below 0 it is still on, null it is gone). */
  hold(tip: V3, dir: V3, out = 1, cap: number | null = null) {
    const l = this.lipstick;
    l.visible = true;
    this.bullet.position.y = lerp(0.022, 0.0465, out);
    l.quaternion.setFromUnitVectors(v(0, 1, 0), dir.clone().normalize());
    const d = dir.clone().normalize();
    const fly = Math.max(0, cap ?? 1);
    l.position.copy(tip).addScaledVector(d, -lerp(0.074, lerp(0.05, 0.0695, out), ss(0, 0.25, fly)));
    if (cap === null) return;
    this.cap.visible = true;
    this.cap.quaternion.copy(l.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(v(0.8, 0, 0.6), fly * 16));
    this.cap.position.copy(l.position).addScaledVector(d, 0.052 + 1.2 * fly).add(v(0.5 * fly, -4.9 * fly * fly, -0.35 * fly));
  }

  /** Dust in the light around `at`. */
  dust(t: number, at: V3, spread: V3) {
    this.motes.visible = true;
    const R = rng(17);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 90; i++) {
      const r = 0.0005 + 0.0009 * R() * R();
      const p = v(R() - 0.5, R(), R() - 0.5);
      const y = (((p.y - t * (0.012 + 0.02 * R())) % 1) + 1) % 1;
      m.makeScale(r, r, r).setPosition(at.x + p.x * spread.x + 0.02 * n1(t * 0.4, i), at.y + (y - 0.5) * spread.y, at.z + p.z * spread.z + 0.02 * n1(t * 0.35, i + 50));
      this.motes.setMatrixAt(i, m);
    }
    this.motes.instanceMatrix.needsUpdate = true;
  }
}

const made = new WeakMap<Stage, Cabin>();
/** Builds the plane the first time a shot asks for it. */
export const cabin = (s: Stage) => {
  let c = made.get(s);
  if (!c) made.set(s, (c = new Cabin(s)));
  return c;
};
