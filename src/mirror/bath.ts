import * as THREE from 'three';
import {Figure, Tube, type Build, type Hand, type Pose} from '../three/figure';
import {mesh, rbox, std, swingDoor} from '../three/room';
import type {Stage} from '../three/stage';
import * as T from '../three/textures';
import {clamp, eout, lerp, n1, rng, ss, v, V3} from '../three/util';
import {breath, write} from './timeline';

// Two bathrooms with one sheet of glass between them, in metres. The mirror hangs on the plane z = 0.
// The real bathroom lies behind the glass, at z < 0. Yours, at z > 0, is only its mirror image: letters, clock and all.
// +x is right when you look into the mirror.

type P2 = [number, number];
type P3 = [number, number, number];

export const MAN: Build = {color: '#e9e4da', head: [0.152, 0.17, 0.156], neck: 0.06, torso: 0.5, hip: 0.94, thigh: 0.47, shin: 0.47, upper: 0.32, fore: 0.3, hand: 0.098, finger: 1, shoulder: 0.1, r: 0.03, eye: [0.29, 0.39, 0.05]};

export const W = 1.25;
export const D = 2.6;
export const H = 2.5;
/** Below this the walls are tiled. */
const DADO = 1.5;
export const PANE = {x: 0.5, y0: 0.97, y1: 2.06};
export const TOP = 0.86;
/** The door is in the left wall, this far from the mirror. */
export const DOORWAY = {z0: 1.42, z1: 2.24, h: 2.04};
export const DOORMID = (DOORWAY.z0 + DOORWAY.z1) / 2;
export const SIGN = {x: -0.47, y: 1.99};
/** Where the pull cord of the lamp ends. */
export const CORD = {x: -0.44, y: 1.5, z: 0.34};

// ---------------------------------------------------------------- the same pose, on the other side of the glass

const nx = (p?: P3): P3 | undefined => p && [-p[0], p[1], p[2]];
const nz = (p?: P3): P3 | undefined => p && [p[0], p[1], -p[2]];
const flipHand = (h?: Hand): Hand | undefined => h && {...h, to: (h.world ? nz : nx)(h.to)!, pole: nx(h.pole), dir: (h.world ? nz : nx)(h.dir), palm: (h.world ? nz : nx)(h.palm)};
export const flip = (p: Pose): Pose => {
  const [a, b] = p.foot ?? [[0.075, 0, 0.03], [-0.075, 0, 0]];
  return {
    ...p,
    at: nz(p.at)!,
    yaw: Math.PI - p.yaw,
    hip: nx(p.hip),
    side: p.side && -p.side,
    head: p.head && [-p.head[0], p.head[1], -p.head[2]],
    L: flipHand(p.R),
    R: flipHand(p.L),
    foot: [nx(b)!, nx(a)!],
    knee: nx(p.knee),
    eyes: p.eyes && {...p.eyes, x: -(p.eyes.x ?? 0)},
  };
};

// ---------------------------------------------------------------- surfaces

/** Old square tiles, `n` to a side, with dark joints and years of water running down them. */
export const tiled = (n: number, seed: number, grout: string, color: (i: number, j: number, r: number) => P3, runs = 0) => {
  const paint = (bump: boolean) =>
    T.tex(1024, 1024, (g, w, h) => {
      const R = rng(seed);
      const c = w / n;
      g.fillStyle = bump ? '#303030' : grout;
      g.fillRect(0, 0, w, h);
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++) {
          const r = R();
          g.fillStyle = `rgb(${(bump ? [200 + 50 * r, 200 + 50 * r, 200 + 50 * r] : color(i, j, r)).join()})`;
          g.beginPath();
          g.roundRect((i + 0.022) * c, (j + 0.022) * c, c * 0.956, c * 0.956, c * 0.05);
          g.fill();
        }
      if (bump) return;
      for (let i = 0; i < runs; i++) {
        const [x, y, l] = [R() * w, R() * h * 0.8, 80 + R() * 500];
        const s = g.createLinearGradient(0, y, 0, y + l);
        s.addColorStop(0, 'rgba(38,30,16,0)');
        s.addColorStop(0.2, `rgba(38,30,16,${0.05 + 0.16 * R()})`);
        s.addColorStop(1, 'rgba(38,30,16,0)');
        g.fillStyle = s;
        g.fillRect(x, y, 2 + R() * 18, l);
      }
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = `rgba(24,20,12,${R() * 0.12})`;
        g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3);
      }
    }, !bump);
  return {map: paint(false), bumpMap: paint(true)};
};

const plaster = () =>
  T.tex(1024, 1024, (g, w, h) => {
    const R = rng(4);
    g.fillStyle = '#6a756e';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      const [x, y, q] = [R() * w, R() * h, 60 + R() * 260];
      const c = R() > 0.55 ? '150,158,146' : '34,38,32';
      for (const dx of [-w, 0, w]) {
        const s = g.createRadialGradient(x + dx, y, 0, x + dx, y, q);
        s.addColorStop(0, `rgba(${c},${0.08 + 0.14 * R()})`);
        s.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = s;
        g.fillRect(0, 0, w, h);
      }
    }
    // damp coming through, and paint letting go
    g.strokeStyle = 'rgba(16,18,14,.55)';
    for (let i = 0; i < 7; i++) {
      let [x, y] = [R() * w, R() * h * 0.5];
      g.lineWidth = 1 + R() * 1.6;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 16; k++) g.lineTo((x += (R() - 0.5) * 46), (y += R() * 34));
      g.stroke();
    }
    for (let i = 0; i < 14000; i++) {
      g.fillStyle = `rgba(${R() > 0.5 ? '210,215,200' : '10,12,8'},${R() * 0.07})`;
      g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3);
    }
  });

