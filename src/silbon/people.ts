import * as THREE from 'three';
import {bend, Figure, Tube, type Build, type Pose} from '../three/figure';
import {mesh, std} from '../three/room';
import * as T from '../three/textures';
import {clamp, lerp, n1, rng, ss, v} from '../three/util';

/** You, the same build as in the last videos. */
const MAN: Build = {color: '#e9e4da', head: [0.152, 0.17, 0.156], neck: 0.06, torso: 0.5, hip: 0.94, thigh: 0.47, shin: 0.47, upper: 0.32, fore: 0.3, hand: 0.098, finger: 1, shoulder: 0.1, r: 0.03, eye: [0.29, 0.39, 0.05]};
/** Three metres tall, most of it legs. */
const SILBON: Build = {color: '#a39b8d', head: [0.142, 0.212, 0.152], neck: 0.19, torso: 0.72, hip: 1.74, thigh: 0.88, shin: 0.88, upper: 0.7, fore: 0.76, hand: 0.14, finger: 2.3, shoulder: 0.14, r: 0.031, eye: [0.34, 0.41, 0.1]};

/** No glasses, no Santa hat: every figure starts out with both. */
const plain = (f: Figure) => {
  f.glasses.visible = f.crack.visible = f.hat.visible = false;
  f.glint.color.setScalar(0);
  return f;
};

// ---------------------------------------------------------------- what people wear

const knitCap = (f: Figure, color: string) => {
  const [hx, hy, hz] = f.b.head;
  const shape: [number, number][] = [[0.95, 0.35], [1.05, 0.345], [1.085, 0.4], [1.09, 0.52], [1.055, 0.625], [0.975, 0.64], [0.95, 0.68], [0.86, 0.86], [0.66, 1.03], [0.38, 1.135], [0.14, 1.17], [0, 1.175]];
  const g = new THREE.LatheGeometry(new THREE.CatmullRomCurve3(shape.map(([r, y]) => v(r, y, 0)), false, 'centripetal').getPoints(70).map((p) => new THREE.Vector2(Math.max(p.x, 1e-4), p.y)), 288);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.atan2(x, z);
    const knit = 1 + 0.014 * Math.cos(a * 48) + 0.006 * Math.sin(y * 150) * Math.cos(a * 48);
    p.setXYZ(i, x * hx * knit, y * hy, z * hz * knit);
  }
  g.computeVertexNormals();
  mesh(g, std({color, roughness: 0.95}), f.head).rotation.x = -0.1;
};

/** A hat with a wide brim. It sits on `f`, or lies on the ground if nobody wears it. `torn` is how ragged the brim is. */
const brimmed = (o: {head: [number, number, number]; brim: number; crown: number; color: string; band: string; torn?: number; seed?: number}) => {
  const [hx, hy, hz] = o.head;
  const r = hx * 1.0;
  const torn = o.torn ?? 0;
  const g = new THREE.Group();
  const shape: [number, number][] = [[0, o.crown], [r * 0.5, o.crown * 1.02], [r * 0.8, o.crown * 0.93], [r * 0.93, o.crown * 0.6], [r * 1.0, 0.03], [r * 1.07, 0.004], [lerp(r, o.brim, 0.5), -0.006], [o.brim * 0.97, 0.004], [o.brim, 0.012], [o.brim * 0.995, 0.002], [lerp(r, o.brim, 0.5), -0.016], [r * 1.0, -0.008]];
  const geo = new THREE.LatheGeometry(shape.map(([a, b]) => new THREE.Vector2(a, b)), 180);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const rad = Math.hypot(x, z);
    const a = Math.atan2(x, z);
    const out = clamp((rad - r * 1.05) / (o.brim - r * 1.05));
    const tear = torn * out ** 3 * (0.5 * Math.max(0, n1(a * 2.9 + 3, o.seed)) + 0.34 * Math.max(0, n1(a * 11, 5)));
    x *= 1 - tear;
    z *= 1 - tear;
    // sags in front and behind, curls up at the sides
    y += out ** 1.6 * (0.05 * Math.sin(a) ** 2 - 0.045 * Math.cos(a) ** 2 + torn * 0.05 * n1(a * 1.7, 8));
    // a dent along the top
    if (y > o.crown * 0.7) y -= 0.03 * Math.exp(-((x / 0.035) ** 2)) * ss(0.7, 1, y / o.crown);
    p.setXYZ(i, x, y, z * (hz / hx));
  }
  geo.computeVertexNormals();
  mesh(geo, std({color: o.color, roughness: 0.94, bumpMap: T.weave([26, 14]), bumpScale: 0.9, side: THREE.DoubleSide}), g);
  const band = mesh(new THREE.CylinderGeometry(r * 1.005, r * 1.03, 0.032, 48, 1, true), std({color: o.band, roughness: 0.8, side: THREE.DoubleSide}), g, [0, 0.028, 0]);
  band.scale.z = hz / hx;
  g.position.y = hy * 0.47;
  g.rotation.x = 0.1;
  return g;
};

