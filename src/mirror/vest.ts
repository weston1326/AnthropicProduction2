import * as THREE from 'three';
import type {Figure, Pose} from '../three/figure';
import {std} from '../three/room';
import * as T from '../three/textures';
import {clamp, lerp, rng, ss, v, V3} from '../three/util';
import {FPS} from '../timeline';
import {vest as when} from './timeline';

// Jim's work vest. It is real cloth: worn, opened, shrugged off and thrown, worked out once when the set is built.
// After that every frame just looks up its own moment, so frames can still be rendered in any order.

type P2 = [number, number];

// ---------------------------------------------------------------- the sewing pattern, in metres

const TALL = 0.46;
/** Rows from hem to shoulder, the row where the armholes start, the row where the V-neck starts. */
const [ROWS, PIT, VEE] = [30, 17, 15];
/** Columns from the middle of the back to the side, and from the front edge to the side. */
const [BACK, FRONT] = [14, 9];
const WIDE = 2 * BACK + 1;
const STRAP = [0.045, 0.108];
const side = (j: number, w: number) => (j <= PIT ? w : lerp(STRAP[1], w, Math.pow(1 - (j - PIT) / (ROWS - PIT), 3)));
const cutBack = (i: number, j: number): P2 => {
  const [a, s, neck] = [Math.abs(i), side(j, 0.18), BACK - FRONT];
  const top = a < neck ? (a / neck) * STRAP[0] : lerp(STRAP[0], s, (a - neck) / FRONT);
  return [Math.sign(i) * lerp((a / BACK) * s, top, ss(PIT, ROWS, j)), (j / ROWS) * TALL];
};
const cutFront = (i: number, j: number): P2 => [lerp(STRAP[0] * clamp((j - VEE) / (ROWS - VEE)), side(j, 0.17), i / FRONT), (j / ROWS) * TALL];

// Threads that two pieces share are the seams: down the sides and over the shoulders. `s` is 1 for his left, -1 for his right.
const back = (i: number, j: number) => j * WIDE + i + BACK;
const front = (s: number, i: number, j: number) =>
  j === ROWS ? back(s * (BACK - FRONT + i), j) : i === FRONT && j <= PIT ? back(s * BACK, j) : WIDE * (ROWS + 1) + (s > 0 ? 0 : (FRONT + 1) * ROWS) + j * (FRONT + 1) + i;
const COUNT = WIDE * (ROWS + 1) + 2 * (FRONT + 1) * ROWS;

// ---------------------------------------------------------------- the cloth

const PX = 1024;
/** Back on the left half, his left front, his right front. `bump` paints height instead of colour. */
const paint = (bump: boolean) =>
  T.tex(PX * 2, PX, (g, w, h) => {
    const R = rng(12);
    g.fillStyle = bump ? '#7a7a7a' : '#2b2a31';
    g.fillRect(0, 0, w, h);
    const piping = bump ? '#fff' : '#ffc21c';
    const [B, F] = [w / 2, w / 4];
    for (let y = 0; y < h; y++) {
      const j = (1 - y / h) * ROWS;
      const f = side(j, 0.17) - cutFront(0, j)[0];
      const edge = (x: number, half: number, px: number) => {
        const q = (0.0085 / half) * px;
        g.fillRect(x, y, q, 1);
        return q;
      };
      g.fillStyle = piping;
      // front edges and armholes
      edge(B, f, F);
      edge(w - F, f, F);
      if (j > PIT) {
        const q = edge(0, 2 * side(j, 0.18), B);
        g.fillRect(B - q, y, q, 1);
        const r = (0.0085 / f) * F;
        g.fillRect(B + F - r, y, r, 1);
        g.fillRect(w - r, y, r, 1);
      }
    }
    const hem = (0.0085 / TALL) * h;
    g.fillRect(0, h - hem, w, hem);
    g.fillRect(0.3 * B, 0, 0.4 * B, hem);
    g.strokeStyle = bump ? '#3a3a3a' : 'rgba(255,255,255,.13)';
    g.setLineDash([9, 6]);
    g.lineWidth = 2;
    for (const x of [B, w - F]) {
      // pocket, stitched on
      g.strokeRect(x + 0.24 * F, 0.63 * h, 0.52 * F, 0.23 * h);
      g.beginPath();
      g.moveTo(x + 0.24 * F, 0.67 * h);
      g.lineTo(x + 0.76 * F, 0.67 * h);
      g.stroke();
    }
    g.setLineDash([]);
    // snaps
    for (const x of [B, w - F])
      for (let k = 0; k < 4; k++) {
        g.fillStyle = bump ? '#fff' : '#d8d5cc';
        g.beginPath();
        g.ellipse(x + 0.115 * F, (0.55 + 0.125 * k) * h, 10, 13, 0, 0, 7);
        g.fill();
      }
    // The name tag. Everything on your side of the glass is a mirror image, so it reads backwards.
    g.save();
    g.translate(B + 0.6 * F, 0.47 * h);
    g.scale(-1.36, 1);
    g.fillStyle = bump ? '#fff' : '#ffd23a';
    g.beginPath();
    g.roundRect(-86, -44, 172, 88, 12);
    g.fill();
    g.fillStyle = bump ? '#ddd' : '#141210';
    g.font = '76px Anton';
    g.textAlign = 'center';
    g.fillText('JIM', 0, 30);
    g.restore();
    if (!bump)
      for (let i = 0; i < 16000; i++) {
        g.fillStyle = `rgba(${R() > 0.5 ? '255,250,240' : '0,0,0'},${R() * 0.05})`;
        g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 3);
      }
  }, !bump);

