import {staticFile} from 'remotion';
import * as THREE from 'three';
import {bend, Figure, Tube, type Build, type Pose} from '../three/figure';
import {mesh, std} from '../three/room';
import * as T from '../three/textures';
import {clamp, fbm, lerp, mix, n1, rng, ss, v, V3} from '../three/util';
import lines from './face.json';

// La Llorona: a drowned woman, more than two metres tall, in a soaked white dress.

/** Mom is a head shorter than you. She is not. */
const BUILD: Build = {color: '#8b8f95', head: [0.145, 0.17, 0.15], neck: 0.045, torso: 0.56, hip: 1.2, thigh: 0.62, shin: 0.6, upper: 0.36, fore: 0.35, hand: 0.1, finger: 1, shoulder: 0.33, r: 0.02, eye: [0.34, 0.41, 0.1]};
const PALM = 0.84; // the hands were sculpted for somebody larger

type Grip = 'flat' | 'rest';
type Part = 'face' | 'neck' | 'shoe' | Grip;
let parts: Record<Part, THREE.BufferGeometry> | null = null;
let picture: HTMLImageElement;

/** Fetches what scripts/drowned.py made. Has to finish before a stage with her in it is built. */
export const loadHer = async () => {
  if (parts) return;
  const [b, img] = await Promise.all([fetch(staticFile('models/llorona.bin')).then((r) => r.arrayBuffer()), new THREE.ImageLoader().loadAsync(staticFile('models/llorona.jpg'))]);
  picture = img;
  const top = new DataView(b).getUint32(0, true);
  const info: Record<Part, {at: number; verts: number; tris: number; lo: number[]; size: number}> = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, top)));
  const read = (name: Part) => {
    const m = info[name];
    let at = 4 + top + m.at;
    const n = m.verts * 4;
    const q = new Uint16Array(b, at, n);
    const pos = new Float32Array(m.verts * 3);
    const uv = new Float32Array(m.verts * 2);
    for (let i = 0; i < m.verts; i++) {
      const [x, y, z] = [0, 1, 2].map((j) => m.lo[j] + (q[i * 4 + j] / 65535) * m.size); // centimetres
      pos.set([x / 100, y / 100, z / 100], i * 3);
      // the face is the picture seen from the front: the same numbers as in drowned.py
      uv.set(name === 'face' ? [(x * 101.2 + 833) / 1664, Math.max(0.012, 1 - (955 - y * 101.2) / 2080)] : [(x + z * 0.7) / 5, y / 5], i * 2);
    }
    at += n * 2;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(b, at, n), 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(b, at + n, n), 4, true)); // rgb is paint (on the face: r how far the jaw takes a point along, g not yet hair), a is how much open air it sees
    const ix = new Uint32Array(b, at + n * 2, m.tris * 3);
    // the end of her neck goes along with her head and would come out through the dress
    g.setIndex(new THREE.BufferAttribute(name === 'neck' ? ix.filter((_, i) => pos[ix[i - (i % 3)] * 3 + 1] > -0.185) : ix, 1));
    return g;
  };
  parts = {face: read('face'), neck: read('neck'), flat: read('flat'), rest: read('rest'), shoe: read('shoe')};
};