const scarf = (f: Figure, color: string) => {
  const cloth = std({color, roughness: 0.95, bumpMap: T.weave([10, 3]), bumpScale: 0.8});
  const o = new THREE.Group();
  mesh(new THREE.TorusGeometry(0.056, 0.027, 16, 48), cloth, o).rotation.x = Math.PI / 2 + 0.12;
  mesh(new THREE.TorusGeometry(0.05, 0.022, 16, 48), cloth, o, [0, 0.026, 0.004]).rotation.x = Math.PI / 2 - 0.1;
  const tail = mesh(new THREE.BoxGeometry(0.055, 0.2, 0.016, 4, 8, 1), cloth, o, [0.03, -0.11, 0.062]);
  tail.rotation.set(-0.12, 0, 0.08);
  f.group.add(o);
  return () => o.position.copy(f.bones.top).addScaledVector(f.bones.up, 0.014); // it stays on the neck when the head turns
};

/** The only thing under his nose: stick people have no mouths. */
const moustache = (f: Figure) => {
  const [hx, hy, hz] = f.b.head;
  const o = new THREE.Group();
  const grey = std({color: '#4a4641', roughness: 1});
  for (const k of [-1, 1]) {
    const t = new Tube(16, 12);
    const on = (x: number, y: number) => v(x * hx, y * hy, Math.sqrt(Math.max(0.05, 1 - x * x - y * y)) * hz + 0.008);
    t.set(Array.from({length: 16}, (_, i) => on(k * lerp(0.02, 0.5, i / 15), -0.44 - 0.2 * (i / 15) ** 2)), (u) => 0.016 * Math.sin(Math.PI * (0.2 + 0.8 * u)) + 0.002);
    mesh(t.geo, grey, o);
  }
  f.head.add(o);
  return o;
};

/** A ragged cloth over the shoulders, torn along the bottom. Its collar is at the origin. */
const poncho = (color: string) => {
  const [nx, ny] = [168, 26];
  const R = rng(31);
  const tears = Array.from({length: 24}, () => 0.02 + 0.17 * R() * R());
  const pos: number[] = [];
  const uv: number[] = [];
  const ix: number[] = [];
  for (let j = 0; j <= ny; j++)
    for (let i = 0; i <= nx; i++) {
      const k = j / ny;
      const a = (i / nx) * Math.PI * 2;
      const u = ((i / nx) * tears.length) % 1;
      const n = Math.floor((i / nx) * tears.length) % tears.length;
      const long = 0.5 + tears[n] * (1 - Math.abs(u * 2 - 1)) * 1.3;
      const fold = 1 + k * (0.13 * n1(a * 2.2 + Math.sin(a) * 2, 4) + 0.05 * Math.sin(a * 13));
      const wide = lerp(0.045, 0.2, ss(0, 0.3, k)) + 0.07 * k;
      const deep = lerp(0.045, 0.12, ss(0, 0.35, k)) + 0.06 * k;
      pos.push(Math.sin(a) * wide * fold, 0.02 - k * long - 0.03 * Math.sin(a) ** 2 * ss(0, 0.3, k), Math.cos(a) * deep * fold);
      uv.push(i / nx, k);
      if (i < nx && j < ny) {
        const q = j * (nx + 1) + i;
        ix.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return new THREE.Mesh(g, std({color, roughness: 0.97, bumpMap: T.weave([14, 6]), bumpScale: 0.9, side: THREE.DoubleSide}));
};

// ---------------------------------------------------------------- what he carries

const bone = (long: number, r: number, mat: THREE.Material) => {
  const l = long / 2;
  const half: [number, number][] = [[0, l], [r * 1.1, l - r * 0.25], [r * 1.75, l - r * 1.1], [r * 1.6, l - r * 2], [r * 1.05, l - r * 3.4], [r * 0.82, l * 0.45], [r * 0.78, 0]];
  const shape = [...half, ...half.slice(0, -1).reverse().map(([a, b]): [number, number] => [a, -b])];
  const g = new THREE.LatheGeometry(new THREE.SplineCurve(shape.map(([a, b]) => new THREE.Vector2(a, b))).getPoints(44).map((p) => new THREE.Vector2(Math.max(1e-4, p.x), p.y)), 20);
  const p = g.attributes.position;
  // two knuckles at each end
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + 0.5 * ss(l * 0.7, l, Math.abs(p.getY(i)))), p.getY(i) - Math.sign(p.getY(i)) * 0.7 * r * Math.exp(-((p.getX(i) / (r * 0.7)) ** 2)) * ss(l * 0.8, l, Math.abs(p.getY(i))), p.getZ(i));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat);
  m.castShadow = m.receiveShadow = true;
  return m;
};