/** The sign every bathroom like this has. In the real one you can read it. */
const lettering = () =>
  T.tex(1120, 800, (g, w, h) => {
    g.fillStyle = '#efe9db';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#17140f';
    g.lineWidth = 12;
    g.strokeRect(38, 38, w - 76, h - 76);
    g.fillStyle = '#17140f';
    g.textAlign = 'center';
    g.font = '330px Anton';
    g.fillText('BE', w / 2, 384);
    g.font = '268px Anton';
    g.fillText('YOURSELF', w / 2, 690);
    const R = rng(3);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = `rgba(${R() > 0.6 ? '239,233,219' : '96,74,40'},${R() * 0.1})`;
      g.fillRect(R() * w, R() * h, 1 + R() * 5, 1 + R() * 3);
    }
  });

/** Light at the end of the hall behind his door. Only the real room has one. */
const hallLight = () =>
  T.tex(256, 512, (g, w, h) => {
    g.fillStyle = '#5a3515';
    g.fillRect(0, 0, w, h);
    const s = g.createRadialGradient(w / 2, h * 0.36, 8, w / 2, h * 0.36, h * 0.62);
    s.addColorStop(0, '#ffcf8c');
    s.addColorStop(0.45, '#d18a42');
    s.addColorStop(1, 'rgba(70,40,16,0)');
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
  });

/** Wiped-over glass: faint arcs, and the silver going black round the edge. */
const smudges = () =>
  T.tex(1024, 1116, (g, w, h) => {
    const R = rng(21);
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const [x, y, q, a] = [R() * w, h * (0.4 + R()), 160 + R() * 420, R() * 6];
      for (let k = 0; k < 40; k++) {
        g.strokeStyle = `rgba(205,222,235,${0.03 * R()})`;
        g.lineWidth = 0.6 + R() * 1.8;
        g.beginPath();
        g.arc(x, y, q + k * 2.6, a + R() * 0.2, a + 0.6 + R() * 0.5);
        g.stroke();
      }
    }
    for (let i = 0; i < 420; i++) {
      const side = Math.floor(R() * 4);
      const e = Math.pow(R(), 3) * 60;
      const [x, y] = side < 2 ? [side ? w - e : e, R() * h] : [R() * w, side > 2 ? h - e : e];
      const corner = Math.max(Math.abs(x / w - 0.5), Math.abs(y / h - 0.5)) + Math.min(Math.abs(x / w - 0.5), Math.abs(y / h - 0.5));
      g.fillStyle = `rgba(6,7,8,${0.1 + 0.5 * R()})`;
      g.beginPath();
      g.ellipse(x, y, (3 + R() * 20) * corner, (3 + R() * 26) * corner, R() * 3, 0, 7);
      g.fill();
    }
  });

/** Someone has drawn round it with a red marker. */
const marker = () =>
  T.tex(1024, 800, (g, w, h) => {
    const R = rng(15);
    g.lineCap = 'round';
    for (let k = 0; k < 3; k++) {
      g.strokeStyle = `rgba(255,${26 + 14 * k},24,${0.95 - 0.12 * k})`;
      g.lineWidth = 26 - 6 * k;
      g.beginPath();
      for (let i = 0; i <= 80; i++) {
        const a = -2.2 + k * 0.3 + (i / 80) * (6.9 + 0.3 * k);
        const q = 0.92 + 0.05 * k * (i / 80) + (R() - 0.5) * 0.006;
        g.lineTo(w / 2 + Math.cos(a) * w * 0.455 * q, h / 2 + Math.sin(a) * h * 0.44 * q);
      }
      g.stroke();
    }
  });

/** A flat piece of wall, `x0..x1` along it and `y0..y1` up, whose pattern runs on into its neighbours. */
export const sheet = (x0: number, y0: number, x1: number, y1: number, module: number) => {
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  const {position: p, uv} = g.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / module, p.getY(i) / module);
  return g;
};

// ---------------------------------------------------------------- breath on the glass, and what he writes in it

/** Letters as finger strokes in a box one unit high. */
const FONT: Record<string, [number, P2[][]]> = {
  C: [0.64, [[[0.62, 0.84], [0.42, 1], [0.12, 0.86], [0, 0.46], [0.14, 0.1], [0.42, 0], [0.64, 0.14]]]],
  O: [0.74, [[[0.4, 1], [0.1, 0.84], [0, 0.44], [0.18, 0.06], [0.44, 0], [0.68, 0.24], [0.7, 0.66], [0.5, 0.96], [0.3, 0.98]]]],
  P: [0.62, [[[0.04, 0], [0.04, 1], [0.44, 0.96], [0.58, 0.74], [0.42, 0.52], [0.04, 0.46]]]],
  Y: [0.68, [[[0, 1], [0.35, 0.5]], [[0.68, 1], [0.35, 0.5], [0.24, 0]]]],
  M: [0.86, [[[0, 0], [0.07, 1], [0.43, 0.3], [0.79, 1], [0.86, 0]]]],
  E: [0.6, [[[0.04, 1], [0, 0]], [[0, 1], [0.58, 0.98]], [[0.02, 0.52], [0.48, 0.54]], [[0, 0.02], [0.6, 0]]]],
  D: [0.7, [[[0.04, 1], [0.02, 0]], [[0, 1], [0.42, 0.94], [0.68, 0.66], [0.68, 0.34], [0.42, 0.05], [0, 0]]]],
  N: [0.72, [[[0.02, 0], [0.04, 1], [0.62, 0.02], [0.68, 1]]]],
  "'": [0.16, [[[0.1, 1.06], [0.04, 0.78]]]],
  T: [0.68, [[[0, 0.96], [0.68, 1]], [[0.36, 0.98], [0.32, 0]]]],
  B: [0.64, [[[0.03, 1], [0, 0]], [[0.02, 1], [0.42, 0.96], [0.54, 0.76], [0.38, 0.55], [0.05, 0.52]], [[0.05, 0.52], [0.48, 0.48], [0.62, 0.24], [0.44, 0.02], [0, 0]]]],
  L: [0.56, [[[0.03, 1], [0, 0.02], [0.56, 0]]]],
  A: [0.7, [[[0, 0], [0.36, 1], [0.7, 0]], [[0.14, 0.36], [0.58, 0.38]]]],
  R: [0.66, [[[0.04, 0], [0.04, 1], [0.44, 0.96], [0.58, 0.74], [0.42, 0.52], [0.05, 0.47], [0.3, 0.46], [0.66, 0]]]],
  U: [0.7, [[[0, 1], [0.02, 0.3], [0.2, 0.02], [0.5, 0.02], [0.68, 0.3], [0.7, 1]]]],
  '1': [0.26, [[[0, 0.78], [0.18, 1], [0.18, 0]]]],
  '2': [0.6, [[[0.02, 0.78], [0.2, 0.99], [0.46, 0.96], [0.56, 0.72], [0.36, 0.4], [0, 0.02], [0.6, 0]]]],
  '3': [0.6, [[[0.04, 0.92], [0.34, 1], [0.54, 0.8], [0.42, 0.58], [0.2, 0.53], [0.46, 0.48], [0.6, 0.24], [0.4, 0.02], [0.16, 0], [0, 0.12]]]],
  '.': [0.06, [[[0.02, 0.05], [0.05, 0.01]]]],
};
/** One rule: its lines as text, left edge and baseline. */
const RULES: [string, number, number][][] = [
  [['1. COPY ME', -0.215, 1.79]],
  [["2. DON'T", -0.215, 1.655], ['BE LATE', -0.115, 1.555]],
  [["3. DON'T OPEN", -0.215, 1.42], ['YOUR DOOR', -0.115, 1.32]],
];
const TALL = 0.07;
const span = (a: P2, b: P2) => Math.hypot(a[0] - b[0], a[1] - b[1]);
interface Line {
  strokes: P2[][];
  hops: number[];
  lengths: number[];
  ink: number;
}
const LINES: Line[] = RULES.map((rule) => {
  const strokes: P2[][] = [];
  for (const [words, x0, y0] of rule) {
    let x = x0;
    for (const ch of words) {
      if (ch === ' ') {
        x += TALL * 0.34;
        continue;
      }
      const [w, st] = FONT[ch];
      for (const s of st) strokes.push(s.map(([a, b]): P2 => [x + a * TALL * 0.76, y0 + b * TALL + (n1(x * 40, 3) + a * 0.12) * 0.004]));
      x += (w * 0.76 + 0.17) * TALL;
    }
  }
  const hops = strokes.map((s, i) => (i ? Math.max(0.012, span(strokes[i - 1][strokes[i - 1].length - 1], s[0]) * 0.8) : 0.01));
  const lengths = strokes.map((s, i) => s.slice(1).reduce((a, p, j) => a + span(s[j], p), hops[i]));
  return {strokes, hops, lengths, ink: lengths.reduce((a, b) => a + b, 0)};
});

