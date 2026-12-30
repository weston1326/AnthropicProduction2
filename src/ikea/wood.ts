import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Figure, type Build, type Pose} from '../three/figure';
import {mesh, rbox, std} from '../three/room';
import * as T from '../three/textures';
import {n1, rng, v, V3} from '../three/util';

type P2 = [number, number];

// ---------------------------------------------------------------- wood

const paint = (g: CanvasRenderingContext2D, w: number, h: number, seed: number, k: number) => {
  const R = rng(seed);
  g.fillStyle = '#f3eadb';
  g.fillRect(0, 0, w, h);
  const lines = Math.round((w / 512) * 420);
  for (let i = 0; i < lines; i++) {
    const broad = i < lines / 7;
    const x = R() * w;
    const [amp, phase, waves] = [4 + R() * 14, R() * 6.28, 1 + Math.floor(R() * 2)];
    g.strokeStyle = `rgba(${R() > 0.25 ? '104,58,22' : '255,246,228'},${k * (broad ? 0.05 + 0.09 * R() : 0.06 + 0.34 * R() * R())})`;
    g.lineWidth = broad ? 10 + R() * 26 : 0.7 + R() * 2.2;
    for (const dx of [-w, 0, w]) {
      g.beginPath();
      for (let y = 0; y <= h; y += 32) g[y ? 'lineTo' : 'moveTo'](x + dx + amp * Math.sin((y / h) * Math.PI * 2 * waves + phase), y);
      g.stroke();
    }
  }
  for (let i = 0; i < w * 14; i++) {
    g.fillStyle = `rgba(80,42,14,${k * (0.08 + 0.24 * R())})`;
    g.fillRect(R() * w, R() * h, 1, 3 + R() * 16);
  }
};
/** Grain running up the picture. It is nearly white, so the colour of the material decides what kind of wood it is. */
export const grain = (seed: number, repeat: P2 = [1, 1], k = 1) => T.tex(512, 1024, (g, w, h) => paint(g, w, h, seed, k), true, repeat);

/** A piece from the lathe, standing on the origin. `shape` lists [how far along, radius]. */
const turned = (len: number, shape: P2[], sides = 40) =>
  new THREE.LatheGeometry(
    new THREE.SplineCurve(shape.map(([k, r]) => new THREE.Vector2(r, k * len))).getPoints(48).map((p) => new THREE.Vector2(Math.max(p.x, 1e-4), p.y)),
    sides,
  );
const limb = (len: number, r: number) => turned(len, [[0, 0], [0.012, 0.5 * r], [0.06, 0.82 * r], [0.28, r], [0.8, 0.78 * r], [0.94, 0.6 * r], [0.988, 0.4 * r], [1, 0]]);
/** Lays a piece that stands on its origin from `a` toward `b`. */
const along = (o: THREE.Object3D, a: V3, b: V3) => {
  o.position.copy(a);
  o.quaternion.setFromUnitVectors(v(0, 1, 0), b.clone().sub(a).normalize());
};

export const PINE = '#d9a869';
/** Varnished pieces, and the darker balls between them. */
export const pine = () => {
  const map = grain(7, [2, 1]);
  return {wood: std({color: PINE, map, bumpMap: map, bumpScale: 0.6, roughness: 0.42}), ball: std({color: '#8d5c2c', map, roughness: 0.5})};
};
type Pine = ReturnType<typeof pine>;

// ---------------------------------------------------------------- a jointed wooden hand