/** The sack with his father in it. It hangs from the origin. */
class Sack {
  readonly group = new THREE.Group();
  private loose: {o: THREE.Object3D; r: THREE.Euler; y: number}[] = [];

  /** `skull` is a whole stick figure, of which only the head is used. */
  constructor(skull: Figure) {
    const cloth = std({color: '#8a7452', roughness: 1, bumpMap: T.weave([34, 30]), bumpScale: 2.2, side: THREE.DoubleSide});
    const g = new THREE.SphereGeometry(1, 96, 72);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const a = Math.atan2(x, z);
      const neck = ss(0.45, 0.97, y);
      const fat = (1 - 0.62 * neck) * (1 + 0.1 * (1 - y) * 0.5);
      // bones press against it from inside
      const lump = 1 + 0.1 * n1(a * 1.9 + y * 2.1, 3) + 0.06 * n1(a * 4.3 - y * 5.2, 6) + neck * 0.07 * Math.sin(a * 17);
      p.setXYZ(i, x * 0.27 * fat * lump, y * 0.36 - 0.34, z * 0.22 * fat * lump);
    }
    g.computeVertexNormals();
    mesh(g, cloth, this.group);
    // the open end, above the rope
    const ruff = new THREE.CylinderGeometry(0.15, 0.085, 0.13, 72, 8, true);
    const q = ruff.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)];
      const k = 1 + 0.12 * Math.sin(Math.atan2(x, z) * 13) * ss(-0.06, 0.06, y) + 0.1 * n1(Math.atan2(x, z) * 2, 9);
      q.setXYZ(i, x * k, y + 0.03 * n1(Math.atan2(x, z) * 5, 2) * ss(-0.06, 0.06, y), z * k);
    }
    ruff.computeVertexNormals();
    mesh(ruff, cloth, this.group, [0, 0.055, 0]);
    const rope = mesh(new THREE.TorusGeometry(0.088, 0.014, 10, 40), std({color: '#5b4a30', roughness: 1}), this.group, [0, -0.012, 0]);
    rope.rotation.x = Math.PI / 2;

    const ivory = std({color: '#d9cfb6', roughness: 0.6, bumpMap: T.grime(5, 8, [1, 2]), bumpScale: 0.5});
    ([[0.62, 0.021, -0.07, 0.16, 0.2, 0.4], [0.56, 0.019, 0.09, 0.17, -0.1, -0.56], [0.58, 0.018, -0.01, 0.2, -0.42, 0.1], [0.44, 0.016, -0.1, 0.1, 0.1, 0.95]] as const).forEach(([long, r, x, y, rx, rz]) => {
      const b = bone(long, r, ivory);
      b.position.set(x, y, 0);
      b.rotation.set(rx, 0, rz);
      this.group.add(b);
      this.loose.push({o: b, r: b.rotation.clone(), y});
    });
    // Nobody says whose head it is. Its sockets are empty.
    skull.pose({at: [0, 0, 0], yaw: 0, eyes: {glow: 0, open: 1.12}});
    this.group.add(skull.head);
    skull.head.position.set(0.02, 0.15, 0.055);
    skull.head.rotation.set(0.16, 0.12, -0.24);
    skull.head.scale.setScalar(0.92);
    const [hx, hy, hz] = skull.b.head;
    const pit = new THREE.MeshBasicMaterial({color: '#0b0a09'});
    for (const k of [-1, 1]) {
      const hole = mesh(new THREE.SphereGeometry(1, 20, 16), pit, skull.head, [k * 0.075 * hx, -0.3 * hy, Math.sqrt(1 - 0.3 ** 2 - 0.075 ** 2) * hz], false);
      hole.scale.set(0.011, 0.027, 0.006);
      hole.rotation.set(0.28, 0, k * 0.3);
    }
    this.loose.push({o: skull.head, r: skull.head.rotation.clone(), y: 0.15});
  }

  /** `kick` is how hard a step has just shaken it. */
  rattle(t: number, kick: number) {
    this.loose.forEach(({o, r, y}, i) => {
      o.position.y = y + 0.03 * kick * Math.abs(Math.sin(t * 31 + i * 2));
      o.rotation.set(r.x + 0.16 * kick * Math.sin(t * 27 + i * 1.9), r.y, r.z + 0.2 * kick * Math.sin(t * 23 + i * 2.7));
    });
  }
}