/** Where the finger is at time `t`, in metres on the glass. */
export const pen = (t: number): P2 => {
  let r = 0;
  while (r < write.length - 1 && t >= write[r + 1][0] - 0.1) r++;
  const {strokes, hops, lengths, ink} = LINES[r];
  let left = clamp((t - write[r][0]) / (write[r][1] - write[r][0])) * ink;
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i];
    if (left <= lengths[i] || i === strokes.length - 1) {
      if (left < hops[i]) {
        const from = i ? strokes[i - 1][strokes[i - 1].length - 1] : s[0];
        const u = ss(0, hops[i], left);
        return [lerp(from[0], s[0][0], u), lerp(from[1], s[0][1], u)];
      }
      let d = left - hops[i];
      for (let j = 1; j < s.length; j++) {
        const l = span(s[j - 1], s[j]);
        if (d <= l || j === s.length - 1) return [lerp(s[j - 1][0], s[j][0], clamp(d / l)), lerp(s[j - 1][1], s[j][1], clamp(d / l))];
        d -= l;
      }
    }
    left -= lengths[i];
  }
  return strokes[0][0];
};

/** Water that runs out of the letters: rule, start, how long it waits after the rule is written, how far it gets. */
const DRIPS: [number, number, number, number, number][] = [
  [0, -0.1, 1.79, -1.2, 0.09], [0, 0.03, 1.79, -0.6, 0.16], [0, 0.135, 1.79, 0.1, 0.11],
  [1, -0.02, 1.655, -0.7, 0.07], [1, -0.105, 1.555, -0.4, 0.13], [1, 0.07, 1.555, 0.2, 0.18],
  [2, 0.11, 1.42, -0.9, 0.06], [2, -0.07, 1.32, -0.3, 0.2], [2, 0.12, 1.32, 0, 0.15],
];

const PX = 1500; // canvas pixels per metre of glass
class Fog {
  readonly group = new THREE.Group();
  readonly mat: THREE.MeshBasicMaterial;
  private g: CanvasRenderingContext2D;
  private map: THREE.CanvasTexture;
  private mask = document.createElement('canvas');
  private cold = document.createElement('canvas');
  private key = '';