const SUB = 14;
const [UPPER, FORE] = [0.32, 0.3];

export class Vest {
  /** The vest itself, and its mirror image in the window. */
  readonly worn: THREE.Mesh;
  readonly late: THREE.Mesh;
  private film: Float32Array[] = [];
  private ids: number[] = [];

  /** `f` is only borrowed to find out where his body is; `counter` is what the vest lands on: height, near edge. */
  constructor(f: Figure, pose: (t: number) => Pose, private t0: number, t1: number, private counter: P2) {
    this.sew(f, pose, Math.round((t1 - t0) * FPS));

    const uv: number[] = [];
    const ix: number[] = [];
    const piece = (cols: number, id: (i: number, j: number) => number, u: (x: number) => number) => {
      const o = this.ids.length;
      for (let j = 0; j <= ROWS; j++)
        for (let i = 0; i <= cols; i++) {
          this.ids.push(id(i, j));
          uv.push(u(i / cols), j / ROWS);
          if (i < cols && j < ROWS) {
            const a = o + j * (cols + 1) + i;
            ix.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1);
          }
        }
    };
    piece(WIDE - 1, (i, j) => back(i - BACK, j), (x) => x / 2);
    piece(FRONT, (i, j) => front(1, i, j), (x) => 0.5 + x / 4);
    piece(FRONT, (i, j) => front(-1, i, j), (x) => 0.75 + x / 4);
    const cloth = std({map: paint(false), bumpMap: paint(true), bumpScale: 1.2, roughness: 0.82, side: THREE.DoubleSide});
    const make = () => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.ids.length * 3), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(ix);
      const m = new THREE.Mesh(g, cloth);
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      return m;
    };
    this.worn = make();
    this.late = make();
    this.late.scale.z = -1;
  }

  /** Puts one of the two where the vest was at time `t`. */
  show(m: THREE.Mesh, t: number) {
    const p = this.film[clamp(Math.round((t - this.t0) * FPS), 0, this.film.length - 1)];
    const a = m.geometry.attributes.position as THREE.BufferAttribute;
    this.ids.forEach((id, i) => a.setXYZ(i, p[id * 3], p[id * 3 + 1], p[id * 3 + 2]));
    a.needsUpdate = true;
    m.geometry.computeVertexNormals();
    m.visible = true;
  }

  /** Cuts the cloth, puts it on him and lets the whole scene play. Threads keep their length; hands, body and counter push back. */
  private sew(f: Figure, pose: (t: number) => Pose, frames: number) {
    const x = new Float64Array(COUNT * 3); // where every knot is
    const p = new Float64Array(COUNT * 3); // where it is going
    const vel = new Float64Array(COUNT * 3);
    const A: number[] = [];
    const L: number[] = [];
    const tie = (a: number, b: number, len: number, k: number) => {
      A.push(a, b);
      L.push(len, k);
    };
    const weave = (i0: number, i1: number, id: (i: number, j: number) => number, cut: (i: number, j: number) => P2) => {
      for (let j = 0; j <= ROWS; j++)
        for (let i = i0; i <= i1; i++)
          for (const [di, dj, k] of [[1, 0, 1], [0, 1, 1], [1, 1, 0.35], [-1, 1, 0.35], [2, 0, 0.09], [0, 2, 0.09]]) {
            const [m, n] = [i + di, j + dj];
            if (m < i0 || m > i1 || n > ROWS) continue;
            const [a, b] = [cut(i, j), cut(m, n)];
            tie(id(i, j), id(m, n), Math.hypot(a[0] - b[0], a[1] - b[1]), k);
          }
    };
    weave(-BACK, BACK, back, cutBack);
    for (const s of [1, -1]) {
      weave(0, FRONT, (i, j) => front(s, i, j), cutFront);
      for (let j = 0; j <= PIT; j++) tie(front(s, FRONT - 1, j), back(s * (BACK - 1), j), (0.17 / FRONT + 0.18 / BACK) * 0.97, 0.12);
    }

    // where his body is
    const body = (t: number) => {
      f.pose(pose(t));
      f.group.updateMatrixWorld(true);
      const w = (q: V3) => f.group.localToWorld(q.clone());
      const {hip, top, S, E, H} = f.bones;
      return [w(hip), w(top), ...S.map(w), ...E.map(w), ...H.map(w), ...f.grips.map((g) => g.localToWorld(v(0, 0.07, 0.03))), v(1, 0, 0).transformDirection(f.group.matrixWorld)];
    };
    let now = body(this.t0);

    // put it on him
    {
      const [hip, top, S0, S1] = now;
      const X = now[10];
      const U = top.clone().sub(hip).normalize();
      const Z = v().crossVectors(X, U);
      const C = S0.clone().add(S1).multiplyScalar(0.5);
      const wrap = (id: number, [a, y]: P2, half: number, dir: number, s: number) => {
        const k = ss(0.55, 1, y / TALL);
        const th = (Math.abs(a) / half) * (Math.PI / 2);
        const q = C.clone().addScaledVector(U, y - TALL + 0.034).addScaledVector(X, s * lerp(0.127 * Math.sin(th), Math.abs(a), k)).addScaledVector(Z, dir * lerp(0.09 * Math.cos(th), 0.012, k));
        x.set(q.toArray(), id * 3);
      };
      for (let j = ROWS; j >= 0; j--) {
        for (const s of [1, -1]) for (let i = 0; i <= FRONT; i++) wrap(front(s, i, j), cutFront(i, j), 0.17, 1, s);
        for (let i = -BACK; i <= BACK; i++) wrap(back(i, j), cutBack(i, j), 0.18, -1, Math.sign(i));
      }
    }

    const pin = (id: number, q: V3) => p.set(q.toArray(), id * 3);
    const dt = 1 / FPS / SUB;
    const q = v();
    const d = v();
    const save = () => this.film.push(Float32Array.from(x));
    save();
    for (let n = 0; n < frames; n++) {
      const then = body(this.t0 + (n + 1) / FPS);
      const calm = n < 15 ? 0.9 : 1 - 1.4 * dt; // the first half second only lets it settle
      for (let k = 1; k <= SUB; k++) {
        const t = this.t0 + (n + k / SUB) / FPS;
        const [hip, top, S0, S1, E0, E1, H0, H1, G0, G1, X] = now.map((a, i) => a.clone().lerp(then[i], k / SUB));
        const U = top.clone().sub(hip).normalize();
        const Z = v().crossVectors(X, U).normalize();
        const [S, E, H, G] = [[S0, S1], [E0, E1], [H0, H1], [G0, G1]];
        const off = ss(when.slip, when.off, t);

        for (let i = 0; i < COUNT * 3; i++) {
          vel[i] = (vel[i] - (i % 3 === 1 ? 9.8 * dt : 0)) * calm;
          p[i] = x[i] + vel[i] * dt;
        }
        for (let it = 0; it < 2; it++) {
          for (let c = 0; c < A.length; c += 2) {
            const [a, b] = [A[c] * 3, A[c + 1] * 3];
            const [dx, dy, dz] = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
            const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
            const m = ((len - L[c]) / len) * 0.5 * L[c + 1];
            p[a] += dx * m;
            p[a + 1] += dy * m;
            p[a + 2] += dz * m;
            p[b] -= dx * m;
            p[b + 1] -= dy * m;
            p[b + 2] -= dz * m;
          }
          // the snaps hold until he pulls them open
          if (t < when.snap)
            for (let j = 1; j < VEE; j++) {
              const [a, b] = [front(1, 0, j) * 3, front(-1, 0, j) * 3];
              for (let m = 0; m < 3; m++) p[a + m] = p[b + m] = (p[a + m] + p[b + m]) / 2;
            }
        }

        // his body: a chest inside the vest while he wears it, then only the stick he is
        const [ax, az] = [lerp(0.1, 0.055, off), lerp(0.072, 0.055, off)];
        const long = top.distanceTo(hip);
        for (let i = 0; i < COUNT; i++) {
          const o = i * 3;
          q.set(p[o], p[o + 1], p[o + 2]);
          d.subVectors(q, hip);
          const y = d.dot(U);
          if (y > -0.2 && y < long) {
            const w = 1 - 0.45 * ss(0.8, 1, y / long);
            const [lx, lz] = [d.dot(X), d.dot(Z)];
            const r = Math.hypot(lx / (ax * w), lz / (az * w));
            if (r < 1) q.addScaledVector(X, lx * (1 / Math.max(r, 0.05) - 1)).addScaledVector(Z, lz * (1 / Math.max(r, 0.05) - 1));
          }
          for (const s of [0, 1])
            for (const [a, b] of [[S[s], E[s]], [E[s], H[s]]]) {
              d.subVectors(b, a);
              const u = clamp(v().subVectors(q, a).dot(d) / d.lengthSq());
              d.multiplyScalar(u).add(a);
              const r = q.distanceTo(d);
              if (r < 0.036 && r > 1e-5) q.sub(d).multiplyScalar(0.036 / r).add(d);
            }
          // the counter: on top of it, or down its front
          const [cy, cz] = this.counter;
          const lie = cy + 0.004 + 0.012 * ((i * 0.618) % 1);
          if (q.y < lie && q.z > cz) {
            if (x[o + 1] > cy - 0.02) {
              q.y = lie;
              q.x = lerp(q.x, x[o], 0.35);
              q.z = lerp(q.z, x[o + 2], 0.35);
            } else q.z = cz;
          }
          p[o] = q.x;
          p[o + 1] = q.y;
          p[o + 2] = q.z;
        }

        // what his hands and shoulders hold on to
        const C = S0.clone().add(S1).multiplyScalar(0.5);
        for (const s of [0, 1]) {
          const e = s ? -1 : 1;
          if (t < when.slip + 0.06) for (let j = 12; j <= 14; j++) pin(front(e, 0, j), G[s].clone().addScaledVector(U, (j - 13) * 0.0153));
          if (t > (s ? when.toss : when.off)) continue;
          for (let i = 0; i <= FRONT; i++) {
            const a = lerp(STRAP[0], STRAP[1], i / FRONT);
            const on = C.clone().addScaledVector(X, e * a).addScaledVector(U, 0.036 - 0.25 * (a - STRAP[0]));
            const far = off * (UPPER + FORE) + (i / FRONT - 0.5) * 0.06;
            const [from, to, u] = far < UPPER ? [S[s], E[s], Math.max(0, far) / UPPER] : [E[s], H[s], (far - UPPER) / FORE];
            const out = Z.clone().multiplyScalar(-0.024).addScaledVector(X, e * 0.018).addScaledVector(U, 0.02);
            const down = from.clone().lerp(to, u).add(out);
            const held = G[s].clone().addScaledVector(X, (i - FRONT / 2) * 0.004);
            pin(back(e * (BACK - FRONT + i), ROWS), on.lerp(down, ss(0, 0.12, off)).lerp(held, ss(when.off - 0.04, when.off + 0.05, t)));
          }
        }

        const thrown = t > when.toss && t - dt <= when.toss;
        for (let i = 0; i < COUNT * 3; i++) {
          vel[i] = clamp((p[i] - x[i]) / dt, -12, 12);
          x[i] = p[i];
        }
        if (thrown)
          for (let i = 0; i < COUNT; i++) {
            vel[i * 3] = lerp(vel[i * 3], when.throw[0], 0.8);
            vel[i * 3 + 1] = lerp(vel[i * 3 + 1], when.throw[1], 0.8);
            vel[i * 3 + 2] = lerp(vel[i * 3 + 2], when.throw[2], 0.8);
          }
      }
      now = then;
      save();
    }
  }
}