/** Same space as the clay hands: fingers along +y, palm toward +z. `side` 1 is a left hand, -1 a right one. `L` is its size. */
export class WoodHand {
  readonly group = new THREE.Group();
  private joints: THREE.Group[][] = [];
  private last: number[] = [];
  constructor(L: number, private side: 1 | -1, {wood, ball}: Pine) {
    const outline = new THREE.Shape(([[-0.2, 0.05], [0.2, 0.05], [0.37, 0.42], [0.37, 0.74], [-0.37, 0.74], [-0.37, 0.42]] as P2[]).map(([x, y]) => new THREE.Vector2(x * L, y * L)));
    const palm = new THREE.ExtrudeGeometry(outline, {depth: 0.13 * L, bevelThickness: 0.055 * L, bevelSize: 0.05 * L, bevelSegments: 6, curveSegments: 8});
    palm.translate(0, 0, -0.065 * L);
    const uv = palm.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / L / 1.6, uv.getY(i) / L / 3);
    mesh(palm, wood, this.group);
    mesh(new THREE.SphereGeometry(0.17 * L, 28, 20), ball, this.group);
    for (let k = 0; k < 5; k++) {
      const s = -side; // the thumb's side
      const r = L * (k ? 0.075 : 0.088);
      const lens = k ? [0.31, 0.24, 0.19].map((x) => x * L * [1, 1, 1.13, 1.05, 0.86][k]) : [0.25 * L, 0.3 * L];
      let parent: THREE.Object3D = this.group;
      this.last.push(lens[lens.length - 1]);
      this.joints.push(
        lens.map((len, i) => {
          const j = new THREE.Group();
          if (i) j.position.y = lens[i - 1];
          else j.position.set(...(k ? ([s * L * (0.3 - 0.2 * (k - 1)), L * 0.81, 0] as const) : ([s * L * 0.3, L * 0.2, L * 0.07] as const)));
          mesh(new THREE.SphereGeometry(r * 0.86, 20, 14), ball, j);
          const last = i === lens.length - 1;
          mesh(turned(len, [[0, 0], [0.05, 0.6 * r], [0.16, 0.98 * r], [0.5, 0.96 * r], [last ? 0.8 : 0.84, (last ? 0.86 : 0.92) * r], [0.95, 0.52 * r], [1, 0]], 24), wood, j);
          parent.add(j);
          parent = j;
          return j;
        }),
      );
    }
  }
  /** Where the end of finger `k` is, in the space of the hand: the thumb is 0, the pointing finger 1. */
  tip(k: number) {
    const o = v(0, this.last[k], 0);
    for (let j: THREE.Object3D = this.joints[k][this.joints[k].length - 1]; j !== this.group; j = j.parent!) {
      j.updateMatrix();
      o.applyMatrix4(j.matrix);
    }
    return o;
  }
  /** Puts the loose hand down so that its pointing finger ends at `at`. */
  reachTo(at: V3, dir: V3, palm: V3) {
    const d = dir.clone().normalize();
    const p = palm.clone().addScaledVector(d, -palm.dot(d)).normalize();
    const {group: g} = this;
    g.visible = true;
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v().crossVectors(d, p), d, p));
    g.position.copy(at).sub(this.tip(1).applyQuaternion(g.quaternion));
  }
  /** `curl` 0 is straight and 1 a loose fist; five numbers set the thumb and the fingers one by one. */
  pose(curl: number | number[], spread = 0.12) {
    this.joints.forEach((js, k) => {
      const c = Array.isArray(curl) ? curl[k] : curl;
      const s = -this.side;
      if (k) {
        js[0].rotation.set(0.8 * c, 0, -s * spread * 1.2 * (2.5 - k), 'ZXY');
        js[1].rotation.x = 0.75 * c;
        js[2].rotation.x = 0.5 * c;
      } else {
        js[0].rotation.set(0.6 * c, 0, -s * (0.95 - Math.max(0, c - 1) * 2.6), 'ZXY');
        js[1].rotation.set(0.7 * c, 0, s * 0.35, 'ZXY');
      }
    });
  }
}
/** Swaps a clay hand for a wooden one. The figure keeps moving it. */
export const woodenHand = (f: Figure, i: 0 | 1, m: Pine, size = f.b.hand * 1.12) => {
  const h = new WoodHand(size, i ? -1 : 1, m);
  for (const o of f.grips[i].children) o.visible = false;
  f.grips[i].add(h.group);
  return h;
};