// ---------------------------------------------------------------- him

const HIS_HAT = {head: SILBON.head, brim: 0.35, crown: 0.16, color: '#4a3b29', band: '#1d150e', torn: 0.34, seed: 2};

export class Whistler {
  readonly f = plain(new Figure(SILBON));
  readonly hat = brimmed(HIS_HAT);
  readonly sack: Sack;
  private mouth = new THREE.Group();
  private lips: THREE.BufferGeometry;
  private rest: Float32Array; // sideways, up, and how far each point sticks out of the skin
  private hole: THREE.Mesh;
  private cloth = poncho('#3b332b');
  private rope = new Tube(14, 8);
  private strap: THREE.Mesh;

  constructor(skull: Figure) {
    const {f} = this;
    f.refine();
    f.head.add(this.hat, this.mouth);
    this.cloth.castShadow = this.cloth.receiveShadow = true;
    this.sack = new Sack(skull);
    f.group.add(this.cloth, this.sack.group);
    this.strap = mesh(this.rope.geo, std({color: '#5b4a30', roughness: 1}), f.group);
    this.strap.frustumCulled = false;

    // puckered lips: the only mouth in this house
    const [, hy, hz] = f.b.head;
    const d = v(0, -0.57, 0.82).normalize();
    this.mouth.position.set(0, d.y * hy, d.z * hz);
    this.mouth.rotation.x = Math.atan2(-d.y / hy, d.z / hz);
    const shape = new THREE.SplineCurve([[0.078, -0.0003], [0.066, -0.0002], [0.056, 0.0004], [0.046, 0.0025], [0.037, 0.0075], [0.0305, 0.0135], [0.0255, 0.019], [0.02, 0.022], [0.0142, 0.0175], [0.0118, 0.0065], [0.0112, -0.012]].map(([a, b]) => new THREE.Vector2(a, b))).getPoints(48);
    const g = new THREE.LatheGeometry(shape, 120).rotateX(Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getX(i), p.getY(i));
      const out = Math.hypot(p.getX(i), p.getY(i));
      const k = 1 + 0.05 * Math.sin(a * 15 + 0.6 * Math.sin(a * 3)) * Math.exp(-(((out - 0.0235) / 0.0065) ** 2)); // wrinkles
      p.setXY(i, p.getX(i) * k, p.getY(i) * k);
    }
    this.lips = g;
    this.rest = Float32Array.from(p.array);
    mesh(g, f.skin, this.mouth).frustumCulled = false;
    this.hole = mesh(new THREE.CircleGeometry(0.0135, 32), new THREE.MeshBasicMaterial({color: '#000'}), this.mouth, [0, 0, 0.008], false);
  }

  /** How far the skin curves away from the plane through the middle of his mouth. */
  private skin(x: number, y: number) {
    const [hx, hy, hz] = this.f.b.head;
    const {position: m, rotation} = this.mouth;
    const [s, c] = [Math.sin(rotation.x), Math.cos(rotation.x)];
    const [u, k] = [(m.y + y * c) / hy, (m.z + y * s) / hz];
    const [A, B, C] = [(s / hy) ** 2 + (c / hz) ** 2, (k * c) / hz - (u * s) / hy, (x / hx) ** 2 + u * u + k * k - 1];
    return (Math.sqrt(B * B - A * C) - B) / A;
  }

  /** `blow` opens the lips: 1 whistles, 0 is a thin shut line. `sack` leaves it at home. */
  pose(p: Pose, o: {blow?: number; sack?: boolean; kick?: number; sway?: number; hat?: boolean; cloth?: boolean; t?: number} = {}) {
    const {f, lips, rest, hole} = this;
    f.pose(p);
    const {top, up} = f.bones;
    this.cloth.position.copy(top).addScaledVector(up, 0.045);
    this.cloth.quaternion.setFromUnitVectors(v(0, 1, 0), up);
    this.cloth.visible = o.cloth ?? true;
    this.hat.visible = o.hat ?? true;
    const b = clamp(o.blow ?? 1);
    const [wide, tall, out] = [lerp(1.35, 1, b), lerp(0.3, 1, b), lerp(0.5, 1, b)];
    const q = lips.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const [x, y] = [rest[i * 3] * wide, rest[i * 3 + 1] * tall];
      q.setXYZ(i, x, y, this.skin(x, y) + rest[i * 3 + 2] * out);
    }
    q.needsUpdate = true;
    lips.computeVertexNormals();
    hole.scale.set(wide, tall, 1);
    hole.position.z = 0.008 * out;
    hole.visible = b > 0.06;

    const on = o.sack ?? true;
    this.sack.group.visible = this.strap.visible = on;
    if (!on) return;
    // over his right shoulder, held in front with that hand
    const neck = top.clone().add(v(-0.1, -0.13, -0.27).applyAxisAngle(v(1, 0, 0), (p.lean ?? 0) * 0.5));
    this.sack.group.position.copy(neck);
    this.sack.group.rotation.set(0.1 + 0.12 * (o.sway ?? 0), 2.6, 0.07 * (o.sway ?? 0));
    this.sack.rattle(o.t ?? 0, o.kick ?? 0);
    const H = f.bones.H[1];
    this.rope.set(bend(H.clone(), top.clone().add(v(-0.1, 0.055, -0.02)), neck.clone().add(v(0, 0.02, 0)), 14, 0.7), () => 0.012);
  }
}
/** The hand that holds the sack. */
export const CARRY = (f: Figure, lean = 0): Pose['R'] => ({to: [-0.16, f.b.hip + f.b.torso * Math.cos(lean) - 0.06, f.b.torso * Math.sin(lean) + 0.17], pole: [-0.9, -0.9, 0.3], dir: [0.25, 0.75, -0.6], palm: [0.2, -0.6, -0.8], curl: 1});

export const makeYou = () => {
  const f = plain(new Figure(MAN));
  f.refine();
  knitCap(f, '#e8b411');
  return f;
};

/** Clothes for the stage's own figures: the kid is Nico, the man is his father or the one who whistles back. */
export const wardrobe = (kid: Figure, man: Figure) => {
  const warm = scarf(kid, '#2f8f86');
  const red = scarf(man, '#a33a22');
  // The hat he wears today was his father's.
  const old = brimmed({...HIS_HAT, head: man.b.head, brim: 0.31, torn: 0.06});
  const straw = brimmed({head: man.b.head, brim: 0.3, crown: 0.15, color: '#c9a86a', band: '#3a2412'});
  const grey = moustache(man);
  man.head.add(old, straw);
  const neck = man.group.children[man.group.children.length - 1];
  return {
    tie: () => (warm(), red()),
    /** The same build plays two parts. */
    as: (who: 'father' | 'cowboy') => {
      old.visible = grey.visible = who === 'father';
      old.rotation.x = -0.34;
      old.position.set(0, man.b.head[1] * 0.56, -0.03);
      straw.visible = neck.visible = who === 'cowboy';
    },
  };
};