const AIR = 'reflectedLight.indirectDiffuse *= open; reflectedLight.directDiffuse *= mix(DEEP, 1.0, open); reflectedLight.directSpecular *= open*open; reflectedLight.indirectSpecular *= open*open; clearcoatSpecularDirect *= open*open; clearcoatSpecularIndirect *= open*open;';
/** Wet skin. `face` takes its colour from the picture and its jaw from `jaw`; everything else carries its own paint. */
const skin = (env: THREE.Texture | null, shade: THREE.IUniform<number>, jaw?: THREE.IUniform<number>) => {
  const pic = (c: THREE.ColorSpace) => {
    const t = new THREE.Texture(picture);
    t.colorSpace = c;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  const m = new THREE.MeshPhysicalMaterial({
    ...(jaw ? {map: pic(THREE.SRGBColorSpace), bumpMap: pic(THREE.NoColorSpace), bumpScale: 1.5, color: '#d3deee'} : {vertexColors: true, bumpMap: T.grime(22, 9, [1, 1]), bumpScale: 0.7}),
    roughness: 0.52, clearcoat: 0.55, clearcoatRoughness: 0.16, envMap: env, envMapIntensity: 0.05,
  });
  m.userData.carved = Boolean(jaw); // the depth pass knows nothing of a moving jaw
  m.onBeforeCompile = (s) => {
    s.uniforms.uShade = shade;
    s.uniforms.uJaw = jaw ?? {value: 0};
    if (jaw)
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 color; varying vec2 vOpen; uniform float uJaw;')
        .replace('#include <begin_vertex>', 'vec3 transformed = position + vec3(0.0, -0.010, -0.0035)*uJaw*color.r; vOpen = color.ag;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uShade; ${jaw ? 'varying vec2 vOpen;' : ''}`)
      .replace('#include <color_fragment>', jaw ? 'diffuseColor.rgb *= uShade*mix(0.03, 1.0, vOpen.y); float open = vOpen.x*mix(0.35, 1.0, vOpen.y);' : 'diffuseColor.rgb *= pow(vColor.rgb, vec3(2.2))*uShade; float open = vColor.a;')
      .replace('#include <aomap_fragment>', AIR.replace('DEEP', jaw ? '0.04' : '0.3')); // no light finds the bottom of her eyes
  };
  return m;
};

/** A small child's shoe, 14 cm long, its toe toward +z. */
export const shoe = (env: THREE.Texture | null, left = false) => {
  const m = mesh(parts!.shoe, skin(env, {value: 1}), new THREE.Group());
  m.scale.x = left ? -1 : 1;
  return m;
};

/** How far a point of the face (metres) goes along when the jaw drops: the same as in drowned.py. */
const jawAt = (x: number, y: number) => {
  const a = Math.abs(x * 100);
  const wide = 0.1 + 0.9 * Math.max(0, a - 2);
  return ss(-wide, wide, -5.4 - 0.05 * a * a - y * 100) * (1 - 0.75 * ss(3.2, 6.6, a));
};

// ---------------------------------------------------------------- hair

const SKULL = [{c: v(0, 0.034, -0.014), r: v(0.079, 0.094, 0.091)}, {c: v(0, -0.018, 0.012), r: v(0.07, 0.1, 0.082)}];
/** The back of her neck, in the dark of her hair. The hair lies on it. */
const NAPE = {c: v(0, -0.1, -0.042), r: v(0.058, 0.13, 0.052)};
interface Lock {
  root: V3;
  /** which way it goes until it is `reach` away from the parting, then it falls */
  side: number;
  reach: number;
  long: number;
  seed: number;
  strands: {off: V3; r: number; len: number}[];
}
/** Long and wet, parted in the middle. It hangs toward the floor, over her shoulders. The thick middle of every lock is a mesh of its own, because that is enough for a shadow. */
class Hair {
  readonly thick: THREE.Mesh;
  readonly thin: THREE.Mesh;
  private static N = 30;
  private locks: Lock[] = [];

  constructor(env: THREE.Texture | null) {
    const R = rng(31);
    const THIN = 15;
    const COUNT = 220;
    const ROPE = 4; // wet hair runs together: so many neighbours go nearly the same way
    const ropes = Array.from({length: Math.ceil(COUNT / 2 / ROPE) * 2}, () => ({seed: R() * 100, reach: R()}));
    for (let i = 0; i < COUNT; i++) {
      const n = Math.floor((i >> 1) / ROPE);
      const rope = ropes[n * 2 + (i % 2)];
      const u = lerp((i + R()) / COUNT, ((n + 0.5) * 2 * ROPE) / COUNT, 0.6); // 0 at the forehead, 1 low at the back of the head
      const a = lerp(0.66, 2.9, u ** 0.85);
      const side = i % 2 ? 1 : -1;
      const rear = ss(0.3, 0.55, u);
      const x = side * (0.0016 + 0.0022 * R() + 0.074 * R() * rear);
      const k = Math.sqrt(1 - (x / SKULL[0].r.x) ** 2);
      this.locks.push({
        root: v(x, SKULL[0].c.y + Math.sin(a) * SKULL[0].r.y * 1.02 * k, SKULL[0].c.z + Math.cos(a) * SKULL[0].r.z * 1.04 * k),
        side: side * lerp(1, 0.12 * R(), rear),
        reach: lerp(0.066 + 0.012 * lerp(R(), rope.reach, 0.6), 0.075, rear),
        long: lerp(0.58, 0.95, R()),
        seed: rope.seed + 0.8 * R(),
        strands: Array.from({length: THIN + 1}, (_, n) => ({off: n ? v(R() - 0.5, (R() - 0.5) * 0.6, R() - 0.5).multiplyScalar(0.026) : v(), r: n ? 0.00035 + 0.00055 * R() : 0.0032, len: n ? 0.72 + 0.28 * R() : 0.9})),
      });
    }
    // little shine: the lamp right behind her head would turn black hair brown
    const m = new THREE.MeshPhysicalMaterial({color: '#0b0a0b', roughness: 0.3, specularIntensity: 0.3, envMap: env, envMapIntensity: 0.08, side: THREE.DoubleSide});
    const make = (per: number) => {
      const {N} = Hair;
      const rows = this.locks.length * per;
      const g = new THREE.BufferGeometry();
      for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(rows * N * 12), 3));
      const ix: number[] = [];
      for (let s = 0; s < rows; s++)
        for (let i = 0; i < N - 1; i++)
          for (let j = 0; j < 4; j++) {
            const a = (s * N + i) * 4;
            const [b, c, d] = [a + ((j + 1) % 4), a + 4 + j, a + 4 + ((j + 1) % 4)];
            ix.push(a + j, c, b, b, c, d);
          }
      g.setIndex(ix);
      const o = mesh(g, m, new THREE.Group());
      o.frustumCulled = false;
      return o;
    };
    this.thick = make(1);
    this.thin = make(THIN);
  }

  /** Call it after the body has been posed. `sway` is how much the ends move, `wind` pushes them sideways (figure space). */
  fall(f: Figure, t: number, sway: number, wind: V3) {
    const {N} = Hair;
    const {head} = f;
    const {top, mid, up} = f.bones;
    const q = head.quaternion;
    const inv = q.clone().invert();
    // shoulders, chest and back, so that it lies on her and not in her
    const body = [
      {c: top.clone().addScaledVector(up, -0.035), r: v(0.178, 0.066, 0.108)},
      {c: mix(top, mid, 0.55), r: v(0.145, 0.2, 0.126)},
    ];
    const at = Array.from({length: N}, () => v());
    const [T_, A, B, p, d, h, c0, out, off] = [v(), v(), v(), v(), v(), v(), v(), v(), v()];
    const kThick = {k: 0};
    const kThin = {k: 0};
    const put = (o: THREE.Mesh, c: {k: number}, l: Lock, s: Lock['strands'][number], w: number) => {
      const P = o.geometry.attributes.position.array as Float32Array;
      const M = o.geometry.attributes.normal.array as Float32Array;
      for (let i = 0; i < N; i++) {
        const u = i / (N - 1);
        T_.subVectors(at[Math.min(i + 1, N - 1)], at[Math.max(i - 1, 0)]).normalize();
        A.set(0.31, 0.11, 0.94).addScaledVector(T_, -(0.31 * T_.x + 0.11 * T_.y + 0.94 * T_.z)).normalize();
        B.crossVectors(T_, A);
        const r = s.r * (w ? (0.3 + 0.7 * ss(0.1, 0.45, u)) * (1 - 0.93 * ss(0.5, 1, u)) * (1 + 0.3 * n1(u * 7 + l.seed, 8)) : 1 - 0.8 * u * u);
        const gather = ss(0, 0.12, u) * (0.25 + 0.75 * (1 - ss(0.12, 0.62, u))) * (1 + 0.5 * n1(u * 4 + s.r * 9e4, 2)); // wet hair runs together into ropes
        const k = u * s.len * (N - 1);
        c0.lerpVectors(at[Math.floor(k)], at[Math.min(N - 1, Math.floor(k) + 1)], k % 1);
        // on her head the strands shade like one wet surface; on their own they look like wire
        out.copy(c0).sub(head.position).setY(Math.max(-0.02, c0.y - head.position.y - 0.02)).normalize();
        const flat = lerp(0.77, 0.45, ss(0.12, 0.5, u));
        // wet hair clings: on her head a strand lies beside the next one, not on top of it
        off.copy(s.off).multiplyScalar(gather);
        off.y *= 0.5;
        off.addScaledVector(out, -0.85 * (1 - ss(0.3, 0.6, u)) * off.dot(out));
        out.addScaledVector(s.off, 55).normalize(); // every lock is round
        for (let j = 0; j < 4; j++) {
          const x = j === 0 ? 1 : j === 2 ? -1 : 0;
          const y = j === 1 ? 1 : j === 3 ? -1 : 0;
          const n = c.k * 3;
          const [nx, ny, nz] = [A.x * x + B.x * y, A.y * x + B.y * y, A.z * x + B.z * y];
          P[n] = c0.x + off.x + nx * r;
          P[n + 1] = c0.y + off.y + ny * r;
          P[n + 2] = c0.z + off.z + nz * r;
          M[n] = lerp(nx, out.x, flat);
          M[n + 1] = lerp(ny, out.y, flat);
          M[n + 2] = lerp(nz, out.z, flat);
          c.k++;
        }
      }
    };
    for (const l of this.locks) {
      at[0].copy(l.root).applyQuaternion(q).add(head.position);
      // short steps while it follows her head, long ones below
      const fine = 13;
      const step = (i: number) => (i <= fine ? 0.0135 : (l.long - fine * 0.0135) / (N - 1 - fine));
      for (let i = 1; i < N; i++) {
        const u = i / (N - 1);
        h.copy(at[i - 1]).sub(head.position).applyQuaternion(inv);
        const over = 1 - ss(l.reach - 0.02, l.reach, Math.abs(h.x)); // still on top of her head: outward and back, never into her face
        d.set(l.side, -0.1, -0.5 * ss(-0.02, 0.07, h.z)).applyQuaternion(q).multiplyScalar(over * 1.7 * (1 - (h.x / 0.085) ** 2));
        d.y -= 1;
        d.x += sway * u * 0.35 * n1(t * 0.55 + l.seed, 3) + 0.3 * n1(u * 4 + l.seed, 5) * ss(0.1, 0.5, u) + wind.x * u;
        d.z += sway * u * 0.35 * n1(t * 0.48 + l.seed, 7) + 0.3 * n1(u * 4 + l.seed, 9) * ss(0.1, 0.5, u) + wind.z * u;
        at[i].copy(at[i - 1]).addScaledVector(d.normalize(), step(i));
        for (const e of [...SKULL, NAPE]) {
          p.copy(at[i]).sub(head.position).applyQuaternion(inv).sub(e.c).divide(e.r);
          const m = p.length();
          const lift = 1.03 + 0.05 * ((l.seed * 7.3) % 1) * ss(0, 0.2, u) + 0.045 * ss(0, 0.07, u) * (1 - ss(0.1, 0.35, u)); // a dip along the parting
          if (m < lift) at[i].copy(p.multiplyScalar(lift / m).multiply(e.r).add(e.c).applyQuaternion(q).add(head.position));
        }
        for (const e of body) {
          p.copy(at[i]).sub(e.c).divide(e.r);
          const m = p.length();
          const lift = 1.04 + 0.1 * ((l.seed * 3.7) % 1);
          if (m < lift) at[i].copy(p.multiplyScalar(lift / Math.max(m, 1e-3)).multiply(e.r).add(e.c));
        }
      }
      l.strands.forEach((s, k) => (k ? put(this.thin, kThin, l, s, 0) : put(this.thick, kThick, l, s, 1)));
    }
    for (const o of [this.thick, this.thin]) o.geometry.attributes.position.needsUpdate = o.geometry.attributes.normal.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- dress

/** Thin white cotton, soaked: it clings to her, then falls in many small folds. Redrawn for every pose. */
class Gown {
  readonly group = new THREE.Group();
  readonly cloth: THREE.MeshStandardMaterial;
  private static NX = 168;
  private static NY = 64;
  private geo = new THREE.BufferGeometry();
  private sleeves = [new Tube(48, 26, 0), new Tube(48, 26, 0)]; // open at the wrist
  private collar = new Tube(121, 8);

  constructor(env: THREE.Texture | null) {
    const {NX, NY} = Gown;
    const uv: number[] = [];
    const ix: number[] = [];
    for (let j = 0; j <= NY; j++)
      for (let i = 0; i <= NX; i++) {
        uv.push((i / NX) * 2, (j / NY) * 2);
        const q = j * (NX + 1) + i;
        if (i < NX && j < NY) ix.push(q, q + 1, q + NX + 1, q + 1, q + NX + 2, q + NX + 1);
      }
    this.geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NX + 1) * (NY + 1) * 3), 3));
    this.geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.geo.setIndex(ix);
    const dirt = T.tex(512, 512, (g, w, h) => T.pixels(g, w, h, (x, y) => 0.62 + 0.55 * (fbm((x / w) * 5, (y / h) * 5, 4) - 0.5) + 0.3 * (fbm((x / w) * 24, (y / h) * 4, 9) - 0.5)));
    dirt.wrapS = dirt.wrapT = THREE.MirroredRepeatWrapping;
    this.cloth = std({color: '#e6ebee', map: dirt, roughness: 0.5, bumpMap: T.grime(40, 3, [1, 1]), bumpScale: 0.5, envMap: env, envMapIntensity: 0.05, side: THREE.DoubleSide});
    for (const g of [this.geo, this.collar.geo, ...this.sleeves.map((s) => s.geo)]) mesh(g, this.cloth, this.group).frustumCulled = false;
  }

  /** `hem` is how far above the floor it ends, `wide` how far it spreads down there, `train` how far behind her it trails. */
  drape(f: Figure, hem: number, wide: number, train: number, t: number) {
    const {NX, NY} = Gown;
    const {top, mid, hip, up, S, E, H} = f.bones;
    const low = v(hip.x, hem, hip.z - train);
    const neck = v(0, -0.155, -0.014).applyQuaternion(f.head.quaternion).add(f.head.position);
    const spine = new THREE.CatmullRomCurve3([neck, top.clone().addScaledVector(up, 0.005), mix(top, mid, 0.45), mid, mix(mid, hip, 0.6), v(hip.x, hip.y - 0.1, hip.z), mix(v(hip.x, hip.y - 0.1, hip.z), low, 0.5).add(v(0, 0, train * 0.3)), low], false, 'centripetal');
    const p = this.geo.attributes.position as THREE.BufferAttribute;
    const X = v(1, 0, 0);
    const long = spine.getLength();
    for (let j = 0; j <= NY; j++) {
      const m = j < 16 ? j * 0.01 : 0.15 + ((long - 0.15) * (j - 15)) / (NY - 15); // metres down from her collar: her shoulders need the rows
      const k = Math.min(1, m / long);
      const c = spine.getPointAt(k);
      const tan = spine.getTangentAt(k);
      const front = v().crossVectors(tan, X).normalize();
      const skirt = ss(0.3, 1, k);
      const w = lerp(lerp(lerp(0.056, 0.166, ss(0.018, 0.095, m) ** 0.8), 0.122, ss(0.14, 0.42, m)), 0.158, ss(0.42, 0.68, m)) + wide * skirt;
      const d = lerp(lerp(lerp(0.06, 0.094, ss(0.02, 0.15, m)), 0.084, ss(0.16, 0.42, m)), 0.112, ss(0.42, 0.68, m)) + wide * 0.9 * skirt;
      const fold = 0.015 + 0.2 * ss(0.3, 0.9, k);
      for (let i = 0; i <= NX; i++) {
        const a = (i / NX) * Math.PI * 2;
        const [sn, cs] = [Math.sin(a), Math.cos(a)];
        const ring = (q: number, seed: number, run = 1) => n1(q * (1 + sn) + k * run, seed) * 0.5 + n1(q * (1 + cs) - k * run, seed + 1) * 0.5;
        const r = 1 + fold * (0.9 * ring(4, 21) + 0.55 * Math.sin(a * 12 + 3 * ring(2, 23) + 0.25 * n1(t * 0.5, 6)) + 0.4 * ring(12, 25)) + 0.03 * ring(7, 27, 3) * (1 - skirt);
        const gather = 0.0042 * Math.sin(a * 46 + 2.4 * ring(5, 33)) * ss(0.008, 0.035, m) * (1 - ss(0.1, 0.34, m)) + 0.006 * Math.sin(a * 22 + 3 * ring(3, 35)) * ss(0.1, 0.24, m) * (1 - 0.5 * skirt);
        const cling = gather + 0.007 * Math.max(0, n1(k * 46 + 2.5 * sn + 4 * ring(2, 29), 30)) * ss(0.1, 0.2, m) * (1 - ss(0.5, 0.9, m)); // wet creases across her ribs
        const torn = ss(0.95, 1, k) * 0.07 * Math.max(0, ring(17, 31));
        p.setXYZ(j * (NX + 1) + i, c.x + X.x * sn * (w * r + cling), c.y + front.y * cs * (d * r + cling) + torn, c.z + front.z * cs * (d * r + cling));
      }
    }
    p.needsUpdate = true;
    this.geo.computeVertexNormals();
    // a rolled edge around her neck
    this.collar.set(
      Array.from({length: 121}, (_, i) => {
        const q = NX + 1 + Math.round(((i % 120) / 120) * NX);
        const at = v(p.getX(q), p.getY(q), p.getZ(q));
        return at.add(at.clone().sub(neck).setY(0).normalize().multiplyScalar(0.0035)).add(v(0, 0.0022 * Math.sin(i * 1.9) + 0.002, 0));
      }),
      (u) => 0.0052 + 0.0013 * Math.sin(u * 120 * 1.9 + 1),
    );
    // the two edges meet: without this there is a line down her side
    const n = this.geo.attributes.normal as THREE.BufferAttribute;
    for (let j = 0; j <= NY; j++) {
      const [a, b] = [j * (NX + 1), j * (NX + 1) + NX];
      const m = v(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, m.x, m.y, m.z);
      n.setXYZ(b, m.x, m.y, m.z);
    }
    this.sleeves.forEach((s, i) => {
      const from = S[i].clone().add(v((i ? 1 : -1) * 0.006, 0.004, 0));
      const round = (u: number) => Math.sqrt(1 - (1 - Math.min(1, u / 0.065)) ** 2); // closed over her shoulder, or it is a doll's arm when she bends
      s.set(bend(from, E[i], H[i], 48), (u) => round(u) * (0.045 - 0.014 * ss(0.05, 0.5, u) + 0.005 * ss(0.86, 1, u)) * (1 + 0.1 * n1(u * 17, 31 + i) + 0.08 * n1(u * 39, 33 + i)));
    });
  }
}