// ---------------------------------------------------------------- the big one

/** An artist's mannequin, 2.7 metres tall. The figure inside does the bending and is never seen. */
const DOLL: Build = {color: '#fff', head: [0.168, 0.255, 0.186], neck: 0.13, torso: 0.8, hip: 1.36, thigh: 0.65, shin: 0.65, upper: 0.52, fore: 0.5, hand: 0.2, finger: 1, shoulder: 0.58, r: 0.1, eye: [0.01, 0.4, 0]};

const egg = ([hx, hy, hz]: Build['head']) => {
  const n = 72;
  const g = new THREE.LatheGeometry(
    Array.from({length: n + 1}, (_, i) => {
      const a = (i / n) * Math.PI;
      return new THREE.Vector2(Math.max(1e-4, Math.sin(a) * (1 - 0.17 * Math.cos(a))), -Math.cos(a) * hy);
    }),
    96,
  );
  return g.rotateY(Math.PI).scale(hx, 1, hz); // the seam goes to the back
};
/** The head: blank, or with two eyes somebody scribbled on it in pencil. */
const headMap = (seed: number) =>
  T.tex(2048, 1024, (g, w, h) => {
    paint(g, w, h, 21, 1);
    if (!seed) return;
    const R = rng(seed);
    for (const s of [-1, 1]) {
      const [x, y] = [w * (0.5 + s * 0.066), h * 0.43];
      // a hand that goes round and round, presses hard, and misses
      for (let i = 0; i < 15; i++) {
        const r = i < 5 ? 88 + R() * 14 : 14 + R() * 74;
        const [dx, dy, wide] = [(R() - 0.5) * 20, (R() - 0.5) * 24, 0.86 + 0.24 * R()];
        g.strokeStyle = `rgba(${R() > 0.8 ? '66,62,66' : '16,14,18'},${0.62 + 0.36 * R()})`;
        g.lineWidth = 5 + R() * 8;
        g.lineCap = g.lineJoin = 'round';
        g.beginPath();
        for (let a = 0; a < 9; a += 0.1) {
          const q = r * (1 + 0.11 * n1(a * 1.7, seed * 9 + i)) * (1 - 0.02 * a);
          g.lineTo(x + dx + Math.cos(a * s + seed + i) * q * wide, y + dy + Math.sin(a * s + seed + i) * q * 1.14);
        }
        g.stroke();
      }
    }
  });

export class Doll {
  readonly f = new Figure(DOLL, 0.1);
  readonly hands: WoodHand[];
  private faces = [0, 3, 4, 5].map(headMap);
  private skin = std({color: PINE, roughness: 0.4, map: this.faces[0], bumpMap: this.faces[0], bumpScale: 0.5});
  private parts: Record<'chest' | 'waist' | 'hips' | 'neck', THREE.Mesh>;
  private limbs: {upper: THREE.Mesh; fore: THREE.Mesh; thigh: THREE.Mesh; shin: THREE.Mesh; foot: THREE.Mesh; balls: THREE.Mesh[]}[];