  constructor() {
    const w = Math.round(PANE.x * 2 * PX);
    const h = Math.round((PANE.y1 - PANE.y0) * PX);
    const c = document.createElement('canvas');
    this.cold.width = c.width = w;
    this.cold.height = c.height = h;
    this.mask.width = 250;
    this.mask.height = Math.round((250 * h) / w);
    this.g = c.getContext('2d')!;
    // breath on cold glass: thousands of tiny drops
    const g = this.cold.getContext('2d')!;
    const R = rng(8);
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 90; i++) {
      const [x, y, q] = [R() * w, R() * h, 60 + R() * 260];
      const s = g.createRadialGradient(x, y, 0, x, y, q);
      s.addColorStop(0, `rgba(0,0,0,${0.05 + 0.14 * R()})`);
      s.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = s;
      g.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 60000; i++) {
      g.fillStyle = `rgba(0,0,0,${0.06 + R() * 0.26})`;
      g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3);
    }
    this.map = new THREE.CanvasTexture(c);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    this.mat = new THREE.MeshBasicMaterial({map: this.map, transparent: true, depthWrite: false, side: THREE.DoubleSide});
    const geo = new THREE.PlaneGeometry(PANE.x * 2, PANE.y1 - PANE.y0);
    const sheetOf = (m: THREE.Material, order: number) => {
      const o = new THREE.Mesh(geo, m);
      o.position.y = (PANE.y0 + PANE.y1) / 2;
      o.renderOrder = order;
      this.group.add(o);
    };
    sheetOf(this.mat, 3);
    // thick fog is a surface of its own, so the lens can focus on it; clear glass is not
    sheetOf(new THREE.MeshBasicMaterial({map: this.map, transparent: true, colorWrite: false, alphaTest: 0.4, side: THREE.DoubleSide}), 4);
  }

  /** The glass at time `t`. `thick` 0..1 lets it dry, from the middle outward. */
  set(t: number, thick = 1) {
    this.group.visible = thick > 0;
    const key = `${t.toFixed(3)}|${thick.toFixed(3)}`;
    if (key === this.key || !this.group.visible) return;
    this.key = key;
    const {g, mask, cold} = this;
    const {width: w, height: h} = g.canvas;
    const X = (x: number) => (x + PANE.x) * PX;
    const Y = (y: number) => (PANE.y1 - y) * PX;

    const m = mask.getContext('2d')!;
    m.globalCompositeOperation = 'source-over';
    m.clearRect(0, 0, mask.width, mask.height);
    const k = mask.width / w;
    const blob = (x: number, y: number, r: number, a: number) => {
      if (r <= 0.002) return;
      const s = m.createRadialGradient(X(x) * k, Y(y) * k, 0, X(x) * k, Y(y) * k, r * PX * k);
      s.addColorStop(0, `rgba(0,0,0,${a})`);
      s.addColorStop(0.55, `rgba(0,0,0,${a * 0.86})`);
      s.addColorStop(1, 'rgba(0,0,0,0)');
      m.fillStyle = s;
      m.fillRect(0, 0, mask.width, mask.height);
    };
    const one = eout(breath, breath + 1.1, t, 2.4);
    const two = eout(breath + 0.75, breath + 2.0, t, 2);
    for (const [dx, dy, q] of [[0, 0, 0.2], [-0.07, 0.035, 0.15], [0.08, 0.02, 0.16], [0.02, -0.06, 0.15], [-0.03, 0.08, 0.13]]) blob(dx * one, 1.54 + dy * one, q * one, 0.8);
    for (const [dx, dy] of [[-0.24, 0.24], [0.26, 0.26], [0, 0.3], [-0.26, -0.02], [0.27, -0.04], [0, -0.1], [-0.2, -0.3], [0.2, -0.3], [0, -0.42]]) blob(dx, 1.58 + dy, 0.34 * two, 0.75);

    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
    g.clearRect(0, 0, w, h);
    g.drawImage(cold, 0, 0);
    g.globalCompositeOperation = 'destination-in';
    g.imageSmoothingEnabled = true;
    g.drawImage(mask, 0, 0, w, h);

    // the rules
    g.lineCap = g.lineJoin = 'round';
    LINES.forEach(({strokes, hops, lengths, ink}, r) => {
      let left = clamp((t - write[r][0]) / (write[r][1] - write[r][0])) * ink;
      if (left <= 0) return;
      const path = new Path2D();
      for (let i = 0; i < strokes.length && left > hops[i]; i++) {
        const s = strokes[i];
        let d = left - hops[i];
        const pts: P2[] = [s[0]];
        for (let j = 1; j < s.length && d > 0; j++) {
          const l = span(s[j - 1], s[j]);
          const u = clamp(d / l);
          pts.push([lerp(s[j - 1][0], s[j][0], u), lerp(s[j - 1][1], s[j][1], u)]);
          d -= l;
        }
        path.moveTo(X(pts[0][0]), Y(pts[0][1]));
        for (let j = 1; j < pts.length - 1; j++) path.quadraticCurveTo(X(pts[j][0]), Y(pts[j][1]), X((pts[j][0] + pts[j + 1][0]) / 2), Y((pts[j][1] + pts[j + 1][1]) / 2));
        const e = pts[pts.length - 1];
        path.lineTo(X(e[0]), Y(e[1]));
        left -= lengths[i];
      }
      // water pushed aside, then the clean track of the finger
      g.globalCompositeOperation = 'source-atop';
      g.strokeStyle = 'rgba(255,255,255,.5)';
      g.lineWidth = 0.0205 * PX;
      g.stroke(path);
      g.globalCompositeOperation = 'destination-out';
      g.strokeStyle = 'rgba(0,0,0,.5)';
      g.lineWidth = 0.0148 * PX;
      g.stroke(path);
      g.strokeStyle = 'rgba(0,0,0,.94)';
      g.lineWidth = 0.012 * PX;
      g.stroke(path);
    });
    for (const [r, x, y, wait, len] of DRIPS) {
      const u = clamp((t - write[r][1] - wait) / 2.6);
      if (u <= 0) continue;
      const L = len * (1 - Math.pow(1 - u, 2.2)) * (0.86 + 0.14 * Math.sin(u * 17 + x * 90));
      g.globalCompositeOperation = 'destination-out';
      g.strokeStyle = 'rgba(0,0,0,.82)';
      g.lineWidth = 0.0036 * PX;
      g.beginPath();
      g.moveTo(X(x), Y(y));
      for (let i = 1; i <= 8; i++) g.lineTo(X(x + 0.0016 * n1(i * 0.8 + x * 50, 5)), Y(y - (L * i) / 8));
      g.stroke();
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = 'rgba(255,255,255,.85)';
      g.beginPath();
      g.ellipse(X(x + 0.0016 * n1(6.4 + x * 50, 5)), Y(y - L), 0.0026 * PX, 0.0042 * PX, 0, 0, 7);
      g.fill();
    }
    if (thick < 1) {
      g.globalCompositeOperation = 'destination-out';
      const r = lerp(1.25, 0.1, thick) * h;
      const s = g.createRadialGradient(w / 2, h * 0.4, 0, w / 2, h * 0.4, r);
      s.addColorStop(0, `rgba(0,0,0,${1 - thick * 0.6})`);
      s.addColorStop(0.45, `rgba(0,0,0,${1 - thick * 0.75})`);
      s.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = s;
      g.fillRect(0, 0, w, h);
    }
    this.map.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the hand that was late

const glassSkin = (env: THREE.Texture, u: Record<string, THREE.IUniform>) => {
  const m = std({color: '#dfe9f0', metalness: 1, roughness: 0.08, envMap: env, envMapIntensity: 1.7, side: THREE.DoubleSide});
  m.userData.carved = true; // it throws pixels away
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHand; uniform mat4 uInv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHand = (uInv*modelMatrix*vec4(position, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vHand; uniform float uCut;
vec3 h3(vec3 p){ p = fract(p*vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx)*p.zyx); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 q = vHand*92.0; vec3 id = vec3(0.0); float a = 9.0, b = 9.0; vec3 i0 = floor(q);
  for (int x=-1;x<=1;x++) for (int y=-1;y<=1;y++) for (int z=-1;z<=1;z++) { vec3 c = i0 + vec3(x,y,z); vec3 p = c + h3(c + 40.0); float d = distance(p, q); if (d < a) { b = a; a = d; id = p; } else if (d < b) b = d; }
  if (id.y/92.0 > uCut) discard;
  normal = normalize(normal + (h3(id*3.0) - 0.5)*1.25);
  diffuseColor.rgb *= mix(0.05, 1.0, smoothstep(0.03, 0.12, b - a)); }`);
  };
  return m;
};

/** Splinters of the hand, falling. */
class Shards {
  readonly mesh: THREE.InstancedMesh;
  private bits: {at: V3; y: number; q: THREE.Quaternion; go: V3; axis: V3; spin: number; size: number}[] = [];
  constructor(private n: number, mat: THREE.Material) {
    const tri = new THREE.Shape([[-0.5, -0.42], [0.58, -0.28], [-0.08, 0.62]].map(([x, y]) => new THREE.Vector2(x, y)));
    this.mesh = new THREE.InstancedMesh(new THREE.ExtrudeGeometry(tri, {depth: 0.14, bevelEnabled: false}), mat, n);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
  }
  /** Takes their places from the skin of a posed hand. */
  from(grip: THREE.Group) {
    if (this.bits.length) return;
    grip.updateMatrixWorld(true);
    const R = rng(31);
    const parts = grip.children as THREE.Mesh[];
    const p = v();
    for (let i = 0; i < this.n; i++) {
      const part = parts[i % 3 ? 1 + (i % 5) : 0];
      const pos = part.geometry.attributes.position;
      p.fromBufferAttribute(pos, Math.floor(R() * pos.count));
      const y = part.localToWorld(p.clone()).applyMatrix4(grip.matrixWorld.clone().invert()).y;
      this.bits.push({
        at: part.localToWorld(p.clone()),
        y,
        q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)),
        go: v((R() - 0.5) * 0.42, 0.1 + R() * 0.35, (R() - 0.5) * 0.42),
        axis: v(R() - 0.5, R() - 0.5, R() - 0.5).normalize(),
        spin: 3 + R() * 11,
        size: 0.004 + 0.0085 * Math.pow(R(), 1.6),
      });
    }
  }
  /** `loose(y)` says when the piece that sat `y` metres above the wrist lets go. */
  set(t: number, loose: (y: number) => number) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    this.mesh.visible = true;
    this.bits.forEach((b, i) => {
      const d = t - loose(b.y);
      const s = d < 0 || d > 1.4 ? 0 : b.size;
      q.setFromAxisAngle(b.axis, b.spin * d).multiply(b.q);
      this.mesh.setMatrixAt(i, m.compose(b.at.clone().addScaledVector(b.go, d).add(v(0, -2.3 * d * d, 0)), q, v(s, s, s)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** The running tap: one stream down to the hands, and what is left of it below them. */
class Water {
  readonly group = new THREE.Group();
  private stream = new Tube(16, 12);
  private runs = Array.from({length: 5}, () => new Tube(18, 8));
  private drops: THREE.InstancedMesh;
  constructor(mat: THREE.Material) {
    for (const t of [this.stream, ...this.runs]) this.group.add(new THREE.Mesh(t.geo, mat));
    this.drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), mat, 46);
    this.drops.frustumCulled = false;
    this.group.add(this.drops);
  }
  /** `on` 0..1 opens the tap. The water lands on hands at height `y`, or in the bowl. */
  set(t: number, on: number, y = 0.945) {
    this.group.visible = on > 0.01;
    if (!this.group.visible) return;
    const line = (x: number, z: number, y0: number, y1: number, n: number, seed: number, w: number) =>
      Array.from({length: n}, (_, i) => v(x + w * (i / n) * n1((i * 2.4) / n - t * 16, seed), lerp(y0, y1, i / (n - 1)), z + w * (i / n) * n1((i * 2.4) / n - t * 16, seed + 9)));
    this.stream.set(line(0, -0.2, 0.972, y, 16, 3, 0.003), (u) => 0.0082 * on * (1 - 0.32 * u + 0.12 * n1(u * 7 - t * 30, 5)));
    const hands = y > 0.85;
    this.runs.forEach((r, i) => {
      const x = (i - 2) * 0.026 + 0.008 * n1(t * 2.1, i);
      const z = -0.225 - 0.02 * ((i * 2) % 3);
      r.set(line(x, z, 0.885, 0.768, 18, i + 20, 0.012), (u) => (hands ? on : 0.001) * 0.0036 * (0.75 + 0.5 * n1(u * 6 - t * 24, i * 7)) * (1 - 0.3 * u));
    });
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < this.drops.count; i++) {
      const [life, k] = [0.3 + 0.12 * ((i * 0.37) % 1), i * 0.618];
      const n = Math.floor(t / life + k);
      const u = (t / life + k - n) * life;
      const a = 6.283 * ((n * 0.754 + i * 0.317) % 1);
      const f = 0.12 + 0.34 * Math.abs((n * 0.529 + i * 0.713) % 1);
      const s = on * (0.0011 + 0.0016 * Math.abs((n * 0.281 + i * 0.443) % 1));
      this.drops.setMatrixAt(i, m.compose(v(Math.cos(a) * f * u, y - 0.004 + f * 1.4 * u - 4.9 * u * u, -0.21 + Math.sin(a) * f * u * 0.7), q, v(s, s * 1.5, s)));
    }
    this.drops.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the rooms

export interface Side {
  group: THREE.Group;
  /** The right-hand wall, and the wall up to the mirror. It goes away when the camera needs to stand there. */
  near: THREE.Group;
  /** Opens outward, away from the bathroom. */
  open: (a: number) => void;
  tube: THREE.MeshBasicMaterial;
  cord: THREE.Group;
  hall: THREE.Group;
  water: Water;
}

const COPIES = 6;
/** Where the room behind your door stands, and the one behind that. */
export const next = (i: number) => v(-2 * W * i, 0, -0.06 * i * i);

export class Bath {
  readonly you = new Figure(MAN);
  readonly he = new Figure(MAN);
  readonly row = Array.from({length: COPIES}, (_, i) => new Figure(MAN, i < 2 ? 0.75 : 0.4));
  readonly his: Side;
  readonly yours: Side;
  readonly copies: THREE.Group[] = [];
  readonly copyTube = new THREE.MeshBasicMaterial({color: '#fff'});
  readonly glass = new THREE.Group();
  readonly fog = new Fog();
  readonly cut = new THREE.Group();
  readonly ring: THREE.Mesh;
  /** Light under your door. `Stage.room` colours it and puts feet in it. */
  readonly under = new THREE.Group();
  readonly shards: Shards;
  readonly hallGlow = new THREE.MeshBasicMaterial({map: hallLight()});
  readonly smear = new THREE.MeshBasicMaterial({map: smudges(), transparent: true, depthWrite: false, side: THREE.DoubleSide});
  private crackU = {uInv: {value: new THREE.Matrix4()}, uCut: {value: 1}};
  private broken: THREE.MeshStandardMaterial;
  private clock: CanvasRenderingContext2D;
  private clockMap: THREE.CanvasTexture;
  private colon = true;

  constructor(readonly s: Stage) {
    const {env} = s.room;
    const x = s.extra;
    for (const f of [this.you, this.he, ...this.row]) {
      f.glasses.visible = f.hat.visible = f.crack.visible = false;
      x.add(f.group);
    }
    this.you.refine();
    this.he.refine();

    const wall = std({...tiled(10, 11, '#23261f', (_i, _j, r) => [150 + 34 * r, 160 + 30 * r, 148 + 30 * r], 70), bumpScale: 1.6, roughness: 0.3, envMap: env, envMapIntensity: 0.16});
    const paint = std({map: plaster(), bumpMap: T.grime(20, 6, [1, 1]), bumpScale: 0.9, roughness: 0.92});
    const floor = std({...tiled(8, 5, '#14130f', (i, j, r) => ((i + j) % 2 ? [26 + 12 * r, 27 + 12 * r, 28 + 12 * r] : [170 + 34 * r, 166 + 32 * r, 152 + 30 * r]), 0), bumpScale: 1.4, roughness: 0.32, envMap: env, envMapIntensity: 0.2});
    const lid = std({color: '#5b625c', roughness: 0.95});
    const chrome = std({color: '#d2d8dc', metalness: 1, roughness: 0.16, envMap: env, envMapIntensity: 1});
    const steel = std({color: '#7d8387', metalness: 0.9, roughness: 0.34, envMap: env, envMapIntensity: 0.6});
    const white = std({color: '#dcd9cf', roughness: 0.22, envMap: env, envMapIntensity: 0.2, side: THREE.DoubleSide});
    const gloss = std({color: '#bfc2b8', roughness: 0.42, bumpMap: T.grime(24, 6, [1, 2]), bumpScale: 0.3});
    const wood = std({map: T.planks([70, 52, 38], 31, [0.5, 1], 3), roughness: 0.55});
    const cloth = std({color: '#8d9592', bumpMap: T.weave([9, 9]), bumpScale: 0.7, roughness: 0.97, side: THREE.DoubleSide});
    const plastic = std({color: '#0c0c0e', roughness: 0.3, envMap: env, envMapIntensity: 0.5});
    const sign = std({map: lettering(), roughness: 0.5});
    const wet = std({color: '#e4f0fa', roughness: 0.05, envMap: env, envMapIntensity: 1.9, transparent: true, opacity: 0.42});
    const cc = document.createElement('canvas');
    cc.width = 640;
    cc.height = 280;
    this.clock = cc.getContext('2d')!;
    T.drawClock(this.clock, 640, 280, '02:51', true);
    this.clockMap = new THREE.CanvasTexture(cc);
    this.clockMap.colorSpace = THREE.SRGBColorSpace;
    this.clockMap.anisotropy = 8;
    const digits = new THREE.MeshBasicMaterial({map: this.clockMap});
    digits.color.setScalar(2.4);

    const stone = new THREE.Shape([[-0.68, 0], [0.68, 0], [0.68, 0.5], [-0.68, 0.5]].map(([a, b]) => new THREE.Vector2(a, b)));
    stone.holes.push(new THREE.Path().absellipse(0, 0.28, 0.21, 0.15, 0, Math.PI * 2, false, 0));
    const counter = new THREE.ExtrudeGeometry(stone, {depth: 0.03, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 48}).rotateX(-Math.PI / 2);
    const drape = new THREE.PlaneGeometry(0.44, 0.62, 60, 20);
    for (let i = 0, p = drape.attributes.position; i < p.count; i++) p.setZ(i, 0.02 + 0.013 * Math.sin(p.getX(i) * 31 + p.getY(i) * 3) * (0.5 - p.getY(i)) + 0.004 * Math.sin(p.getX(i) * 77));
    drape.computeVertexNormals();

    const side = (): Side => {
      const g = new THREE.Group();
      x.add(g);
      const near = new THREE.Group();
      const hall = new THREE.Group();
      g.add(near, hall);
      /** Pieces of wall `[x0, y0, x1, y1]`, seen from the front, then turned and put in place. */
      const build = (parent: THREE.Object3D, at: P3, turn: number, ...parts: [number, number, number, number][]) => {
        const o = new THREE.Group();
        o.position.set(...at);
        o.rotation.y = turn;
        parent.add(o);
        for (const [x0, y0, x1, y1] of parts) {
          if (y0 < DADO) mesh(sheet(x0, y0, x1, Math.min(y1, DADO), 1.5), wall, o);
          if (y1 > DADO) mesh(sheet(x0, Math.max(y0, DADO), x1, y1, 1.25), paint, o);
          if (y0 < DADO && y1 > DADO) mesh(rbox(x1 - x0, 0.026, 0.02, 0.008), steel, o, [(x0 + x1) / 2, DADO, 0.004]);
        }
        return o;
      };
      const {z0, z1, h} = DOORWAY;
      const {x: px, y0, y1} = PANE;
      build(g, [0, 0, -0.025], Math.PI, [px, 0, W, H], [-px, 0, px, y0], [-px, y1, px, H]);
      build(near, [0, 0, -0.025], Math.PI, [-W, 0, -px, H]);
      const back = build(g, [0, 0, -D], 0, [-W, 0, W, H]);
      const left = build(g, [-W, 0, 0], Math.PI / 2, [0, 0, z0, H], [z1, 0, D, H], [z0, h, z1, H]);
      build(near, [W, 0, 0], -Math.PI / 2, [-D, 0, 0, H]);
      const ground = mesh(sheet(-W, 0, W, D, 0.96), floor, g);
      ground.rotation.x = -Math.PI / 2;
      const top = mesh(new THREE.PlaneGeometry(2 * W, D), lid, g, [0, H, -D / 2]);
      top.rotation.x = Math.PI / 2;

      // mirror frame, lamp, cord
      for (const xx of [-px, px]) mesh(rbox(0.026, y1 - y0 + 0.05, 0.026, 0.006), steel, xx > 0 ? near : g, [xx * 1.024, (y0 + y1) / 2, -0.018]);
      for (const yy of [y0 - 0.012, y1 + 0.012]) mesh(rbox(px * 2 + 0.05, 0.026, 0.026, 0.006), steel, g, [0, yy, -0.018]);
      mesh(rbox(0.74, 0.055, 0.05, 0.012), white, g, [0, 2.215, -0.05]);
      const tube = new THREE.MeshBasicMaterial({color: '#fff'});
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.62, 16), tube);
      glow.rotation.z = Math.PI / 2;
      glow.position.set(0, 2.2, -0.09);
      g.add(glow);
      const cord = new THREE.Group();
      cord.position.set(CORD.x, H, -CORD.z);
      const fall = H - CORD.y;
      mesh(new THREE.CylinderGeometry(0.0022, 0.0022, fall, 8), white, cord, [0, -fall / 2, 0]);
      mesh(new THREE.CylinderGeometry(0.03, 0.036, 0.024, 24), white, cord, [0, -0.012, 0]);
      const knob = mesh(new THREE.SphereGeometry(0.0125, 20, 16), white, cord, [0, -fall, 0]);
      knob.scale.y = 1.7;
      g.add(cord);

      // the sink and what stands around it
      mesh(counter, white, g, [0, TOP - 0.03, -0.02]);
      const bowl = mesh(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), white, g, [0, TOP - 0.002, -0.3]);
      bowl.scale.set(0.211, 0.115, 0.151);
      mesh(rbox(1.24, 0.6, 0.42, 0.01), wood, g, [0, 0.4, -0.24]);
      for (const xx of [-0.61, 0.61]) mesh(rbox(0.03, 0.76, 0.44, 0.006), wood, g, [xx, 0.45, -0.25]);
      mesh(rbox(1.24, 0.13, 0.02, 0.006), wood, g, [0, 0.765, -0.455]);
      for (const xx of [-0.31, 0.31]) {
        mesh(rbox(0.58, 0.56, 0.02, 0.008), wood, g, [xx, 0.4, -0.46]);
        mesh(new THREE.SphereGeometry(0.014, 14, 10), chrome, g, [xx * 0.2, 0.58, -0.482]);
      }
      const pipe = new THREE.CatmullRomCurve3([v(0, 0.87, -0.075), v(0, 0.96, -0.075), v(0, 1.0, -0.1), v(0, 1.005, -0.15), v(0, 0.972, -0.2)]);
      mesh(new THREE.TubeGeometry(pipe, 40, 0.0115, 16), chrome, g);
      mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.02, 28), chrome, g, [0, 0.872, -0.075]);
      for (const xx of [-0.11, 0.11]) {
        mesh(new THREE.CylinderGeometry(0.013, 0.02, 0.05, 20), chrome, g, [xx, 0.885, -0.075]);
        for (const a of [0.4, 0.4 + Math.PI / 2]) mesh(rbox(0.066, 0.011, 0.013, 0.005), chrome, g, [xx, 0.915, -0.075]).rotation.y = a;
      }
      const cup = mesh(new THREE.LatheGeometry([[0, 0], [0.031, 0], [0.036, 0.095], [0.033, 0.095], [0.028, 0.006], [0, 0.006]].map(([a, b]) => new THREE.Vector2(a, b)), 40), white, g, [-0.36, TOP, -0.13]);
      cup.castShadow = true;
      const brush = mesh(rbox(0.009, 0.18, 0.006, 0.003), steel, g, [-0.352, TOP + 0.1, -0.128]);
      brush.rotation.set(0.12, 0.4, -0.2);
      mesh(rbox(0.011, 0.028, 0.016, 0.003), white, brush, [0, 0.078, 0.008]);
      mesh(new THREE.CylinderGeometry(0.03, 0.032, 0.12, 28), wood, g, [-0.5, TOP + 0.06, -0.14]);
      mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.05, 10), chrome, g, [-0.5, TOP + 0.145, -0.14]);
      mesh(rbox(0.014, 0.012, 0.05, 0.004), chrome, g, [-0.5, TOP + 0.168, -0.158]);
      const radio = new THREE.Group();
      radio.position.set(0.385, TOP + 0.042, -0.14);
      radio.rotation.y = Math.PI + 0.28;
      mesh(rbox(0.18, 0.084, 0.06, 0.012), plastic, radio);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.07), digits);
      face.position.z = 0.0306;
      radio.add(face);
      g.add(radio);

      // towel on the left wall
      const rail = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.56, 14), chrome, left, [0.72, 1.42, 0.06]);
      rail.rotation.z = Math.PI / 2;
      for (const xx of [0.45, 0.99]) mesh(rbox(0.02, 0.03, 0.06, 0.006), chrome, left, [xx, 1.42, 0.03]);
      mesh(drape, cloth, left, [0.72, 1.12, 0.055]);

      // the sign, a little crooked
      const board = mesh(rbox(0.6, 0.43, 0.018, 0.004), wood, back, [SIGN.x, SIGN.y, 0.01]);
      board.rotation.z = -0.018;
      const print = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.4), sign);
      print.receiveShadow = true;
      print.position.z = 0.0095;
      board.add(print);

      // door
      const slab = swingDoor(gloss, chrome, z1 - z0 - 0.02, h - 0.02);
      slab.position.set(-W - 0.02, 0.01, -z0 - 0.01);
      slab.name = 'door';
      g.add(slab);
      const open = (a: number) => void (slab.rotation.y = a - Math.PI / 2);
      open(0);
      for (const zz of [z0 - 0.035, z1 + 0.035]) mesh(rbox(0.07, h + 0.07, 0.1, 0.008), gloss, left, [zz, (h + 0.07) / 2, -0.03]);
      mesh(rbox(z1 - z0 + 0.14, 0.07, 0.1, 0.008), gloss, left, [(z0 + z1) / 2, h + 0.035, -0.03]);
      const lit = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.5), this.hallGlow);
      lit.rotation.y = Math.PI / 2;
      lit.position.set(-W - 1.15, 1.25, -DOORMID - 1.7);
      hall.add(lit);
      const boards = mesh(new THREE.PlaneGeometry(1.15, 2.4), wood, hall, [-W - 0.575, 0, -DOORMID]);
      boards.rotation.x = -Math.PI / 2;
      const water = new Water(wet);
      g.add(water.group);
      return {group: g, near, open, tube, cord, hall, water};
    };
    this.his = side();
    this.yours = side();
    this.yours.group.scale.z = -1;

    // the rooms behind your door
    this.yours.open(1.72);
    this.yours.water.group.visible = false;
    for (let i = 1; i <= COPIES; i++) {
      const c = this.yours.group.clone();
      c.position.copy(next(i));
      c.children[0].visible = c.children[1].visible = false; // the wall we look through, and the hall
      c.traverse((o) => {
        if ((o as THREE.Mesh).material === this.yours.tube) (o as THREE.Mesh).material = this.copyTube;
      });
      this.copies.push(c);
      x.add(c);
    }
    this.yours.open(0);

    // the light under the door of the first house, laid at yours
    this.under.add(s.room.strip.clone(), s.room.spill.clone());
    this.under.children.forEach((o, i) => o.position.set(0, i ? 0.004 : 0.009, i ? 0.74 : 0.002));
    this.under.position.set(-W + 0.004, 0, DOORMID);
    this.under.rotation.y = Math.PI / 2;
    x.add(this.under);

    // the glass itself
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(PANE.x * 2, PANE.y1 - PANE.y0), this.smear);
    pane.position.y = (PANE.y0 + PANE.y1) / 2;
    pane.renderOrder = 2;
    this.glass.add(pane);
    x.add(this.glass, this.fog.group);

    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.72), new THREE.MeshBasicMaterial({map: marker(), transparent: true, depthWrite: false, side: THREE.DoubleSide}));
    (this.ring.material as THREE.MeshBasicMaterial).color.set('#ff1408').multiplyScalar(1.5);
    this.ring.position.set(SIGN.x, SIGN.y, D - 0.05);
    x.add(this.ring);

    // both rooms sawn open, for the shot from the side
    const raw = std({color: '#3b3a35', roughness: 0.95});
    const {cut} = this;
    for (const [y0, y1] of [[0, PANE.y0 - 0.02], [PANE.y1 + 0.02, H]]) mesh(new THREE.BoxGeometry(0.02, y1 - y0, 0.054), raw, cut, [PANE.x + 0.012, (y0 + y1) / 2, 0]);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.012, PANE.y1 - PANE.y0, 0.007), new THREE.MeshBasicMaterial({color: '#a9d8ff'}));
    edge.position.set(PANE.x, (PANE.y0 + PANE.y1) / 2, 0);
    cut.add(edge);
    for (const y of [-0.04, H + 0.04]) mesh(new THREE.BoxGeometry(2 * W + 0.05, 0.08, 2 * D + 0.16), raw, cut, [0, y + (y < 0 ? -0.002 : 0.002), 0]);
    for (const z of [-D - 0.04, D + 0.04]) mesh(new THREE.BoxGeometry(2 * W + 0.05, H, 0.07), raw, cut, [0, H / 2, z]);
    x.add(cut);

    this.broken = glassSkin(env!, this.crackU);
    this.shards = new Shards(360, std({color: '#e8f1f6', metalness: 1, roughness: 0.05, envMap: env, envMapIntensity: 2.4, side: THREE.DoubleSide, flatShading: true}));
    x.add(this.shards.mesh);
  }

  /** The bedside clock by the sink. Its dots blink with the one on screen. */
  tick(colon: boolean) {
    if (colon === this.colon) return;
    this.colon = colon;
    T.drawClock(this.clock, 640, 280, '02:51', colon);
    this.clockMap.needsUpdate = true;
  }

  /** Your right hand: whole, or broken mirror from the wrist up to `cut` metres. Call after posing you. */
  hand(cut?: number) {
    const grip = this.you.grips[1];
    for (const m of grip.children as THREE.Mesh[]) m.material = cut === undefined ? this.you.skin : this.broken;
    if (cut === undefined) return;
    this.you.group.updateMatrixWorld(true);
    this.crackU.uInv.value.copy(grip.matrixWorld).invert();
    this.crackU.uCut.value = cut;
  }
}

const built = new WeakMap<Stage, Bath>();
/** The set, built the first time a shot needs it. */
export const bath = (s: Stage): Bath => {
  let b = built.get(s);
  if (!b) {
    built.set(s, (b = new Bath(s)));
    for (const o of s.extra.children) o.visible = false;
  }
  return b;
};