// ---------------------------------------------------------------- her

export interface Act {
  t: number;
  /** left hand, right hand */
  grip?: [Grip, Grip];
  /** 0 mouth as in the picture, 1 a centimetre further open */
  jaw?: number;
  hem?: number;
  wide?: number;
  train?: number;
  sway?: number;
  wind?: V3;
  /** Darkens her skin, to keep her a shape in the dark. */
  shade?: number;
}

export class Llorona {
  readonly f = new Figure(BUILD);
  readonly hair: Hair;
  readonly gown: Gown;
  /** What a shadow of her needs: the same shapes with far fewer corners. */
  readonly solid: {from: THREE.Object3D; mesh: THREE.Mesh}[] = [];
  private hands: Record<Grip, THREE.Mesh>[];
  private shade = {value: 1};
  private jaw = {value: 0};
  private drops: THREE.Mesh[] = [];

  constructor(env: THREE.Texture | null) {
    if (!parts) throw new Error('Load her first: loadHer()');
    const {f} = this;
    f.glasses.visible = f.crack.visible = f.hat.visible = false;
    f.head.children[0].visible = false; // the egg every stick person has
    const face = skin(env, this.shade, this.jaw);
    mesh(parts.face, face, f.head);
    const scalp = std({color: '#0a0909', roughness: 0.4, envMap: env, envMapIntensity: 0.1});
    const cap = mesh(new THREE.SphereGeometry(1, 48, 32), scalp, f.head, SKULL[0].c.toArray() as [number, number, number]);
    cap.scale.copy(SKULL[0].r).multiplyScalar(0.985);
    mesh(new THREE.SphereGeometry(1, 24, 18), scalp, f.head, NAPE.c.toArray() as [number, number, number]).scale.copy(NAPE.r).multiplyScalar(0.96); // her neck must not shine through the hair
    // single hairs that stuck to her skin, and the water that runs out of her eyes
    const line = (pts: number[][], r: (u: number) => number, lift: number, m: THREE.Material) => {
      const tube = new Tube(pts.length, 6, 2);
      tube.set(pts.map(([x, y, z]) => v(x / 100, y / 100, z / 100 + lift)), r);
      return mesh(tube.geo, m, f.head);
    };
    // the parting: a thin, uneven line of scalp
    line(
      Array.from({length: 24}, (_, i) => 0.6 + i * 0.07).map((a) => [0, (SKULL[0].c.y + Math.sin(a) * SKULL[0].r.y * 0.99) * 100, (SKULL[0].c.z + Math.cos(a) * SKULL[0].r.z * 0.99) * 100]),
      (u) => 0.0017 * (1 + 0.35 * Math.sin(u * 31) * Math.sin(u * 17 + 1)), 0, std({color: '#5a5c6b', roughness: 0.6}),
    );
    const wet = std({color: '#0d0b0b', roughness: 0.25});
    lines.wisps.forEach((p, i) => {
      for (const k of [0, 1, 2]) line(p.map(([x, y, z], j) => [x + 0.13 * k * Math.sin(j / 3 + i) + 0.05 * k, y, z]), (u) => 0.00042 * (1 - 0.7 * u), 0.0006, wet);
    });
    const water = new THREE.MeshPhysicalMaterial({color: '#1c1917', roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMap: env, envMapIntensity: 0.9, transparent: true, opacity: 0.62});
    for (const _ of lines.tears) {
      const d = mesh(new THREE.SphereGeometry(1, 20, 14), water, f.head, [0, 0, 0], false);
      d.scale.set(0.00155, 0.0027, 0.0011);
      this.drops.push(d);
    }
    this.hair = new Hair(env);
    this.gown = new Gown(env);
    const flesh = skin(env, this.shade);
    const throat = skin(env, this.shade);
    throat.color.set('#b9b5c2'); // as dark as her chin
    const neck = mesh(parts.neck, throat, f.head);
    this.hands = f.grips.map((g, i) => {
      for (const c of g.children) c.visible = false;
      const one = (k: Grip) => {
        const m = mesh(parts![k], flesh, g);
        m.scale.set((i ? 1 : -1) * PALM, PALM, PALM); // sculpted once, as a right hand
        return m;
      };
      return {flat: one('flat'), rest: one('rest')};
    });
    f.group.add(this.gown.group, this.hair.thick, this.hair.thin);
    // her outline: head, jaw, hair, dress, hands
    const ball = (c: V3, r: V3) => {
      const o = new THREE.Group();
      o.position.copy(c);
      o.scale.copy(r);
      f.head.add(o);
      this.solid.push({from: o, mesh: new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14))});
    };
    ball(SKULL[0].c, SKULL[0].r);
    ball(v(0, -0.028, 0.035), v(0.055, 0.07, 0.058));
    ball(v(0, -0.02, 0.092), v(0.012, 0.018, 0.016));
    for (const o of [neck, this.hair.thick, ...this.gown.group.children, ...this.hands.flatMap((h) => [h.flat, h.rest])] as THREE.Mesh[]) this.solid.push({from: o, mesh: new THREE.Mesh(o.geometry)});
  }

  pose(p: Pose, o: Act) {
    const {f} = this;
    f.pose(p);
    this.shade.value = o.shade ?? 1;
    this.jaw.value = o.jaw ?? 0;
    this.hands.forEach((h, i) => {
      const g = o.grip?.[i] ?? 'rest';
      h.flat.visible = g === 'flat';
      h.rest.visible = g === 'rest';
    });
    this.gown.drape(f, o.hem ?? 0.02, o.wide ?? 0.16, o.train ?? 0.06, o.t);
    this.hair.fall(f, o.t, o.sway ?? 0.35, o.wind ?? v());
    // each drop hangs, slips, and hangs again on its way down
    this.drops.forEach((d, i) => {
      const line = lines.tears[i];
      const k = o.t * (0.2 + 0.05 * i) + i * 0.37;
      const u = clamp((k % 1) + 0.045 * n1(k * 9, i));
      const at = u * (line.length - 1);
      const [a, b] = [line[Math.floor(at)], line[Math.min(line.length - 1, Math.floor(at) + 1)]];
      const [x, y, z] = [0, 1, 2].map((j) => lerp(a[j], b[j], at % 1) / 100);
      const j = this.jaw.value * jawAt(x, y);
      d.position.set(x, y - 0.01 * j, z + 0.0004 - 0.0035 * j);
      d.visible = u > 0.02 && u < 0.98;
    });
    f.group.updateMatrixWorld(true);
  }
}