  constructor(m = pine()) {
    const {f} = this;
    const b = f.b;
    const own = [f.head, ...f.grips] as THREE.Object3D[];
    for (const o of f.group.children) if (!own.includes(o)) o.visible = false;
    for (const o of f.head.children) o.visible = false;
    mesh(egg(b.head), this.skin, f.head);
    this.hands = [woodenHand(f, 0, m, b.hand), woodenHand(f, 1, m, b.hand)];
    const part = (g: THREE.BufferGeometry, mat: THREE.Material = m.wood) => mesh(g, mat, f.group);
    const ball = (r: number) => part(new THREE.SphereGeometry(r, 28, 20), m.ball);
    this.parts = {
      chest: part(turned(0.47, [[0, 0], [0.02, 0.07], [0.12, 0.105], [0.5, 0.158], [0.8, 0.178], [0.93, 0.13], [1, 0]]).scale(1.2, 1, 0.78)),
      waist: ball(0.098),
      hips: part(turned(0.37, [[0, 0], [0.04, 0.09], [0.28, 0.142], [0.62, 0.13], [0.94, 0.085], [1, 0]]).scale(1.14, 1, 0.86)),
      neck: part(turned(0.2, [[0, 0], [0.05, 0.05], [0.5, 0.048], [0.95, 0.05], [1, 0]])),
    };
    const sole = new THREE.Shape(([[-0.08, 0], [0.24, 0], [0.265, 0.03], [0.2, 0.055], [0.06, 0.1], [-0.06, 0.1], [-0.1, 0.05]] as P2[]).map(([x, y]) => new THREE.Vector2(x, y)));
    const foot = new THREE.ExtrudeGeometry(sole, {depth: 0.07, bevelThickness: 0.022, bevelSize: 0.012, bevelSegments: 5}).translate(0, 0.012, -0.035).rotateY(-Math.PI / 2);
    this.limbs = [0, 1].map(() => ({
      upper: part(limb(b.upper, 0.058)),
      fore: part(limb(b.fore - 0.03, 0.05)),
      thigh: part(limb(b.thigh, 0.084)),
      shin: part(limb(b.shin, 0.066)),
      foot: part(foot),
      balls: [0.066, 0.046, 0.062, 0.046].map(ball), // shoulder, elbow, knee, ankle
    }));
  }

  /** `drawn` puts the pencil eyes on: they are scribbled again and again, eight times a second. */
  pose(p: Pose, t = 0, drawn = false) {
    const {f, parts, limbs} = this;
    f.pose(p);
    const {hip, mid, top, up, S, E, H, K, F} = f.bones;
    along(parts.chest, mid.clone().addScaledVector(up, 0.03), top);
    parts.waist.position.copy(mid).addScaledVector(up, -0.035);
    along(parts.hips, hip.clone().addScaledVector(up, -0.09), mid);
    along(parts.neck, top.clone().addScaledVector(up, -0.03), f.head.position);
    limbs.forEach((l, i) => {
      const s = i ? -1 : 1;
      const side = v(s * f.b.r * 0.8, 0, 0); // where the figure inside hangs its legs
      along(l.upper, S[i], E[i]);
      along(l.fore, E[i], H[i]);
      along(l.thigh, hip.clone().add(side), K[i]);
      along(l.shin, K[i], F[i]);
      l.foot.position.set(F[i].x, F[i].y - f.b.r, F[i].z);
      l.foot.rotation.y = s * 0.12;
      [S[i], E[i], K[i], F[i]].forEach((at, k) => l.balls[k].position.copy(at));
    });
    this.skin.map = this.faces[drawn ? 1 + (Math.floor(t * 8) % 3) : 0];
    const curl = [p.L?.curl ?? 0.35, p.R?.curl ?? 0.35];
    this.hands.forEach((h, i) => h.pose(curl[i], (i ? p.R : p.L)?.spread));
  }
}

// ---------------------------------------------------------------- boards

/** Cuts boards with the grain along their length, each from another part of the tree. */
export const sawmill = (seed: number) => {
  const R = rng(seed);
  return (w: number, h: number, d: number, at: [number, number, number], o: {round?: number; tilt?: number} = {}) => {
    const g = o.round ? rbox(w, h, d, o.round) : new THREE.BoxGeometry(w, h, d).toNonIndexed();
    const {position: p, uv} = g.attributes;
    const [a, b] = [R(), R()];
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const [far, wide] = d > w && d > h ? [z, x + y] : w > h ? [x, y + z] : [y, x + z];
      uv.setXY(i, wide / 0.34 + a, far / 1.1 + b);
    }
    if (o.tilt) g.rotateX(o.tilt);
    return g.translate(...at);
  };
};
export const join = (parts: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(parts);
  if (!g) throw new Error('These boards do not fit together');
  return g;
};
